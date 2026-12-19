import assert from 'node:assert/strict';
import {
  canAccessSection,
  calculateFinancialSummary,
  calculateInvoiceTotals,
  calculateProductProfitAnalytics,
  createBlankInvoice,
  engineAddProductToInvoice,
  engineAddVoucher,
  engineApplyStocktaking,
  engineBulkAdjustPrices,
  engineChangeUserPin,
  engineCloseEndOfDay,
  engineCompleteSale,
  engineDeleteCompletedInvoice,
  engineDeleteCustomer,
  engineDeleteDamaged,
  engineDeleteEodClosing,
  engineDeleteProduct,
  engineDeletePurchase,
  engineDeleteVoucher,
  engineGenerateMissingBarcodes,
  engineImportBackup,
  engineProcessReturn,
  engineRecordDamaged,
  engineRecordMultiPurchase,
  engineStartFromZero,
  engineUpdateProduct,
  engineUpdatePurchase,
  engineUpdateVoucher,
  engineVerifyPinAndLogin,
  generateLiveSmartAlerts,
  getDefaultSeedState,
  normalizeUserPermissions,
  PersistedState,
  resolveProductPriceForQty,
  ROLE_PERMISSION_PRESETS,
  round2,
  syncSettingsWithActiveUser,
} from '../src/utils/posEngine';
import {
  collectExistingBarcodes,
  computeEan13CheckDigit,
  encodeBarcodePattern,
  generateValidEan13,
  isMissingBarcode,
  isValidEan13,
} from '../src/utils/barcodeGenerator';
import {
  getSupabaseClient,
  isSupabaseConfigured,
} from '../src/utils/supabaseClient';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {
  mapStateToSupabaseRows,
  mapSupabaseRowsToState,
} from '../src/utils/supabaseSync';
import {
  mapResalaErrorToArabic,
  normalizeLibyanPhone,
} from '../src/server/resalaClient';
import { verifyMyPayWebhookSignature } from '../src/server/mypayClient';
import { createPosExpressApp } from '../src/server/apiApp';
import {
  buildPublicShopCatalog,
  createPendingTopup,
  createPosSessionToken,
  createShopSessionToken,
  createSignedOtpChallengeToken,
  mergeShopDbFromRemote,
  placeShopOrder,
  readShopDb,
  saveOtpChallenge,
  settleWalletTopupIdempotent,
  updateShopOrderStatusByPos,
  upsertShopCustomerAndLinkPos,
  verifyOtpChallenge,
  writeShopDb,
} from '../src/server/shopStore';
import type { ReturnRecord } from '../src/types/pos';

interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
}

const results: TestResult[] = [];

async function runTest(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    results.push({ name, passed: true });
    console.log(`✅ PASS: ${name}`);
  } catch (err) {
    const message = err instanceof Error ? err.stack || err.message : String(err);
    results.push({ name, passed: false, error: message });
    console.error(`❌ FAIL: ${name}\n   ${message}`);
  }
}

function assertClose(actual: number, expected: number, label: string) {
  const diff = Math.abs(actual - expected);
  assert.ok(
    diff <= 0.02,
    `${label}: expected ${expected.toFixed(2)}, got ${actual.toFixed(2)} (diff=${diff.toFixed(4)})`
  );
}

function cloneSeed(): PersistedState {
  return getDefaultSeedState();
}

async function loginPosForTest(
  baseUrl: string,
  userId = 'usr-1',
  pin = '1234'
): Promise<Record<string, string>> {
  const res = await fetch(`${baseUrl}/api/pos/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'AlamiraPos' },
    body: JSON.stringify({ userId, pin }),
  });
  const json = (await res.json()) as { ok?: boolean; sessionToken?: string; error?: string };
  if (!res.ok || !json.ok || !json.sessionToken) {
    throw new Error(`POS login failed (${res.status}): ${json.error || 'unknown'}`);
  }
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${json.sessionToken}`,
    'X-Requested-With': 'AlamiraPos',
  };
}

async function main() {
  console.log('\n🧪 بدء الاختبارات الشاملة لترابط المنظومة المحاسبية ونقاط البيع والـ API...\n');

  /* ============================================================================
   * 1. Seed Financial Reconciliation & Cash Drawer Equation
   * ============================================================================ */
  await runTest('1. مطابقة المعادلات المالية الأساسية ورصيد الخزينة على بيانات البداية', () => {
    const state = cloneSeed();
    const summary = calculateFinancialSummary(state);

    // Cash drawer algebraic identity
    const recomputedCash = round2(
      state.settings.openingCash +
        summary.cashSalesPaid +
        summary.totalReceipts -
        summary.cashRefunds -
        summary.totalExpenses -
        summary.totalPaymentsOut -
        summary.totalWithdrawals -
        summary.totalBankWithdrawals -
        summary.cashPurchasesPaid
    );
    assertClose(summary.cashDrawerBalance, recomputedCash, 'cashDrawerBalance identity');

    // Profit identity: netProfit = (netSalesExTax - netCogs) - totalExpenses - totalDamagedLoss
    const recomputedProfit = round2(
      summary.netSalesExTax - summary.netCogs - summary.totalExpenses - summary.totalDamagedLoss
    );
    assertClose(summary.netProfit, recomputedProfit, 'netProfit identity');

    // Inventory valuation matches sum(stock * costPrice)
    const manualInvVal = round2(
      state.products.reduce((s, p) => s + Math.max(0, p.stock) * p.costPrice, 0)
    );
    assertClose(summary.inventoryValuation, manualInvVal, 'inventoryValuation');
  });

  /* ============================================================================
   * 2. Price Tiers & Invoice Totals (Discount + Tax)
   * ============================================================================ */
  await runTest('2. شرائح الأسعار التلقائية (كمية بسعر) وحساب الخصم والضريبة', () => {
    let state = cloneSeed();
    const p1 = state.products.find((p) => p.id === 'prod-1')!;
    // prod-1 has price=120, tier minQty:5 -> 110
    assert.equal(resolveProductPriceForQty(p1, 1), 120);
    assert.equal(resolveProductPriceForQty(p1, 5), 110);

    state.activeInvoice = createBlankInvoice(126, 0.15);
    state = engineAddProductToInvoice(state, p1, 3);
    assert.equal(state.activeInvoice.items[0].unitPrice, 120);

    // Adding 2 more crosses minQty=5 -> tier price 110 applies automatically
    state = engineAddProductToInvoice(state, p1, 2);
    assert.equal(state.activeInvoice.items[0].quantity, 5);
    assert.equal(state.activeInvoice.items[0].unitPrice, 110);

    // Apply 10% discount and check totals with 15% tax
    state.activeInvoice.discountType = 'percent';
    state.activeInvoice.discountValue = 10;
    const t = calculateInvoiceTotals(state.activeInvoice, true);
    // 5 * 110 = 550, 10% disc = 55 -> taxable = 495, tax 15% = 74.25, grandTotal = 569.25
    assertClose(t.subtotal, 550, 'subtotal');
    assertClose(t.discountAmount, 55, 'discountAmount');
    assertClose(t.taxableAmount, 495, 'taxableAmount');
    assertClose(t.taxAmount, 74.25, 'taxAmount');
    assertClose(t.grandTotal, 569.25, 'grandTotal');
    assertClose(t.paidAmount, 569.25, 'cash paidAmount');
    assertClose(t.remainingAmount, 0, 'remainingAmount');
  });

  /* ============================================================================
   * 3. Cash Sale -> Stock Deduction, Cash Drawer, COGS, Tax, Profit & Valuation
   * ============================================================================ */
  await runTest('3. إتمام بيع نقدي وتأثيره المباشر على المخزون والخزينة والربح وتقييم المخزون', () => {
    let state = cloneSeed();
    const before = calculateFinancialSummary(state);
    const p2 = state.products.find((p) => p.id === 'prod-2')!; // price 35, cost 20, stock 18
    const initStock = p2.stock;

    state.activeInvoice = createBlankInvoice(126, 0.15);
    state = engineAddProductToInvoice(state, p2, 4); // 4 * 35 = 140, tax = 21, grand = 161, cost = 80
    const saleRes = engineCompleteSale(state);
    assert.equal(saleRes.ok, true);
    if (!saleRes.ok) return;

    state = saleRes.nextState;
    const after = calculateFinancialSummary(state);
    const p2After = state.products.find((p) => p.id === 'prod-2')!;

    assert.equal(p2After.stock, initStock - 4);
    assertClose(after.grossSales - before.grossSales, 161, 'grossSales delta');
    assertClose(after.totalTax - before.totalTax, 21, 'totalTax delta');
    assertClose(after.netCogs - before.netCogs, 80, 'netCogs delta');
    assertClose(after.netProfit - before.netProfit, 60, 'netProfit delta (140 - 80)');
    assertClose(after.cashDrawerBalance - before.cashDrawerBalance, 161, 'cashDrawer delta');
    assertClose(before.inventoryValuation - after.inventoryValuation, 80, 'inventoryValuation delta');
    assert.equal(state.activeInvoice.items.length, 0);
    assert.equal(state.nextInvoiceSeq, 127);
  });

  /* ============================================================================
   * 4. Negative Stock & Unassigned Credit Guards
   * ============================================================================ */
  await runTest('4. قيود منع المخزون السالب ومنع البيع الآجل بدون عميل', () => {
    let state = cloneSeed();
    const p2 = state.products.find((p) => p.id === 'prod-2')!; // stock 18
    state.activeInvoice = createBlankInvoice(126, 0.15);
    state = engineAddProductToInvoice(state, p2, p2.stock + 5);

    state.settings.allowNegativeStock = false;
    const blockedStock = engineCompleteSale(state);
    assert.equal(blockedStock.ok, false);

    // Valid qty, credit without customer must fail
    state.activeInvoice.items[0].quantity = 1;
    state.activeInvoice.paymentMethod = 'credit';
    const blockedCredit = engineCompleteSale(state);
    assert.equal(blockedCredit.ok, false);
  });

  /* ============================================================================
   * 5. Credit Sale -> Customer Balance -> Receipt Voucher -> Edit & Delete Voucher
   * ============================================================================ */
  await runTest('5. البيع الآجل وتحصيل إيصال القبض وتعديله وحذفه وعكس الأرصدة', () => {
    let state = cloneSeed();
    const cust = state.customers.find((c) => c.id === 'cust-1')!;
    const initBal = cust.balance;
    const initTotalPurch = cust.totalPurchases;
    const before = calculateFinancialSummary(state);

    const p3 = state.products.find((p) => p.id === 'prod-3')!; // price 25, cost 12
    state.activeInvoice = createBlankInvoice(126, 0.15);
    state.activeInvoice.customerId = cust.id;
    state.activeInvoice.customerName = cust.name;
    state.activeInvoice.paymentMethod = 'credit';
    state = engineAddProductToInvoice(state, p3, 4); // 100 + 15 tax = 115

    const saleRes = engineCompleteSale(state);
    assert.equal(saleRes.ok, true);
    if (!saleRes.ok) return;
    state = saleRes.nextState;

    let custAfterSale = state.customers.find((c) => c.id === cust.id)!;
    assertClose(custAfterSale.balance, initBal + 115, 'customer balance after credit sale');
    assertClose(custAfterSale.totalPurchases, initTotalPurch + 115, 'customer totalPurchases');
    // Cash drawer MUST NOT increase on credit sale
    assertClose(calculateFinancialSummary(state).cashDrawerBalance, before.cashDrawerBalance, 'drawer unchanged');

    // Collect 50 via receipt voucher
    const vchRes = engineAddVoucher(state, 'receipt', 50, cust.name, 'سداد دفعة', cust.id);
    assert.equal(vchRes.ok, true);
    if (!vchRes.ok) return;
    state = vchRes.nextState;

    custAfterSale = state.customers.find((c) => c.id === cust.id)!;
    assertClose(custAfterSale.balance, initBal + 65, 'balance after 50 receipt');
    assertClose(calculateFinancialSummary(state).cashDrawerBalance, before.cashDrawerBalance + 50, 'drawer +50');

    // Edit voucher from 50 -> 80
    state = engineUpdateVoucher(state, vchRes.voucher.id, { amount: 80 });
    custAfterSale = state.customers.find((c) => c.id === cust.id)!;
    assertClose(custAfterSale.balance, initBal + 35, 'balance after edit receipt 50->80');
    assertClose(calculateFinancialSummary(state).cashDrawerBalance, before.cashDrawerBalance + 80, 'drawer +80');

    // Delete voucher -> balance & drawer must return to post-sale values
    state = engineDeleteVoucher(state, vchRes.voucher.id);
    custAfterSale = state.customers.find((c) => c.id === cust.id)!;
    assertClose(custAfterSale.balance, initBal + 115, 'balance restored after delete receipt');
    assertClose(calculateFinancialSummary(state).cashDrawerBalance, before.cashDrawerBalance, 'drawer restored');
  });

  /* ============================================================================
   * 6. Sales Return (Cash with Discount & Tax) + Credit Return Integrity
   * ============================================================================ */
  await runTest('6. مرتجع المبيعات النقدي (مع خصم وضريبة) ومرتجع البيع الآجل ومنع الإرجاع المكرر', () => {
    let state = cloneSeed();
    const baseline = calculateFinancialSummary(state);
    const p1 = state.products.find((p) => p.id === 'prod-1')!; // price 120, cost 82
    const initStock = p1.stock;

    // Cash sale with fixed discount 20 and 15% tax: 2*120 = 240 - 20 = 220 taxable + 33 tax = 253
    state.activeInvoice = createBlankInvoice(126, 0.15);
    state = engineAddProductToInvoice(state, p1, 2);
    state.activeInvoice.discountType = 'fixed';
    state.activeInvoice.discountValue = 20;
    const saleRes = engineCompleteSale(state);
    assert.equal(saleRes.ok, true);
    if (!saleRes.ok) return;
    state = saleRes.nextState;

    const retRes = engineProcessReturn(
      state,
      saleRes.finalizedInvoice.id,
      [{ productId: p1.id, name: p1.name, quantity: 2, unitPrice: 120 }],
      'إرجاع كامل'
    );
    assert.equal(retRes.ok, true);
    if (!retRes.ok) return;
    state = retRes.nextState;

    assertClose(retRes.record.refundTotal, 253, 'full refund with proportional discount & tax');
    assertClose(retRes.record.taxRefunded ?? 0, 33, 'exact tax refunded');
    assert.equal(state.products.find((p) => p.id === p1.id)!.stock, initStock);

    const afterCashReturn = calculateFinancialSummary(state);
    assertClose(afterCashReturn.netSales, baseline.netSales, 'netSales restored to baseline');
    assertClose(afterCashReturn.totalTax, baseline.totalTax, 'net totalTax restored to baseline');
    assertClose(afterCashReturn.netCogs, baseline.netCogs, 'netCogs restored to baseline');
    assertClose(afterCashReturn.netProfit, baseline.netProfit, 'netProfit restored to baseline');
    assertClose(afterCashReturn.cashDrawerBalance, baseline.cashDrawerBalance, 'cashDrawer restored');

    // Duplicate return of same invoice must be blocked
    const dupRet = engineProcessReturn(
      state,
      saleRes.finalizedInvoice.id,
      [{ productId: p1.id, name: p1.name, quantity: 1, unitPrice: 120 }],
      'تكرار'
    );
    assert.equal(dupRet.ok, false);

    // Credit sale return reduces customer balance and does NOT subtract cash drawer
    const cust = state.customers.find((c) => c.id === 'cust-3')!;
    const custBalBefore = cust.balance;
    state.activeInvoice = createBlankInvoice(127, 0.15);
    state.activeInvoice.customerId = cust.id;
    state.activeInvoice.customerName = cust.name;
    state.activeInvoice.paymentMethod = 'credit';
    state = engineAddProductToInvoice(state, p1, 1); // 120 + 18 tax = 138
    const crSale = engineCompleteSale(state);
    assert.equal(crSale.ok, true);
    if (!crSale.ok) return;
    state = crSale.nextState;

    assertClose(state.customers.find((c) => c.id === cust.id)!.balance, custBalBefore + 138, 'cust credit +138');

    const crRet = engineProcessReturn(
      state,
      crSale.finalizedInvoice.id,
      [{ productId: p1.id, name: p1.name, quantity: 1, unitPrice: 120 }],
      'إرجاع آجل'
    );
    assert.equal(crRet.ok, true);
    if (!crRet.ok) return;
    state = crRet.nextState;

    assertClose(crRet.record.creditReduced ?? 0, 138, 'creditReduced 138');
    assertClose(crRet.record.cashRefunded ?? 0, 0, 'cashRefunded 0');
    assertClose(state.customers.find((c) => c.id === cust.id)!.balance, custBalBefore, 'cust balance restored');
    assertClose(calculateFinancialSummary(state).cashDrawerBalance, baseline.cashDrawerBalance, 'cash drawer unaffected');
  });

  /* ============================================================================
   * 7. Multi-Item Purchases, Weighted Avg Cost, Edits, Returns & Supplier Payments
   * ============================================================================ */
  await runTest('7. فواتير المشتريات المتعددة ومتوسط التكلفة وإيصال الدفع للمورد ومرتجع المشتريات', () => {
    let state = cloneSeed();
    const sup = state.suppliers.find((s) => s.id === 'sup-1')!; // balance 450
    const p2 = state.products.find((p) => p.id === 'prod-2')!; // stock 18, cost 20, avg 20, price 35
    const initStock = p2.stock;
    const initSupBal = sup.balance;
    const beforeDrawer = calculateFinancialSummary(state).cashDrawerBalance;

    // Purchase 12 units @ 30 = 360; pay 100 from cash drawer, 260 on credit
    const purRes = engineRecordMultiPurchase(state, {
      supplierId: sup.id,
      supplierName: sup.name,
      supplierRef: 'SUP-901',
      items: [{ productId: p2.id, name: p2.name, quantity: 12, boxes: 2, unitCost: 30 }],
      paidAmount: 100,
      withdrawFromCash: true,
      isPaid: false,
    });
    assert.equal(purRes.ok, true);
    if (!purRes.ok) return;
    state = purRes.nextState;

    const p2After = state.products.find((p) => p.id === p2.id)!;
    assert.equal(p2After.stock, initStock + 12); // 28 + 12 = 40
    assert.equal(p2After.lastCost, 30);
    // Weighted avg: (28*19.5 + 12*30) / 40 = (546 + 360) / 40 = 22.65
    assertClose(p2After.avgCost ?? 0, 22.65, 'weighted average cost');
    assertClose(state.suppliers.find((s) => s.id === sup.id)!.balance, initSupBal + 260, 'supplier balance +260');
    assertClose(calculateFinancialSummary(state).cashDrawerBalance, beforeDrawer - 100, 'drawer -100');

    // Pay 200 to supplier via Payment Voucher
    const payVch = engineAddVoucher(state, 'payment', 200, sup.name, 'دفعة حساب', undefined, sup.id);
    assert.equal(payVch.ok, true);
    if (!payVch.ok) return;
    state = payVch.nextState;

    assertClose(state.suppliers.find((s) => s.id === sup.id)!.balance, initSupBal + 60, 'supplier balance after 200 payment');
    assertClose(calculateFinancialSummary(state).cashDrawerBalance, beforeDrawer - 300, 'drawer -300');

    // Update the purchase qty from 12 -> 10 (totalCost 300, paid 100 -> rem 200 instead of 260 => -60)
    const updRes = engineUpdatePurchase(state, purRes.purchase.id, {
      supplierId: sup.id,
      supplierName: sup.name,
      items: [{ productId: p2.id, name: p2.name, quantity: 10, boxes: 2, unitCost: 30 }],
      paidAmount: 100,
      withdrawFromCash: true,
      isPaid: false,
    });
    assert.equal(updRes.ok, true);
    if (!updRes.ok) return;
    state = updRes.nextState;
    assert.equal(state.products.find((p) => p.id === p2.id)!.stock, initStock + 10);
    assertClose(state.suppliers.find((s) => s.id === sup.id)!.balance, initSupBal, 'supplier balance after edit');

    // Delete purchase -> reverses stock (+10 removed) and supplier balance (-200 rem)
    state = engineDeletePurchase(state, purRes.purchase.id);
    assert.equal(state.products.find((p) => p.id === p2.id)!.stock, initStock);
    assertClose(calculateFinancialSummary(state).cashDrawerBalance, beforeDrawer - 200, 'drawer reflects only payment voucher');
  });

  /* ============================================================================
   * 8. Expenses, Withdrawals, Damaged Loss, Stocktaking & EOD Z-Report
   * ============================================================================ */
  await runTest('8. المصاريف والمسحوبات والتالف والجرد وإقفال نهاية اليوم', () => {
    let state = cloneSeed();
    const before = calculateFinancialSummary(state);

    // Expense 150 -> reduces netProfit AND cashDrawerBalance
    const expRes = engineAddVoucher(state, 'expense', 150, 'كهرباء', 'فاتورة شهر 12');
    assert.equal(expRes.ok, true);
    if (!expRes.ok) return;
    state = expRes.nextState;

    // Owner withdrawal 100 -> reduces cashDrawerBalance, does NOT reduce netProfit
    const wdrRes = engineAddVoucher(state, 'withdrawal', 100, 'الشريك', 'سحب شخصي');
    assert.equal(wdrRes.ok, true);
    if (!wdrRes.ok) return;
    state = wdrRes.nextState;

    const afterVouchers = calculateFinancialSummary(state);
    assertClose(before.netProfit - afterVouchers.netProfit, 150, 'expense reduces netProfit only');
    assertClose(before.cashDrawerBalance - afterVouchers.cashDrawerBalance, 250, 'both reduce drawer');

    // Damaged 3 units of prod-3 (cost 12 => loss 36)
    const p3 = state.products.find((p) => p.id === 'prod-3')!;
    const dmgRes = engineRecordDamaged(state, p3.id, 3, 'تلف شحن');
    assert.equal(dmgRes.ok, true);
    if (!dmgRes.ok) return;
    state = dmgRes.nextState;

    assert.equal(state.products.find((p) => p.id === p3.id)!.stock, p3.stock - 3);
    assertClose(calculateFinancialSummary(state).netProfit, afterVouchers.netProfit - 36, 'damaged loss reduces netProfit');

    // Delete damaged record -> restores stock and profit
    state = engineDeleteDamaged(state, dmgRes.record.id);
    assert.equal(state.products.find((p) => p.id === p3.id)!.stock, p3.stock);
    assertClose(calculateFinancialSummary(state).netProfit, afterVouchers.netProfit, 'profit restored on damaged delete');

    // Stocktaking updates stock counts
    const stockRes = engineApplyStocktaking(state, { 'prod-1': 50, 'prod-2': 25 });
    state = stockRes.nextState;
    assert.equal(state.products.find((p) => p.id === 'prod-1')!.stock, 50);
    assert.equal(state.products.find((p) => p.id === 'prod-2')!.stock, 25);

    // EOD Z-Report closing
    const summaryBeforeEod = calculateFinancialSummary(state);
    const eodRes = engineCloseEndOfDay(state, summaryBeforeEod.cashDrawerBalance - 10, 'عجز 10 د.ل');
    state = eodRes.nextState;
    assertClose(eodRes.record.expectedCash, summaryBeforeEod.cashDrawerBalance, 'EOD expected cash');
    assertClose(eodRes.record.variance, -10, 'EOD variance -10');
    assertClose(eodRes.record.netProfit, summaryBeforeEod.netProfit, 'EOD netProfit');

    // Voiding a completed invoice cleans up both stock and linked return if any
    const invId = state.completedInvoices[0].id;
    state = engineDeleteCompletedInvoice(state, invId);
    assert.equal(state.completedInvoices.some((i) => i.id === invId), false);
  });

  /* ============================================================================
   * 9. Live Express Backend API Integration & Persistence Tests
   * ============================================================================ */
  await runTest('9. اختبار التكامل الفعلي مع الخادم الخلفي وحفظ البيانات (/api/pos/*)', async () => {
    const baseUrl = 'http://127.0.0.1:3000';

    // Backup existing live state first so user data isn't lost
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as { ok: boolean };
    assert.equal(healthJson.ok, true);

    const posHeaders = await loginPosForTest(baseUrl, 'usr-1', '1234');
    const backupRes = await fetch(`${baseUrl}/api/pos/state`, { headers: posHeaders });
    assert.equal(backupRes.status, 200);
    const backupState = await backupRes.json();

    try {
      // 1. Reset endpoint
      const resetRes = await fetch(`${baseUrl}/api/pos/reset`, {
        method: 'POST',
        headers: posHeaders,
      });
      assert.equal(resetRes.status, 200);

      // 2. Create product via POST /api/pos/products
      const createProdRes = await fetch(`${baseUrl}/api/pos/products`, {
        method: 'POST',
        headers: posHeaders,
        body: JSON.stringify({
          name: 'شاشة اختبار 24 بوصة',
          category: 'إلكترونيات',
          price: 450,
          costPrice: 320,
          stock: 10,
          barcode: '6289998887771',
        }),
      });
      assert.equal(createProdRes.status, 201);
      const createdProd = (await createProdRes.json()) as { id: string; price: number };
      assert.equal(createdProd.price, 450);

      // 3. Patch product via PATCH /api/pos/products/:id
      const patchRes = await fetch(`${baseUrl}/api/pos/products/${createdProd.id}`, {
        method: 'PATCH',
        headers: posHeaders,
        body: JSON.stringify({ price: 475, stock: 14 }),
      });
      assert.equal(patchRes.status, 200);
      const patchedProd = (await patchRes.json()) as { price: number; stock: number };
      assert.equal(patchedProd.price, 475);
      assert.equal(patchedProd.stock, 14);

      // 4. Delete test product
      const delRes = await fetch(`${baseUrl}/api/pos/products/${createdProd.id}`, {
        method: 'DELETE',
        headers: posHeaders,
      });
      assert.equal(delRes.status, 200);

      // 5. Reject invalid PUT /api/pos/state
      const badPut = await fetch(`${baseUrl}/api/pos/state`, {
        method: 'PUT',
        headers: posHeaders,
        body: JSON.stringify({ invalid: true }),
      });
      assert.equal(badPut.status, 400);

      // 6. Full workflow persisted via PUT /api/pos/state and reloaded via GET /api/pos/state
      let testState = cloneSeed();
      const prod1 = testState.products[0];
      testState.activeInvoice = createBlankInvoice(130, 0.15);
      testState = engineAddProductToInvoice(testState, prod1, 2);
      const sale = engineCompleteSale(testState);
      assert.equal(sale.ok, true);
      if (sale.ok) testState = sale.nextState;

      const putRes = await fetch(`${baseUrl}/api/pos/state`, {
        method: 'PUT',
        headers: posHeaders,
        body: JSON.stringify(testState),
      });
      assert.equal(putRes.status, 200);

      const verifyRes = await fetch(`${baseUrl}/api/pos/state`, { headers: posHeaders });
      const reloaded = (await verifyRes.json()) as PersistedState;
      assert.equal(reloaded.completedInvoices[0].number, '#000130');
      assertClose(
        calculateFinancialSummary(reloaded).cashDrawerBalance,
        calculateFinancialSummary(testState).cashDrawerBalance,
        'persisted cashDrawerBalance match'
      );
    } finally {
      // Always restore original live state
      await fetch(`${baseUrl}/api/pos/state`, {
        method: 'PUT',
        headers: posHeaders,
        body: JSON.stringify(backupState),
      });
    }
  });

  /* ============================================================================
   * 10. Edge Cases: Service Items, Paid-off Credit Return, Voiding Returned Invoice
   * ============================================================================ */
  await runTest('10. الحالات الخاصة: أصناف الخدمة، إرجاع فاتورة آجلة مسددة، وحذف فاتورة مرتجعة', () => {
    let state = cloneSeed();
    const baseline = calculateFinancialSummary(state);

    // Add a service item (no stock deduction)
    state.products.push({
      id: 'prod-svc',
      name: 'تركيب وبرمجة',
      category: 'خدمات',
      itemType: 'service',
      sku: 'SV-1',
      barcode: '6280000009991',
      price: 100,
      costPrice: 0,
      stock: 0,
    });

    const svc = state.products.find((p) => p.id === 'prod-svc')!;
    const cust = state.customers.find((c) => c.id === 'cust-1')!; // starts with balance = 0
    const custBal0 = cust.balance;

    // 1. Sell service on credit (100 + 15 tax = 115) -> must succeed even with stock=0 and allowNegativeStock=false
    state.settings.allowNegativeStock = false;
    state.activeInvoice = createBlankInvoice(140, 0.15);
    state.activeInvoice.customerId = cust.id;
    state.activeInvoice.customerName = cust.name;
    state.activeInvoice.paymentMethod = 'credit';
    state = engineAddProductToInvoice(state, svc, 1);

    const sRes = engineCompleteSale(state);
    assert.equal(sRes.ok, true);
    if (!sRes.ok) return;
    state = sRes.nextState;
    assert.equal(state.products.find((p) => p.id === 'prod-svc')!.stock, 0);
    assertClose(state.customers.find((c) => c.id === cust.id)!.balance, custBal0 + 115, 'svc credit +115');

    // 2. Customer pays off the 115 via Receipt Voucher
    const rVch = engineAddVoucher(state, 'receipt', 115, cust.name, 'تسوية', cust.id);
    assert.equal(rVch.ok, true);
    if (!rVch.ok) return;
    state = rVch.nextState;
    assertClose(state.customers.find((c) => c.id === cust.id)!.balance, custBal0, 'cust balance settled');

    // 3. Customer returns that settled invoice -> must refund cash (115), NOT negative customer balance!
    const ret = engineProcessReturn(
      state,
      sRes.finalizedInvoice.id,
      [{ productId: svc.id, name: svc.name, quantity: 1, unitPrice: 100 }],
      'إلغاء خدمة'
    );
    assert.equal(ret.ok, true);
    if (!ret.ok) return;
    state = ret.nextState;
    assertClose(ret.record.creditReduced ?? 0, 0, 'creditReduced 0 since already settled');
    assertClose(ret.record.cashRefunded ?? 0, 115, 'cashRefunded 115');
    assertClose(state.customers.find((c) => c.id === cust.id)!.balance, custBal0, 'cust balance untouched');

    // 4. Delete the returned invoice -> cleans up linked return record too
    state = engineDeleteCompletedInvoice(state, sRes.finalizedInvoice.id);
    assert.equal(
      state.returns.some((r) => r.invoiceId === sRes.finalizedInvoice.id),
      false
    );
    // Cash drawer only reflects the +115 receipt voucher we added and kept
    assertClose(
      calculateFinancialSummary(state).cashDrawerBalance,
      baseline.cashDrawerBalance + 115,
      'drawer exact after voiding returned invoice'
    );
  });

  /* ============================================================================
   * 11. Bulk Pricing Rules, EOD Deletion & JSON Backup Restore
   * ============================================================================ */
  await runTest('11. التعديل الجماعي للأسعار وحذف إقفال الوردية والنسخ الاحتياطي والاستعادة', () => {
    let state = cloneSeed();

    // 1. Invalid percentage rejected
    const badBulk = engineBulkAdjustPrices(state, {
      category: 'الكل',
      mode: 'increase_pct',
      percent: 0,
    });
    assert.equal(badBulk.ok, false);

    // 2. Increase category 'إلكترونيات' by 10% (prod-1: 120 -> 132)
    const incRes = engineBulkAdjustPrices(state, {
      category: 'إلكترونيات',
      mode: 'increase_pct',
      percent: 10,
    });
    assert.equal(incRes.ok, true);
    if (!incRes.ok) return;
    state = incRes.nextState;
    assert.ok(incRes.updatedCount > 0);
    assertClose(state.products.find((p) => p.id === 'prod-1')!.price, 132, 'bulk +10% on prod-1');

    // 3. Decrease by 90% must respect minPrice if configured
    state.products = state.products.map((p) =>
      p.id === 'prod-1' ? { ...p, minPrice: 95 } : p
    );
    const decRes = engineBulkAdjustPrices(state, {
      category: 'إلكترونيات',
      mode: 'decrease_pct',
      percent: 90,
    });
    assert.equal(decRes.ok, true);
    if (!decRes.ok) return;
    state = decRes.nextState;
    assertClose(
      state.products.find((p) => p.id === 'prod-1')!.price,
      95,
      'bulk decrease clamped to minPrice'
    );

    // 4. Markup 25% above costPrice
    const mkRes = engineBulkAdjustPrices(state, {
      category: 'إلكترونيات',
      mode: 'markup_from_cost',
      percent: 25,
    });
    assert.equal(mkRes.ok, true);
    if (!mkRes.ok) return;
    state = mkRes.nextState;
    const p1Cost = state.products.find((p) => p.id === 'prod-1')!.costPrice;
    assertClose(
      state.products.find((p) => p.id === 'prod-1')!.price,
      round2(p1Cost * 1.25),
      'markup 25% over costPrice'
    );

    // 5. EOD close then delete
    const eod = engineCloseEndOfDay(state, 500, 'وردية اختبار');
    state = eod.nextState;
    assert.equal(state.eodClosings.some((e) => e.id === eod.record.id), true);
    state = engineDeleteEodClosing(state, eod.record.id);
    assert.equal(state.eodClosings.some((e) => e.id === eod.record.id), false);

    // 6. Backup export/import validation
    const badJson = engineImportBackup('{not-valid');
    assert.equal(badJson.ok, false);
    const missingFields = engineImportBackup(JSON.stringify({ hello: 'world' }));
    assert.equal(missingFields.ok, false);

    const exported = JSON.stringify(state);
    const imported = engineImportBackup(exported);
    assert.equal(imported.ok, true);
    if (!imported.ok) return;
    assert.equal(imported.nextState.products.length, state.products.length);
  });

  /* ============================================================================
   * 12. Product Profit Analytics & Live /api/pos/summary Endpoint Parity
   * ============================================================================ */
  await runTest('12. تحليلات ربحية الأصناف والأقسام وتطابق نقطة نهاية /api/pos/summary مع المحرك', async () => {
    let state = cloneSeed();
    const p1 = state.products.find((p) => p.id === 'prod-1')!; // price 120, cost 82

    // Record a clean sale of 3 units with 10% discount on a blank slate for exact analytics check
    state.completedInvoices = [];
    state.returns = [];
    state.activeInvoice = createBlankInvoice(200, 0.15);
    state = engineAddProductToInvoice(state, p1, 3); // 3 * 120 = 360
    state.activeInvoice.discountType = 'percent';
    state.activeInvoice.discountValue = 10; // net rev ex tax = 324, cost = 3 * 82 = 246 -> profit = 78
    const sRes = engineCompleteSale(state);
    assert.equal(sRes.ok, true);
    if (!sRes.ok) return;
    state = sRes.nextState;

    let analytics = calculateProductProfitAnalytics(state);
    const p1Stat = analytics.byProduct.find((x) => x.productId === p1.id)!;
    assert.equal(p1Stat.unitsSold, 3);
    assertClose(p1Stat.revenue, 324, 'analytics discounted revenue');
    assertClose(p1Stat.cogs, 246, 'analytics cogs');
    assertClose(p1Stat.profit, 78, 'analytics net profit');

    // Return 1 unit -> remaining 2 units: rev 216, cost 164 -> profit 52
    const ret = engineProcessReturn(
      state,
      sRes.finalizedInvoice.id,
      [{ productId: p1.id, name: p1.name, quantity: 1, unitPrice: 120 }],
      'إرجاع قطعة'
    );
    assert.equal(ret.ok, true);
    if (!ret.ok) return;
    state = ret.nextState;

    analytics = calculateProductProfitAnalytics(state);
    const p1AfterRet = analytics.byProduct.find((x) => x.productId === p1.id)!;
    assert.equal(p1AfterRet.unitsSold, 2);
    assertClose(p1AfterRet.revenue, 216, 'analytics revenue after 1 unit return');
    assertClose(p1AfterRet.profit, 52, 'analytics profit after 1 unit return');

    // Verify /api/pos/summary matches client calculateFinancialSummary
    const baseUrl = 'http://127.0.0.1:3000';
    const posHeaders = await loginPosForTest(baseUrl, 'usr-1', '1234');
    const stateRes = await fetch(`${baseUrl}/api/pos/state`, { headers: posHeaders });
    assert.equal(stateRes.status, 200);
    const liveState = (await stateRes.json()) as PersistedState;

    const sumRes = await fetch(`${baseUrl}/api/pos/summary`, { headers: posHeaders });
    assert.equal(sumRes.status, 200);
    const serverSummary = (await sumRes.json()) as {
      cashDrawerBalance: number;
      netProfit: number;
      inventoryValuation: number;
    };
    const localSummary = calculateFinancialSummary(liveState);
    assertClose(serverSummary.cashDrawerBalance, localSummary.cashDrawerBalance, '/api/pos/summary cashDrawer');
    assertClose(serverSummary.netProfit, localSummary.netProfit, '/api/pos/summary netProfit');
    assertClose(serverSummary.inventoryValuation, localSummary.inventoryValuation, '/api/pos/summary inventoryValuation');
  });

  /* ============================================================================
   * 13. Smart Notification Engine, Live Alerts & Branding Verification
   * ============================================================================ */
  await runTest('13. نظام الإشعارات الذكية والتنبيهات الآلية وهوية الأميرة للهاتف النقال', () => {
    let state = cloneSeed();
    assert.equal(state.settings.storeName, 'الأميرة للهاتف النقال');

    // Prepare product at low stock so sale triggers stock alert AND sale notification + debt alert
    const p2 = state.products.find((p) => p.id === 'prod-2')!;
    const cust = state.customers.find((c) => c.id === 'cust-1')!;
    state.products = state.products.map((p) =>
      p.id === p2.id ? { ...p, stock: 5 } : p
    );
    state.activeInvoice = createBlankInvoice(301, 0.15);
    state.activeInvoice.customerId = cust.id;
    state.activeInvoice.customerName = cust.name;
    state.activeInvoice.paymentMethod = 'credit';
    state = engineAddProductToInvoice(state, { ...p2, stock: 5 }, 5); // drops stock to 0

    const initNotifCount = state.notifications.length;
    const saleRes = engineCompleteSale(state);
    assert.equal(saleRes.ok, true);
    if (!saleRes.ok) return;
    state = saleRes.nextState;

    assert.ok(state.notifications.length > initNotifCount);
    assert.ok(state.notifications.some((n) => n.type === 'sale' && n.actionSection === 'reports'));
    assert.ok(
      state.notifications.some(
        (n) => n.type === 'stock' && n.priority === 'critical' && n.actionSection === 'purchases_invoice'
      )
    );
    assert.ok(state.notifications.some((n) => n.type === 'debt' && n.actionSection === 'customers'));

    // Bulk pricing, voucher, return, purchase, damaged all emit notifications and respect cap <= 80
    const vRes = engineAddVoucher(state, 'expense', 25, 'قرطاسية', 'مستندات');
    assert.equal(vRes.ok, true);
    if (vRes.ok) {
      state = vRes.nextState;
      assert.equal(state.notifications[0].type, 'finance');
      assert.equal(state.notifications[0].actionSection, 'accounts_statement');
    }

    const bRes = engineBulkAdjustPrices(state, {
      category: 'إلكترونيات',
      mode: 'increase_pct',
      percent: 5,
    });
    assert.equal(bRes.ok, true);
    if (bRes.ok) {
      state = bRes.nextState;
      assert.equal(state.notifications[0].actionSection, 'inventory_prices');
    }

    // Live Smart Alerts scanner (out-of-stock, low-stock, expired/soon expiry, customer debt, supplier payable)
    const pastDate = '2020-01-01';
    const soonDate = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    state.products = state.products.map((p, idx) => {
      if (idx === 0) return { ...p, stock: 0, expiryDate: pastDate };
      if (idx === 1) return { ...p, stock: 4, expiryDate: soonDate };
      return p;
    });

    const alerts = generateLiveSmartAlerts(state);
    assert.ok(alerts.some((a) => a.category === 'stock' && a.severity === 'critical'));
    assert.ok(alerts.some((a) => a.category === 'stock' && a.severity === 'warning'));
    assert.ok(alerts.some((a) => a.category === 'expiry' && a.severity === 'critical'));
    assert.ok(alerts.some((a) => a.category === 'expiry' && a.severity === 'warning'));
    assert.ok(alerts.some((a) => a.category === 'debt'));
    assert.ok(alerts.some((a) => a.category === 'supplier'));

    // Severity sort order check: critical before warning before info
    const sevOrder = { critical: 0, warning: 1, info: 2 };
    for (let i = 1; i < alerts.length; i++) {
      assert.ok(sevOrder[alerts[i - 1].severity] <= sevOrder[alerts[i].severity]);
    }
  });

  /* ============================================================================
   * 14. GS1 EAN-13 / Code-128 Barcode Engine & Auto-Generation for Missing Items
   * ============================================================================ */
  await runTest('14. محرك توليد الباركود القياسي (EAN-13 / Code-128) وإصدار الباركود التلقائي للأصناف الناقصة', () => {
    // Verify GS1 Mod-10 check digit calculation & validation
    assert.equal(computeEan13CheckDigit('628100100101'), '0');
    assert.equal(isValidEan13('6281001001010'), true);
    assert.equal(isValidEan13('6281001001019'), false);

    // Missing barcode detection
    assert.equal(isMissingBarcode(''), true);
    assert.equal(isMissingBarcode('-'), true);
    assert.equal(isMissingBarcode('0'), true);
    assert.equal(isMissingBarcode('none'), true);
    assert.equal(isMissingBarcode('6281001001010'), false);

    // Pattern encoders: valid EAN-13 -> 95 bits; alphanumeric -> Code-128
    const eanPattern = encodeBarcodePattern('6281001001010');
    assert.equal(eanPattern.format, 'EAN-13');
    assert.equal(eanPattern.bits.length, 95);
    assert.match(eanPattern.bits, /^[01]+$/);

    const code128Pattern = encodeBarcodePattern('INV-000126');
    assert.equal(code128Pattern.format, 'CODE-128');
    assert.ok(code128Pattern.bits.length > 50);
    assert.match(code128Pattern.bits, /^[01]+$/);

    // Uniqueness guarantee against existing + extra barcodes
    let state = cloneSeed();
    const existingSet = collectExistingBarcodes(state.products);
    const freshCode = generateValidEan13(existingSet, 7);
    assert.equal(isValidEan13(freshCode), true);

    // Assign empty / '-' / '0' barcodes to 3 products and keep valid barcodes untouched
    const keepBarcode = state.products[0].barcode;
    state.products = state.products.map((p, idx) => {
      if (idx === 1) return { ...p, barcode: '' };
      if (idx === 2) return { ...p, barcode: '-' };
      if (idx === 3) return { ...p, barcode: '0' };
      return p;
    });

    const beforeNotifs = state.notifications.length;
    const bulkGen = engineGenerateMissingBarcodes(state);
    assert.equal(bulkGen.generatedCount, 3);
    state = bulkGen.nextState;

    // Untouched item retains exact original barcode
    assert.equal(state.products[0].barcode, keepBarcode);

    // All previously missing items now have distinct, valid GS1 EAN-13 barcodes
    const newCodes = [
      state.products[1].barcode,
      state.products[2].barcode,
      state.products[3].barcode,
    ];
    for (const c of newCodes) {
      assert.equal(isValidEan13(c), true);
      assert.equal(isMissingBarcode(c), false);
    }
    assert.equal(new Set(newCodes).size, 3);

    // Running again yields 0 updates
    const secondPass = engineGenerateMissingBarcodes(state);
    assert.equal(secondPass.generatedCount, 0);

    // Notification emitted
    assert.equal(state.notifications.length, beforeNotifs + 1);
    assert.equal(state.notifications[0].actionSection, 'inventory_cards');
  });

  /* ============================================================================
   * 15. Granular RBAC Permissions, Home/P&L Visibility & Legacy Normalization
   * ============================================================================ */
  await runTest('15. نظام الصلاحيات التفصيلي والتحكم في إظهار الرئيسية والأرباح والخسائر', () => {
    const state = cloneSeed();

    // Admin preset grants full visibility & control
    const adminSettings = syncSettingsWithActiveUser(state.settings, {
      id: 'usr-admin',
      name: 'المدير العام',
      role: ROLE_PERMISSION_PRESETS.admin.roleTitle,
      pin: '1234',
      active: true,
      ...ROLE_PERMISSION_PRESETS.admin.permissions,
    });
    assert.equal(adminSettings.canViewHomeDashboard, true);
    assert.equal(adminSettings.canViewProfits, true);
    assert.equal(canAccessSection(adminSettings, 'home'), true);
    assert.equal(canAccessSection(adminSettings, 'users'), true);
    assert.equal(canAccessSection(adminSettings, 'settings'), true);
    assert.equal(canAccessSection(adminSettings, 'accounts_eod'), true);

    // Cashier preset: can view home (operational), profits & financials & admin hidden
    const cashierSettings = syncSettingsWithActiveUser(state.settings, {
      id: 'usr-cashier',
      name: 'كاشير الفترة الصباحية',
      role: ROLE_PERMISSION_PRESETS.cashier.roleTitle,
      pin: '2222',
      active: true,
      ...ROLE_PERMISSION_PRESETS.cashier.permissions,
    });
    assert.equal(cashierSettings.canViewHomeDashboard, true);
    assert.equal(cashierSettings.canViewProfits, false);
    assert.equal(cashierSettings.canViewFinancials, false);
    assert.equal(canAccessSection(cashierSettings, 'home'), true);
    assert.equal(canAccessSection(cashierSettings, 'sales_invoice'), true);
    assert.equal(canAccessSection(cashierSettings, 'sales_returns'), false);
    assert.equal(canAccessSection(cashierSettings, 'accounts_expenses'), false);
    assert.equal(canAccessSection(cashierSettings, 'inventory_cards'), false);
    assert.equal(canAccessSection(cashierSettings, 'purchases_invoice'), false);
    assert.equal(canAccessSection(cashierSettings, 'users'), false);
    assert.equal(canAccessSection(cashierSettings, 'settings'), false);

    // Storekeeper preset: Home & Profits hidden, Inventory & Purchases allowed
    const storeSettings = syncSettingsWithActiveUser(state.settings, {
      id: 'usr-store',
      name: 'أمين المخزن',
      role: ROLE_PERMISSION_PRESETS.storekeeper.roleTitle,
      pin: '3333',
      active: true,
      ...ROLE_PERMISSION_PRESETS.storekeeper.permissions,
    });
    assert.equal(storeSettings.canViewHomeDashboard, false);
    assert.equal(storeSettings.canViewProfits, false);
    assert.equal(canAccessSection(storeSettings, 'home'), false);
    assert.equal(canAccessSection(storeSettings, 'inventory_cards'), true);
    assert.equal(canAccessSection(storeSettings, 'purchases_invoice'), true);
    assert.equal(canAccessSection(storeSettings, 'accounts_eod'), false);

    // Legacy user normalization + engineImportBackup backfills new RBAC fields safely
    const legacyAdmin = normalizeUserPermissions({
      id: 'usr-1',
      name: 'سالم',
      role: 'مدير نقطة البيع',
      pin: '1111',
      active: true,
      canOverridePrice: true,
      canNegativeStock: false,
      canGiveDiscount: true,
      canProcessReturns: true,
    });
    assert.equal(legacyAdmin.canViewProfits, true);
    assert.equal(legacyAdmin.canManageUsers, true);

    const legacyCashier = normalizeUserPermissions({
      id: 'usr-99',
      name: 'كاشير قديم',
      role: 'كاشير',
      pin: '4444',
      active: true,
    });
    assert.equal(legacyCashier.canViewProfits, false);
    assert.equal(legacyCashier.canManageUsers, false);

    const backupWithLegacyUsers = JSON.stringify({
      ...state,
      users: [
        {
          id: 'usr-1',
          name: 'مدير قديم',
          role: 'مدير عام',
          pin: '1111',
          active: true,
        },
        {
          id: 'usr-2',
          name: 'موظف قديم',
          role: 'كاشير مبيعات',
          pin: '2222',
          active: true,
        },
      ],
    });
    const imported = engineImportBackup(backupWithLegacyUsers);
    assert.equal(imported.ok, true);
    if (imported.ok) {
      assert.equal(imported.nextState.users[0].canViewProfits, true);
      assert.equal(imported.nextState.users[1].canViewProfits, false);
      assert.equal(imported.nextState.users[1].canManageSettings, false);
    }
  });

  /* ============================================================================
   * 16. Supabase 13-Table Relational Mapping, RBAC Parity & Financial Integrity
   * ============================================================================ */
  await runTest('16. اختبار محول ومزامنة Supabase العلاقية عبر جميع الجداول الـ 13', () => {
    // Clean default behavior when env vars are not injected in test runner
    if (!process.env.VITE_SUPABASE_URL || !process.env.VITE_SUPABASE_ANON_KEY) {
      assert.equal(isSupabaseConfigured, false);
      assert.equal(getSupabaseClient(), null);
    }

    let state = cloneSeed();
    state.settings.storePhone = '091-1234567';
    state.settings.storeAddress = 'طرابلس - شارع الجمهورية';
    state.settings.invoiceFooterNote = 'شكراً لتعاملكم مع الأميرة للهاتف النقال';
    state.settings.printerPaperWidth = '58mm';

    // Ensure rich product with extraBarcodes & priceTiers
    state.products = state.products.map((p, idx) =>
      idx === 0
        ? {
            ...p,
            extraBarcodes: ['6281001009911', '6281001009928'],
            priceTiers: [{ minQty: 5, price: 105 }, { minQty: 10, price: 98 }],
          }
        : p
    );

    // Ensure admin + cashier RBAC users
    state.users = [
      normalizeUserPermissions({
        id: 'usr-admin',
        name: 'سالم المدير',
        role: ROLE_PERMISSION_PRESETS.admin.roleTitle,
        pin: '1111',
        active: true,
        ...ROLE_PERMISSION_PRESETS.admin.permissions,
      }),
      normalizeUserPermissions({
        id: 'usr-cashier',
        name: 'أحمد الكاشير',
        role: ROLE_PERMISSION_PRESETS.cashier.roleTitle,
        pin: '2222',
        active: false,
        ...ROLE_PERMISSION_PRESETS.cashier.permissions,
      }),
    ];

    // Add saved draft, completed sale, return, purchase, damaged record, voucher, and EOD closing
    const p1 = state.products[0];
    const p2 = state.products[1];
    const sup = state.suppliers[0];

    let draftInv = createBlankInvoice(state.nextInvoiceSeq, state.settings.taxRate);
    draftInv = {
      ...draftInv,
      id: 'inv-draft-sb',
      status: 'saved',
      items: [
        {
          id: 'item-draft-1',
          productId: p1.id,
          name: p1.name,
          category: p1.category,
          sku: p1.sku,
          quantity: 1,
          unitPrice: p1.price,
          costPrice: p1.costPrice,
        },
      ],
    };
    state.savedDrafts = [draftInv, ...state.savedDrafts];

    state.activeInvoice = createBlankInvoice(state.nextInvoiceSeq + 1, state.settings.taxRate);
    state = engineAddProductToInvoice(state, p1, 2);
    const saleRes = engineCompleteSale(state);
    assert.equal(saleRes.ok, true);
    if (!saleRes.ok) return;
    state = saleRes.nextState;

    const purRes = engineRecordMultiPurchase(state, {
      supplierId: sup.id,
      supplierName: sup.name,
      items: [{ productId: p2.id, name: p2.name, quantity: 3, boxes: 1, unitCost: 22 }],
      paidAmount: 40,
      withdrawFromCash: true,
      isPaid: false,
    });
    assert.equal(purRes.ok, true);
    if (!purRes.ok) return;
    state = purRes.nextState;

    const dmgRes = engineRecordDamaged(state, p2.id, 1, 'كسر شاشة');
    assert.equal(dmgRes.ok, true);
    if (!dmgRes.ok) return;
    state = dmgRes.nextState;

    const vchRes = engineAddVoucher(state, 'expense', 30, 'صيانة', 'صيانة طابعة');
    assert.equal(vchRes.ok, true);
    if (!vchRes.ok) return;
    state = vchRes.nextState;

    const eodRes = engineCloseEndOfDay(state, calculateFinancialSummary(state).cashDrawerBalance, 'إقفال سحابي');
    state = eodRes.nextState;

    const retRes = engineProcessReturn(
      state,
      saleRes.finalizedInvoice.id,
      [{ productId: p1.id, name: p1.name, quantity: 1, unitPrice: p1.price }],
      'مرتجع جزئي'
    );
    assert.equal(retRes.ok, true);
    if (!retRes.ok) return;
    state = retRes.nextState;

    const originalSummary = calculateFinancialSummary(state);

    // Map full state to all 13 Supabase relational tables
    const mapped = mapStateToSupabaseRows(state, 'branch-test', 'dev-test');

    assert.equal(mapped.settingsRow.store_id, 'branch-test');
    assert.equal(mapped.settingsRow.next_invoice_seq, state.nextInvoiceSeq);
    assert.equal(mapped.syncMetaRow.store_id, 'branch-test');
    assert.equal(mapped.syncMetaRow.last_device_id, 'dev-test');
    assert.equal(mapped.usersRows.length, state.users.length);
    assert.equal(mapped.productsRows.length, state.products.length);
    assert.equal(mapped.customersRows.length, state.customers.length);
    assert.equal(mapped.suppliersRows.length, state.suppliers.length);
    assert.equal(
      mapped.invoicesRows.length,
      state.savedDrafts.length + state.completedInvoices.length
    );
    assert.equal(mapped.returnsRows.length, state.returns.length);
    assert.equal(mapped.purchasesRows.length, state.purchases.length);
    assert.equal(mapped.damagedRows.length, state.damagedRecords.length);
    assert.equal(mapped.vouchersRows.length, state.vouchers.length);
    assert.equal(mapped.eodRows.length, state.eodClosings.length);
    assert.equal(mapped.notificationsRows.length, Math.min(state.notifications.length, 80));

    for (const row of [
      ...mapped.usersRows,
      ...mapped.productsRows,
      ...mapped.customersRows,
      ...mapped.suppliersRows,
      ...mapped.invoicesRows,
      ...mapped.returnsRows,
      ...mapped.purchasesRows,
      ...mapped.damagedRows,
      ...mapped.vouchersRows,
      ...mapped.eodRows,
      ...mapped.notificationsRows,
    ]) {
      assert.equal(row.store_id, 'branch-test');
    }

    // Reconstruct PersistedState from fetched table rows
    const reconstructed = mapSupabaseRowsToState({
      settingsRow: mapped.settingsRow,
      usersRows: mapped.usersRows,
      productsRows: mapped.productsRows,
      customersRows: mapped.customersRows,
      suppliersRows: mapped.suppliersRows,
      invoicesRows: mapped.invoicesRows,
      returnsRows: mapped.returnsRows,
      purchasesRows: mapped.purchasesRows,
      damagedRows: mapped.damagedRows,
      vouchersRows: mapped.vouchersRows,
      eodRows: mapped.eodRows,
      notificationsRows: mapped.notificationsRows,
      syncMetaRow: mapped.syncMetaRow,
    });

    assert.equal(reconstructed.products.length, state.products.length);
    assert.deepEqual(reconstructed.products[0].extraBarcodes, ['6281001009911', '6281001009928']);
    assert.deepEqual(reconstructed.products[0].priceTiers, [
      { minQty: 5, price: 105 },
      { minQty: 10, price: 98 },
    ]);
    assert.equal(reconstructed.savedDrafts.length, state.savedDrafts.length);
    assert.equal(reconstructed.completedInvoices.length, state.completedInvoices.length);
    assert.equal(reconstructed.returns.length, state.returns.length);
    assert.equal(reconstructed.purchases.length, state.purchases.length);
    assert.equal(reconstructed.damagedRecords.length, state.damagedRecords.length);
    assert.equal(reconstructed.vouchers.length, state.vouchers.length);
    assert.equal(reconstructed.eodClosings.length, state.eodClosings.length);
    assert.equal(reconstructed.notifications.length, Math.min(state.notifications.length, 80));
    assert.equal(reconstructed.nextInvoiceSeq, state.nextInvoiceSeq);
    assert.equal(reconstructed.settings.storePhone, '091-1234567');
    assert.equal(reconstructed.settings.printerPaperWidth, '58mm');

    // RBAC permissions preserved across relational roundtrip
    const adminAfter = reconstructed.users.find((u) => u.id === 'usr-admin')!;
    const cashierAfter = reconstructed.users.find((u) => u.id === 'usr-cashier')!;
    assert.equal(adminAfter.canViewProfits, true);
    assert.equal(adminAfter.canManageUsers, true);
    assert.equal(cashierAfter.canViewProfits, false);
    assert.equal(cashierAfter.canManageSettings, false);

    // Exact financial parity after roundtrip
    const roundtripSummary = calculateFinancialSummary(reconstructed);
    assertClose(roundtripSummary.cashDrawerBalance, originalSummary.cashDrawerBalance, 'Supabase roundtrip cashDrawerBalance');
    assertClose(roundtripSummary.netProfit, originalSummary.netProfit, 'Supabase roundtrip netProfit');
    assertClose(roundtripSummary.inventoryValuation, originalSummary.inventoryValuation, 'Supabase roundtrip inventoryValuation');
  });

  /* ============================================================================
   * 17. POS PIN Login Gate, User Switching & Self-Service PIN Update
   * ============================================================================ */
  await runTest('17. بوابة تسجيل الدخول برمز PIN وتبديل المستخدم وتغيير الرمز السري', () => {
    let state = cloneSeed();
    const admin = state.users[0];
    const cashier = state.users[1];

    // Wrong or empty PIN must fail
    assert.equal(engineVerifyPinAndLogin(state, admin.id, '').ok, false);
    assert.equal(engineVerifyPinAndLogin(state, admin.id, '9999').ok, false);
    assert.equal(engineVerifyPinAndLogin(state, 'usr-unknown', '1234').ok, false);

    // Log in as cashier with valid PIN -> switches active user and restricts permissions
    const cashierLogin = engineVerifyPinAndLogin(state, cashier.id, cashier.pin);
    assert.equal(cashierLogin.ok, true);
    if (!cashierLogin.ok) return;
    state = cashierLogin.nextState;

    assert.equal(state.settings.cashierName, cashier.name);
    assert.equal(state.settings.canViewProfits, false);
    assert.equal(state.settings.canManageUsers, false);
    assert.equal(state.settings.canManageSettings, false);
    assert.equal(state.users.find((u) => u.id === cashier.id)!.active, true);
    assert.equal(state.users.find((u) => u.id === admin.id)!.active, false);

    // Switch back to admin via PIN -> restores full access
    const adminLogin = engineVerifyPinAndLogin(state, admin.id, admin.pin);
    assert.equal(adminLogin.ok, true);
    if (!adminLogin.ok) return;
    state = adminLogin.nextState;
    assert.equal(state.settings.cashierName, admin.name);
    assert.equal(state.settings.canViewProfits, true);
    assert.equal(state.settings.canManageUsers, true);

    // Self-service PIN change validation & persistence
    assert.equal(engineChangeUserPin(state, admin.id, '0000', '5678').ok, false);
    assert.equal(engineChangeUserPin(state, admin.id, admin.pin, '12').ok, false);
    assert.equal(engineChangeUserPin(state, admin.id, admin.pin, 'abcd').ok, false);

    const changeRes = engineChangeUserPin(state, admin.id, admin.pin, '5678');
    assert.equal(changeRes.ok, true);
    if (!changeRes.ok) return;
    state = changeRes.nextState;

    // Old PIN rejected, new PIN accepted
    assert.equal(engineVerifyPinAndLogin(state, admin.id, admin.pin).ok, false);
    assert.equal(engineVerifyPinAndLogin(state, admin.id, '5678').ok, true);
  });

  /* ============================================================================
   * 18. Clean Slate / Start From Zero + Supabase Zero-Cash Roundtrip
   * ============================================================================ */
  await runTest('18. تنظيف المنظومة والبدء من الصفر (كامل / تصفير الحسابات فقط) ومزامنة 0.00 مع Supabase', () => {
    const seeded = cloneSeed();

    // Option A: Full clean slate (keepCatalog: false)
    const fullClean = engineStartFromZero(seeded, { keepCatalog: false });
    assert.equal(fullClean.products.length, 0);
    assert.equal(fullClean.customers.length, 0);
    assert.equal(fullClean.suppliers.length, 0);
    assert.equal(fullClean.completedInvoices.length, 0);
    assert.equal(fullClean.savedDrafts.length, 0);
    assert.equal(fullClean.returns.length, 0);
    assert.equal(fullClean.purchases.length, 0);
    assert.equal(fullClean.damagedRecords.length, 0);
    assert.equal(fullClean.vouchers.length, 0);
    assert.equal(fullClean.eodClosings.length, 0);
    assert.equal(fullClean.nextInvoiceSeq, 1);
    assert.equal(fullClean.activeInvoice.number, '#000001');
    assert.equal(fullClean.settings.openingCash, 0);
    assert.equal(fullClean.users.length, seeded.users.length);

    const zeroSummary = calculateFinancialSummary(fullClean);
    assert.equal(zeroSummary.grossSales, 0);
    assert.equal(zeroSummary.netSales, 0);
    assert.equal(zeroSummary.totalTax, 0);
    assert.equal(zeroSummary.netCogs, 0);
    assert.equal(zeroSummary.netProfit, 0);
    assert.equal(zeroSummary.cashDrawerBalance, 0);
    assert.equal(zeroSummary.totalReceivables, 0);
    assert.equal(zeroSummary.totalPayables, 0);
    assert.equal(zeroSummary.inventoryValuation, 0);
    assert.equal(zeroSummary.totalExpenses, 0);
    assert.equal(zeroSummary.totalDamagedLoss, 0);

    // Supabase roundtrip must preserve openingCash = 0 (not fallback to 1500)
    const mappedZero = mapStateToSupabaseRows(fullClean, 'clean-store', 'dev-clean');
    const restoredZero = mapSupabaseRowsToState({
      settingsRow: mappedZero.settingsRow,
      usersRows: mappedZero.usersRows,
      productsRows: mappedZero.productsRows,
      customersRows: mappedZero.customersRows,
      suppliersRows: mappedZero.suppliersRows,
      invoicesRows: mappedZero.invoicesRows,
      returnsRows: mappedZero.returnsRows,
      purchasesRows: mappedZero.purchasesRows,
      damagedRows: mappedZero.damagedRows,
      vouchersRows: mappedZero.vouchersRows,
      eodRows: mappedZero.eodRows,
      notificationsRows: mappedZero.notificationsRows,
      syncMetaRow: mappedZero.syncMetaRow,
    });
    assert.equal(restoredZero.settings.openingCash, 0);
    assert.equal(restoredZero.products.length, 0);
    assert.equal(calculateFinancialSummary(restoredZero).cashDrawerBalance, 0);

    // Option B: Keep catalog, reset financial accounts only
    const acctOnlyKeepStock = engineStartFromZero(seeded, {
      keepCatalog: true,
      zeroStockWhenKeepingCatalog: false,
    });
    assert.equal(acctOnlyKeepStock.products.length, seeded.products.length);
    assert.equal(acctOnlyKeepStock.customers.length, seeded.customers.length);
    assert.equal(acctOnlyKeepStock.suppliers.length, seeded.suppliers.length);
    assert.ok(acctOnlyKeepStock.customers.every((c) => c.balance === 0 && c.totalPurchases === 0));
    assert.ok(acctOnlyKeepStock.suppliers.every((s) => s.balance === 0));
    assert.equal(calculateFinancialSummary(acctOnlyKeepStock).cashDrawerBalance, 0);
    assert.equal(calculateFinancialSummary(acctOnlyKeepStock).totalReceivables, 0);
    assert.equal(calculateFinancialSummary(acctOnlyKeepStock).totalPayables, 0);

    // Option B with zeroStockWhenKeepingCatalog: true
    const acctOnlyZeroStock = engineStartFromZero(seeded, {
      keepCatalog: true,
      zeroStockWhenKeepingCatalog: true,
    });
    assert.ok(acctOnlyZeroStock.products.every((p) => p.stock === 0));
    assert.equal(calculateFinancialSummary(acctOnlyZeroStock).inventoryValuation, 0);
  });

  /* ============================================================================
   * 19. Product/Customer Draft Cascade & Full From-Zero End-to-End Cycle
   * ============================================================================ */
  await runTest('19. ترابط المسودات عند تعديل/حذف الأصناف والعملاء ودورة مالية كاملة من الصفر', () => {
    const seeded = cloneSeed();
    const p1 = seeded.products[0];
    const cust1 = seeded.customers[0];

    // Put product & customer in both activeInvoice and savedDrafts
    seeded.activeInvoice = createBlankInvoice(126, 0.15);
    let draftTestState = engineAddProductToInvoice(seeded, p1, 2);
    draftTestState.activeInvoice.customerId = cust1.id;
    draftTestState.activeInvoice.customerName = cust1.name;
    draftTestState.savedDrafts = [
      { ...draftTestState.activeInvoice, id: 'draft-cascade-1', status: 'saved' },
    ];

    // Update product name/cost -> cascades to activeInvoice and savedDrafts
    draftTestState = engineUpdateProduct(draftTestState, p1.id, {
      name: 'اسم محدث',
      costPrice: 77,
    });
    assert.equal(draftTestState.activeInvoice.items[0].name, 'اسم محدث');
    assert.equal(draftTestState.activeInvoice.items[0].costPrice, 77);
    assert.equal(draftTestState.savedDrafts[0].items[0].name, 'اسم محدث');
    assert.equal(draftTestState.savedDrafts[0].items[0].costPrice, 77);

    // Delete customer -> clears from activeInvoice and savedDrafts
    draftTestState = engineDeleteCustomer(draftTestState, cust1.id);
    assert.equal(draftTestState.activeInvoice.customerId, null);
    assert.equal(draftTestState.savedDrafts[0].customerId, null);

    // Delete product -> removes from activeInvoice and savedDrafts
    draftTestState = engineDeleteProduct(draftTestState, p1.id);
    assert.equal(draftTestState.activeInvoice.items.length, 0);
    assert.equal(draftTestState.savedDrafts[0].items.length, 0);

    // Full clean-slate lifecycle from 0.00
    let clean = engineStartFromZero(seeded, { keepCatalog: false });
    clean.settings.openingCash = 1000;
    clean.settings.taxEnabled = false;
    clean.products = [
      {
        id: 'p-clean-1',
        name: 'هاتف اختبار',
        category: 'هواتف',
        sku: 'PH-001',
        barcode: '6281000000018',
        price: 500,
        costPrice: 300,
        stock: 0,
      },
    ];
    clean.suppliers = [{ id: 'sup-clean-1', name: 'مورد رئيسي', phone: '0911111111', balance: 0 }];
    clean.customers = [
      {
        id: 'cust-clean-1',
        name: 'عميل فعلي',
        phone: '0922222222',
        balance: 0,
        totalPurchases: 0,
        createdAt: '2026/12/14',
      },
    ];

    // 1. Purchase 10 units @ 300 = 3000; pay 1000 from cash drawer, 2000 payable
    const pur = engineRecordMultiPurchase(clean, {
      supplierId: 'sup-clean-1',
      supplierName: 'مورد رئيسي',
      items: [{ productId: 'p-clean-1', name: 'هاتف اختبار', quantity: 10, unitCost: 300 }],
      paidAmount: 1000,
      withdrawFromCash: true,
      isPaid: false,
    });
    assert.equal(pur.ok, true);
    if (!pur.ok) return;
    clean = pur.nextState;

    // 2. Partial-paid sale: 4 units @ 500 = 2000; customer pays 1200 cash, 800 on credit
    clean = engineAddProductToInvoice(clean, clean.products[0], 4);
    clean.activeInvoice.customerId = 'cust-clean-1';
    clean.activeInvoice.customerName = 'عميل فعلي';
    clean.activeInvoice.paymentMethod = 'cash';
    clean.activeInvoice.hasCustomPaid = true;
    clean.activeInvoice.paidAmount = 1200;
    const sale = engineCompleteSale(clean);
    assert.equal(sale.ok, true);
    if (!sale.ok) return;
    clean = sale.nextState;

    // 3. Collect 500 from customer via receipt voucher -> customer balance 300
    const rec = engineAddVoucher(clean, 'receipt', 500, 'عميل فعلي', 'سداد جزء', 'cust-clean-1');
    assert.equal(rec.ok, true);
    if (!rec.ok) return;
    clean = rec.nextState;

    // 4. Pay 700 to supplier via payment voucher -> supplier balance 1300
    const pay = engineAddVoucher(clean, 'payment', 700, 'مورد رئيسي', 'دفعة للمورد', undefined, 'sup-clean-1');
    assert.equal(pay.ok, true);
    if (!pay.ok) return;
    clean = pay.nextState;

    // 5. Operating expense 100
    const exp = engineAddVoucher(clean, 'expense', 100, 'كهرباء', 'فاتورة');
    assert.equal(exp.ok, true);
    if (!exp.ok) return;
    clean = exp.nextState;

    // 6. Damaged 1 unit (cost 300) -> stock goes 6 -> 5
    const dmg = engineRecordDamaged(clean, 'p-clean-1', 1, 'كسر شاشة');
    assert.equal(dmg.ok, true);
    if (!dmg.ok) return;
    clean = dmg.nextState;

    const finalSum = calculateFinancialSummary(clean);
    // Cash: 1000 opening - 1000 purchase + 1200 sale + 500 receipt - 700 supplierPay - 100 expense = 900
    assertClose(finalSum.cashDrawerBalance, 900, 'clean lifecycle cashDrawerBalance');
    // Receivables: 800 remaining - 500 receipt = 300
    assertClose(finalSum.totalReceivables, 300, 'clean lifecycle totalReceivables');
    // Payables: 2000 remaining - 700 supplierPay = 1300
    assertClose(finalSum.totalPayables, 1300, 'clean lifecycle totalPayables');
    // Inventory: 5 units * 300 = 1500
    assertClose(finalSum.inventoryValuation, 1500, 'clean lifecycle inventoryValuation');
    // Net Profit: 2000 sales - 1200 cogs - 100 expense - 300 damaged = 400
    assertClose(finalSum.netProfit, 400, 'clean lifecycle netProfit');
  });

  /* ============================================================================
   * 20. Resala Libyan Phone Validation & Error Mapping
   * ============================================================================ */
  await runTest('20. التحقق من أرقام الهاتف الليبية (Resala) وتصنيف الأخطاء عبر type', () => {
    assert.equal(normalizeLibyanPhone('0912345678'), '218912345678');
    assert.equal(normalizeLibyanPhone('092-765-4321'), '218927654321');
    assert.equal(normalizeLibyanPhone('218931112233'), '218931112233');
    assert.equal(normalizeLibyanPhone('00218940001122'), '218940001122');
    assert.equal(normalizeLibyanPhone('0951234567'), null);
    assert.equal(normalizeLibyanPhone('091123'), null);

    const errMsg = mapResalaErrorToArabic({
      status: 400,
      type: 'InsufficientCredit',
      message: 'English fallback text must not be depended upon',
    });
    assert.ok(errMsg.includes('رصيد'));

    const valErr = mapResalaErrorToArabic({
      status: 422,
      type: 'InputValidation',
      message: 'Validation failed',
      errors: { phone: ['رقم الهاتف غير مدعوم'] },
    });
    assert.equal(valErr, 'رقم الهاتف غير مدعوم');
  });

  /* ============================================================================
   * 21. MyPay HMAC-SHA256 Webhook Signature Verification
   * ============================================================================ */
  await runTest('21. التحقق التشفيري من توقيع Webhook لبوابة MyPay (X-MyPay-Signature)', () => {
    const secret = 'test_webhook_secret_key_2026';
    const rawBody = Buffer.from(
      JSON.stringify({ event: 'payment.success', status: 'success', custom: 'TOPUP-1', token: 'tok_1' }),
      'utf8'
    );
    const validSig = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

    assert.equal(verifyMyPayWebhookSignature(rawBody, validSig, secret), true);
    assert.equal(verifyMyPayWebhookSignature(rawBody, 'deadbeef'.repeat(8), secret), false);
    assert.equal(
      verifyMyPayWebhookSignature(Buffer.from('tampered', 'utf8'), validSig, secret),
      false
    );
  });

  /* ============================================================================
   * 22. Storefront Catalog, OTP, Wallet Idempotency & POS Inventory Sync
   * ============================================================================ */
  await runTest('22. تكامل المتجر الإلكتروني والمحفظة وخصم المخزون الفوري في المنظومة', () => {
    const shopDbPath = path.resolve(process.cwd(), 'data', 'shop-db.json');
    const hadExisting = fs.existsSync(shopDbPath);
    const backupContent = hadExisting ? fs.readFileSync(shopDbPath, 'utf-8') : null;
    if (hadExisting) fs.unlinkSync(shopDbPath);

    try {
      const posBridge = { ...cloneSeed(), returns: [] as ReturnRecord[], updatedAt: Date.now() };
      const catalog = buildPublicShopCatalog(posBridge);
      assert.ok(catalog.products.length > 0);
      // Ensure sensitive internal cost fields are stripped from public storefront DTO
      const firstDto = catalog.products[0] as unknown as Record<string, unknown>;
      assert.equal(firstDto.costPrice, undefined);
      assert.equal(firstDto.wholesalePrice, undefined);
      assert.equal(firstDto.minPrice, undefined);

      // OTP challenge + verification
      const phone = '218915556677';
      saveOtpChallenge(phone, '482913', 'pin-test-1');
      assert.equal(verifyOtpChallenge(phone, '000000').ok, false);
      assert.equal(verifyOtpChallenge(phone, '482913').ok, true);

      // Customer upsert + POS customer linking
      const upserted = upsertShopCustomerAndLinkPos(phone, posBridge, {
        fullName: 'زبون اختبار متجر',
        city: 'طرابلس',
        isRegistration: true,
      });
      assert.equal(upserted.ok, true);
      if (!upserted.ok) return;
      assert.ok(posBridge.customers.some((c) => c.phone === '0915556677'));

      // Wallet top-up + idempotent settlement (must not double-credit on repeat)
      const topup = createPendingTopup(upserted.customer, 500, 'moamalat', 'sandbox');
      const settle1 = settleWalletTopupIdempotent({ custom: topup.custom }, 'success', {
        trxRef: 'TRX-1',
      });
      assert.equal(settle1.newlyCredited, true);
      assertClose(settle1.balanceAfter ?? 0, 500, 'wallet balance after first settle');

      const settle2 = settleWalletTopupIdempotent({ custom: topup.custom }, 'success', {
        trxRef: 'TRX-1',
      });
      assert.equal(settle2.newlyCredited, false);
      assertClose(settle2.balanceAfter ?? 0, 500, 'wallet balance idempotent repeat');

      // Place wallet order -> deducts POS stock, creates POS invoice & notification
      const targetProd = posBridge.products[0];
      const stockBefore = targetProd.stock;
      const invoicesBefore = posBridge.completedInvoices.length;

      const orderRes = placeShopOrder(
        upserted.customer.id,
        {
          items: [{ productId: targetProd.id, quantity: 2 }],
          paymentMethod: 'wallet',
          city: 'طرابلس',
          shippingAddress: 'حي الأندلس',
        },
        posBridge
      );
      assert.equal(orderRes.ok, true);
      if (!orderRes.ok) return;

      assert.equal(posBridge.products[0].stock, stockBefore - 2);
      assert.equal(posBridge.completedInvoices.length, invoicesBefore + 1);
      assert.equal(orderRes.order.paymentStatus, 'paid');

      // Cancel order from POS -> restores stock and refunds wallet
      const cancelRes = updateShopOrderStatusByPos(orderRes.order.id, 'cancelled', posBridge);
      assert.equal(cancelRes.ok, true);
      assert.equal(posBridge.products[0].stock, stockBefore);
      if (cancelRes.ok) {
        assert.equal(cancelRes.order.paymentStatus, 'refunded');
      }
      assert.equal(posBridge.returns.length, 1);
    } finally {
      if (hadExisting && backupContent !== null) {
        fs.writeFileSync(shopDbPath, backupContent, 'utf-8');
      } else if (!hadExisting && fs.existsSync(shopDbPath)) {
        fs.unlinkSync(shopDbPath);
      }
    }
  });

  /* ============================================================================
   * 23. Omnichannel Acceptance Scenario + Concurrency + COD + Returns + Security
   * ============================================================================ */
  await runTest('23. سيناريو القبول الكامل: إضافة سماعة بالمنظومة -> نشر بالمتجر -> شراء 2 -> بيع 1 من المحل -> التزامن وCOD والإرجاع', async () => {
    const dataDir = path.resolve(process.cwd(), 'data');
    const posDbPath = path.join(dataDir, 'pos-db.json');
    const shopDbPath = path.join(dataDir, 'shop-db.json');
    const mediaDir = path.join(dataDir, 'shop-media');

    const hadPos = fs.existsSync(posDbPath);
    const posBackup = hadPos ? fs.readFileSync(posDbPath, 'utf-8') : null;
    const hadShop = fs.existsSync(shopDbPath);
    const shopBackup = hadShop ? fs.readFileSync(shopDbPath, 'utf-8') : null;
    const mediaBefore = fs.existsSync(mediaDir) ? new Set(fs.readdirSync(mediaDir)) : new Set<string>();

    if (hadPos) fs.unlinkSync(posDbPath);
    if (hadShop) fs.unlinkSync(shopDbPath);

    const server = http.createServer(createPosExpressApp());
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      const posHeaders = await loginPosForTest(baseUrl, 'usr-1', '1234');

      // 1. Add a new headphone in POS with quantity = 10
      const createdProdRes = await fetch(`${baseUrl}/api/pos/products`, {
        method: 'POST',
        headers: posHeaders,
        body: JSON.stringify({
          id: 'prod-headphone-acc',
          name: 'سماعة أذن لاسلكية اختبارية',
          category: 'إلكترونيات',
          price: 150,
          costPrice: 90,
          stock: 10,
          barcode: '6287776665554',
          sku: 'HP-ACC-10',
        }),
      });
      assert.equal(createdProdRes.status, 201);

      // Must NOT appear in public storefront until explicitly published
      const catBeforeRes = await fetch(`${baseUrl}/api/shop/catalog`);
      assert.equal(catBeforeRes.status, 200);
      const catBefore = (await catBeforeRes.json()) as {
        products: { id: string; stock: number }[];
      };
      assert.equal(
        catBefore.products.some((p) => p.id === 'prod-headphone-acc'),
        false,
        'unlisted POS item must not appear on /shop'
      );

      // 2. Search in Store Management by barcode
      const searchRes = await fetch(
        `${baseUrl}/api/pos/shop-products-search?q=${encodeURIComponent('6287776665554')}`,
        { headers: posHeaders }
      );
      assert.equal(searchRes.status, 200);
      const searchJson = (await searchRes.json()) as {
        products: { id: string; stock: number; price: number; barcode: string }[];
      };
      assert.equal(searchJson.products.length, 1);
      assert.equal(searchJson.products[0].id, 'prod-headphone-acc');
      assert.equal(searchJson.products[0].stock, 10);

      // 3. Upload image via /api/pos/shop-images and publish listing
      const tinyPngBase64 =
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
      const uploadRes = await fetch(`${baseUrl}/api/pos/shop-images`, {
        method: 'POST',
        headers: posHeaders,
        body: JSON.stringify({
          productId: 'prod-headphone-acc',
          filename: 'headphone.png',
          dataUrl: `data:image/png;base64,${tinyPngBase64}`,
        }),
      });
      assert.equal(uploadRes.status, 201);
      const uploadJson = (await uploadRes.json()) as { ok: boolean; url: string };
      assert.equal(uploadJson.ok, true);
      assert.ok(uploadJson.url.length > 0);

      const publishRes = await fetch(`${baseUrl}/api/pos/shop-listings`, {
        method: 'POST',
        headers: posHeaders,
        body: JSON.stringify({
          productId: 'prod-headphone-acc',
          description: 'سماعة أذن لاسلكية بعزل ضوضاء وبطارية تدوم طويلاً',
          images: [uploadJson.url],
          status: 'published',
        }),
      });
      assert.equal(publishRes.status, 201);
      const publishJson = (await publishRes.json()) as {
        ok: boolean;
        listing: { listing: { id: string; status: string } };
      };
      assert.equal(publishJson.ok, true);
      const listingId = publishJson.listing.listing.id;

      // Verify /api/shop/catalog now lists the headphone with marketing description & images
      const catPublishedRes = await fetch(`${baseUrl}/api/shop/catalog`);
      const catPublished = (await catPublishedRes.json()) as {
        products: {
          id: string;
          stock: number;
          price: number;
          description?: string;
          images?: string[];
        }[];
      };
      const publishedItem = catPublished.products.find((p) => p.id === 'prod-headphone-acc');
      assert.ok(publishedItem);
      assert.equal(publishedItem!.stock, 10);
      assert.equal(publishedItem!.price, 150);
      assert.ok(publishedItem!.description?.includes('عزل ضوضاء'));
      assert.equal(publishedItem!.images?.[0], uploadJson.url);

      // 4. Authenticate customer via OTP + top up wallet & buy 2 units on /shop
      const custPhone = '218918881122';
      saveOtpChallenge(custPhone, '654321', 'otp-acc-1');
      const verifyRes = await fetch(`${baseUrl}/api/shop/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'AlamiraShop' },
        body: JSON.stringify({
          phone: custPhone,
          code: '654321',
          fullName: 'أحمد الزبون',
          city: 'طرابلس',
          isRegistration: true,
        }),
      });
      assert.equal(verifyRes.status, 200);
      const verifyJson = (await verifyRes.json()) as {
        ok: boolean;
        sessionToken: string;
        customer: { id: string };
      };
      assert.equal(verifyJson.ok, true);
      const authHeaders = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${verifyJson.sessionToken}`,
        'X-Requested-With': 'AlamiraShop',
      };

      // Credit customer wallet via idempotent settlement helper
      const stateSnap = (await (
        await fetch(`${baseUrl}/api/pos/state`, { headers: posHeaders })
      ).json()) as PersistedState & {
        updatedAt: number;
      };
      const summaryBeforeOrder = calculateFinancialSummary(stateSnap);

      const shopCustRes = upsertShopCustomerAndLinkPos(custPhone, {
        ...stateSnap,
        updatedAt: Date.now(),
      });
      assert.equal(shopCustRes.ok, true);
      if (!shopCustRes.ok) throw new Error('Customer upsert failed');
      const shopCustomer = shopCustRes.customer;
      const topupRec = createPendingTopup(shopCustomer, 2000, 'moamalat', 'sandbox');
      settleWalletTopupIdempotent({ custom: topupRec.custom }, 'success', { trxRef: 'ACC-TRX-1' });

      // Purchase 2 units via /api/shop/orders
      const order2Res = await fetch(`${baseUrl}/api/shop/orders`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          items: [{ productId: 'prod-headphone-acc', quantity: 2 }],
          paymentMethod: 'wallet',
          city: 'طرابلس',
          shippingAddress: 'شارع الاستقلال',
        }),
      });
      assert.equal(order2Res.status, 201);
      const order2Json = (await order2Res.json()) as {
        ok: boolean;
        order: { id: string; grandTotal: number };
      };
      assert.equal(order2Json.ok, true);

      // Verify order in admin list, stock dropped 10 -> 8 in POS and /shop, profit recorded
      const adminOrdersRes = await fetch(`${baseUrl}/api/pos/shop-orders`, { headers: posHeaders });
      const adminOrders = (await adminOrdersRes.json()) as { orders: { id: string }[] };
      assert.ok(adminOrders.orders.some((o) => o.id === order2Json.order.id));

      const catAfter2 = (await (await fetch(`${baseUrl}/api/shop/catalog`)).json()) as {
        products: { id: string; stock: number }[];
      };
      assert.equal(catAfter2.products.find((p) => p.id === 'prod-headphone-acc')!.stock, 8);

      const summaryAfter2 = (await (
        await fetch(`${baseUrl}/api/pos/summary`, { headers: posHeaders })
      ).json()) as {
        netProfit: number;
        grossSales: number;
      };
      assert.ok(summaryAfter2.grossSales > summaryBeforeOrder.grossSales);
      assertClose(
        summaryAfter2.netProfit - summaryBeforeOrder.netProfit,
        120,
        'profit delta from 2 online headphones ((150-90)*2)'
      );

      // 5. Direct POS sale of 1 unit -> stock drops 8 -> 7 in POS & /shop
      let posState = (await (
        await fetch(`${baseUrl}/api/pos/state`, { headers: posHeaders })
      ).json()) as PersistedState;
      const headPos = posState.products.find((p) => p.id === 'prod-headphone-acc')!;
      assert.equal(headPos.stock, 8);
      posState.activeInvoice = createBlankInvoice(posState.nextInvoiceSeq, posState.settings.taxRate);
      posState = engineAddProductToInvoice(posState, headPos, 1);
      const posSale = engineCompleteSale(posState);
      assert.equal(posSale.ok, true);
      if (!posSale.ok) return;
      posState = posSale.nextState;

      const putPosRes = await fetch(`${baseUrl}/api/pos/state`, {
        method: 'PUT',
        headers: posHeaders,
        body: JSON.stringify(posState),
      });
      assert.equal(putPosRes.status, 200);

      const catAfterPosSale = (await (await fetch(`${baseUrl}/api/shop/catalog`)).json()) as {
        products: { id: string; stock: number }[];
      };
      assert.equal(catAfterPosSale.products.find((p) => p.id === 'prod-headphone-acc')!.stock, 7);

      // 6. Concurrent oversell test: two simultaneous orders for 5 units when stock is 7 -> 1 succeeds (stock=2), 1 rejected (409)
      const [concA, concB] = await Promise.all([
        fetch(`${baseUrl}/api/shop/orders`, {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            items: [{ productId: 'prod-headphone-acc', quantity: 5 }],
            paymentMethod: 'wallet',
            city: 'طرابلس',
            shippingAddress: 'تزامن أ',
          }),
        }),
        fetch(`${baseUrl}/api/shop/orders`, {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            items: [{ productId: 'prod-headphone-acc', quantity: 5 }],
            paymentMethod: 'wallet',
            city: 'طرابلس',
            shippingAddress: 'تزامن ب',
          }),
        }),
      ]);
      const statuses = [concA.status, concB.status].sort((a, b) => a - b);
      assert.deepEqual(statuses, [201, 409]);

      const catAfterConc = (await (await fetch(`${baseUrl}/api/shop/catalog`)).json()) as {
        products: { id: string; stock: number }[];
      };
      assert.equal(catAfterConc.products.find((p) => p.id === 'prod-headphone-acc')!.stock, 2);

      // 7. COD order rule: deducting remaining 2 units as COD must NOT mark payment as collected until delivered
      const summaryBeforeCod = (await (
        await fetch(`${baseUrl}/api/pos/summary`, { headers: posHeaders })
      ).json()) as {
        grossSales: number;
      };
      const codRes = await fetch(`${baseUrl}/api/shop/orders`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          items: [{ productId: 'prod-headphone-acc', quantity: 2 }],
          paymentMethod: 'cod',
          city: 'طرابلس',
          shippingAddress: 'الدفع عند الاستلام',
        }),
      });
      assert.equal(codRes.status, 201);
      const codJson = (await codRes.json()) as {
        order: { id: string; paymentStatus: string; grandTotal: number };
      };
      assert.equal(codJson.order.paymentStatus, 'unpaid');

      const summaryAfterCodPlace = (await (
        await fetch(`${baseUrl}/api/pos/summary`, { headers: posHeaders })
      ).json()) as {
        grossSales: number;
      };
      assertClose(
        summaryAfterCodPlace.grossSales,
        summaryBeforeCod.grossSales,
        'unpaid COD order must not count as collected sale before delivery'
      );

      // Deliver COD -> becomes paid & collected
      const codDeliverRes = await fetch(
        `${baseUrl}/api/pos/shop-orders/${codJson.order.id}/status`,
        {
          method: 'PATCH',
          headers: posHeaders,
          body: JSON.stringify({ status: 'delivered' }),
        }
      );
      assert.equal(codDeliverRes.status, 200);
      const summaryAfterCodDeliver = (await (
        await fetch(`${baseUrl}/api/pos/summary`, { headers: posHeaders })
      ).json()) as {
        grossSales: number;
      };
      assertClose(
        summaryAfterCodDeliver.grossSales - summaryBeforeCod.grossSales,
        codJson.order.grandTotal,
        'COD delivered creates collected POS invoice'
      );

      // 8. Cancel invoiced Wallet order -> restores stock (+2), marks invoice returned, records ReturnRecord & refunds wallet
      const cancelWalletRes = await fetch(
        `${baseUrl}/api/pos/shop-orders/${order2Json.order.id}/status`,
        {
          method: 'PATCH',
          headers: posHeaders,
          body: JSON.stringify({ status: 'cancelled' }),
        }
      );
      assert.equal(cancelWalletRes.status, 200);
      const catAfterCancel = (await (await fetch(`${baseUrl}/api/shop/catalog`)).json()) as {
        products: { id: string; stock: number }[];
      };
      assert.equal(catAfterCancel.products.find((p) => p.id === 'prod-headphone-acc')!.stock, 2);

      // 9. Hide, republish, and delete storefront listing without deleting original POS product
      const hideRes = await fetch(`${baseUrl}/api/pos/shop-listings/${listingId}`, {
        method: 'PATCH',
        headers: posHeaders,
        body: JSON.stringify({ status: 'hidden' }),
      });
      assert.equal(hideRes.status, 200);
      const catHidden = (await (await fetch(`${baseUrl}/api/shop/catalog`)).json()) as {
        products: { id: string }[];
      };
      assert.equal(catHidden.products.some((p) => p.id === 'prod-headphone-acc'), false);

      const delListingRes = await fetch(`${baseUrl}/api/pos/shop-listings/${listingId}`, {
        method: 'DELETE',
        headers: posHeaders,
      });
      assert.equal(delListingRes.status, 200);

      const posProductsAfterDel = (await (
        await fetch(`${baseUrl}/api/pos/products`, { headers: posHeaders })
      ).json()) as {
        id: string;
      }[];
      assert.equal(
        posProductsAfterDel.some((p) => p.id === 'prod-headphone-acc'),
        true,
        'POS product must remain untouched after deleting storefront listing'
      );

      // Deleted listing must remain excluded from publish-all so deleted items are never forced back
      const publishAllAfterDel = (await (
        await fetch(`${baseUrl}/api/pos/shop-listings/publish-all`, {
          method: 'POST',
          headers: posHeaders,
          body: JSON.stringify({}),
        })
      ).json()) as {
        ok: boolean;
        listings: { listing: { productId: string } }[];
      };
      assert.equal(publishAllAfterDel.ok, true);
      assert.equal(
        publishAllAfterDel.listings.some((l) => l.listing.productId === 'prod-headphone-acc'),
        false,
        'Deleted storefront product must not be re-published automatically'
      );

      // 10. Ownership check on reconcile endpoints (unauthenticated rejected 401, wrong user rejected 403)
      const unauthRec = await fetch(`${baseUrl}/api/shop/wallet/reconcile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'AlamiraShop' },
        body: JSON.stringify({ custom: topupRec.custom }),
      });
      assert.equal(unauthRec.status, 401);

      saveOtpChallenge('218929990011', '112233', 'otp-other');
      const otherLogin = await fetch(`${baseUrl}/api/shop/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'AlamiraShop' },
        body: JSON.stringify({
          phone: '218929990011',
          code: '112233',
          fullName: 'مستخدم آخر',
          isRegistration: true,
        }),
      });
      const otherJson = (await otherLogin.json()) as { sessionToken: string };
      const crossOwnerRec = await fetch(`${baseUrl}/api/shop/wallet/reconcile`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'AlamiraShop',
          Authorization: `Bearer ${otherJson.sessionToken}`,
        },
        body: JSON.stringify({ custom: topupRec.custom }),
      });
      assert.equal(crossOwnerRec.status, 403);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));

      if (hadPos && posBackup !== null) fs.writeFileSync(posDbPath, posBackup, 'utf-8');
      else if (!hadPos && fs.existsSync(posDbPath)) fs.unlinkSync(posDbPath);

      if (hadShop && shopBackup !== null) fs.writeFileSync(shopDbPath, shopBackup, 'utf-8');
      else if (!hadShop && fs.existsSync(shopDbPath)) fs.unlinkSync(shopDbPath);

      if (fs.existsSync(mediaDir)) {
        for (const f of fs.readdirSync(mediaDir)) {
          if (!mediaBefore.has(f)) {
            fs.unlinkSync(path.join(mediaDir, f));
          }
        }
      }
    }
  });

  /* ============================================================================
   * 24. Storefront Customization Center, Merchandising & Checkout Rules
   * ============================================================================ */
  await runTest('24. لوحة تخصيص المتجر المتقدمة (المظهر، التمييز، الشحن، بوابات الدفع، الإغلاق المؤقت)', async () => {
    const dataDir = path.resolve(process.cwd(), 'data');
    const posDbPath = path.join(dataDir, 'pos-db.json');
    const shopDbPath = path.join(dataDir, 'shop-db.json');

    const hadPos = fs.existsSync(posDbPath);
    const posBackup = hadPos ? fs.readFileSync(posDbPath, 'utf-8') : null;
    const hadShop = fs.existsSync(shopDbPath);
    const shopBackup = hadShop ? fs.readFileSync(shopDbPath, 'utf-8') : null;

    if (hadPos) fs.unlinkSync(posDbPath);
    if (hadShop) fs.unlinkSync(shopDbPath);

    const server = http.createServer(createPosExpressApp());
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      const posHeaders = await loginPosForTest(baseUrl, 'usr-1', '1234');

      // 1. Fetch & update storefront configuration
      const getCfgRes = await fetch(`${baseUrl}/api/pos/shop-config`, { headers: posHeaders });
      assert.equal(getCfgRes.status, 200);

      const putCfgRes = await fetch(`${baseUrl}/api/pos/shop-config`, {
        method: 'PUT',
        headers: posHeaders,
        body: JSON.stringify({
          storeNameOverride: 'متجر الأميرة الذهبي',
          brandBadgeText: 'الأجهزة الفاخرة',
          themePreset: 'obsidian_gold',
          primaryColor: '#14171F',
          deepColor: '#0B0D12',
          deliveryFee: 20,
          freeShippingThreshold: 500,
          enabledCities: ['طرابلس', 'بنغازي'],
          enabledPaymentMethods: ['wallet', 'cod'],
          isStoreOpen: true,
        }),
      });
      assert.equal(putCfgRes.status, 200);
      const putCfgJson = (await putCfgRes.json()) as {
        ok: boolean;
        config: { storeNameOverride: string; deliveryFee: number };
      };
      assert.equal(putCfgJson.ok, true);
      assert.equal(putCfgJson.config.storeNameOverride, 'متجر الأميرة الذهبي');
      assert.equal(putCfgJson.config.deliveryFee, 20);

      // 2. Dynamic PWA manifest reflects customized store name and theme color
      const manifestRes = await fetch(`${baseUrl}/api/shop/manifest.webmanifest`);
      assert.equal(manifestRes.status, 200);
      const manifestJson = (await manifestRes.json()) as {
        name: string;
        short_name: string;
        theme_color: string;
      };
      assert.equal(manifestJson.name, 'متجر الأميرة الذهبي');
      assert.equal(manifestJson.short_name, 'متجر الأميرة ا');
      assert.equal(manifestJson.theme_color, '#14171F');

      // 3. Publish product with merchandising badge, compareAtPrice, featured
      const listRes = await fetch(`${baseUrl}/api/pos/shop-listings`, {
        method: 'POST',
        headers: posHeaders,
        body: JSON.stringify({
          productId: 'prod-1',
          description: 'وصف مخصص للمنتج المميز',
          featured: true,
          badgeText: 'عرض خاص',
          compareAtPrice: 180,
          status: 'published',
        }),
      });
      assert.ok(listRes.status === 200 || listRes.status === 201);

      const catRes = await fetch(`${baseUrl}/api/shop/catalog`);
      const catJson = (await catRes.json()) as {
        store: { storeName: string; storefrontConfig?: { deliveryFee: number } };
        products: {
          id: string;
          featured?: boolean;
          badgeText?: string;
          compareAtPrice?: number;
          price: number;
        }[];
      };
      assert.equal(catJson.store.storeName, 'متجر الأميرة الذهبي');
      assert.equal(catJson.store.storefrontConfig?.deliveryFee, 20);
      const featuredItem = catJson.products.find((p) => p.id === 'prod-1');
      assert.ok(featuredItem);
      assert.equal(featuredItem!.featured, true);
      assert.equal(featuredItem!.badgeText, 'عرض خاص');
      assert.equal(featuredItem!.compareAtPrice, 180);

      // 4. Bulk action: publish drafts & reorder
      const bulkRes = await fetch(`${baseUrl}/api/pos/shop-listings/bulk-action`, {
        method: 'POST',
        headers: posHeaders,
        body: JSON.stringify({ action: 'publish_drafts' }),
      });
      assert.equal(bulkRes.status, 200);

      // 5. Authenticate customer & verify deliveryFee + disabled payment method guard + free shipping
      const custPhone = '218917778899';
      saveOtpChallenge(custPhone, '246810', 'otp-cfg-1');
      const authRes = await fetch(`${baseUrl}/api/shop/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'AlamiraShop' },
        body: JSON.stringify({
          phone: custPhone,
          code: '246810',
          fullName: 'سالم المختار',
          city: 'طرابلس',
          isRegistration: true,
        }),
      });
      const authJson = (await authRes.json()) as {
        sessionToken: string;
        customer: { id: string };
      };
      const authHeaders = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authJson.sessionToken}`,
        'X-Requested-With': 'AlamiraShop',
      };

      // MyPay is disabled in enabledPaymentMethods above -> rejected 422
      const blockedPayRes = await fetch(`${baseUrl}/api/shop/orders`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          items: [{ productId: 'prod-1', quantity: 1 }],
          paymentMethod: 'mypay',
          city: 'طرابلس',
          shippingAddress: 'قرقارش',
        }),
      });
      assert.equal(blockedPayRes.status, 422);

      // COD under 500 threshold (120 subtotal) -> adds 20 LYD deliveryFee
      const codWithFeeRes = await fetch(`${baseUrl}/api/shop/orders`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          items: [{ productId: 'prod-1', quantity: 1 }],
          paymentMethod: 'cod',
          city: 'طرابلس',
          shippingAddress: 'قرقارش',
        }),
      });
      assert.equal(codWithFeeRes.status, 201);
      const codWithFeeJson = (await codWithFeeRes.json()) as {
        order: { subtotal: number; deliveryFee?: number; grandTotal: number };
      };
      assert.equal(codWithFeeJson.order.deliveryFee, 20);
      assert.ok(codWithFeeJson.order.grandTotal >= codWithFeeJson.order.subtotal + 20);

      // Pause store -> rejects new orders with 403
      await fetch(`${baseUrl}/api/pos/shop-config`, {
        method: 'PUT',
        headers: posHeaders,
        body: JSON.stringify({ isStoreOpen: false, maintenanceMessage: 'جرد سنوي' }),
      });
      const pausedOrderRes = await fetch(`${baseUrl}/api/shop/orders`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          items: [{ productId: 'prod-1', quantity: 1 }],
          paymentMethod: 'cod',
          city: 'طرابلس',
          shippingAddress: 'قرقارش',
        }),
      });
      assert.equal(pausedOrderRes.status, 403);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));

      if (hadPos && posBackup !== null) fs.writeFileSync(posDbPath, posBackup, 'utf-8');
      else if (!hadPos && fs.existsSync(posDbPath)) fs.unlinkSync(posDbPath);

      if (hadShop && shopBackup !== null) fs.writeFileSync(shopDbPath, shopBackup, 'utf-8');
      else if (!hadShop && fs.existsSync(shopDbPath)) fs.unlinkSync(shopDbPath);
    }
  });

  /* ============================================================================
   * 25. Security & Production Hardening Regression Checks (Auth, RBAC, OTP, Media, Webhook)
   * ============================================================================ */
  await runTest('25. الاختبارات الأمنية الحرجة: حماية مسارات المنظومة والصلاحيات ومنع إعادة استخدام OTP وحظر SVG والعملات', async () => {
    const dataDir = path.resolve(process.cwd(), 'data');
    const posDbPath = path.join(dataDir, 'pos-db.json');
    const shopDbPath = path.join(dataDir, 'shop-db.json');

    const hadPos = fs.existsSync(posDbPath);
    const posBackup = hadPos ? fs.readFileSync(posDbPath, 'utf-8') : null;
    const hadShop = fs.existsSync(shopDbPath);
    const shopBackup = hadShop ? fs.readFileSync(shopDbPath, 'utf-8') : null;

    if (hadPos) fs.unlinkSync(posDbPath);
    if (hadShop) fs.unlinkSync(shopDbPath);

    const server = http.createServer(createPosExpressApp());
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const baseUrl = `http://127.0.0.1:${port}`;

    const prevWebhookSecret = process.env.MYPAY_WEBHOOK_SECRET;
    process.env.MYPAY_WEBHOOK_SECRET = 'test_webhook_secret_audit';

    try {
      // 1. Unauthenticated /api/pos/* endpoints must fail closed (401)
      const unauthEndpoints: Array<[string, RequestInit?]> = [
        [`${baseUrl}/api/pos/state`],
        [`${baseUrl}/api/pos/summary`],
        [`${baseUrl}/api/pos/products`],
        [`${baseUrl}/api/pos/shop-orders`],
        [`${baseUrl}/api/pos/shop-listings`],
        [
          `${baseUrl}/api/pos/reset`,
          { method: 'POST', headers: { 'X-Requested-With': 'AlamiraPos' } },
        ],
      ];
      for (const [url, init] of unauthEndpoints) {
        const res = await fetch(url, init);
        assert.equal(res.status, 401, `Expected 401 for unauthenticated ${url}`);
      }

      // 2. Public bootstrap must never expose user PINs
      const bootRes = await fetch(`${baseUrl}/api/pos/auth/bootstrap`);
      assert.equal(bootRes.status, 200);
      const bootJson = (await bootRes.json()) as {
        ok: boolean;
        users: { id: string; pin: string }[];
      };
      assert.equal(bootJson.ok, true);
      assert.ok(bootJson.users.length >= 2);
      for (const u of bootJson.users) {
        assert.equal(u.pin, '', 'bootstrap user pin must be stripped');
      }

      // 3. Cashier (usr-2) RBAC boundaries + anti-privilege-escalation
      const cashierHeaders = await loginPosForTest(baseUrl, 'usr-2', '4321');
      assert.equal(
        (await fetch(`${baseUrl}/api/pos/summary`, { headers: cashierHeaders })).status,
        403
      );
      assert.equal(
        (
          await fetch(`${baseUrl}/api/pos/reset`, {
            method: 'POST',
            headers: cashierHeaders,
          })
        ).status,
        403
      );
      assert.equal(
        (
          await fetch(`${baseUrl}/api/pos/products`, {
            method: 'POST',
            headers: cashierHeaders,
            body: JSON.stringify({ name: 'صنف غير مصرح', price: 10 }),
          })
        ).status,
        403
      );
      assert.equal(
        (
          await fetch(`${baseUrl}/api/pos/resala/sent-view`, { headers: cashierHeaders })
        ).status,
        403
      );

      // Cashier must NOT be able to promote themselves via PUT /api/pos/state
      const cashierState = (await (
        await fetch(`${baseUrl}/api/pos/state`, { headers: cashierHeaders })
      ).json()) as PersistedState;
      const escalatedUsers = cashierState.users.map((u) =>
        u.id === 'usr-2' ? { ...u, canManageUsers: true, canManageSettings: true } : u
      );
      const escRes = await fetch(`${baseUrl}/api/pos/state`, {
        method: 'PUT',
        headers: cashierHeaders,
        body: JSON.stringify({ ...cashierState, users: escalatedUsers }),
      });
      assert.equal(escRes.status, 403);

      // 4. Token domain separation: POS token cannot access /api/shop/auth/me, Shop token cannot access /api/pos/state
      const fakeShopToken = createShopSessionToken('usr-1');
      assert.equal(
        (
          await fetch(`${baseUrl}/api/pos/state`, {
            headers: { Authorization: `Bearer ${fakeShopToken}` },
          })
        ).status,
        401
      );
      const fakePosToken = createPosSessionToken('scust-fake');
      assert.equal(
        (
          await fetch(`${baseUrl}/api/shop/auth/me`, {
            headers: { Authorization: `Bearer ${fakePosToken}` },
          })
        ).status,
        401
      );

      // 5. Brute-force PIN lockout returns 429 on 5th failed attempt
      for (let i = 0; i < 4; i++) {
        const failRes = await fetch(`${baseUrl}/api/pos/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'AlamiraPos' },
          body: JSON.stringify({ userId: 'usr-2', pin: '0000' }),
        });
        assert.equal(failRes.status, 401);
      }
      const lockRes = await fetch(`${baseUrl}/api/pos/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'AlamiraPos' },
        body: JSON.stringify({ userId: 'usr-2', pin: '0000' }),
      });
      assert.equal(lockRes.status, 429);

      // 6. OTP server wrong-code must NOT bypass attempt limits via cookie, and signed OTP cookie jti cannot be replayed
      const otpPhone = '218915551234';
      saveOtpChallenge(otpPhone, '987654', 'otp-sec-1');
      const validOtpToken = createSignedOtpChallengeToken(otpPhone, '987654');
      // Even with a valid OTP cookie for a different code/state, wrong code against active challenge fails strictly
      const wrongOtpRes = await fetch(`${baseUrl}/api/shop/auth/verify-otp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'AlamiraShop',
          Cookie: `alamira_shop_otp=${encodeURIComponent(validOtpToken)}`,
        },
        body: JSON.stringify({ phone: otpPhone, code: '111111' }),
      });
      assert.equal(wrongOtpRes.status, 401);
      assert.equal(readShopDb().otpChallenges[otpPhone]?.attempts, 1);

      // Use up stateless cookie jti once when server record is absent -> succeeds, 2nd replay fails 401
      const cookieOnlyPhone = '218915559999';
      const singleUseToken = createSignedOtpChallengeToken(cookieOnlyPhone, '778899');
      const firstCookieLogin = await fetch(`${baseUrl}/api/shop/auth/verify-otp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'AlamiraShop',
          Cookie: `alamira_shop_otp=${encodeURIComponent(singleUseToken)}`,
        },
        body: JSON.stringify({
          phone: cookieOnlyPhone,
          code: '778899',
          fullName: 'زبون اختبار',
          isRegistration: true,
        }),
      });
      assert.equal(firstCookieLogin.status, 200);

      const replayCookieLogin = await fetch(`${baseUrl}/api/shop/auth/verify-otp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'AlamiraShop',
          Cookie: `alamira_shop_otp=${encodeURIComponent(singleUseToken)}`,
        },
        body: JSON.stringify({ phone: cookieOnlyPhone, code: '778899' }),
      });
      assert.equal(replayCookieLogin.status, 401);

      // 7. Block SVG image uploads & SVG data URIs in listings
      const adminHeaders = await loginPosForTest(baseUrl, 'usr-1', '1234');
      const svgPayload = Buffer.from('<svg onload="alert(1)"></svg>', 'utf8').toString('base64');
      const svgUploadRes = await fetch(`${baseUrl}/api/pos/shop-images`, {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({
          filename: 'xss.svg',
          dataUrl: `data:image/svg+xml;base64,${svgPayload}`,
        }),
      });
      assert.equal(svgUploadRes.status, 422);

      const svgListingRes = await fetch(`${baseUrl}/api/pos/shop-listings`, {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({
          productId: 'prod-1',
          images: [`data:image/svg+xml;base64,${svgPayload}`],
          status: 'published',
        }),
      });
      assert.ok(svgListingRes.status === 200 || svgListingRes.status === 201);
      const svgListingJson = (await svgListingRes.json()) as {
        listing: { listing: { images: string[] } };
      };
      assert.equal(svgListingJson.listing.listing.images.length, 0);

      // 8. Webhook currency check rejects non-LYD payloads (422)
      const webhookPayload = JSON.stringify({
        event: 'payment.success',
        status: 'success',
        custom: 'ORD-NONEXISTENT',
        token: 'tok-usd',
        amount: '10.00',
        currency: 'USD',
      });
      const sig = crypto
        .createHmac('sha256', 'test_webhook_secret_audit')
        .update(webhookPayload)
        .digest('hex');
      const webhookRes = await fetch(`${baseUrl}/api/mypay/webhook`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-MyPay-Signature': sig,
        },
        body: webhookPayload,
      });
      assert.equal(webhookRes.status, 422);
    } finally {
      if (prevWebhookSecret === undefined) delete process.env.MYPAY_WEBHOOK_SECRET;
      else process.env.MYPAY_WEBHOOK_SECRET = prevWebhookSecret;

      await new Promise<void>((resolve) => server.close(() => resolve()));

      if (hadPos && posBackup !== null) fs.writeFileSync(posDbPath, posBackup, 'utf-8');
      else if (!hadPos && fs.existsSync(posDbPath)) fs.unlinkSync(posDbPath);

      if (hadShop && shopBackup !== null) fs.writeFileSync(shopDbPath, shopBackup, 'utf-8');
      else if (!hadShop && fs.existsSync(shopDbPath)) fs.unlinkSync(shopDbPath);
    }
  });

  /* ============================================================================
   * 26. Product PATCH Validation & DELETE Orphaned Shop Listing Cleanup
   * ============================================================================ */
  await runTest('26. التحقق الصارم من تعديل الصنف (PATCH) وتنظيف عرض المتجر اليتيم عند الحذف (DELETE)', async () => {
    const posDbPath = path.resolve(process.cwd(), 'data', 'pos-db.json');
    const shopDbPath = path.resolve(process.cwd(), 'data', 'shop-db.json');
    const hadPos = fs.existsSync(posDbPath);
    const hadShop = fs.existsSync(shopDbPath);
    const posBackup = hadPos ? fs.readFileSync(posDbPath, 'utf-8') : null;
    const shopBackup = hadShop ? fs.readFileSync(shopDbPath, 'utf-8') : null;

    const app = createPosExpressApp();
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      const adminHeaders = await loginPosForTest(baseUrl, 'usr-1', '1234');

      // 1. Create a fresh product & publish it to storefront
      const createRes = await fetch(`${baseUrl}/api/pos/products`, {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({
          name: 'منتج تدقيق حذف',
          category: 'إكسسوارات',
          price: 100,
          costPrice: 60,
          stock: 8,
        }),
      });
      assert.equal(createRes.status, 201);
      const created = (await createRes.json()) as { id: string; price: number };

      const listRes = await fetch(`${baseUrl}/api/pos/shop-listings`, {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({ productId: created.id, status: 'published' }),
      });
      assert.ok(listRes.status === 200 || listRes.status === 201);

      // 2. Reject invalid PATCH payloads (negative price, NaN stock, empty name)
      assert.equal(
        (
          await fetch(`${baseUrl}/api/pos/products/${created.id}`, {
            method: 'PATCH',
            headers: adminHeaders,
            body: JSON.stringify({ price: -5 }),
          })
        ).status,
        400
      );
      assert.equal(
        (
          await fetch(`${baseUrl}/api/pos/products/${created.id}`, {
            method: 'PATCH',
            headers: adminHeaders,
            body: JSON.stringify({ stock: 'not-a-number' }),
          })
        ).status,
        400
      );
      assert.equal(
        (
          await fetch(`${baseUrl}/api/pos/products/${created.id}`, {
            method: 'PATCH',
            headers: adminHeaders,
            body: JSON.stringify({ name: '   ' }),
          })
        ).status,
        400
      );

      // 3. Valid PATCH ignores injected unknown field and truncates stock to int
      const patchRes = await fetch(`${baseUrl}/api/pos/products/${created.id}`, {
        method: 'PATCH',
        headers: adminHeaders,
        body: JSON.stringify({ price: 115.5, stock: 12.9, injectedHack: true }),
      });
      assert.equal(patchRes.status, 200);
      const patched = (await patchRes.json()) as Record<string, unknown>;
      assert.equal(patched.price, 115.5);
      assert.equal(patched.stock, 12);
      assert.equal('injectedHack' in patched, false);

      // 4. Delete product -> orphaned listing is automatically cleaned up
      const delRes = await fetch(`${baseUrl}/api/pos/products/${created.id}`, {
        method: 'DELETE',
        headers: adminHeaders,
      });
      assert.equal(delRes.status, 200);

      const adminListings = (await (
        await fetch(`${baseUrl}/api/pos/shop-listings`, { headers: adminHeaders })
      ).json()) as { listings: { listing: { productId: string } }[] };
      assert.equal(
        adminListings.listings.some((l) => l.listing.productId === created.id),
        false
      );
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      if (hadPos && posBackup !== null) fs.writeFileSync(posDbPath, posBackup, 'utf-8');
      else if (!hadPos && fs.existsSync(posDbPath)) fs.unlinkSync(posDbPath);
      if (hadShop && shopBackup !== null) fs.writeFileSync(shopDbPath, shopBackup, 'utf-8');
      else if (!hadShop && fs.existsSync(shopDbPath)) fs.unlinkSync(shopDbPath);
    }
  });

  /* ============================================================================
   * 27. Shop Config Roundtrip, Dynamic Manifest, Maintenance & Payment Guards
   * ============================================================================ */
  await runTest('27. إعدادات تخصيص المتجر والـ Manifest الديناميكي وحظر الصيانة ووسائل الدفع المعطلة', async () => {
    const posDbPath = path.resolve(process.cwd(), 'data', 'pos-db.json');
    const shopDbPath = path.resolve(process.cwd(), 'data', 'shop-db.json');
    const hadPos = fs.existsSync(posDbPath);
    const hadShop = fs.existsSync(shopDbPath);
    const posBackup = hadPos ? fs.readFileSync(posDbPath, 'utf-8') : null;
    const shopBackup = hadShop ? fs.readFileSync(shopDbPath, 'utf-8') : null;

    const app = createPosExpressApp();
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      const adminHeaders = await loginPosForTest(baseUrl, 'usr-1', '1234');
      const saveCfgRes = await fetch(`${baseUrl}/api/pos/shop-config`, {
        method: 'PUT',
        headers: adminHeaders,
        body: JSON.stringify({
          storeNameOverride: 'متجر النخبة التجريبي',
          primaryColor: '#123456',
          deepColor: '#0A1B2C',
          deliveryFee: 20,
          freeShippingThreshold: 500,
          enabledPaymentMethods: ['wallet', 'mypay'],
          isStoreOpen: true,
        }),
      });
      assert.equal(saveCfgRes.status, 200);

      // Verify manifest reflects updated name & colors
      const manifestRes = await fetch(`${baseUrl}/api/shop/manifest.webmanifest`);
      assert.equal(manifestRes.status, 200);
      const manifest = (await manifestRes.json()) as {
        name: string;
        theme_color: string;
        background_color: string;
      };
      assert.equal(manifest.name, 'متجر النخبة التجريبي');
      assert.equal(manifest.theme_color, '#123456');
      assert.equal(manifest.background_color, '#0A1B2C');

      // Verify catalog reflects delivery settings
      const catalog = (await (await fetch(`${baseUrl}/api/shop/catalog`)).json()) as {
        store: {
          storefrontConfig?: {
            deliveryFee: number;
            freeShippingThreshold: number;
            enabledPaymentMethods: string[];
          };
        };
        products: { id: string }[];
      };
      assert.equal(catalog.store.storefrontConfig?.deliveryFee, 20);
      assert.equal(catalog.store.storefrontConfig?.freeShippingThreshold, 500);
      assert.equal(catalog.store.storefrontConfig?.enabledPaymentMethods.includes('cod'), false);

      // Create customer session
      const stateJson = (await (
        await fetch(`${baseUrl}/api/pos/state`, { headers: adminHeaders })
      ).json()) as PersistedState;
      const custRes = upsertShopCustomerAndLinkPos(
        '218911239988',
        { ...stateJson, updatedAt: Date.now() },
        { fullName: 'عميل إعدادات', city: 'طرابلس', isRegistration: true }
      );
      assert.equal(custRes.ok, true);
      if (!custRes.ok) return;
      const cust = custRes.customer;
      const shopHeaders = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'AlamiraShop',
        Authorization: `Bearer ${createShopSessionToken(cust.id)}`,
      };

      // Disabled COD returns 422
      const prodId = catalog.products[0]?.id || 'prod-1';
      const codRes = await fetch(`${baseUrl}/api/shop/orders`, {
        method: 'POST',
        headers: shopHeaders,
        body: JSON.stringify({
          items: [{ productId: prodId, quantity: 1 }],
          paymentMethod: 'cod',
          city: 'طرابلس',
          shippingAddress: 'شارع النصر',
        }),
      });
      assert.equal(codRes.status, 422);

      // Maintenance mode blocks orders with 403
      await fetch(`${baseUrl}/api/pos/shop-config`, {
        method: 'PUT',
        headers: adminHeaders,
        body: JSON.stringify({ isStoreOpen: false, maintenanceMessage: 'صيانة سريعة' }),
      });
      const maintRes = await fetch(`${baseUrl}/api/shop/orders`, {
        method: 'POST',
        headers: shopHeaders,
        body: JSON.stringify({
          items: [{ productId: prodId, quantity: 1 }],
          paymentMethod: 'wallet',
          city: 'طرابلس',
          shippingAddress: 'شارع النصر',
        }),
      });
      assert.equal(maintRes.status, 403);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      if (hadPos && posBackup !== null) fs.writeFileSync(posDbPath, posBackup, 'utf-8');
      else if (!hadPos && fs.existsSync(posDbPath)) fs.unlinkSync(posDbPath);
      if (hadShop && shopBackup !== null) fs.writeFileSync(shopDbPath, shopBackup, 'utf-8');
      else if (!hadShop && fs.existsSync(shopDbPath)) fs.unlinkSync(shopDbPath);
    }
  });

  /* ============================================================================
   * 28. Strict Order Status Transitions (404 / 409) & COD Stock Deduction
   * ============================================================================ */
  await runTest('28. منع انتقالات حالة الطلب غير الصالحة (404/409) وخصم مخزون طلب الدفع عند الاستلام', async () => {
    const posDbPath = path.resolve(process.cwd(), 'data', 'pos-db.json');
    const shopDbPath = path.resolve(process.cwd(), 'data', 'shop-db.json');
    const hadPos = fs.existsSync(posDbPath);
    const hadShop = fs.existsSync(shopDbPath);
    const posBackup = hadPos ? fs.readFileSync(posDbPath, 'utf-8') : null;
    const shopBackup = hadShop ? fs.readFileSync(shopDbPath, 'utf-8') : null;

    const app = createPosExpressApp();
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      const adminHeaders = await loginPosForTest(baseUrl, 'usr-1', '1234');
      // 404 on unknown order
      assert.equal(
        (
          await fetch(`${baseUrl}/api/pos/shop-orders/nonexistent-ord/status`, {
            method: 'PATCH',
            headers: adminHeaders,
            body: JSON.stringify({ status: 'shipped' }),
          })
        ).status,
        404
      );

      // Prepare COD & awaiting_payment orders
      const stateJson = (await (
        await fetch(`${baseUrl}/api/pos/state`, { headers: adminHeaders })
      ).json()) as PersistedState;
      const custRes = upsertShopCustomerAndLinkPos(
        '218921112299',
        { ...stateJson, updatedAt: Date.now() },
        { fullName: 'عميل انتقالات', city: 'مصراتة', isRegistration: true }
      );
      assert.equal(custRes.ok, true);
      if (!custRes.ok) return;
      const cust = custRes.customer;
      const prod = stateJson.products.find((p) => p.stock >= 5)!;
      const shopHeaders = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'AlamiraShop',
        Authorization: `Bearer ${createShopSessionToken(cust.id)}`,
      };

      // Place COD order
      const codOrderRes = await fetch(`${baseUrl}/api/shop/orders`, {
        method: 'POST',
        headers: shopHeaders,
        body: JSON.stringify({
          items: [{ productId: prod.id, quantity: 2 }],
          paymentMethod: 'cod',
          city: 'مصراتة',
          shippingAddress: 'وسط المدينة',
        }),
      });
      assert.equal(codOrderRes.status, 201);
      const codOrder = ((await codOrderRes.json()) as { order: { id: string } }).order;

      // Mark COD as delivered -> succeeds & prevents reverting to pending (409)
      const delivRes = await fetch(`${baseUrl}/api/pos/shop-orders/${codOrder.id}/status`, {
        method: 'PATCH',
        headers: adminHeaders,
        body: JSON.stringify({ status: 'delivered' }),
      });
      assert.equal(delivRes.status, 200);

      const revertRes = await fetch(`${baseUrl}/api/pos/shop-orders/${codOrder.id}/status`, {
        method: 'PATCH',
        headers: adminHeaders,
        body: JSON.stringify({ status: 'pending' }),
      });
      assert.equal(revertRes.status, 409);

      // Cancel delivered order -> refunds/returns; then changing cancelled -> shipped must return 409
      assert.equal(
        (
          await fetch(`${baseUrl}/api/pos/shop-orders/${codOrder.id}/status`, {
            method: 'PATCH',
            headers: adminHeaders,
            body: JSON.stringify({ status: 'cancelled' }),
          })
        ).status,
        200
      );
      assert.equal(
        (
          await fetch(`${baseUrl}/api/pos/shop-orders/${codOrder.id}/status`, {
            method: 'PATCH',
            headers: adminHeaders,
            body: JSON.stringify({ status: 'shipped' }),
          })
        ).status,
        409
      );

      // Inject awaiting_payment order -> trying to deliver before payment returns 409
      const shopDb = readShopDb();
      shopDb.orders.unshift({
        ...shopDb.orders[0],
        id: 'ord-await-test',
        orderNumber: 'SHOP-9999',
        paymentMethod: 'mypay',
        paymentStatus: 'awaiting_payment',
        fulfillmentStatus: 'awaiting_payment',
        stockDeducted: false,
      });
      writeShopDb(shopDb);

      assert.equal(
        (
          await fetch(`${baseUrl}/api/pos/shop-orders/ord-await-test/status`, {
            method: 'PATCH',
            headers: adminHeaders,
            body: JSON.stringify({ status: 'delivered' }),
          })
        ).status,
        409
      );
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      if (hadPos && posBackup !== null) fs.writeFileSync(posDbPath, posBackup, 'utf-8');
      else if (!hadPos && fs.existsSync(posDbPath)) fs.unlinkSync(posDbPath);
      if (hadShop && shopBackup !== null) fs.writeFileSync(shopDbPath, shopBackup, 'utf-8');
      else if (!hadShop && fs.existsSync(shopDbPath)) fs.unlinkSync(shopDbPath);
    }
  });

  /* ============================================================================
   * 29. Publish-All Idempotency & Bulk Price Tier Checkout Math
   * ============================================================================ */
  await runTest('29. مزامنة نشر كل الأصناف (publish-all) ودقة احتساب أسعار الجملة والقطعة الواحدة', async () => {
    const posDbPath = path.resolve(process.cwd(), 'data', 'pos-db.json');
    const shopDbPath = path.resolve(process.cwd(), 'data', 'shop-db.json');
    const hadPos = fs.existsSync(posDbPath);
    const hadShop = fs.existsSync(shopDbPath);
    const posBackup = hadPos ? fs.readFileSync(posDbPath, 'utf-8') : null;
    const shopBackup = hadShop ? fs.readFileSync(shopDbPath, 'utf-8') : null;

    const app = createPosExpressApp();
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      const adminHeaders = await loginPosForTest(baseUrl, 'usr-1', '1234');

      // 1. publish-all is idempotent
      const pub1 = await fetch(`${baseUrl}/api/pos/shop-listings/publish-all`, {
        method: 'POST',
        headers: adminHeaders,
      });
      assert.equal(pub1.status, 200);
      const pub2 = (await (
        await fetch(`${baseUrl}/api/pos/shop-listings/publish-all`, {
          method: 'POST',
          headers: adminHeaders,
        })
      ).json()) as { ok: boolean; createdCount: number };
      assert.equal(pub2.ok, true);
      assert.equal(pub2.createdCount, 0);

      // 2. Single unit charges retail price, qty >= minQty charges tier price
      const seeded = cloneSeed();
      seeded.settings.taxEnabled = false;
      seeded.products = seeded.products.map((p, idx) =>
        idx === 0
          ? { ...p, price: 100, stock: 20, priceTiers: [{ minQty: 5, price: 85 }] }
          : p
      );
      const targetProd = seeded.products[0];
      const seededBridge = { ...seeded, updatedAt: Date.now() };
      const custRes = upsertShopCustomerAndLinkPos(
        '218941234567',
        seededBridge,
        { fullName: 'عميل جملة', city: 'طرابلس', isRegistration: true }
      );
      assert.equal(custRes.ok, true);
      if (!custRes.ok) return;
      const cust = custRes.customer;
      const shopDb = readShopDb();
      const targetCust = shopDb.customers.find((c) => c.id === cust.id)!;
      targetCust.walletBalance = 2000;
      writeShopDb(shopDb);

      const single = placeShopOrder(
        cust.id,
        {
          items: [{ productId: targetProd.id, quantity: 1 }],
          paymentMethod: 'wallet',
          city: 'طرابلس',
          shippingAddress: 'عنوان',
        },
        seededBridge
      );
      assert.equal(single.ok, true);
      if (single.ok) {
        assertClose(single.order.subtotal, 100, 'single unit retail subtotal');
      }

      const bulk = placeShopOrder(
        cust.id,
        {
          items: [{ productId: targetProd.id, quantity: 5 }],
          paymentMethod: 'wallet',
          city: 'طرابلس',
          shippingAddress: 'عنوان',
        },
        seededBridge
      );
      assert.equal(bulk.ok, true);
      if (bulk.ok) {
        assertClose(bulk.order.subtotal, 425, 'bulk tier 5x85 subtotal');
      }
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      if (hadPos && posBackup !== null) fs.writeFileSync(posDbPath, posBackup, 'utf-8');
      else if (!hadPos && fs.existsSync(posDbPath)) fs.unlinkSync(posDbPath);
      if (hadShop && shopBackup !== null) fs.writeFileSync(shopDbPath, shopBackup, 'utf-8');
      else if (!hadShop && fs.existsSync(shopDbPath)) fs.unlinkSync(shopDbPath);
    }
  });

  /* ============================================================================
   * 30. Per-Customer Merge Timestamp Guard (No Stale Wallet Overwrite)
   * ============================================================================ */
  await runTest('30. حماية رصيد محفظة الزبون الأحدث عند دمج البيانات السحابية', () => {
    const shopDbPath = path.resolve(process.cwd(), 'data', 'shop-db.json');
    const hadShop = fs.existsSync(shopDbPath);
    const shopBackup = hadShop ? fs.readFileSync(shopDbPath, 'utf-8') : null;

    try {
      const olderTime = 1_700_000_000_000;
      const newerTime = olderTime + 60_000;
      const dbState = readShopDb();
      dbState.customers = [
        {
          id: 'scust-merge-test',
          phone: '218910000111',
          fullName: 'زبون دمج',
          city: 'طرابلس',
          walletBalance: 100,
          createdAt: olderTime,
          lastLoginAt: olderTime,
        },
      ];
      dbState.walletTransactions = [];
      // Bump DB-wide updatedAt (e.g. from an unrelated listing edit)
      dbState.updatedAt = newerTime + 500_000;
      writeShopDb(dbState);

      const merged = mergeShopDbFromRemote({
        customers: [
          {
            id: 'scust-merge-test',
            phone: '218910000111',
            fullName: 'زبون دمج',
            city: 'طرابلس',
            walletBalance: 350,
            createdAt: olderTime,
            lastLoginAt: olderTime,
          },
        ],
        walletTransactions: [
          {
            id: 'wtx-remote-newer',
            customerId: 'scust-merge-test',
            type: 'topup',
            amount: 250,
            balanceAfter: 350,
            reference: 'TOPUP-TEST',
            note: 'شحن سحابي أحدث',
            createdAt: newerTime,
          },
        ],
      });

      const mergedCust = merged.customers.find((c) => c.id === 'scust-merge-test')!;
      assert.equal(mergedCust.walletBalance, 350);
    } finally {
      if (hadShop && shopBackup !== null) fs.writeFileSync(shopDbPath, shopBackup, 'utf-8');
      else if (!hadShop && fs.existsSync(shopDbPath)) fs.unlinkSync(shopDbPath);
    }
  });

  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.length - passedCount;
  console.log(`\n📊 النتيجة النهائية: ${passedCount}/${results.length} اختبارات ناجحة`);

  if (failedCount > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});
