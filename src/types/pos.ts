export type PaymentMethod = 'cash' | 'bank' | 'card' | 'credit';

export type InvoiceStatus = 'draft' | 'saved' | 'completed' | 'returned';

export type NavTab = 'home' | 'customers' | 'sales' | 'inventory' | 'reports';

export type AppSection =
  | 'home'
  | 'sales_invoice'
  | 'sales_shortcuts'
  | 'sales_returns'
  | 'sales_proforma'
  | 'purchases_invoice'
  | 'inventory_cards'
  | 'inventory_stocktaking'
  | 'inventory_initial'
  | 'inventory_damaged'
  | 'inventory_prices'
  | 'customers'
  | 'accounts_eod'
  | 'accounts_statement'
  | 'accounts_payment'
  | 'accounts_receipt'
  | 'accounts_expenses'
  | 'accounts_withdrawals'
  | 'accounts_bank'
  | 'users'
  | 'reports'
  | 'online_orders'
  | 'online_products'
  | 'settings';

export type DiscountType = 'fixed' | 'percent';

export type ProductItemType = 'goods' | 'service' | 'bundle';

export interface PriceTier {
  minQty: number;
  price: number;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  company?: string;
  itemType?: ProductItemType;
  sku: string;
  barcode: string;
  extraBarcodes?: string[];
  hidden?: boolean;
  price: number;
  wholesalePrice?: number;
  minPrice?: number;
  costPrice: number;
  lastCost?: number;
  avgCost?: number;
  stock: number;
  location?: string;
  expiryDate?: string;
  priceTiers?: PriceTier[];
  image?: string;
  isShortcut?: boolean;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  city?: string;
  balance: number; // Outstanding credit balance
  totalPurchases: number;
  createdAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  phone: string;
  balance: number;
}

export interface InvoiceItem {
  id: string;
  productId: string;
  name: string;
  category: string;
  sku: string;
  unitPrice: number;
  costPrice?: number;
  quantity: number;
}

export interface Invoice {
  id: string;
  number: string; // e.g. "#000125"
  date: string; // e.g. "2026/12/13"
  time: string; // e.g. "09:41 ص"
  customerId: string | null;
  customerName: string | null;
  items: InvoiceItem[];
  discountType: DiscountType;
  discountValue: number;
  taxRate: number; // e.g. 0.15
  paymentMethod: PaymentMethod;
  paidAmount: number;
  hasCustomPaid: boolean;
  status: InvoiceStatus;
  notes?: string;
  createdAt: number;
  completedAt?: number;
}

export interface ReturnRecord {
  id: string;
  invoiceId?: string;
  invoiceNumber: string;
  customerId?: string | null;
  date: string;
  time: string;
  items: {
    productId: string;
    name: string;
    quantity: number;
    unitPrice: number;
    costPrice?: number;
  }[];
  refundTotal: number;
  taxRefunded?: number;
  cashRefunded?: number;
  creditReduced?: number;
  reason: string;
}

export interface PurchaseItem {
  productId: string;
  name: string;
  quantity: number;
  boxes?: number;
  unitCost: number;
}

export interface PurchaseRecord {
  id: string;
  number: string;
  orderNumber?: number;
  supplierId?: string;
  supplierName: string;
  supplierRef?: string;
  date: string;
  time: string;
  items: PurchaseItem[];
  totalCost: number;
  paidAmount: number;
  withdrawFromCash?: boolean;
  isPaid?: boolean;
  isReturn?: boolean;
  notes?: string;
}

export interface DamagedRecord {
  id: string;
  number: string;
  date: string;
  time: string;
  productId: string;
  productName: string;
  quantity: number;
  unitCost: number;
  totalLoss: number;
  reason: string;
}

export type VoucherType =
  | 'payment'
  | 'receipt'
  | 'expense'
  | 'withdrawal'
  | 'bank_withdrawal';

export interface AccountVoucher {
  id: string;
  number: string;
  type: VoucherType;
  amount: number;
  partyName: string; // Customer, supplier, expense category, or bank name
  customerId?: string;
  supplierId?: string;
  note: string;
  date: string;
  time: string;
  createdAt: number;
}

export type ThermalPaperWidth = '80mm' | '58mm';
export type InvoicePrintLayout = '80mm' | '58mm' | 'a4';

export interface UserPermissions {
  canOverridePrice: boolean;
  canNegativeStock: boolean;
  canGiveDiscount: boolean;
  canProcessReturns: boolean;
  canViewHomeDashboard: boolean;
  canViewProfits: boolean;
  canViewFinancials: boolean;
  canManageInventory: boolean;
  canManagePurchases: boolean;
  canManageUsers: boolean;
  canManageSettings: boolean;
}

export interface StoreUser extends UserPermissions {
  id: string;
  name: string;
  role: string;
  pin: string;
  active: boolean;
}

export interface EodClosingRecord {
  id: string;
  number: string;
  date: string;
  time: string;
  cashierName: string;
  expectedCash: number;
  actualCash: number;
  variance: number;
  netSales: number;
  netProfit: number;
  notes: string;
  createdAt: number;
}

export type NotificationType = 'stock' | 'sale' | 'system' | 'finance' | 'expiry' | 'debt';
export type NotificationPriority = 'critical' | 'warning' | 'info' | 'success';

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
  type: NotificationType;
  priority?: NotificationPriority;
  actionSection?: AppSection;
  actionLabel?: string;
  createdAt?: number;
}

export interface SmartAlert {
  id: string;
  category: 'stock' | 'expiry' | 'debt' | 'supplier';
  severity: 'critical' | 'warning' | 'info';
  title: string;
  message: string;
  badge: string;
  actionSection: AppSection;
  actionLabel: string;
}

export interface CashierSettings {
  storeName: string;
  storeSubtitle: string;
  storePhone?: string;
  storeAddress?: string;
  invoiceFooterNote?: string;
  cashierName: string;
  cashierRole: string;
  isOnline: boolean;
  allowNegativeStock: boolean;
  allowPriceOverride: boolean;
  allowDiscount: boolean;
  allowReturns: boolean;
  canViewHomeDashboard: boolean;
  canViewProfits: boolean;
  canViewFinancials: boolean;
  canManageInventory: boolean;
  canManagePurchases: boolean;
  canManageUsers: boolean;
  canManageSettings: boolean;
  taxEnabled: boolean;
  taxRate: number;
  openingCash: number;
  soundAlerts?: boolean;
  pushNotifications?: boolean;
  printerPaperWidth?: ThermalPaperWidth;
  autoPrintOnSale?: boolean;
  openCashDrawerOnPrint?: boolean;
  scannerBeepEnabled?: boolean;
}

export interface InvoiceTotals {
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  grandTotal: number;
  paidAmount: number;
  remainingAmount: number;
}

export type MyPayGatewayAlias =
  | 'moamalat'
  | 'masrafi-pay'
  | 'yasr-pay'
  | 'sahary-pay'
  | 'edfali'
  | 'sadad'
  | 'mobicash';

export type ShopOrderPaymentMethod = 'wallet' | 'mypay' | 'cod';
export type ShopOrderPaymentStatus = 'paid' | 'unpaid' | 'awaiting_payment' | 'refunded';
export type ShopOrderFulfillmentStatus =
  | 'awaiting_payment'
  | 'pending'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type ShopListingStatus = 'draft' | 'published' | 'hidden';

export interface ShopProductListing {
  id: string;
  productId: string;
  description: string;
  categoryOverride?: string;
  images: string[];
  status: ShopListingStatus;
  sortOrder: number;
  featured?: boolean;
  badgeText?: string;
  compareAtPrice?: number;
  createdAt: number;
  updatedAt: number;
}

export interface ShopAdminListingView {
  listing: ShopProductListing;
  productExists: boolean;
  posHidden: boolean;
  name: string;
  sku: string;
  barcode: string;
  posCategory: string;
  effectiveCategory: string;
  price: number;
  stock: number;
  costPrice: number;
  posImage?: string;
}

export interface ShopProductDTO {
  id: string;
  listingId?: string;
  name: string;
  description?: string;
  category: string;
  company?: string;
  itemType?: ProductItemType;
  sku: string;
  barcode: string;
  price: number;
  compareAtPrice?: number;
  stock: number;
  image?: string;
  images?: string[];
  isShortcut?: boolean;
  featured?: boolean;
  badgeText?: string;
  priceTiers?: PriceTier[];
}

export type ShopThemePresetId =
  | 'emerald_gold'
  | 'obsidian_gold'
  | 'sapphire_silver'
  | 'pearl_emerald';

export type ShopCatalogSortMode = 'featured' | 'price_asc' | 'price_desc' | 'in_stock';

export interface ShopHeroSlideConfig {
  id: string;
  badge: string;
  titleTop: string;
  titleGold: string;
  ctaLabel: string;
  image: string;
  filterKeyword?: string;
  enabled: boolean;
}

export interface ShopQuickServiceToggle {
  key: 'categories' | 'wallet' | 'deals' | 'warranty' | 'support';
  label: string;
  enabled: boolean;
}

export interface ShopStorefrontConfig {
  // Brand & Header
  storeNameOverride?: string;
  brandBadgeText: string;
  storeSubtitleOverride?: string;
  logoUrl?: string;
  announcementEnabled: boolean;
  announcementText: string;
  announcementBgColor: string;

  // Visual Theme
  themePreset: ShopThemePresetId;
  primaryColor: string;
  deepColor: string;
  accentColor: string;
  goldColor: string;
  backgroundColor: string;

  // Hero Carousel & Promo Strip
  heroSlides: ShopHeroSlideConfig[];
  promoBannerEnabled: boolean;
  promoBannerTitle: string;
  promoBannerSubtitle: string;
  promoBannerCta: string;

  // Sections & Catalog Display Preferences
  showQuickServices: boolean;
  quickServices: ShopQuickServiceToggle[];
  catalogSectionTitle: string;
  initialGridCount: number;
  defaultSortMode: ShopCatalogSortMode;
  hideOutOfStock: boolean;
  showStockBadge: boolean;
  categoryOrder: string[];
  hiddenCategories: string[];

  // Warranty, Support, Delivery & Checkout Operations
  warrantyTitle: string;
  warrantyItems: { title: string; body: string }[];
  supportPhone?: string;
  supportWhatsapp?: string;
  supportHours: string;
  deliveryFee: number;
  freeShippingThreshold: number;
  estimatedDeliveryText: string;
  enabledCities: string[];
  enabledPaymentMethods: ShopOrderPaymentMethod[];
  isStoreOpen: boolean;
  maintenanceMessage: string;
  updatedAt: number;
}

export interface ShopStoreMeta {
  storeName: string;
  storeSubtitle: string;
  storePhone: string;
  storeAddress: string;
  taxEnabled: boolean;
  taxRate: number;
  storefrontConfig?: ShopStorefrontConfig;
}

export interface ShopCustomerProfile {
  id: string;
  phone: string;
  fullName: string;
  city: string;
  walletBalance: number;
  createdAt: number;
  lastLoginAt: number;
}

export interface WalletTransaction {
  id: string;
  customerId: string;
  type: 'topup' | 'order_payment' | 'order_refund';
  amount: number;
  balanceAfter: number;
  reference: string;
  gateway?: MyPayGatewayAlias | 'wallet';
  note: string;
  createdAt: number;
}

export interface ShopOrderItem {
  productId: string;
  name: string;
  category: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  image?: string;
}

export interface ShopOrder {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  city: string;
  shippingAddress: string;
  notes?: string;
  items: ShopOrderItem[];
  subtotal: number;
  deliveryFee?: number;
  taxAmount: number;
  grandTotal: number;
  paymentMethod: ShopOrderPaymentMethod;
  paymentStatus: ShopOrderPaymentStatus;
  fulfillmentStatus: ShopOrderFulfillmentStatus;
  gateway?: MyPayGatewayAlias;
  mypayToken?: string;
  mypayCustom?: string;
  posInvoiceId?: string;
  stockDeducted: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ResalaSentRecord {
  id: string;
  code: string;
  region: string;
  number: string;
  content: string;
  source: 'message' | 'pin' | string;
  status: 'accepted' | 'sent' | 'delivered' | 'undelivered' | 'pending' | 'failed' | string;
  pages: number;
  env: string;
  created_at: string;
  updated_at: string;
}

