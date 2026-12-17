import {
  INITIAL_ACTIVE_INVOICE,
  INITIAL_COMPLETED_INVOICES,
  INITIAL_CUSTOMERS,
  INITIAL_DAMAGED,
  INITIAL_EOD_CLOSINGS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PRODUCTS,
  INITIAL_PURCHASES,
  INITIAL_RETURNS,
  INITIAL_SETTINGS,
  INITIAL_SUPPLIERS,
  INITIAL_USERS,
  INITIAL_VOUCHERS,
} from '../data/seedData';
import {
  AccountVoucher,
  AppSection,
  CashierSettings,
  Customer,
  DamagedRecord,
  EodClosingRecord,
  Invoice,
  InvoiceItem,
  InvoiceTotals,
  NotificationItem,
  NotificationPriority,
  NotificationType,
  Product,
  PurchaseItem,
  PurchaseRecord,
  ReturnRecord,
  SmartAlert,
  StoreUser,
  Supplier,
  UserPermissions,
  VoucherType,
} from '../types/pos';
import { generateMissingBarcodeUpdates } from './barcodeGenerator';

export interface PersistedState {
  products: Product[];
  customers: Customer[];
  suppliers: Supplier[];
  activeInvoice: Invoice;
  savedDrafts: Invoice[];
  completedInvoices: Invoice[];
  returns: ReturnRecord[];
  purchases: PurchaseRecord[];
  damagedRecords: DamagedRecord[];
  vouchers: AccountVoucher[];
  eodClosings: EodClosingRecord[];
  users: StoreUser[];
  notifications: NotificationItem[];
  settings: CashierSettings;
  nextInvoiceSeq: number;
}

export interface FinancialSummary {
  grossSales: number;
  totalDiscounts: number;
  totalTax: number;
  totalReturns: number;
  cashRefunds: number;
  netSales: number;
  netSalesExTax: number;
  netCogs: number;
  grossProfit: number;
  totalExpenses: number;
  totalDamagedLoss: number;
  netProfit: number;
  profitMargin: number;
  cashSalesPaid: number;
  bankCardSalesPaid: number;
  totalReceipts: number;
  totalPaymentsOut: number;
  totalWithdrawals: number;
  totalBankWithdrawals: number;
  cashPurchasesPaid: number;
  cashDrawerBalance: number;
  totalReceivables: number;
  totalPayables: number;
  totalPurchasesCost: number;
  inventoryValuation: number;
}

export function round2(value: number): number {
  return Number(value.toFixed(2));
}

export function buildNotification(params: {
  title: string;
  message: string;
  type: NotificationType;
  priority?: NotificationPriority;
  actionSection?: AppSection;
  actionLabel?: string;
}): NotificationItem {
  return {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: params.title,
    message: params.message,
    time: formatCurrentTime(),
    read: false,
    type: params.type,
    priority: params.priority ?? 'info',
    actionSection: params.actionSection,
    actionLabel: params.actionLabel,
    createdAt: Date.now(),
  };
}

function prependNotifications(
  existing: NotificationItem[],
  ...items: NotificationItem[]
): NotificationItem[] {
  return [...items, ...existing].slice(0, 80);
}

export function formatMoney(value: number): string {
  return value.toFixed(2);
}

export function formatCurrentDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}/${m}/${d}`;
}

export function formatCurrentTime(): string {
  const now = new Date();
  let hours = now.getHours();
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const period = hours >= 12 ? 'م' : 'ص';
  hours = hours % 12 || 12;
  return `${String(hours).padStart(2, '0')}:${minutes} ${period}`;
}

export function resolveProductPriceForQty(product: Product, qty: number): number {
  const tiers = product.priceTiers;
  if (!tiers || tiers.length === 0) return product.price;
  const sorted = [...tiers].sort((a, b) => b.minQty - a.minQty);
  const match = sorted.find((t) => qty >= t.minQty && t.minQty > 0);
  return match ? match.price : product.price;
}

export function calculateInvoiceTotals(invoice: Invoice, taxEnabled = true): InvoiceTotals {
  const subtotal = invoice.items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );

  let discountAmount = 0;
  if (invoice.discountType === 'percent') {
    discountAmount = Math.min(subtotal, (subtotal * Math.max(0, invoice.discountValue)) / 100);
  } else {
    discountAmount = Math.min(subtotal, Math.max(0, invoice.discountValue));
  }

  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const effectiveTaxRate = taxEnabled ? invoice.taxRate : 0;
  const taxAmount = round2(taxableAmount * effectiveTaxRate);
  const grandTotal = round2(taxableAmount + taxAmount);

  let paidAmount = grandTotal;
  if (invoice.hasCustomPaid) {
    paidAmount = Math.max(0, Math.min(grandTotal, invoice.paidAmount));
  } else if (invoice.paymentMethod === 'credit') {
    paidAmount = 0;
  }

  const remainingAmount = round2(Math.max(0, grandTotal - paidAmount));

  return {
    subtotal: round2(subtotal),
    discountAmount: round2(discountAmount),
    taxableAmount: round2(taxableAmount),
    taxAmount,
    grandTotal,
    paidAmount: round2(paidAmount),
    remainingAmount,
  };
}

export function getDefaultSeedState(): PersistedState {
  return {
    products: structuredClone(INITIAL_PRODUCTS),
    customers: structuredClone(INITIAL_CUSTOMERS),
    suppliers: structuredClone(INITIAL_SUPPLIERS),
    activeInvoice: structuredClone(INITIAL_ACTIVE_INVOICE),
    savedDrafts: [],
    completedInvoices: structuredClone(INITIAL_COMPLETED_INVOICES),
    returns: structuredClone(INITIAL_RETURNS),
    purchases: structuredClone(INITIAL_PURCHASES),
    damagedRecords: structuredClone(INITIAL_DAMAGED),
    vouchers: structuredClone(INITIAL_VOUCHERS),
    eodClosings: structuredClone(INITIAL_EOD_CLOSINGS),
    users: structuredClone(INITIAL_USERS),
    notifications: structuredClone(INITIAL_NOTIFICATIONS),
    settings: structuredClone(INITIAL_SETTINGS),
    nextInvoiceSeq: 126,
  };
}

export function calculateFinancialSummary(state: PersistedState): FinancialSummary {
  let grossSales = 0;
  let totalDiscounts = 0;
  let grossTax = 0;
  let cogs = 0;
  let cashSalesPaid = 0;
  let bankCardSalesPaid = 0;

  for (const inv of state.completedInvoices) {
    const t = calculateInvoiceTotals(inv, state.settings.taxEnabled);
    grossSales += t.grandTotal;
    totalDiscounts += t.discountAmount;
    grossTax += t.taxAmount;

    for (const item of inv.items) {
      const prod = state.products.find((p) => p.id === item.productId);
      const unitCost = item.costPrice ?? prod?.costPrice ?? item.unitPrice * 0.65;
      cogs += unitCost * item.quantity;
    }

    if (inv.paymentMethod === 'cash') {
      cashSalesPaid += t.paidAmount;
    } else if (inv.paymentMethod === 'bank' || inv.paymentMethod === 'card') {
      bankCardSalesPaid += t.paidAmount;
    } else if (inv.paymentMethod === 'credit') {
      cashSalesPaid += t.paidAmount;
    }
  }

  let totalReturns = 0;
  let returnedTax = 0;
  let returnedCost = 0;
  let cashRefunds = 0;

  for (const ret of state.returns) {
    totalReturns += ret.refundTotal;
    cashRefunds += ret.cashRefunded ?? ret.refundTotal;
    if (ret.taxRefunded !== undefined) {
      returnedTax += ret.taxRefunded;
    } else if (state.settings.taxEnabled && state.settings.taxRate > 0) {
      returnedTax += ret.refundTotal - ret.refundTotal / (1 + state.settings.taxRate);
    }

    for (const ri of ret.items) {
      const prod = state.products.find((p) => p.id === ri.productId);
      const unitCost = ri.costPrice ?? prod?.costPrice ?? ri.unitPrice * 0.65;
      returnedCost += unitCost * ri.quantity;
    }
  }

  const totalTax = Math.max(0, round2(grossTax - returnedTax));
  const netSales = Math.max(0, round2(grossSales - totalReturns));
  const netSalesExTax = Math.max(0, round2(netSales - totalTax));
  const netCogs = Math.max(0, round2(cogs - returnedCost));
  const grossProfit = round2(netSalesExTax - netCogs);

  const totalExpenses = round2(
    state.vouchers.filter((v) => v.type === 'expense').reduce((s, v) => s + v.amount, 0)
  );
  const totalDamagedLoss = round2(
    state.damagedRecords.reduce((s, d) => s + d.totalLoss, 0)
  );
  const totalReceipts = round2(
    state.vouchers.filter((v) => v.type === 'receipt').reduce((s, v) => s + v.amount, 0)
  );
  const totalPaymentsOut = round2(
    state.vouchers.filter((v) => v.type === 'payment').reduce((s, v) => s + v.amount, 0)
  );
  const totalWithdrawals = round2(
    state.vouchers.filter((v) => v.type === 'withdrawal').reduce((s, v) => s + v.amount, 0)
  );
  const totalBankWithdrawals = round2(
    state.vouchers.filter((v) => v.type === 'bank_withdrawal').reduce((s, v) => s + v.amount, 0)
  );

  const netProfit = round2(grossProfit - totalExpenses - totalDamagedLoss);
  const profitMargin = netSalesExTax > 0 ? (netProfit / netSalesExTax) * 100 : 0;

  const cashPurchasesPaid = round2(
    state.purchases
      .filter((p) => p.withdrawFromCash)
      .reduce((s, p) => s + (p.isReturn ? -p.paidAmount : p.paidAmount), 0)
  );

  const cashDrawerBalance = round2(
    state.settings.openingCash +
      cashSalesPaid +
      totalReceipts -
      cashRefunds -
      totalExpenses -
      totalPaymentsOut -
      totalWithdrawals -
      totalBankWithdrawals -
      cashPurchasesPaid
  );

  const totalReceivables = round2(state.customers.reduce((s, c) => s + c.balance, 0));
  const totalPayables = round2(state.suppliers.reduce((s, sup) => s + sup.balance, 0));
  const totalPurchasesCost = round2(
    state.purchases.reduce((s, p) => s + (p.isReturn ? -p.totalCost : p.totalCost), 0)
  );
  const inventoryValuation = round2(
    state.products.reduce((s, p) => s + Math.max(0, p.stock) * p.costPrice, 0)
  );

  return {
    grossSales: round2(grossSales),
    totalDiscounts: round2(totalDiscounts),
    totalTax,
    totalReturns: round2(totalReturns),
    cashRefunds: round2(cashRefunds),
    netSales,
    netSalesExTax,
    netCogs,
    grossProfit,
    totalExpenses,
    totalDamagedLoss,
    netProfit,
    profitMargin,
    cashSalesPaid: round2(cashSalesPaid),
    bankCardSalesPaid: round2(bankCardSalesPaid),
    totalReceipts,
    totalPaymentsOut,
    totalWithdrawals,
    totalBankWithdrawals,
    cashPurchasesPaid,
    cashDrawerBalance,
    totalReceivables,
    totalPayables,
    totalPurchasesCost,
    inventoryValuation,
  };
}

export function createBlankInvoice(seq: number, taxRate: number): Invoice {
  return {
    id: `inv-${seq}-${Date.now()}`,
    number: `#${String(seq).padStart(6, '0')}`,
    date: formatCurrentDate(),
    time: formatCurrentTime(),
    customerId: null,
    customerName: null,
    items: [],
    discountType: 'fixed',
    discountValue: 0,
    taxRate,
    paymentMethod: 'cash',
    paidAmount: 0,
    hasCustomPaid: false,
    status: 'draft',
    createdAt: Date.now(),
  };
}

export function engineAddProductToInvoice(
  state: PersistedState,
  product: Product,
  qtyToAdd: number,
  customUnitPrice?: number
): PersistedState {
  if (qtyToAdd <= 0 || product.id === 'empty') return state;

  const hasCustomPrice =
    typeof customUnitPrice === 'number' && Number.isFinite(customUnitPrice) && customUnitPrice >= 0;
  const resolvedCustomPrice = hasCustomPrice ? round2(customUnitPrice) : undefined;

  const existingIdx = state.activeInvoice.items.findIndex(
    (item) => item.productId === product.id
  );
  const updatedItems = [...state.activeInvoice.items];

  if (existingIdx >= 0) {
    const nextQty = updatedItems[existingIdx].quantity + qtyToAdd;
    const tierPrice = resolveProductPriceForQty(product, nextQty);
    updatedItems[existingIdx] = {
      ...updatedItems[existingIdx],
      quantity: nextQty,
      unitPrice:
        resolvedCustomPrice !== undefined
          ? resolvedCustomPrice
          : product.priceTiers && product.priceTiers.length > 0
          ? tierPrice
          : updatedItems[existingIdx].unitPrice,
    };
  } else {
    updatedItems.push({
      id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      productId: product.id,
      name: product.name,
      category: product.category,
      sku: product.sku,
      unitPrice: resolvedCustomPrice ?? resolveProductPriceForQty(product, qtyToAdd),
      costPrice: product.costPrice,
      quantity: qtyToAdd,
    });
  }

  return {
    ...state,
    activeInvoice: {
      ...state.activeInvoice,
      items: updatedItems,
    },
  };
}

export function engineCompleteSale(
  state: PersistedState
): { ok: true; nextState: PersistedState; finalizedInvoice: Invoice } | { ok: false; error: string } {
  const active = state.activeInvoice;
  if (active.items.length === 0) {
    return { ok: false, error: 'أضف صنفاً واحداً على الأقل لإتمام البيع' };
  }

  const qtyByProduct = new Map<string, number>();
  for (const item of active.items) {
    qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) ?? 0) + item.quantity);
  }

  if (!state.settings.allowNegativeStock) {
    for (const [prodId, reqQty] of qtyByProduct.entries()) {
      const prod = state.products.find((p) => p.id === prodId);
      if (prod && prod.itemType !== 'service' && reqQty > prod.stock) {
        return {
          ok: false,
          error: `الكمية المطلوبة من "${prod.name}" (${reqQty}) تتجاوز المخزون المتاح (${prod.stock})`,
        };
      }
    }
  }

  const currentTotals = calculateInvoiceTotals(active, state.settings.taxEnabled);
  if (
    currentTotals.remainingAmount > 0 &&
    active.paymentMethod !== 'credit' &&
    !active.customerId
  ) {
    return { ok: false, error: 'يرجى اختيار العميل أو سداد كامل المبلغ لإتمام البيع' };
  }
  if (active.paymentMethod === 'credit' && currentTotals.remainingAmount > 0 && !active.customerId) {
    return { ok: false, error: 'يرجى تحديد العميل عند البيع الآجل لتسجيل الذمة' };
  }

  const finalizedInvoice: Invoice = {
    ...active,
    paidAmount: currentTotals.paidAmount,
    hasCustomPaid: true,
    status: 'completed',
    completedAt: Date.now(),
  };

  const updatedProducts = state.products.map((p) => {
    const soldQty = qtyByProduct.get(p.id) ?? 0;
    if (soldQty === 0 || p.itemType === 'service') return p;
    return { ...p, stock: p.stock - soldQty };
  });

  const updatedCustomers = state.customers.map((c) => {
    if (c.id !== finalizedInvoice.customerId) return c;
    return {
      ...c,
      totalPurchases: round2(c.totalPurchases + currentTotals.grandTotal),
      balance: round2(c.balance + currentTotals.remainingAmount),
    };
  });

  const seq = state.nextInvoiceSeq;
  const newBlank = createBlankInvoice(seq, state.settings.taxRate);

  const saleNotif = buildNotification({
    title: `تم اعتماد الفاتورة ${finalizedInvoice.number}`,
    message: `إجمالي ${formatMoney(currentTotals.grandTotal)} د.ل (${
      finalizedInvoice.customerName ?? 'عميل نقدي'
    })`,
    type: 'sale',
    priority: 'success',
    actionSection: 'reports',
    actionLabel: 'عرض الفاتورة',
  });

  const extraAlerts: NotificationItem[] = [];
  for (const [prodId] of qtyByProduct.entries()) {
    const beforeProd = state.products.find((p) => p.id === prodId);
    const afterProd = updatedProducts.find((p) => p.id === prodId);
    if (
      beforeProd &&
      afterProd &&
      afterProd.itemType !== 'service' &&
      afterProd.stock <= 10 &&
      beforeProd.stock > afterProd.stock
    ) {
      extraAlerts.push(
        buildNotification({
          title:
            afterProd.stock <= 0
              ? `نفاد المخزون: ${afterProd.name}`
              : `تنبيه انخفاض المخزون: ${afterProd.name}`,
          message:
            afterProd.stock <= 0
              ? `نفدت الكمية المتاحة تماماً من "${afterProd.name}" بعد إتمام البيع.`
              : `الرصيد المتبقي من "${afterProd.name}" أصبح ${afterProd.stock} قطعة فقط.`,
          type: 'stock',
          priority: afterProd.stock <= 0 ? 'critical' : 'warning',
          actionSection: 'purchases_invoice',
          actionLabel: 'طلب توريد',
        })
      );
    }
  }

  if (currentTotals.remainingAmount > 0 && finalizedInvoice.customerName) {
    extraAlerts.push(
      buildNotification({
        title: `رصيد آجل على ${finalizedInvoice.customerName}`,
        message: `تم ترحيل مبلغ ${formatMoney(currentTotals.remainingAmount)} د.ل من الفاتورة ${
          finalizedInvoice.number
        } إلى حساب العميل.`,
        type: 'debt',
        priority: 'warning',
        actionSection: 'customers',
        actionLabel: 'حساب العميل',
      })
    );
  }

  return {
    ok: true,
    finalizedInvoice,
    nextState: {
      ...state,
      products: updatedProducts,
      customers: updatedCustomers,
      completedInvoices: [finalizedInvoice, ...state.completedInvoices],
      savedDrafts: state.savedDrafts.filter((d) => d.id !== finalizedInvoice.id),
      activeInvoice: newBlank,
      nextInvoiceSeq: seq + 1,
      notifications: prependNotifications(state.notifications, ...extraAlerts, saleNotif),
    },
  };
}

export function engineDeleteCompletedInvoice(
  state: PersistedState,
  invoiceId: string
): PersistedState {
  const target = state.completedInvoices.find((i) => i.id === invoiceId);
  if (!target) return state;

  const matchingReturns = state.returns.filter(
    (r) => r.invoiceId === target.id || r.invoiceNumber === target.number
  );

  const soldQtyMap = new Map<string, number>();
  for (const item of target.items) {
    soldQtyMap.set(item.productId, (soldQtyMap.get(item.productId) ?? 0) + item.quantity);
  }

  const returnedQtyMap = new Map<string, number>();
  for (const ret of matchingReturns) {
    for (const ri of ret.items) {
      returnedQtyMap.set(ri.productId, (returnedQtyMap.get(ri.productId) ?? 0) + ri.quantity);
    }
  }

  const t = calculateInvoiceTotals(target, state.settings.taxEnabled);
  const alreadyReturnedTotal = matchingReturns.reduce((s, r) => s + r.refundTotal, 0);
  const alreadyCreditReduced = matchingReturns.reduce((s, r) => s + (r.creditReduced ?? 0), 0);

  return {
    ...state,
    products: state.products.map((p) => {
      if (p.itemType === 'service') return p;
      const netDelta = (soldQtyMap.get(p.id) ?? 0) - (returnedQtyMap.get(p.id) ?? 0);
      return netDelta !== 0 ? { ...p, stock: Math.max(0, p.stock + netDelta) } : p;
    }),
    customers: target.customerId
      ? state.customers.map((c) =>
          c.id === target.customerId
            ? {
                ...c,
                totalPurchases: Math.max(
                  0,
                  round2(c.totalPurchases - (t.grandTotal - alreadyReturnedTotal))
                ),
                balance: Math.max(
                  0,
                  round2(c.balance - Math.max(0, t.remainingAmount - alreadyCreditReduced))
                ),
              }
            : c
        )
      : state.customers,
    completedInvoices: state.completedInvoices.filter((i) => i.id !== invoiceId),
    returns: state.returns.filter(
      (r) => r.invoiceId !== target.id && r.invoiceNumber !== target.number
    ),
  };
}

export function engineProcessReturn(
  state: PersistedState,
  invoiceId: string,
  returnItems: { productId: string; name: string; quantity: number; unitPrice: number }[],
  reason: string
): { ok: true; nextState: PersistedState; record: ReturnRecord } | { ok: false; error: string } {
  if (!state.settings.allowReturns) {
    return { ok: false, error: 'معالجة المرتجعات غير مسموحة بصلاحيات المستخدم الحالي' };
  }

  const targetInvoice = state.completedInvoices.find((i) => i.id === invoiceId);
  if (!targetInvoice) {
    return { ok: false, error: 'لم يتم العثور على الفاتورة المطلوبة' };
  }
  if (targetInvoice.status === 'returned') {
    return { ok: false, error: 'تم تسجيل مرتجع لهذه الفاتورة مسبقاً' };
  }

  const clampedItems = returnItems
    .map((ri) => {
      const orig = targetInvoice.items.find((it) => it.productId === ri.productId);
      const maxQty = orig ? orig.quantity : 0;
      return {
        ...ri,
        quantity: Math.max(0, Math.min(maxQty, ri.quantity)),
      };
    })
    .filter((i) => i.quantity > 0);

  if (clampedItems.length === 0) {
    return { ok: false, error: 'حدد كمية واحدة على الأقل للإرجاع' };
  }

  const invTotals = calculateInvoiceTotals(targetInvoice, state.settings.taxEnabled);
  const discountRatio =
    invTotals.subtotal > 0 ? invTotals.discountAmount / invTotals.subtotal : 0;

  const rawRefundSubtotal = clampedItems.reduce(
    (sum, item) => sum + item.quantity * item.unitPrice,
    0
  );
  const netRefundExTax = round2(rawRefundSubtotal * (1 - discountRatio));
  const effectiveTaxRate = state.settings.taxEnabled ? targetInvoice.taxRate : 0;
  const taxRefunded = round2(netRefundExTax * effectiveTaxRate);
  const refundTotal = round2(netRefundExTax + taxRefunded);

  const customer = targetInvoice.customerId
    ? state.customers.find((c) => c.id === targetInvoice.customerId)
    : undefined;
  const creditReduced =
    customer && invTotals.remainingAmount > 0
      ? round2(Math.min(refundTotal, invTotals.remainingAmount, customer.balance))
      : 0;
  const cashRefunded = round2(Math.max(0, refundTotal - creditReduced));

  const record: ReturnRecord = {
    id: `ret-${Date.now()}`,
    invoiceId: targetInvoice.id,
    invoiceNumber: targetInvoice.number,
    customerId: targetInvoice.customerId,
    date: formatCurrentDate(),
    time: formatCurrentTime(),
    items: clampedItems.map((vi) => ({
      ...vi,
      costPrice:
        targetInvoice.items.find((it) => it.productId === vi.productId)?.costPrice ??
        state.products.find((p) => p.id === vi.productId)?.costPrice,
    })),
    refundTotal,
    taxRefunded,
    cashRefunded,
    creditReduced,
    reason: reason.trim() || 'مرتجع مبيعات',
  };

  const returnedMap = new Map<string, number>();
  for (const ri of clampedItems) {
    returnedMap.set(ri.productId, (returnedMap.get(ri.productId) ?? 0) + ri.quantity);
  }

  return {
    ok: true,
    record,
    nextState: {
      ...state,
      products: state.products.map((p) => {
        if (p.itemType === 'service') return p;
        const retQty = returnedMap.get(p.id) ?? 0;
        return retQty > 0 ? { ...p, stock: p.stock + retQty } : p;
      }),
      customers: targetInvoice.customerId
        ? state.customers.map((c) =>
            c.id === targetInvoice.customerId
              ? {
                  ...c,
                  totalPurchases: Math.max(0, round2(c.totalPurchases - refundTotal)),
                  balance: Math.max(0, round2(c.balance - creditReduced)),
                }
              : c
          )
        : state.customers,
      completedInvoices: state.completedInvoices.map((inv) =>
        inv.id === invoiceId ? { ...inv, status: 'returned' as const } : inv
      ),
      returns: [record, ...state.returns],
      notifications: prependNotifications(
        state.notifications,
        buildNotification({
          title: `مرتجع مبيعات للفاتورة ${targetInvoice.number}`,
          message: `تم إرجاع ${clampedItems.length} أصناف بقيمة ${formatMoney(refundTotal)} د.ل (${record.reason}).`,
          type: 'sale',
          priority: 'warning',
          actionSection: 'reports',
          actionLabel: 'التقارير',
        })
      ),
    },
  };
}

export interface MultiPurchasePayload {
  supplierId?: string;
  supplierName: string;
  supplierRef?: string;
  date?: string;
  items: PurchaseItem[];
  paidAmount: number;
  withdrawFromCash: boolean;
  isPaid: boolean;
  isReturn?: boolean;
  notes?: string;
  updateRetailMargin?: boolean;
}

export function engineRecordMultiPurchase(
  state: PersistedState,
  payload: MultiPurchasePayload
): { ok: true; nextState: PersistedState; purchase: PurchaseRecord } | { ok: false; error: string } {
  const validItems = payload.items.filter((i) => i.quantity > 0 && i.unitCost >= 0);
  if (validItems.length === 0) {
    return { ok: false, error: 'أدرج صنفاً واحداً على الأقل في فاتورة المشتريات' };
  }

  const totalCost = round2(
    validItems.reduce((s, item) => s + item.quantity * item.unitCost, 0)
  );
  const effectivePaid = payload.isPaid
    ? totalCost
    : Math.min(totalCost, Math.max(0, payload.paidAmount));
  const balanceDelta = round2(totalCost - effectivePaid);
  const nextOrderNum =
    state.purchases.reduce((max, p) => Math.max(max, p.orderNumber ?? 0), 5) + 1;

  const purchase: PurchaseRecord = {
    id: `pur-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    number: `${payload.isReturn ? 'PR' : 'PO'}-${String(state.purchases.length + 42).padStart(
      4,
      '0'
    )}`,
    orderNumber: nextOrderNum,
    supplierId: payload.supplierId,
    supplierName: payload.supplierName.trim() || 'مورد عام',
    supplierRef: payload.supplierRef?.trim() || '',
    date: payload.date?.trim() || formatCurrentDate(),
    time: formatCurrentTime(),
    items: validItems,
    totalCost,
    paidAmount: round2(effectivePaid),
    withdrawFromCash: payload.withdrawFromCash,
    isPaid: payload.isPaid,
    isReturn: Boolean(payload.isReturn),
    notes: payload.notes?.trim() || '',
  };

  const itemAgg = new Map<string, { qty: number; lastCost: number }>();
  for (const it of validItems) {
    const cur = itemAgg.get(it.productId) ?? { qty: 0, lastCost: it.unitCost };
    itemAgg.set(it.productId, { qty: cur.qty + it.quantity, lastCost: it.unitCost });
  }

  return {
    ok: true,
    purchase,
    nextState: {
      ...state,
      products: state.products.map((p) => {
        const entry = itemAgg.get(p.id);
        if (!entry) return p;
        if (payload.isReturn) {
          return { ...p, stock: Math.max(0, p.stock - entry.qty) };
        }
        const prevStock = Math.max(0, p.stock);
        const newStock = prevStock + entry.qty;
        const prevAvg = p.avgCost ?? p.costPrice;
        const nextAvg =
          newStock > 0
            ? round2((prevStock * prevAvg + entry.qty * entry.lastCost) / newStock)
            : entry.lastCost;
        const marginRatio = p.costPrice > 0 ? p.price / p.costPrice : 1.35;
        return {
          ...p,
          stock: newStock,
          costPrice: entry.lastCost,
          lastCost: entry.lastCost,
          avgCost: nextAvg,
          price: payload.updateRetailMargin ? round2(entry.lastCost * marginRatio) : p.price,
        };
      }),
      suppliers: state.suppliers.map((s) => {
        const matches =
          (payload.supplierId && s.id === payload.supplierId) ||
          s.name === purchase.supplierName;
        if (!matches) return s;
        const nextBal = payload.isReturn
          ? Math.max(0, s.balance - balanceDelta)
          : s.balance + balanceDelta;
        return { ...s, balance: round2(nextBal) };
      }),
      purchases: [purchase, ...state.purchases],
      notifications: prependNotifications(
        state.notifications,
        buildNotification({
          title: payload.isReturn
            ? `اعتماد مرتجع مشتريات ${purchase.number}`
            : `اعتماد فاتورة مشتريات ${purchase.number}`,
          message: `المورد: ${purchase.supplierName} · الإجمالي ${formatMoney(totalCost)} د.ل`,
          type: 'finance',
          priority: 'info',
          actionSection: 'purchases_invoice',
          actionLabel: 'المشتريات',
        })
      ),
    },
  };
}

export function engineUpdatePurchase(
  state: PersistedState,
  purchaseId: string,
  payload: Omit<MultiPurchasePayload, 'isReturn' | 'updateRetailMargin'>
): { ok: true; nextState: PersistedState } | { ok: false; error: string } {
  const validItems = payload.items.filter((i) => i.quantity > 0 && i.unitCost >= 0);
  if (validItems.length === 0) {
    return { ok: false, error: 'أدرج صنفاً واحداً على الأقل في الفاتورة' };
  }

  const old = state.purchases.find((p) => p.id === purchaseId);
  if (!old) return { ok: false, error: 'الفاتورة غير موجودة' };

  const oldQtyMap = new Map<string, number>();
  for (const it of old.items) {
    oldQtyMap.set(it.productId, (oldQtyMap.get(it.productId) ?? 0) + it.quantity);
  }
  const newQtyMap = new Map<string, { qty: number; cost: number }>();
  for (const it of validItems) {
    const cur = newQtyMap.get(it.productId) ?? { qty: 0, cost: it.unitCost };
    newQtyMap.set(it.productId, { qty: cur.qty + it.quantity, cost: it.unitCost });
  }

  const totalCost = round2(
    validItems.reduce((s, item) => s + item.quantity * item.unitCost, 0)
  );
  const effectivePaid = payload.isPaid
    ? totalCost
    : Math.min(totalCost, Math.max(0, payload.paidAmount));
  const oldRem = round2(old.totalCost - old.paidAmount);
  const newRem = round2(totalCost - effectivePaid);

  const updated: PurchaseRecord = {
    ...old,
    supplierId: payload.supplierId,
    supplierName: payload.supplierName.trim() || old.supplierName,
    supplierRef: payload.supplierRef?.trim() || '',
    date: payload.date?.trim() || old.date,
    items: validItems,
    totalCost,
    paidAmount: round2(effectivePaid),
    withdrawFromCash: payload.withdrawFromCash,
    isPaid: payload.isPaid,
    notes: payload.notes?.trim() || '',
  };

  return {
    ok: true,
    nextState: {
      ...state,
      products: state.products.map((p) => {
        const oldQ = oldQtyMap.get(p.id) ?? 0;
        const newEntry = newQtyMap.get(p.id);
        const newQ = newEntry?.qty ?? 0;
        const sign = old.isReturn ? -1 : 1;
        const adjustedStock = Math.max(0, p.stock - sign * oldQ + sign * newQ);
        return newEntry && !old.isReturn
          ? { ...p, stock: adjustedStock, costPrice: newEntry.cost, lastCost: newEntry.cost }
          : { ...p, stock: adjustedStock };
      }),
      suppliers: state.suppliers.map((s) => {
        const sign = old.isReturn ? -1 : 1;
        const wasSupplier =
          (old.supplierId && s.id === old.supplierId) || s.name === old.supplierName;
        const isSupplier =
          (updated.supplierId && s.id === updated.supplierId) || s.name === updated.supplierName;
        let bal = s.balance;
        if (wasSupplier) bal -= sign * oldRem;
        if (isSupplier) bal += sign * newRem;
        return { ...s, balance: Math.max(0, round2(bal)) };
      }),
      purchases: state.purchases.map((p) => (p.id === purchaseId ? updated : p)),
    },
  };
}

export function engineDeletePurchase(
  state: PersistedState,
  purchaseId: string
): PersistedState {
  const target = state.purchases.find((p) => p.id === purchaseId);
  if (!target) return state;

  const decMap = new Map<string, number>();
  for (const item of target.items) {
    decMap.set(item.productId, (decMap.get(item.productId) ?? 0) + item.quantity);
  }
  const rem = Math.max(0, round2(target.totalCost - target.paidAmount));

  return {
    ...state,
    products: state.products.map((p) => {
      const qty = decMap.get(p.id) ?? 0;
      if (qty === 0) return p;
      return {
        ...p,
        stock: target.isReturn ? p.stock + qty : Math.max(0, p.stock - qty),
      };
    }),
    suppliers: state.suppliers.map((s) => {
      const matches =
        (target.supplierId && s.id === target.supplierId) || s.name === target.supplierName;
      if (!matches) return s;
      return {
        ...s,
        balance: target.isReturn
          ? round2(s.balance + rem)
          : Math.max(0, round2(s.balance - rem)),
      };
    }),
    purchases: state.purchases.filter((p) => p.id !== purchaseId),
  };
}

export function engineRecordDamaged(
  state: PersistedState,
  productId: string,
  quantity: number,
  reason: string
): { ok: true; nextState: PersistedState; record: DamagedRecord } | { ok: false; error: string } {
  if (quantity <= 0) return { ok: false, error: 'أدخل كمية تالفة صحيحة' };
  const product = state.products.find((p) => p.id === productId);
  if (!product) return { ok: false, error: 'الصنف غير موجود' };
  if (product.stock <= 0) {
    return { ok: false, error: 'لا يوجد رصيد متاح لتسجيل تالف لهذا الصنف' };
  }

  const actualQty = Math.min(quantity, product.stock);
  const totalLoss = round2(actualQty * product.costPrice);
  const record: DamagedRecord = {
    id: `dmg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    number: `DMG-${String(state.damagedRecords.length + 5).padStart(4, '0')}`,
    date: formatCurrentDate(),
    time: formatCurrentTime(),
    productId,
    productName: product.name,
    quantity: actualQty,
    unitCost: product.costPrice,
    totalLoss,
    reason: reason.trim() || 'تالف مخزني',
  };

  return {
    ok: true,
    record,
    nextState: {
      ...state,
      products: state.products.map((p) =>
        p.id === productId ? { ...p, stock: Math.max(0, p.stock - actualQty) } : p
      ),
      damagedRecords: [record, ...state.damagedRecords],
      notifications: prependNotifications(
        state.notifications,
        buildNotification({
          title: `تسجيل تالف مخزني ${record.number}`,
          message: `${record.productName} (×${record.quantity}) · خسارة ${formatMoney(
            record.totalLoss
          )} د.ل`,
          type: 'stock',
          priority: 'warning',
          actionSection: 'inventory_damaged',
          actionLabel: 'سجل التالف',
        })
      ),
    },
  };
}

export function engineDeleteDamaged(
  state: PersistedState,
  damagedId: string
): PersistedState {
  const target = state.damagedRecords.find((d) => d.id === damagedId);
  if (!target) return state;
  return {
    ...state,
    products: state.products.map((p) =>
      p.id === target.productId ? { ...p, stock: p.stock + target.quantity } : p
    ),
    damagedRecords: state.damagedRecords.filter((d) => d.id !== damagedId),
  };
}

export function engineAddVoucher(
  state: PersistedState,
  type: VoucherType,
  amount: number,
  partyName: string,
  note: string,
  customerId?: string,
  supplierId?: string
): { ok: true; nextState: PersistedState; voucher: AccountVoucher } | { ok: false; error: string } {
  if (amount <= 0) return { ok: false, error: 'أدخل مبلغاً أكبر من صفر' };

  const prefixes: Record<VoucherType, string> = {
    payment: 'PAY',
    receipt: 'RCV',
    expense: 'EXP',
    withdrawal: 'WDR',
    bank_withdrawal: 'BNK',
  };

  const voucher: AccountVoucher = {
    id: `vch-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    number: `${prefixes[type]}-${String(state.vouchers.length + 19).padStart(4, '0')}`,
    type,
    amount: round2(amount),
    partyName: partyName.trim() || 'حساب عام',
    customerId,
    supplierId,
    note: note.trim(),
    date: formatCurrentDate(),
    time: formatCurrentTime(),
    createdAt: Date.now(),
  };

  return {
    ok: true,
    voucher,
    nextState: {
      ...state,
      vouchers: [voucher, ...state.vouchers],
      customers:
        type === 'receipt' && customerId
          ? state.customers.map((c) =>
              c.id === customerId
                ? { ...c, balance: round2(Math.max(0, c.balance - voucher.amount)) }
                : c
            )
          : state.customers,
      suppliers:
        type === 'payment' && supplierId
          ? state.suppliers.map((s) =>
              s.id === supplierId
                ? { ...s, balance: round2(Math.max(0, s.balance - voucher.amount)) }
                : s
            )
          : state.suppliers,
      notifications: prependNotifications(
        state.notifications,
        buildNotification({
          title: `سند مالي جديد (${voucher.number})`,
          message: `${voucher.partyName} بمبلغ ${formatMoney(voucher.amount)} د.ل`,
          type: 'finance',
          priority: type === 'receipt' ? 'success' : 'info',
          actionSection: 'accounts_statement',
          actionLabel: 'كشف الحساب',
        })
      ),
    },
  };
}

export function engineUpdateVoucher(
  state: PersistedState,
  voucherId: string,
  patch: Partial<AccountVoucher>
): PersistedState {
  const old = state.vouchers.find((v) => v.id === voucherId);
  if (!old) return state;

  const nextAmount =
    patch.amount !== undefined ? round2(Math.max(0.01, patch.amount)) : old.amount;
  const delta = round2(nextAmount - old.amount);

  return {
    ...state,
    vouchers: state.vouchers.map((v) =>
      v.id === voucherId ? { ...v, ...patch, amount: nextAmount } : v
    ),
    customers:
      old.type === 'receipt' && old.customerId && delta !== 0
        ? state.customers.map((c) =>
            c.id === old.customerId
              ? { ...c, balance: round2(Math.max(0, c.balance - delta)) }
              : c
          )
        : state.customers,
    suppliers:
      old.type === 'payment' && old.supplierId && delta !== 0
        ? state.suppliers.map((s) =>
            s.id === old.supplierId
              ? { ...s, balance: round2(Math.max(0, s.balance - delta)) }
              : s
          )
        : state.suppliers,
  };
}

export function engineDeleteVoucher(
  state: PersistedState,
  voucherId: string
): PersistedState {
  const target = state.vouchers.find((v) => v.id === voucherId);
  if (!target) return state;

  return {
    ...state,
    customers:
      target.type === 'receipt' && target.customerId
        ? state.customers.map((c) =>
            c.id === target.customerId
              ? { ...c, balance: round2(c.balance + target.amount) }
              : c
          )
        : state.customers,
    suppliers:
      target.type === 'payment' && target.supplierId
        ? state.suppliers.map((s) =>
            s.id === target.supplierId
              ? { ...s, balance: round2(s.balance + target.amount) }
              : s
          )
        : state.suppliers,
    vouchers: state.vouchers.filter((v) => v.id !== voucherId),
  };
}

export function engineApplyStocktaking(
  state: PersistedState,
  counts: Record<string, number>
): { nextState: PersistedState; changedCount: number } {
  let changedCount = 0;
  const products = state.products.map((p) => {
    if (counts[p.id] === undefined) return p;
    const nextStock = Math.max(0, counts[p.id]);
    if (nextStock !== p.stock) changedCount += 1;
    return { ...p, stock: nextStock };
  });
  return {
    nextState: { ...state, products },
    changedCount,
  };
}

export function engineCloseEndOfDay(
  state: PersistedState,
  actualCash: number,
  notes: string
): { nextState: PersistedState; record: EodClosingRecord } {
  const summary = calculateFinancialSummary(state);
  const expectedCash = round2(summary.cashDrawerBalance);
  const variance = round2(actualCash - expectedCash);

  const record: EodClosingRecord = {
    id: `eod-${Date.now()}`,
    number: `EOD-${String(state.eodClosings.length + 1).padStart(4, '0')}`,
    date: formatCurrentDate(),
    time: formatCurrentTime(),
    cashierName: state.settings.cashierName,
    expectedCash,
    actualCash: round2(actualCash),
    variance,
    netSales: round2(summary.netSales),
    netProfit: round2(summary.netProfit),
    notes: notes.trim() || 'إقفال وردية نهاية اليوم',
    createdAt: Date.now(),
  };

  return {
    record,
    nextState: {
      ...state,
      eodClosings: [record, ...state.eodClosings],
      notifications: prependNotifications(
        state.notifications,
        buildNotification({
          title: `تم إقفال اليومية ${record.number}`,
          message: `النقدية الفعلية ${formatMoney(actualCash)} د.ل (الفارق: ${formatMoney(
            variance
          )} د.ل)`,
          type: 'system',
          priority: Math.abs(variance) > 0.01 ? 'warning' : 'success',
          actionSection: 'accounts_eod',
          actionLabel: 'إقفال اليوم',
        })
      ),
    },
  };
}

export function engineDeleteEodClosing(state: PersistedState, eodId: string): PersistedState {
  return {
    ...state,
    eodClosings: state.eodClosings.filter((e) => e.id !== eodId),
  };
}

export type BulkPriceMode = 'increase_pct' | 'decrease_pct' | 'markup_from_cost';

export function engineBulkAdjustPrices(
  state: PersistedState,
  payload: { category: string; mode: BulkPriceMode; percent: number }
): { ok: true; nextState: PersistedState; updatedCount: number } | { ok: false; error: string } {
  const pct = Number(payload.percent);
  if (!Number.isFinite(pct) || pct <= 0 || pct > 500) {
    return { ok: false, error: 'يرجى إدخال نسبة صحيحة بين 1% و 500%' };
  }

  let updatedCount = 0;
  const products = state.products.map((p) => {
    if (payload.category !== 'الكل' && p.category !== payload.category) return p;

    let nextPrice = p.price;
    if (payload.mode === 'increase_pct') {
      nextPrice = round2(p.price * (1 + pct / 100));
    } else if (payload.mode === 'decrease_pct') {
      nextPrice = round2(Math.max(0, p.price * (1 - pct / 100)));
      if (p.minPrice && p.minPrice > 0) {
        nextPrice = Math.max(p.minPrice, nextPrice);
      }
    } else if (payload.mode === 'markup_from_cost') {
      const baseCost = p.costPrice > 0 ? p.costPrice : p.price * 0.65;
      nextPrice = round2(baseCost * (1 + pct / 100));
    }

    if (nextPrice !== p.price) updatedCount += 1;
    return { ...p, price: nextPrice };
  });

  return {
    ok: true,
    updatedCount,
    nextState: {
      ...state,
      products,
      notifications:
        updatedCount > 0
          ? prependNotifications(
              state.notifications,
              buildNotification({
                title: `تحديث جماعي لأسعار ${payload.category}`,
                message: `تم تعديل أسعار ${updatedCount} صنف بنسبة ${pct}%.`,
                type: 'system',
                priority: 'info',
                actionSection: 'inventory_prices',
                actionLabel: 'الأسعار',
              })
            )
          : state.notifications,
    },
  };
}

export function engineImportBackup(
  rawJson: string
): { ok: true; nextState: PersistedState } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawJson) as Partial<PersistedState>;
    if (!parsed || !Array.isArray(parsed.products) || !parsed.activeInvoice) {
      return { ok: false, error: 'ملف النسخة الاحتياطية غير صالح أو ينقصه حقول أساسية' };
    }
    const base = getDefaultSeedState();
    const mergedUsers = Array.isArray(parsed.users)
      ? parsed.users.map((u) => normalizeUserPermissions(u))
      : base.users;
    const activeU = mergedUsers.find((u) => u.active) ?? mergedUsers[0];
    const preSettings: CashierSettings = {
      ...base.settings,
      ...(parsed.settings ?? {}),
      storeName: parsed.settings?.storeName ?? base.settings.storeName,
      storeSubtitle: parsed.settings?.storeSubtitle ?? base.settings.storeSubtitle,
      taxEnabled: parsed.settings?.taxEnabled ?? base.settings.taxEnabled,
      taxRate: parsed.settings?.taxRate ?? base.settings.taxRate,
      openingCash: parsed.settings?.openingCash ?? base.settings.openingCash,
    };
    const mergedSettings: CashierSettings = activeU
      ? syncSettingsWithActiveUser(preSettings, activeU)
      : preSettings;

    const merged: PersistedState = {
      ...base,
      ...parsed,
      customers: Array.isArray(parsed.customers) ? parsed.customers : base.customers,
      suppliers: Array.isArray(parsed.suppliers) ? parsed.suppliers : base.suppliers,
      savedDrafts: Array.isArray(parsed.savedDrafts) ? parsed.savedDrafts : [],
      completedInvoices: Array.isArray(parsed.completedInvoices) ? parsed.completedInvoices : [],
      returns: Array.isArray(parsed.returns) ? parsed.returns : [],
      purchases: Array.isArray(parsed.purchases) ? parsed.purchases : [],
      damagedRecords: Array.isArray(parsed.damagedRecords) ? parsed.damagedRecords : [],
      vouchers: Array.isArray(parsed.vouchers) ? parsed.vouchers : [],
      eodClosings: Array.isArray(parsed.eodClosings) ? parsed.eodClosings : [],
      users: mergedUsers,
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      settings: mergedSettings,
    };
    return { ok: true, nextState: merged };
  } catch {
    return { ok: false, error: 'تعذر قراءة ملف النسخة الاحتياطية (JSON غير صحيح)' };
  }
}

export interface ProductProfitStat {
  productId: string;
  name: string;
  category: string;
  unitsSold: number;
  revenue: number;
  cogs: number;
  profit: number;
  marginPct: number;
}

export function calculateProductProfitAnalytics(state: PersistedState): {
  byProduct: ProductProfitStat[];
  byCategory: { category: string; unitsSold: number; revenue: number; profit: number }[];
} {
  const map = new Map<string, ProductProfitStat>();

  for (const inv of state.completedInvoices) {
    const invT = calculateInvoiceTotals(inv, state.settings.taxEnabled);
    const discRatio = invT.subtotal > 0 ? invT.discountAmount / invT.subtotal : 0;

    for (const item of inv.items) {
      const prod = state.products.find((p) => p.id === item.productId);
      const unitCost = item.costPrice ?? prod?.costPrice ?? item.unitPrice * 0.65;
      const rev = item.unitPrice * item.quantity * (1 - discRatio);
      const cost = unitCost * item.quantity;

      const cur = map.get(item.productId) ?? {
        productId: item.productId,
        name: item.name,
        category: item.category || prod?.category || 'عام',
        unitsSold: 0,
        revenue: 0,
        cogs: 0,
        profit: 0,
        marginPct: 0,
      };
      cur.unitsSold += item.quantity;
      cur.revenue += rev;
      cur.cogs += cost;
      map.set(item.productId, cur);
    }
  }

  for (const ret of state.returns) {
    const origInv = state.completedInvoices.find(
      (i) => i.id === ret.invoiceId || i.number === ret.invoiceNumber
    );
    const origT = origInv ? calculateInvoiceTotals(origInv, state.settings.taxEnabled) : null;
    const discRatio = origT && origT.subtotal > 0 ? origT.discountAmount / origT.subtotal : 0;

    for (const ri of ret.items) {
      const prod = state.products.find((p) => p.id === ri.productId);
      const unitCost = ri.costPrice ?? prod?.costPrice ?? ri.unitPrice * 0.65;
      const cur = map.get(ri.productId);
      if (cur) {
        cur.unitsSold = Math.max(0, cur.unitsSold - ri.quantity);
        cur.revenue = Math.max(0, cur.revenue - ri.unitPrice * ri.quantity * (1 - discRatio));
        cur.cogs = Math.max(0, cur.cogs - unitCost * ri.quantity);
      }
    }
  }

  const byProduct = Array.from(map.values())
    .map((entry) => {
      const revenue = round2(entry.revenue);
      const cogs = round2(entry.cogs);
      const profit = round2(revenue - cogs);
      const marginPct = revenue > 0 ? Number(((profit / revenue) * 100).toFixed(1)) : 0;
      return { ...entry, revenue, cogs, profit, marginPct };
    })
    .sort((a, b) => b.profit - a.profit);

  const catMap = new Map<string, { category: string; unitsSold: number; revenue: number; profit: number }>();
  for (const p of byProduct) {
    const c = catMap.get(p.category) ?? {
      category: p.category,
      unitsSold: 0,
      revenue: 0,
      profit: 0,
    };
    c.unitsSold += p.unitsSold;
    c.revenue = round2(c.revenue + p.revenue);
    c.profit = round2(c.profit + p.profit);
    catMap.set(p.category, c);
  }

  return {
    byProduct,
    byCategory: Array.from(catMap.values()).sort((a, b) => b.profit - a.profit),
  };
}

export function generateLiveSmartAlerts(state: PersistedState): SmartAlert[] {
  const alerts: SmartAlert[] = [];
  const nowMs = Date.now();

  for (const p of state.products) {
    if (p.hidden) continue;
    if (p.itemType !== 'service') {
      if (p.stock <= 0) {
        alerts.push({
          id: `alert-oos-${p.id}`,
          category: 'stock',
          severity: 'critical',
          title: `نفاد المخزون: ${p.name}`,
          message: `الرصيد الحالي 0 قطعة · ${p.location || p.category}`,
          badge: 'نفاد',
          actionSection: 'purchases_invoice',
          actionLabel: 'طلب توريد',
        });
      } else if (p.stock <= 10) {
        alerts.push({
          id: `alert-low-${p.id}`,
          category: 'stock',
          severity: 'warning',
          title: `مخزون منخفض: ${p.name}`,
          message: `المتبقي ${p.stock} قطعة فقط · ${p.location || p.category}`,
          badge: `${p.stock} متاح`,
          actionSection: 'purchases_invoice',
          actionLabel: 'توريد',
        });
      }
    }

    if (p.expiryDate && p.expiryDate.trim()) {
      const parsed = Date.parse(p.expiryDate.trim().replace(/\//g, '-'));
      if (Number.isFinite(parsed)) {
        const diffDays = Math.ceil((parsed - nowMs) / (1000 * 60 * 60 * 24));
        if (diffDays <= 0) {
          alerts.push({
            id: `alert-exp-${p.id}`,
            category: 'expiry',
            severity: 'critical',
            title: `صلاحية منتهية: ${p.name}`,
            message: `تاريخ الصلاحية ${p.expiryDate} قد انتهى`,
            badge: 'منتهي',
            actionSection: 'inventory_cards',
            actionLabel: 'بطاقة الصنف',
          });
        } else if (diffDays <= 60) {
          alerts.push({
            id: `alert-exp-soon-${p.id}`,
            category: 'expiry',
            severity: 'warning',
            title: `قرب انتهاء الصلاحية: ${p.name}`,
            message: `متبقي ${diffDays} يوماً (${p.expiryDate})`,
            badge: `${diffDays} يوم`,
            actionSection: 'inventory_cards',
            actionLabel: 'مراجعة',
          });
        }
      }
    }
  }

  for (const c of state.customers) {
    if (c.balance > 0) {
      alerts.push({
        id: `alert-cust-${c.id}`,
        category: 'debt',
        severity: c.balance >= 500 ? 'warning' : 'info',
        title: `ذمة عميل: ${c.name}`,
        message: `رصيد آجل مستحق التحصيل بقيمة ${formatMoney(c.balance)} د.ل`,
        badge: `${formatMoney(c.balance)} د.ل`,
        actionSection: 'customers',
        actionLabel: 'تحصيل',
      });
    }
  }

  for (const s of state.suppliers) {
    if (s.balance > 0) {
      alerts.push({
        id: `alert-sup-${s.id}`,
        category: 'supplier',
        severity: 'info',
        title: `مستحق للمورد: ${s.name}`,
        message: `رصيد آجل مستحق السداد بقيمة ${formatMoney(s.balance)} د.ل`,
        badge: `${formatMoney(s.balance)} د.ل`,
        actionSection: 'accounts_payment',
        actionLabel: 'سداد',
      });
    }
  }

  const order: Record<SmartAlert['severity'], number> = { critical: 0, warning: 1, info: 2 };
  return alerts.sort((a, b) => order[a.severity] - order[b.severity]);
}

/* ============================================================================
 * RBAC Permissions Presets, Normalization & Missing Barcodes Bulk Engine
 * ============================================================================ */

export type RolePresetKey = 'admin' | 'supervisor' | 'cashier' | 'storekeeper';

export const ROLE_PERMISSION_PRESETS: Record<
  RolePresetKey,
  { label: string; roleTitle: string; permissions: UserPermissions }
> = {
  admin: {
    label: 'مدير عام',
    roleTitle: 'مدير نقطة البيع',
    permissions: {
      canOverridePrice: true,
      canNegativeStock: false,
      canGiveDiscount: true,
      canProcessReturns: true,
      canViewHomeDashboard: true,
      canViewProfits: true,
      canViewFinancials: true,
      canManageInventory: true,
      canManagePurchases: true,
      canManageUsers: true,
      canManageSettings: true,
    },
  },
  supervisor: {
    label: 'مشرف مبيعات',
    roleTitle: 'مشرف صالة ومبيعات',
    permissions: {
      canOverridePrice: true,
      canNegativeStock: false,
      canGiveDiscount: true,
      canProcessReturns: true,
      canViewHomeDashboard: true,
      canViewProfits: false,
      canViewFinancials: true,
      canManageInventory: true,
      canManagePurchases: true,
      canManageUsers: false,
      canManageSettings: false,
    },
  },
  cashier: {
    label: 'كاشير مبيعات',
    roleTitle: 'كاشير مبيعات',
    permissions: {
      canOverridePrice: false,
      canNegativeStock: false,
      canGiveDiscount: true,
      canProcessReturns: false,
      canViewHomeDashboard: true,
      canViewProfits: false,
      canViewFinancials: false,
      canManageInventory: false,
      canManagePurchases: false,
      canManageUsers: false,
      canManageSettings: false,
    },
  },
  storekeeper: {
    label: 'أمين مخزن',
    roleTitle: 'أمين مخزن ومشتريات',
    permissions: {
      canOverridePrice: false,
      canNegativeStock: false,
      canGiveDiscount: false,
      canProcessReturns: false,
      canViewHomeDashboard: false,
      canViewProfits: false,
      canViewFinancials: false,
      canManageInventory: true,
      canManagePurchases: true,
      canManageUsers: false,
      canManageSettings: false,
    },
  },
};

export function normalizeUserPermissions(
  user: Partial<StoreUser> & Pick<StoreUser, 'id' | 'name' | 'role' | 'pin' | 'active'>
): StoreUser {
  const looksAdmin = user.id === 'usr-1' || user.role.includes('مدير');
  const fallback = looksAdmin
    ? ROLE_PERMISSION_PRESETS.admin.permissions
    : ROLE_PERMISSION_PRESETS.cashier.permissions;

  return {
    id: user.id,
    name: user.name,
    role: user.role,
    pin: user.pin,
    active: user.active,
    canOverridePrice: user.canOverridePrice ?? fallback.canOverridePrice,
    canNegativeStock: user.canNegativeStock ?? fallback.canNegativeStock,
    canGiveDiscount: user.canGiveDiscount ?? fallback.canGiveDiscount,
    canProcessReturns: user.canProcessReturns ?? fallback.canProcessReturns,
    canViewHomeDashboard: user.canViewHomeDashboard ?? fallback.canViewHomeDashboard,
    canViewProfits: user.canViewProfits ?? fallback.canViewProfits,
    canViewFinancials: user.canViewFinancials ?? fallback.canViewFinancials,
    canManageInventory: user.canManageInventory ?? fallback.canManageInventory,
    canManagePurchases: user.canManagePurchases ?? fallback.canManagePurchases,
    canManageUsers: user.canManageUsers ?? fallback.canManageUsers,
    canManageSettings: user.canManageSettings ?? fallback.canManageSettings,
  };
}

export function syncSettingsWithActiveUser(
  settings: CashierSettings,
  user: StoreUser
): CashierSettings {
  const normalized = normalizeUserPermissions(user);
  return {
    ...settings,
    cashierName: normalized.name,
    cashierRole: normalized.role,
    allowPriceOverride: normalized.canOverridePrice,
    allowNegativeStock: normalized.canNegativeStock,
    allowDiscount: normalized.canGiveDiscount,
    allowReturns: normalized.canProcessReturns,
    canViewHomeDashboard: normalized.canViewHomeDashboard,
    canViewProfits: normalized.canViewProfits,
    canViewFinancials: normalized.canViewFinancials,
    canManageInventory: normalized.canManageInventory,
    canManagePurchases: normalized.canManagePurchases,
    canManageUsers: normalized.canManageUsers,
    canManageSettings: normalized.canManageSettings,
  };
}

export function canAccessSection(settings: CashierSettings, section: AppSection): boolean {
  if (section === 'home') return settings.canViewHomeDashboard !== false;
  if (section === 'purchases_invoice') return settings.canManagePurchases !== false;
  if (
    section === 'inventory_cards' ||
    section === 'inventory_stocktaking' ||
    section === 'inventory_initial' ||
    section === 'inventory_damaged' ||
    section === 'inventory_prices' ||
    section === 'online_products'
  ) {
    return settings.canManageInventory !== false;
  }
  if (section.startsWith('accounts_')) {
    return settings.canViewFinancials !== false;
  }
  if (section === 'online_orders') return true;
  if (section === 'users') return settings.canManageUsers !== false;
  if (section === 'settings') return settings.canManageSettings !== false;
  if (section === 'sales_returns') return settings.allowReturns !== false;
  return true;
}

export function engineGenerateMissingBarcodes(state: PersistedState): {
  nextState: PersistedState;
  generatedCount: number;
  patches: { productId: string; productName: string; barcode: string }[];
} {
  const patches = generateMissingBarcodeUpdates(state.products);
  if (patches.length === 0) {
    return { nextState: state, generatedCount: 0, patches: [] };
  }

  const patchMap = new Map(patches.map((p) => [p.productId, p.barcode]));
  const products = state.products.map((p) => {
    const newCode = patchMap.get(p.id);
    return newCode ? { ...p, barcode: newCode } : p;
  });

  const notif = buildNotification({
    title: `توليد باركود تلقائي (${patches.length} أصناف)`,
    message: `تم إصدار باركود EAN-13 فريد لجميع الأصناف التي لم يكن لها باركود.`,
    type: 'system',
    priority: 'success',
    actionSection: 'inventory_cards',
    actionLabel: 'بطاقة الصنف',
  });

  return {
    generatedCount: patches.length,
    patches,
    nextState: {
      ...state,
      products,
      notifications: prependNotifications(state.notifications, notif),
    },
  };
}

export function engineVerifyPinAndLogin(
  state: PersistedState,
  userId: string,
  pin: string
): { ok: true; user: StoreUser; nextState: PersistedState } | { ok: false; error: string } {
  const target = state.users.find((u) => u.id === userId);
  if (!target) {
    return { ok: false, error: 'الحساب المحدد غير موجود' };
  }

  const entered = pin.trim();
  if (!entered) {
    return { ok: false, error: 'يرجى إدخال رمز الدخول السري (PIN)' };
  }

  if (entered !== target.pin.trim()) {
    return { ok: false, error: 'رمز الدخول (PIN) غير صحيح، يرجى المحاولة مرة أخرى' };
  }

  const normalized = normalizeUserPermissions(target);
  const users = state.users.map((u) => ({
    ...normalizeUserPermissions(u),
    active: u.id === target.id,
  }));

  const notif = buildNotification({
    title: `تسجيل دخول: ${normalized.name}`,
    message: `تم بدء الجلسة بصلاحيات (${normalized.role}).`,
    type: 'system',
    priority: 'info',
  });

  return {
    ok: true,
    user: normalized,
    nextState: {
      ...state,
      users,
      settings: syncSettingsWithActiveUser(state.settings, normalized),
      notifications: prependNotifications(state.notifications, notif),
    },
  };
}

export function engineChangeUserPin(
  state: PersistedState,
  userId: string,
  currentPin: string,
  newPin: string
): { ok: true; nextState: PersistedState } | { ok: false; error: string } {
  const target = state.users.find((u) => u.id === userId);
  if (!target) {
    return { ok: false, error: 'المستخدم غير موجود' };
  }

  if (currentPin.trim() !== target.pin.trim()) {
    return { ok: false, error: 'الرمز الحالي غير صحيح' };
  }

  const cleanNew = newPin.trim();
  if (!/^\d{4,8}$/.test(cleanNew)) {
    return { ok: false, error: 'يجب أن يتكون الرمز الجديد من 4 إلى 8 أرقام' };
  }

  const users = state.users.map((u) =>
    u.id === userId ? normalizeUserPermissions({ ...u, pin: cleanNew }) : u
  );

  const notif = buildNotification({
    title: 'تحديث رمز الدخول السري',
    message: `تم تغيير رمز الدخول الخاص بالحساب "${target.name}" بنجاح.`,
    type: 'system',
    priority: 'success',
  });

  return {
    ok: true,
    nextState: {
      ...state,
      users,
      notifications: prependNotifications(state.notifications, notif),
    },
  };
}

export interface StartFromZeroOptions {
  keepCatalog: boolean;
  zeroStockWhenKeepingCatalog?: boolean;
}

export function engineStartFromZero(
  state: PersistedState,
  options: StartFromZeroOptions
): PersistedState {
  const { keepCatalog, zeroStockWhenKeepingCatalog = false } = options;

  const preservedUsers =
    state.users.length > 0
      ? state.users.map((u) => normalizeUserPermissions(u))
      : INITIAL_USERS.map((u) => normalizeUserPermissions(u));

  const activeUser = preservedUsers.find((u) => u.active) ?? preservedUsers[0];
  const baseSettings = syncSettingsWithActiveUser(
    {
      ...state.settings,
      openingCash: 0,
    },
    activeUser
  );

  const nextProducts: Product[] = keepCatalog
    ? state.products.map((p) => {
        const nextStock = zeroStockWhenKeepingCatalog ? 0 : Math.max(0, p.stock);
        return {
          ...p,
          stock: nextStock,
        };
      })
    : [];

  const nextCustomers: Customer[] = keepCatalog
    ? state.customers.map((c) => ({
        ...c,
        balance: 0,
        totalPurchases: 0,
      }))
    : [];

  const nextSuppliers: Supplier[] = keepCatalog
    ? state.suppliers.map((s) => ({
        ...s,
        balance: 0,
      }))
    : [];

  const cleanNotif = buildNotification({
    title: keepCatalog
      ? 'تم تصفير الحسابات والفواتير بنجاح'
      : 'تم تنظيف المنظومة بالكامل والبدء من الصفر',
    message: keepCatalog
      ? 'تم مسح كافة الفواتير والسندات والمرتجعات وتصفير أرصدة العملاء والموردين والخزينة مع الإبقاء على البطاقات.'
      : 'المنظومة الآن نظيفة وجاهزة للعمل الفعلي برصيد 0.00 د.ل وبداية ترقيم #000001.',
    type: 'system',
    priority: 'success',
    actionSection: 'home',
    actionLabel: 'الرئيسية',
  });

  return {
    products: nextProducts,
    customers: nextCustomers,
    suppliers: nextSuppliers,
    activeInvoice: createBlankInvoice(1, baseSettings.taxRate),
    savedDrafts: [],
    completedInvoices: [],
    returns: [],
    purchases: [],
    damagedRecords: [],
    vouchers: [],
    eodClosings: [],
    users: preservedUsers,
    settings: baseSettings,
    notifications: [cleanNotif],
    nextInvoiceSeq: 1,
  };
}

export function engineUpdateProduct(
  state: PersistedState,
  productId: string,
  patch: Partial<Product>
): PersistedState {
  const products = state.products.map((p) => (p.id === productId ? { ...p, ...patch } : p));
  const syncItems = (items: InvoiceItem[]): InvoiceItem[] =>
    items.map((item) => {
      if (item.productId !== productId) return item;
      return {
        ...item,
        name: patch.name !== undefined ? patch.name : item.name,
        category: patch.category !== undefined ? patch.category : item.category,
        sku: patch.sku !== undefined ? patch.sku : item.sku,
        costPrice: patch.costPrice !== undefined ? patch.costPrice : item.costPrice,
      };
    });

  return {
    ...state,
    products,
    activeInvoice: {
      ...state.activeInvoice,
      items: syncItems(state.activeInvoice.items),
    },
    savedDrafts: state.savedDrafts.map((d) => ({
      ...d,
      items: syncItems(d.items),
    })),
  };
}

export function engineDeleteProduct(
  state: PersistedState,
  productId: string
): PersistedState {
  return {
    ...state,
    products: state.products.filter((p) => p.id !== productId),
    activeInvoice: {
      ...state.activeInvoice,
      items: state.activeInvoice.items.filter((i) => i.productId !== productId),
    },
    savedDrafts: state.savedDrafts.map((d) => ({
      ...d,
      items: d.items.filter((i) => i.productId !== productId),
    })),
  };
}

export function engineDeleteCustomer(
  state: PersistedState,
  customerId: string
): PersistedState {
  return {
    ...state,
    customers: state.customers.filter((c) => c.id !== customerId),
    activeInvoice:
      state.activeInvoice.customerId === customerId
        ? { ...state.activeInvoice, customerId: null, customerName: null }
        : state.activeInvoice,
    savedDrafts: state.savedDrafts.map((d) =>
      d.customerId === customerId ? { ...d, customerId: null, customerName: null } : d
    ),
  };
}
