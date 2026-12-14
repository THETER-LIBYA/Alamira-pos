import type { User } from '@supabase/supabase-js';
import {
  AccountVoucher,
  AppSection,
  CashierSettings,
  Customer,
  DamagedRecord,
  DiscountType,
  EodClosingRecord,
  Invoice,
  InvoiceItem,
  InvoiceStatus,
  NotificationItem,
  NotificationPriority,
  NotificationType,
  PaymentMethod,
  PriceTier,
  Product,
  ProductItemType,
  PurchaseItem,
  PurchaseRecord,
  ReturnRecord,
  StoreUser,
  Supplier,
  ThermalPaperWidth,
} from '../types/pos';
import {
  createBlankInvoice,
  getDefaultSeedState,
  normalizeUserPermissions,
  PersistedState,
  syncSettingsWithActiveUser,
} from './posEngine';
import {
  getDeviceClientId,
  getStoreId,
  getSupabaseClient,
  isSupabaseConfigured,
} from './supabaseClient';

/* ============================================================================
 * Relational Row Types & Pure Mapping Layer (13 Normalized Supabase Tables)
 * ============================================================================ */

export interface SupabaseMappedRows {
  settingsRow: Record<string, unknown>;
  usersRows: Record<string, unknown>[];
  productsRows: Record<string, unknown>[];
  customersRows: Record<string, unknown>[];
  suppliersRows: Record<string, unknown>[];
  invoicesRows: Record<string, unknown>[];
  returnsRows: Record<string, unknown>[];
  purchasesRows: Record<string, unknown>[];
  damagedRows: Record<string, unknown>[];
  vouchersRows: Record<string, unknown>[];
  eodRows: Record<string, unknown>[];
  notificationsRows: Record<string, unknown>[];
  syncMetaRow: Record<string, unknown>;
}

export interface SupabaseFetchedTables {
  settingsRow: Record<string, unknown> | null;
  usersRows: Record<string, unknown>[];
  productsRows: Record<string, unknown>[];
  customersRows: Record<string, unknown>[];
  suppliersRows: Record<string, unknown>[];
  invoicesRows: Record<string, unknown>[];
  returnsRows: Record<string, unknown>[];
  purchasesRows: Record<string, unknown>[];
  damagedRows: Record<string, unknown>[];
  vouchersRows: Record<string, unknown>[];
  eodRows: Record<string, unknown>[];
  notificationsRows: Record<string, unknown>[];
  syncMetaRow: Record<string, unknown> | null;
}

function toNum(v: unknown, fallback = 0): number {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function toOptNum(v: unknown): number | undefined {
  if (v === null || v === undefined || v === '') return undefined;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : undefined;
}

function toBool(v: unknown, fallback = false): boolean {
  if (typeof v === 'boolean') return v;
  return fallback;
}

function toStr(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback;
}

export function mapStateToSupabaseRows(
  state: PersistedState,
  storeId: string = getStoreId(),
  deviceId: string = getDeviceClientId()
): SupabaseMappedRows {
  const s = state.settings;

  const settingsRow = {
    store_id: storeId,
    store_name: s.storeName,
    store_subtitle: s.storeSubtitle,
    store_phone: s.storePhone ?? '',
    store_address: s.storeAddress ?? '',
    invoice_footer_note: s.invoiceFooterNote ?? '',
    cashier_name: s.cashierName,
    cashier_role: s.cashierRole,
    is_online: s.isOnline,
    allow_negative_stock: s.allowNegativeStock,
    allow_price_override: s.allowPriceOverride,
    allow_discount: s.allowDiscount,
    allow_returns: s.allowReturns,
    can_view_home_dashboard: s.canViewHomeDashboard,
    can_view_profits: s.canViewProfits,
    can_view_financials: s.canViewFinancials,
    can_manage_inventory: s.canManageInventory,
    can_manage_purchases: s.canManagePurchases,
    can_manage_users: s.canManageUsers,
    can_manage_settings: s.canManageSettings,
    tax_enabled: s.taxEnabled,
    tax_rate: s.taxRate,
    opening_cash: s.openingCash,
    sound_alerts: s.soundAlerts ?? true,
    push_notifications: s.pushNotifications ?? false,
    printer_paper_width: s.printerPaperWidth ?? '80mm',
    auto_print_on_sale: s.autoPrintOnSale ?? false,
    open_cash_drawer_on_print: s.openCashDrawerOnPrint ?? true,
    scanner_beep_enabled: s.scannerBeepEnabled ?? true,
    next_invoice_seq: state.nextInvoiceSeq,
    updated_at: new Date().toISOString(),
  };

  const usersRows = state.users.map((u) => {
    const nu = normalizeUserPermissions(u);
    return {
      store_id: storeId,
      id: nu.id,
      name: nu.name,
      role: nu.role,
      pin: nu.pin,
      active: nu.active,
      can_override_price: nu.canOverridePrice,
      can_negative_stock: nu.canNegativeStock,
      can_give_discount: nu.canGiveDiscount,
      can_process_returns: nu.canProcessReturns,
      can_view_home_dashboard: nu.canViewHomeDashboard,
      can_view_profits: nu.canViewProfits,
      can_view_financials: nu.canViewFinancials,
      can_manage_inventory: nu.canManageInventory,
      can_manage_purchases: nu.canManagePurchases,
      can_manage_users: nu.canManageUsers,
      can_manage_settings: nu.canManageSettings,
      updated_at: new Date().toISOString(),
    };
  });

  const productsRows = state.products.map((p) => ({
    store_id: storeId,
    id: p.id,
    name: p.name,
    category: p.category,
    company: p.company ?? '',
    item_type: p.itemType ?? 'goods',
    sku: p.sku,
    barcode: p.barcode,
    extra_barcodes: p.extraBarcodes ?? [],
    hidden: Boolean(p.hidden),
    price: p.price,
    wholesale_price: p.wholesalePrice ?? null,
    min_price: p.minPrice ?? null,
    cost_price: p.costPrice,
    last_cost: p.lastCost ?? null,
    avg_cost: p.avgCost ?? null,
    stock: p.stock,
    location: p.location ?? '',
    expiry_date: p.expiryDate ?? '',
    price_tiers: p.priceTiers ?? [],
    image: p.image ?? '',
    is_shortcut: Boolean(p.isShortcut),
    updated_at: new Date().toISOString(),
  }));

  const customersRows = state.customers.map((c) => ({
    store_id: storeId,
    id: c.id,
    name: c.name,
    phone: c.phone,
    city: c.city ?? '',
    balance: c.balance,
    total_purchases: c.totalPurchases,
    created_at: c.createdAt,
    updated_at: new Date().toISOString(),
  }));

  const suppliersRows = state.suppliers.map((sup) => ({
    store_id: storeId,
    id: sup.id,
    name: sup.name,
    phone: sup.phone,
    balance: sup.balance,
    updated_at: new Date().toISOString(),
  }));

  const allInvoices: Invoice[] = [...state.savedDrafts, ...state.completedInvoices];
  const invoicesRows = allInvoices.map((inv) => ({
    store_id: storeId,
    id: inv.id,
    number: inv.number,
    date: inv.date,
    time: inv.time,
    customer_id: inv.customerId,
    customer_name: inv.customerName,
    items: inv.items,
    discount_type: inv.discountType,
    discount_value: inv.discountValue,
    tax_rate: inv.taxRate,
    payment_method: inv.paymentMethod,
    paid_amount: inv.paidAmount,
    has_custom_paid: inv.hasCustomPaid,
    status: inv.status,
    notes: inv.notes ?? '',
    created_at: inv.createdAt,
    completed_at: inv.completedAt ?? null,
    updated_at: new Date().toISOString(),
  }));

  const returnsRows = state.returns.map((r) => ({
    store_id: storeId,
    id: r.id,
    invoice_id: r.invoiceId ?? null,
    invoice_number: r.invoiceNumber,
    customer_id: r.customerId ?? null,
    date: r.date,
    time: r.time,
    items: r.items,
    refund_total: r.refundTotal,
    tax_refunded: r.taxRefunded ?? null,
    cash_refunded: r.cashRefunded ?? null,
    credit_reduced: r.creditReduced ?? null,
    reason: r.reason,
    updated_at: new Date().toISOString(),
  }));

  const purchasesRows = state.purchases.map((pur) => ({
    store_id: storeId,
    id: pur.id,
    number: pur.number,
    order_number: pur.orderNumber ?? null,
    supplier_id: pur.supplierId ?? null,
    supplier_name: pur.supplierName,
    supplier_ref: pur.supplierRef ?? '',
    date: pur.date,
    time: pur.time,
    items: pur.items,
    total_cost: pur.totalCost,
    paid_amount: pur.paidAmount,
    withdraw_from_cash: pur.withdrawFromCash ?? true,
    is_paid: pur.isPaid ?? true,
    is_return: pur.isReturn ?? false,
    notes: pur.notes ?? '',
    updated_at: new Date().toISOString(),
  }));

  const damagedRows = state.damagedRecords.map((d) => ({
    store_id: storeId,
    id: d.id,
    number: d.number,
    date: d.date,
    time: d.time,
    product_id: d.productId,
    product_name: d.productName,
    quantity: d.quantity,
    unit_cost: d.unitCost,
    total_loss: d.totalLoss,
    reason: d.reason,
    updated_at: new Date().toISOString(),
  }));

  const vouchersRows = state.vouchers.map((v) => ({
    store_id: storeId,
    id: v.id,
    number: v.number,
    type: v.type,
    amount: v.amount,
    party_name: v.partyName,
    customer_id: v.customerId ?? null,
    supplier_id: v.supplierId ?? null,
    note: v.note,
    date: v.date,
    time: v.time,
    created_at: v.createdAt,
    updated_at: new Date().toISOString(),
  }));

  const eodRows = state.eodClosings.map((e) => ({
    store_id: storeId,
    id: e.id,
    number: e.number,
    date: e.date,
    time: e.time,
    cashier_name: e.cashierName,
    expected_cash: e.expectedCash,
    actual_cash: e.actualCash,
    variance: e.variance,
    net_sales: e.netSales,
    net_profit: e.netProfit,
    notes: e.notes,
    created_at: e.createdAt,
    updated_at: new Date().toISOString(),
  }));

  const notificationsRows = state.notifications.slice(0, 80).map((n) => ({
    store_id: storeId,
    id: n.id,
    title: n.title,
    message: n.message,
    time: n.time,
    read: n.read,
    type: n.type,
    priority: n.priority ?? 'info',
    action_section: n.actionSection ?? null,
    action_label: n.actionLabel ?? null,
    created_at: n.createdAt ?? 0,
  }));

  const syncMetaRow = {
    store_id: storeId,
    active_invoice: state.activeInvoice,
    last_device_id: deviceId,
    revision: Date.now(),
    updated_at: new Date().toISOString(),
  };

  return {
    settingsRow,
    usersRows,
    productsRows,
    customersRows,
    suppliersRows,
    invoicesRows,
    returnsRows,
    purchasesRows,
    damagedRows,
    vouchersRows,
    eodRows,
    notificationsRows,
    syncMetaRow,
  };
}

export function mapSupabaseRowsToState(
  fetched: SupabaseFetchedTables,
  fallbackBase: PersistedState = getDefaultSeedState()
): PersistedState {
  const sr = fetched.settingsRow;
  const users: StoreUser[] =
    fetched.usersRows.length > 0
      ? fetched.usersRows.map((u) =>
          normalizeUserPermissions({
            id: toStr(u.id),
            name: toStr(u.name),
            role: toStr(u.role),
            pin: toStr(u.pin),
            active: toBool(u.active, true),
            canOverridePrice: toBool(u.can_override_price, false),
            canNegativeStock: toBool(u.can_negative_stock, false),
            canGiveDiscount: toBool(u.can_give_discount, true),
            canProcessReturns: toBool(u.can_process_returns, false),
            canViewHomeDashboard: toBool(u.can_view_home_dashboard, true),
            canViewProfits: toBool(u.can_view_profits, false),
            canViewFinancials: toBool(u.can_view_financials, false),
            canManageInventory: toBool(u.can_manage_inventory, false),
            canManagePurchases: toBool(u.can_manage_purchases, false),
            canManageUsers: toBool(u.can_manage_users, false),
            canManageSettings: toBool(u.can_manage_settings, false),
          })
        )
      : fallbackBase.users;

  const baseSettings: CashierSettings = sr
    ? {
        storeName: toStr(sr.store_name, fallbackBase.settings.storeName),
        storeSubtitle: toStr(sr.store_subtitle, fallbackBase.settings.storeSubtitle),
        storePhone: toStr(sr.store_phone, fallbackBase.settings.storePhone ?? ''),
        storeAddress: toStr(sr.store_address, fallbackBase.settings.storeAddress ?? ''),
        invoiceFooterNote: toStr(
          sr.invoice_footer_note,
          fallbackBase.settings.invoiceFooterNote ?? ''
        ),
        cashierName: toStr(sr.cashier_name, fallbackBase.settings.cashierName),
        cashierRole: toStr(sr.cashier_role, fallbackBase.settings.cashierRole),
        isOnline: toBool(sr.is_online, true),
        allowNegativeStock: toBool(sr.allow_negative_stock, false),
        allowPriceOverride: toBool(sr.allow_price_override, true),
        allowDiscount: toBool(sr.allow_discount, true),
        allowReturns: toBool(sr.allow_returns, true),
        canViewHomeDashboard: toBool(sr.can_view_home_dashboard, true),
        canViewProfits: toBool(sr.can_view_profits, true),
        canViewFinancials: toBool(sr.can_view_financials, true),
        canManageInventory: toBool(sr.can_manage_inventory, true),
        canManagePurchases: toBool(sr.can_manage_purchases, true),
        canManageUsers: toBool(sr.can_manage_users, true),
        canManageSettings: toBool(sr.can_manage_settings, true),
        taxEnabled: toBool(sr.tax_enabled, true),
        taxRate: toNum(sr.tax_rate, 0.15),
        openingCash: toNum(sr.opening_cash, fallbackBase.settings.openingCash),
        soundAlerts: toBool(sr.sound_alerts, true),
        pushNotifications: toBool(sr.push_notifications, false),
        printerPaperWidth:
          sr.printer_paper_width === '58mm'
            ? '58mm'
            : ('80mm' as ThermalPaperWidth),
        autoPrintOnSale: toBool(sr.auto_print_on_sale, false),
        openCashDrawerOnPrint: toBool(sr.open_cash_drawer_on_print, true),
        scannerBeepEnabled: toBool(sr.scanner_beep_enabled, true),
      }
    : fallbackBase.settings;

  const activeUser = users.find((u) => u.active) ?? users[0];
  const settings = activeUser
    ? syncSettingsWithActiveUser(baseSettings, activeUser)
    : baseSettings;

  const products: Product[] = fetched.productsRows.map((p) => ({
    id: toStr(p.id),
    name: toStr(p.name),
    category: toStr(p.category, 'عام'),
    company: toStr(p.company) || undefined,
    itemType: (toStr(p.item_type, 'goods') as ProductItemType) || 'goods',
    sku: toStr(p.sku),
    barcode: toStr(p.barcode),
    extraBarcodes: Array.isArray(p.extra_barcodes)
      ? (p.extra_barcodes as string[])
      : undefined,
    hidden: toBool(p.hidden, false),
    price: toNum(p.price),
    wholesalePrice: toOptNum(p.wholesale_price),
    minPrice: toOptNum(p.min_price),
    costPrice: toNum(p.cost_price),
    lastCost: toOptNum(p.last_cost),
    avgCost: toOptNum(p.avg_cost),
    stock: Math.trunc(toNum(p.stock)),
    location: toStr(p.location) || undefined,
    expiryDate: toStr(p.expiry_date) || undefined,
    priceTiers: Array.isArray(p.price_tiers)
      ? (p.price_tiers as PriceTier[])
      : undefined,
    image: toStr(p.image) || undefined,
    isShortcut: toBool(p.is_shortcut, false),
  }));

  const customers: Customer[] = fetched.customersRows.map((c) => ({
    id: toStr(c.id),
    name: toStr(c.name),
    phone: toStr(c.phone),
    city: toStr(c.city) || undefined,
    balance: toNum(c.balance),
    totalPurchases: toNum(c.total_purchases),
    createdAt: toStr(c.created_at),
  }));

  const suppliers: Supplier[] = fetched.suppliersRows.map((s) => ({
    id: toStr(s.id),
    name: toStr(s.name),
    phone: toStr(s.phone),
    balance: toNum(s.balance),
  }));

  const allInvoices: Invoice[] = fetched.invoicesRows.map((inv) => ({
    id: toStr(inv.id),
    number: toStr(inv.number),
    date: toStr(inv.date),
    time: toStr(inv.time),
    customerId: inv.customer_id ? toStr(inv.customer_id) : null,
    customerName: inv.customer_name ? toStr(inv.customer_name) : null,
    items: Array.isArray(inv.items) ? (inv.items as InvoiceItem[]) : [],
    discountType: (toStr(inv.discount_type, 'fixed') as DiscountType) || 'fixed',
    discountValue: toNum(inv.discount_value),
    taxRate: toNum(inv.tax_rate, settings.taxRate),
    paymentMethod: (toStr(inv.payment_method, 'cash') as PaymentMethod) || 'cash',
    paidAmount: toNum(inv.paid_amount),
    hasCustomPaid: toBool(inv.has_custom_paid, false),
    status: (toStr(inv.status, 'completed') as InvoiceStatus) || 'completed',
    notes: toStr(inv.notes) || undefined,
    createdAt: toNum(inv.created_at),
    completedAt: toOptNum(inv.completed_at),
  }));

  allInvoices.sort((a, b) => b.createdAt - a.createdAt);

  const savedDrafts = allInvoices.filter((i) => i.status === 'saved' || i.status === 'draft');
  const completedInvoices = allInvoices.filter(
    (i) => i.status === 'completed' || i.status === 'returned'
  );

  const returns: ReturnRecord[] = fetched.returnsRows.map((r) => ({
    id: toStr(r.id),
    invoiceId: r.invoice_id ? toStr(r.invoice_id) : undefined,
    invoiceNumber: toStr(r.invoice_number),
    customerId: r.customer_id ? toStr(r.customer_id) : undefined,
    date: toStr(r.date),
    time: toStr(r.time),
    items: Array.isArray(r.items) ? (r.items as ReturnRecord['items']) : [],
    refundTotal: toNum(r.refund_total),
    taxRefunded: toOptNum(r.tax_refunded),
    cashRefunded: toOptNum(r.cash_refunded),
    creditReduced: toOptNum(r.credit_reduced),
    reason: toStr(r.reason),
  }));

  const purchases: PurchaseRecord[] = fetched.purchasesRows.map((p) => ({
    id: toStr(p.id),
    number: toStr(p.number),
    orderNumber: toOptNum(p.order_number),
    supplierId: p.supplier_id ? toStr(p.supplier_id) : undefined,
    supplierName: toStr(p.supplier_name),
    supplierRef: toStr(p.supplier_ref) || undefined,
    date: toStr(p.date),
    time: toStr(p.time),
    items: Array.isArray(p.items) ? (p.items as PurchaseItem[]) : [],
    totalCost: toNum(p.total_cost),
    paidAmount: toNum(p.paid_amount),
    withdrawFromCash: toBool(p.withdraw_from_cash, true),
    isPaid: toBool(p.is_paid, true),
    isReturn: toBool(p.is_return, false),
    notes: toStr(p.notes) || undefined,
  }));

  const damagedRecords: DamagedRecord[] = fetched.damagedRows.map((d) => ({
    id: toStr(d.id),
    number: toStr(d.number),
    date: toStr(d.date),
    time: toStr(d.time),
    productId: toStr(d.product_id),
    productName: toStr(d.product_name),
    quantity: Math.trunc(toNum(d.quantity)),
    unitCost: toNum(d.unit_cost),
    totalLoss: toNum(d.total_loss),
    reason: toStr(d.reason),
  }));

  const vouchers: AccountVoucher[] = fetched.vouchersRows
    .map((v) => ({
      id: toStr(v.id),
      number: toStr(v.number),
      type: toStr(v.type) as AccountVoucher['type'],
      amount: toNum(v.amount),
      partyName: toStr(v.party_name),
      customerId: v.customer_id ? toStr(v.customer_id) : undefined,
      supplierId: v.supplier_id ? toStr(v.supplier_id) : undefined,
      note: toStr(v.note),
      date: toStr(v.date),
      time: toStr(v.time),
      createdAt: toNum(v.created_at),
    }))
    .sort((a, b) => b.createdAt - a.createdAt);

  const eodClosings: EodClosingRecord[] = fetched.eodRows
    .map((e) => ({
      id: toStr(e.id),
      number: toStr(e.number),
      date: toStr(e.date),
      time: toStr(e.time),
      cashierName: toStr(e.cashier_name),
      expectedCash: toNum(e.expected_cash),
      actualCash: toNum(e.actual_cash),
      variance: toNum(e.variance),
      netSales: toNum(e.net_sales),
      netProfit: toNum(e.net_profit),
      notes: toStr(e.notes),
      createdAt: toNum(e.created_at),
    }))
    .sort((a, b) => b.createdAt - a.createdAt);

  const notifications: NotificationItem[] = fetched.notificationsRows
    .map((n) => ({
      id: toStr(n.id),
      title: toStr(n.title),
      message: toStr(n.message),
      time: toStr(n.time),
      read: toBool(n.read, false),
      type: (toStr(n.type, 'system') as NotificationType) || 'system',
      priority: (toStr(n.priority, 'info') as NotificationPriority) || 'info',
      actionSection: (toStr(n.action_section) || undefined) as AppSection | undefined,
      actionLabel: toStr(n.action_label) || undefined,
      createdAt: toOptNum(n.created_at),
    }))
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));

  const nextInvoiceSeq = sr
    ? Math.max(1, Math.trunc(toNum(sr.next_invoice_seq, fallbackBase.nextInvoiceSeq)))
    : fallbackBase.nextInvoiceSeq;

  const metaActiveInv = fetched.syncMetaRow?.active_invoice as Invoice | undefined;
  const activeInvoice =
    metaActiveInv && Array.isArray(metaActiveInv.items)
      ? metaActiveInv
      : createBlankInvoice(nextInvoiceSeq, settings.taxRate);

  return {
    products,
    customers,
    suppliers,
    activeInvoice,
    savedDrafts,
    completedInvoices,
    returns,
    purchases,
    damagedRecords,
    vouchers,
    eodClosings,
    users,
    notifications,
    settings,
    nextInvoiceSeq,
  };
}

/* ============================================================================
 * Live Supabase Cloud Sync & Realtime Engine
 * ============================================================================ */

async function fetchAllTablesRaw(storeId: string): Promise<SupabaseFetchedTables> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase client is not configured');
  }

  const [
    settingsRes,
    usersRes,
    productsRes,
    customersRes,
    suppliersRes,
    invoicesRes,
    returnsRes,
    purchasesRes,
    damagedRes,
    vouchersRes,
    eodRes,
    notifsRes,
    metaRes,
  ] = await Promise.all([
    client.from('pos_settings').select('*').eq('store_id', storeId).maybeSingle(),
    client.from('pos_users').select('*').eq('store_id', storeId),
    client.from('pos_products').select('*').eq('store_id', storeId),
    client.from('pos_customers').select('*').eq('store_id', storeId),
    client.from('pos_suppliers').select('*').eq('store_id', storeId),
    client.from('pos_invoices').select('*').eq('store_id', storeId),
    client.from('pos_returns').select('*').eq('store_id', storeId),
    client.from('pos_purchases').select('*').eq('store_id', storeId),
    client.from('pos_damaged_records').select('*').eq('store_id', storeId),
    client.from('pos_vouchers').select('*').eq('store_id', storeId),
    client.from('pos_eod_closings').select('*').eq('store_id', storeId),
    client
      .from('pos_notifications')
      .select('*')
      .eq('store_id', storeId)
      .order('created_at', { ascending: false })
      .limit(80),
    client.from('pos_sync_meta').select('*').eq('store_id', storeId).maybeSingle(),
  ]);

  const errors = [
    settingsRes.error,
    usersRes.error,
    productsRes.error,
    customersRes.error,
    suppliersRes.error,
    invoicesRes.error,
    returnsRes.error,
    purchasesRes.error,
    damagedRes.error,
    vouchersRes.error,
    eodRes.error,
    notifsRes.error,
    metaRes.error,
  ].filter(Boolean);

  if (errors.length > 0) {
    throw new Error(errors[0]?.message || 'فشل قراءة الجداول من Supabase');
  }

  return {
    settingsRow: (settingsRes.data as Record<string, unknown> | null) ?? null,
    usersRows: (usersRes.data as Record<string, unknown>[]) ?? [],
    productsRows: (productsRes.data as Record<string, unknown>[]) ?? [],
    customersRows: (customersRes.data as Record<string, unknown>[]) ?? [],
    suppliersRows: (suppliersRes.data as Record<string, unknown>[]) ?? [],
    invoicesRows: (invoicesRes.data as Record<string, unknown>[]) ?? [],
    returnsRows: (returnsRes.data as Record<string, unknown>[]) ?? [],
    purchasesRows: (purchasesRes.data as Record<string, unknown>[]) ?? [],
    damagedRows: (damagedRes.data as Record<string, unknown>[]) ?? [],
    vouchersRows: (vouchersRes.data as Record<string, unknown>[]) ?? [],
    eodRows: (eodRes.data as Record<string, unknown>[]) ?? [],
    notificationsRows: (notifsRes.data as Record<string, unknown>[]) ?? [],
    syncMetaRow: (metaRes.data as Record<string, unknown> | null) ?? null,
  };
}

async function syncTableCollection(
  table: string,
  storeId: string,
  rows: Record<string, unknown>[],
  prevIds: string[],
  nextIds: string[]
): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;

  const nextSet = new Set(nextIds);
  const removedIds = prevIds.filter((id) => !nextSet.has(id));

  if (removedIds.length > 0) {
    const { error: delErr } = await client
      .from(table)
      .delete()
      .eq('store_id', storeId)
      .in('id', removedIds);
    if (delErr) throw new Error(`${table} delete: ${delErr.message}`);
  }

  if (rows.length > 0) {
    const { error: upErr } = await client
      .from(table)
      .upsert(rows, { onConflict: 'store_id,id' });
    if (upErr) throw new Error(`${table} upsert: ${upErr.message}`);
  }
}

export async function upsertFullStateToSupabase(state: PersistedState): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;

  const storeId = getStoreId();
  const mapped = mapStateToSupabaseRows(state, storeId, getDeviceClientId());

  const { error: setErr } = await client
    .from('pos_settings')
    .upsert(mapped.settingsRow, { onConflict: 'store_id' });
  if (setErr) throw new Error(`pos_settings: ${setErr.message}`);

  const tableJobs: Promise<void>[] = [
    syncTableCollection('pos_users', storeId, mapped.usersRows, [], state.users.map((u) => u.id)),
    syncTableCollection(
      'pos_products',
      storeId,
      mapped.productsRows,
      [],
      state.products.map((p) => p.id)
    ),
    syncTableCollection(
      'pos_customers',
      storeId,
      mapped.customersRows,
      [],
      state.customers.map((c) => c.id)
    ),
    syncTableCollection(
      'pos_suppliers',
      storeId,
      mapped.suppliersRows,
      [],
      state.suppliers.map((s) => s.id)
    ),
    syncTableCollection(
      'pos_invoices',
      storeId,
      mapped.invoicesRows,
      [],
      [...state.savedDrafts, ...state.completedInvoices].map((i) => i.id)
    ),
    syncTableCollection(
      'pos_returns',
      storeId,
      mapped.returnsRows,
      [],
      state.returns.map((r) => r.id)
    ),
    syncTableCollection(
      'pos_purchases',
      storeId,
      mapped.purchasesRows,
      [],
      state.purchases.map((p) => p.id)
    ),
    syncTableCollection(
      'pos_damaged_records',
      storeId,
      mapped.damagedRows,
      [],
      state.damagedRecords.map((d) => d.id)
    ),
    syncTableCollection(
      'pos_vouchers',
      storeId,
      mapped.vouchersRows,
      [],
      state.vouchers.map((v) => v.id)
    ),
    syncTableCollection(
      'pos_eod_closings',
      storeId,
      mapped.eodRows,
      [],
      state.eodClosings.map((e) => e.id)
    ),
    syncTableCollection(
      'pos_notifications',
      storeId,
      mapped.notificationsRows,
      [],
      state.notifications.slice(0, 80).map((n) => n.id)
    ),
  ];

  await Promise.all(tableJobs);

  const { error: metaErr } = await client
    .from('pos_sync_meta')
    .upsert(mapped.syncMetaRow, { onConflict: 'store_id' });
  if (metaErr) throw new Error(`pos_sync_meta: ${metaErr.message}`);
}

export async function resetSupabaseStoreToState(seedState: PersistedState): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  const storeId = getStoreId();

  const tables = [
    'pos_users',
    'pos_products',
    'pos_customers',
    'pos_suppliers',
    'pos_invoices',
    'pos_returns',
    'pos_purchases',
    'pos_damaged_records',
    'pos_vouchers',
    'pos_eod_closings',
    'pos_notifications',
  ];

  await Promise.all(
    tables.map(async (t) => {
      const { error } = await client.from(t).delete().eq('store_id', storeId);
      if (error) throw new Error(`${t} reset: ${error.message}`);
    })
  );

  await upsertFullStateToSupabase(seedState);
}

export async function hydrateFromSupabase(
  localFallback: PersistedState
): Promise<{ state: PersistedState; seeded: boolean }> {
  const storeId = getStoreId();
  const fetched = await fetchAllTablesRaw(storeId);

  const isBrandNewStore =
    !fetched.settingsRow &&
    fetched.productsRows.length === 0 &&
    fetched.usersRows.length === 0;

  if (isBrandNewStore) {
    await upsertFullStateToSupabase(localFallback);
    return { state: localFallback, seeded: true };
  }

  return {
    state: mapSupabaseRowsToState(fetched, localFallback),
    seeded: false,
  };
}

export async function syncStateDiffToSupabase(
  prev: PersistedState | null,
  next: PersistedState
): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;

  if (!prev) {
    await upsertFullStateToSupabase(next);
    return;
  }

  const storeId = getStoreId();
  const mapped = mapStateToSupabaseRows(next, storeId, getDeviceClientId());
  const jobs: Promise<void>[] = [];

  if (prev.settings !== next.settings || prev.nextInvoiceSeq !== next.nextInvoiceSeq) {
    jobs.push(
      (async () => {
        const { error } = await client
          .from('pos_settings')
          .upsert(mapped.settingsRow, { onConflict: 'store_id' });
        if (error) throw new Error(`pos_settings: ${error.message}`);
      })()
    );
  }

  if (prev.users !== next.users) {
    jobs.push(
      syncTableCollection(
        'pos_users',
        storeId,
        mapped.usersRows,
        prev.users.map((u) => u.id),
        next.users.map((u) => u.id)
      )
    );
  }

  if (prev.products !== next.products) {
    jobs.push(
      syncTableCollection(
        'pos_products',
        storeId,
        mapped.productsRows,
        prev.products.map((p) => p.id),
        next.products.map((p) => p.id)
      )
    );
  }

  if (prev.customers !== next.customers) {
    jobs.push(
      syncTableCollection(
        'pos_customers',
        storeId,
        mapped.customersRows,
        prev.customers.map((c) => c.id),
        next.customers.map((c) => c.id)
      )
    );
  }

  if (prev.suppliers !== next.suppliers) {
    jobs.push(
      syncTableCollection(
        'pos_suppliers',
        storeId,
        mapped.suppliersRows,
        prev.suppliers.map((s) => s.id),
        next.suppliers.map((s) => s.id)
      )
    );
  }

  if (
    prev.savedDrafts !== next.savedDrafts ||
    prev.completedInvoices !== next.completedInvoices
  ) {
    jobs.push(
      syncTableCollection(
        'pos_invoices',
        storeId,
        mapped.invoicesRows,
        [...prev.savedDrafts, ...prev.completedInvoices].map((i) => i.id),
        [...next.savedDrafts, ...next.completedInvoices].map((i) => i.id)
      )
    );
  }

  if (prev.returns !== next.returns) {
    jobs.push(
      syncTableCollection(
        'pos_returns',
        storeId,
        mapped.returnsRows,
        prev.returns.map((r) => r.id),
        next.returns.map((r) => r.id)
      )
    );
  }

  if (prev.purchases !== next.purchases) {
    jobs.push(
      syncTableCollection(
        'pos_purchases',
        storeId,
        mapped.purchasesRows,
        prev.purchases.map((p) => p.id),
        next.purchases.map((p) => p.id)
      )
    );
  }

  if (prev.damagedRecords !== next.damagedRecords) {
    jobs.push(
      syncTableCollection(
        'pos_damaged_records',
        storeId,
        mapped.damagedRows,
        prev.damagedRecords.map((d) => d.id),
        next.damagedRecords.map((d) => d.id)
      )
    );
  }

  if (prev.vouchers !== next.vouchers) {
    jobs.push(
      syncTableCollection(
        'pos_vouchers',
        storeId,
        mapped.vouchersRows,
        prev.vouchers.map((v) => v.id),
        next.vouchers.map((v) => v.id)
      )
    );
  }

  if (prev.eodClosings !== next.eodClosings) {
    jobs.push(
      syncTableCollection(
        'pos_eod_closings',
        storeId,
        mapped.eodRows,
        prev.eodClosings.map((e) => e.id),
        next.eodClosings.map((e) => e.id)
      )
    );
  }

  if (prev.notifications !== next.notifications) {
    jobs.push(
      syncTableCollection(
        'pos_notifications',
        storeId,
        mapped.notificationsRows,
        prev.notifications.map((n) => n.id),
        next.notifications.slice(0, 80).map((n) => n.id)
      )
    );
  }

  if (jobs.length === 0 && prev.activeInvoice === next.activeInvoice) {
    return;
  }

  await Promise.all(jobs);

  const { error: metaErr } = await client
    .from('pos_sync_meta')
    .upsert(mapped.syncMetaRow, { onConflict: 'store_id' });
  if (metaErr) throw new Error(`pos_sync_meta: ${metaErr.message}`);
}

export function subscribeToStoreRealtime(
  onRemoteState: (remoteState: PersistedState) => void,
  fallbackBase: () => PersistedState
): () => void {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured) return () => {};

  const storeId = getStoreId();
  const selfDeviceId = getDeviceClientId();
  let pullTimer: number | null = null;
  let disposed = false;

  const schedulePull = () => {
    if (disposed) return;
    if (pullTimer !== null) window.clearTimeout(pullTimer);
    pullTimer = window.setTimeout(async () => {
      try {
        const fetched = await fetchAllTablesRaw(storeId);
        if (disposed) return;
        const remoteDeviceId = toStr(fetched.syncMetaRow?.last_device_id);
        if (remoteDeviceId && remoteDeviceId === selfDeviceId) return;
        const nextRemote = mapSupabaseRowsToState(fetched, fallbackBase());
        onRemoteState(nextRemote);
      } catch {
        // Ignore transient realtime pull error; next mutation/reconnect recovers
      }
    }, 350);
  };

  const channel = client
    .channel(`alamira-pos-sync-${storeId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'pos_sync_meta',
        filter: `store_id=eq.${storeId}`,
      },
      (payload) => {
        const newRow = payload.new as Record<string, unknown> | undefined;
        if (newRow && toStr(newRow.last_device_id) === selfDeviceId) {
          return;
        }
        schedulePull();
      }
    )
    .subscribe();

  return () => {
    disposed = true;
    if (pullTimer !== null) window.clearTimeout(pullTimer);
    void client.removeChannel(channel);
  };
}

/* ============================================================================
 * Optional Supabase Cloud Account Authentication Helpers
 * ============================================================================ */

export async function getSupabaseSessionUser(): Promise<User | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data } = await client.auth.getUser();
  return data.user ?? null;
}

export async function signInSupabaseEmail(
  email: string,
  password: string
): Promise<{ ok: true; user: User | null } | { ok: false; error: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: 'متغيرات Supabase غير مضافة في البيئة بعد' };
  }
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) return { ok: false, error: error.message };
  return { ok: true, user: data.user };
}

export async function signUpSupabaseEmail(
  email: string,
  password: string
): Promise<{ ok: true; user: User | null } | { ok: false; error: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: 'متغيرات Supabase غير مضافة في البيئة بعد' };
  }
  const { data, error } = await client.auth.signUp({ email, password });
  if (error) return { ok: false, error: error.message };
  return { ok: true, user: data.user };
}

export async function signOutSupabase(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  await client.auth.signOut();
}
