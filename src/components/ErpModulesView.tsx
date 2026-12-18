import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpFromLine,
  Bell,
  BellRing,
  Bluetooth,
  Camera,
  Check,
  ClipboardCheck,
  Cloud,
  CloudOff,
  Database,
  Download,
  Edit3,
  Eye,
  Landmark,
  LayoutGrid,
  Lock,
  LogOut,
  Minus,
  PackageCheck,
  PackageX,
  Percent,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  RotateCcw,
  Scale,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Upload,
  UserPlus,
  Volume2,
  VolumeX,
  Wallet,
  Wifi,
  X,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallBanner';
import { OnlineOrdersPanel } from './OnlineOrdersPanel';
import { OnlineProductsPanel } from './OnlineProductsPanel';
import { PurchaseInvoicePanel } from './PurchaseInvoicePanel';
import { CameraBarcodeModal } from './CameraBarcodeModal';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import {
  BulkPriceMode,
  calculateInvoiceTotals,
  canAccessSection,
  FinancialSummary,
  formatMoney,
  PersistedState,
  ROLE_PERMISSION_PRESETS,
  RolePresetKey,
  StartFromZeroOptions,
} from '../hooks/usePosStore';
import {
  getBrowserNotificationPermission,
  requestBrowserNotificationPermission,
} from '../utils/pwaNotifications';
import {
  AccountVoucher,
  AppSection,
  CashierSettings,
  Customer,
  DamagedRecord,
  EodClosingRecord,
  Invoice,
  Product,
  PurchaseItem,
  PurchaseRecord,
  StoreUser,
  Supplier,
  UserPermissions,
  VoucherType,
} from '../types/pos';

interface ErpModulesViewProps {
  section: AppSection;
  fullState: PersistedState;
  products: Product[];
  customers: Customer[];
  suppliers: Supplier[];
  savedDrafts: Invoice[];
  completedInvoices: Invoice[];
  purchases: PurchaseRecord[];
  damagedRecords: DamagedRecord[];
  vouchers: AccountVoucher[];
  eodClosings: EodClosingRecord[];
  users: StoreUser[];
  settings: CashierSettings;
  financialSummary: FinancialSummary;
  onBackToSales: () => void;
  onNavigate: (section: AppSection) => void;
  onToggleShortcut: (productId: string) => void;
  onAddShortcutToInvoice: (product: Product) => void;
  onLoadDraft: (draftId: string) => void;
  onDeleteDraft: (draftId: string) => void;
  onRecordMultiPurchase: (payload: {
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
  }) => PurchaseRecord | null;
  onUpdatePurchase: (
    purchaseId: string,
    payload: {
      supplierId?: string;
      supplierName: string;
      supplierRef?: string;
      date?: string;
      items: PurchaseItem[];
      paidAmount: number;
      withdrawFromCash: boolean;
      isPaid: boolean;
      notes?: string;
    }
  ) => void;
  onDeletePurchase: (purchaseId: string) => void;
  onAddSupplier: (name: string, phone: string) => void;
  onDeleteSupplier: (id: string) => void;
  onRecordDamaged: (productId: string, quantity: number, reason: string) => void;
  onDeleteDamaged: (id: string) => void;
  onUpdateProduct: (productId: string, patch: Partial<Product>) => void;
  onApplyStocktaking: (counts: Record<string, number>) => void;
  onBulkAdjustPrices: (payload: { category: string; mode: BulkPriceMode; percent: number }) => void;
  onAddVoucher: (
    type: VoucherType,
    amount: number,
    partyName: string,
    note: string,
    customerId?: string,
    supplierId?: string
  ) => void;
  onUpdateVoucher: (id: string, patch: Partial<AccountVoucher>) => void;
  onDeleteVoucher: (id: string) => void;
  onCloseEod: (actualCash: number, notes: string) => void;
  onDeleteEodClosing: (eodId: string) => void;
  onAddUser: (user: Omit<StoreUser, 'id'>) => void;
  onUpdateUser: (userId: string, patch: Partial<StoreUser>) => void;
  onDeleteUser: (userId: string) => void;
  onSwitchUser: (userId: string) => void;
  onUpdateUserPermissions: (userId: string, patch: Partial<StoreUser>) => void;
  onUpdateSettings: (patch: Partial<CashierSettings>) => void;
  onImportBackup: (rawJson: string) => boolean;
  onStartFromZero: (options: StartFromZeroOptions) => void;
  onResetAllData: () => void;
  pendingOfflineSync?: boolean;
  onTriggerTestNotification?: () => void;
  printerConnected?: boolean;
  printerName?: string;
  onOpenHardware?: () => void;
  supabaseConfigured?: boolean;
  cloudStatus?: 'connected' | 'syncing' | 'offline' | 'unconfigured' | 'error';
  cloudError?: string | null;
  lastSyncedAt?: number | null;
  supabaseUserEmail?: string | null;
  onSyncNow?: () => Promise<void>;
  onSignInCloud?: (email: string, password: string) => Promise<boolean>;
  onSignUpCloud?: (email: string, password: string) => Promise<boolean>;
  onSignOutCloud?: () => Promise<void>;
  onEndShiftAndLogout?: () => void;
  onOpenShop?: () => void;
  onReloadFromServerState?: () => Promise<void>;
}

const SectionBar: React.FC<{
  title: string;
  onBack: () => void;
  actions?: React.ReactNode;
}> = ({ title, onBack, actions }) => (
  <div className="flex flex-wrap items-center justify-between gap-2 mb-3 min-w-0">
    <h2 className="text-[15px] sm:text-[16px] font-extrabold text-[#17182D] min-w-0 flex-1 truncate">
      {title}
    </h2>
    <div className="flex flex-wrap items-center gap-1.5 max-w-full min-w-0">
      {actions}
      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-1 rounded-xl bg-white border border-[#E1E4FC] px-2.5 sm:px-3 py-1.5 text-[11.5px] sm:text-[12px] font-bold text-[#633BFA] whitespace-nowrap shrink-0"
      >
        <ArrowRight className="h-3.5 w-3.5 shrink-0" />
        <span>شاشة البيع</span>
      </button>
    </div>
  </div>
);

type LedgerCategory =
  | 'all'
  | 'sale'
  | 'purchase'
  | 'return'
  | 'receipt'
  | 'payment'
  | 'expense'
  | 'withdrawal'
  | 'bank_withdrawal'
  | 'damaged';

interface LedgerRow {
  id: string;
  category: Exclude<LedgerCategory, 'all'>;
  label: string;
  reference: string;
  party: string;
  date: string;
  time: string;
  note: string;
  amount: number;
  direction: 'in' | 'out' | 'neutral';
  sortKey: number;
  voucherId?: string;
}

function parseLedgerDateTime(dateStr: string, timeStr?: string): number {
  const normalizedDate = (dateStr || '').trim().replace(/\//g, '-');
  const baseMs = Date.parse(normalizedDate);
  if (!Number.isFinite(baseMs)) return 0;
  if (!timeStr) return baseMs;
  const match = timeStr.match(/(\d{1,2}):(\d{2})\s*([صمAMPM]*)/i);
  if (!match) return baseMs;
  let hours = parseInt(match[1], 10);
  const mins = parseInt(match[2], 10);
  const period = (match[3] || '').trim().toUpperCase();
  if ((period === 'م' || period === 'PM') && hours < 12) hours += 12;
  if ((period === 'ص' || period === 'AM') && hours === 12) hours = 0;
  return baseMs + (hours * 60 + mins) * 60 * 1000;
}

export const ErpModulesView: React.FC<ErpModulesViewProps> = ({
  section,
  fullState,
  products,
  customers,
  suppliers,
  savedDrafts,
  completedInvoices,
  purchases,
  damagedRecords,
  vouchers,
  eodClosings,
  users,
  settings,
  financialSummary,
  onBackToSales,
  onNavigate,
  onToggleShortcut,
  onAddShortcutToInvoice,
  onLoadDraft,
  onDeleteDraft,
  onRecordMultiPurchase,
  onUpdatePurchase,
  onDeletePurchase,
  onAddSupplier,
  onDeleteSupplier,
  onRecordDamaged,
  onDeleteDamaged,
  onUpdateProduct,
  onApplyStocktaking,
  onBulkAdjustPrices,
  onAddVoucher,
  onUpdateVoucher,
  onDeleteVoucher,
  onCloseEod,
  onDeleteEodClosing,
  onAddUser,
  onUpdateUser,
  onDeleteUser,
  onSwitchUser,
  onUpdateUserPermissions,
  onUpdateSettings,
  onImportBackup,
  onStartFromZero,
  onResetAllData,
  pendingOfflineSync = false,
  onTriggerTestNotification,
  printerConnected = false,
  printerName,
  onOpenHardware,
  supabaseConfigured = false,
  cloudStatus = 'unconfigured',
  cloudError = null,
  lastSyncedAt = null,
  supabaseUserEmail = null,
  onSyncNow,
  onSignInCloud,
  onSignUpCloud,
  onSignOutCloud,
  onEndShiftAndLogout,
  onOpenShop,
  onReloadFromServerState,
}) => {
  const isOnline = useOnlineStatus();
  const [notifPerm, setNotifPerm] = useState(() => getBrowserNotificationPermission());

  // Shortcuts filter state
  const [shortcutSearch, setShortcutSearch] = useState('');
  const [shortcutCat, setShortcutCat] = useState('الكل');

  // Proforma search state
  const [proformaSearch, setProformaSearch] = useState('');

  // Opening Cash & Bulk Initial Stock Balances
  const [openingCashInput, setOpeningCashInput] = useState(String(settings.openingCash));
  const [initialStockSearch, setInitialStockSearch] = useState('');
  const [openingStockDrafts, setOpeningStockDrafts] = useState<Record<string, string>>({});

  // Physical Stocktaking (الجرد الفعلي للمخزون) State
  const [stocktakeSearch, setStocktakeSearch] = useState('');
  const [stocktakeCameraOpen, setStocktakeCameraOpen] = useState(false);
  const [stocktakeCategory, setStocktakeCategory] = useState('الكل');
  const [stocktakeOnlyDiff, setStocktakeOnlyDiff] = useState(false);
  const [stocktakeCounts, setStocktakeCounts] = useState<Record<string, string>>({});
  const [stocktakeMessage, setStocktakeMessage] = useState<string | null>(null);

  // Damaged Form & Search State
  const [dmgProductId, setDmgProductId] = useState(products[0]?.id ?? '');
  const [dmgQty, setDmgQty] = useState('1');
  const [dmgReason, setDmgReason] = useState('تلف أثناء التخزين أو العرض');
  const [dmgSearch, setDmgSearch] = useState('');

  // Price Management & Bulk Adjust State
  const [priceSearch, setPriceSearch] = useState('');
  const [priceCategory, setPriceCategory] = useState('الكل');
  const [bulkCat, setBulkCat] = useState('الكل');
  const [bulkMode, setBulkMode] = useState<BulkPriceMode>('increase_pct');
  const [bulkPercent, setBulkPercent] = useState('10');
  const [priceEdits, setPriceEdits] = useState<
    Record<string, { price: string; cost: string; wholesale: string; minPrice: string }>
  >({});

  // Voucher Form & Edit State
  const [vchAmount, setVchAmount] = useState('');
  const [vchParty, setVchParty] = useState('');
  const [vchCustomerId, setVchCustomerId] = useState(
    customers.find((c) => c.balance > 0)?.id ?? customers[0]?.id ?? ''
  );
  const [vchSupplierId, setVchSupplierId] = useState(
    suppliers.find((s) => s.balance > 0)?.id ?? suppliers[0]?.id ?? ''
  );
  const [vchNote, setVchNote] = useState('');
  const [editingVoucherId, setEditingVoucherId] = useState<string | null>(null);
  const [editVchAmount, setEditVchAmount] = useState('');
  const [editVchParty, setEditVchParty] = useState('');
  const [editVchNote, setEditVchNote] = useState('');

  // EOD Form State (keeps synced when cashDrawerBalance updates)
  const [actualCashInput, setActualCashInput] = useState(
    formatMoney(financialSummary.cashDrawerBalance)
  );
  const [eodNotes, setEodNotes] = useState('');
  useEffect(() => {
    setActualCashInput(formatMoney(financialSummary.cashDrawerBalance));
  }, [financialSummary.cashDrawerBalance]);

  // Ledger Filter State
  const [ledgerFilter, setLedgerFilter] = useState<LedgerCategory>('all');
  const [ledgerSearch, setLedgerSearch] = useState('');

  // User Search, Add & Edit State
  const [userSearch, setUserSearch] = useState('');
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserPreset, setNewUserPreset] = useState<RolePresetKey>('cashier');
  const [newUserRole, setNewUserRole] = useState('كاشير مبيعات');
  const [newUserPin, setNewUserPin] = useState('');
  const [newUserPerms, setNewUserPerms] = useState<UserPermissions>(
    ROLE_PERMISSION_PRESETS.cashier.permissions
  );
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserRole, setEditUserRole] = useState('');
  const [editUserPin, setEditUserPin] = useState('');

  // Settings & Backup state
  const [storeNameInput, setStoreNameInput] = useState(settings.storeName);
  const [storeSubtitleInput, setStoreSubtitleInput] = useState(settings.storeSubtitle);
  const [storePhoneInput, setStorePhoneInput] = useState(settings.storePhone ?? '');
  const [storeAddressInput, setStoreAddressInput] = useState(settings.storeAddress ?? '');
  const [invoiceFooterNoteInput, setInvoiceFooterNoteInput] = useState(
    settings.invoiceFooterNote ?? ''
  );
  const [taxRatePctInput, setTaxRatePctInput] = useState(String(Math.round(settings.taxRate * 100)));
  const [confirmReset, setConfirmReset] = useState(false);
  const [cleanSlateModalMode, setCleanSlateModalMode] = useState<'full' | 'accounts_only' | null>(null);
  const [zeroStockOnClean, setZeroStockOnClean] = useState(false);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const restoreInputRef = useRef<HTMLInputElement>(null);
  const [cloudEmail, setCloudEmail] = useState('');
  const [cloudPassword, setCloudPassword] = useState('');
  const [cloudAuthMode, setCloudAuthMode] = useState<'signin' | 'signup'>('signin');
  const [cloudBusy, setCloudBusy] = useState(false);

  // Sync local form fields when settings or catalogs change externally (reset / clean slate / cloud sync)
  useEffect(() => {
    setOpeningCashInput(String(settings.openingCash));
    setStoreNameInput(settings.storeName);
    setStoreSubtitleInput(settings.storeSubtitle);
    setStorePhoneInput(settings.storePhone ?? '');
    setStoreAddressInput(settings.storeAddress ?? '');
    setInvoiceFooterNoteInput(settings.invoiceFooterNote ?? '');
    setTaxRatePctInput(String(Math.round(settings.taxRate * 100)));
  }, [
    settings.openingCash,
    settings.storeName,
    settings.storeSubtitle,
    settings.storePhone,
    settings.storeAddress,
    settings.invoiceFooterNote,
    settings.taxRate,
  ]);

  useEffect(() => {
    if (products.length === 0) {
      setDmgProductId('');
    } else if (!products.some((p) => p.id === dmgProductId)) {
      setDmgProductId(products[0].id);
    }
  }, [products, dmgProductId]);

  useEffect(() => {
    if (customers.length === 0) {
      setVchCustomerId('');
    } else if (!customers.some((c) => c.id === vchCustomerId)) {
      setVchCustomerId(customers.find((c) => c.balance > 0)?.id ?? customers[0].id);
    }
  }, [customers, vchCustomerId]);

  useEffect(() => {
    if (suppliers.length === 0) {
      setVchSupplierId('other');
    } else if (vchSupplierId !== 'other' && !suppliers.some((s) => s.id === vchSupplierId)) {
      setVchSupplierId(suppliers.find((s) => s.balance > 0)?.id ?? suppliers[0].id);
    }
  }, [suppliers, vchSupplierId]);

  const productCategories = useMemo(() => {
    const set = new Set<string>(['الكل']);
    for (const p of products) {
      if (p.category) set.add(p.category);
    }
    return Array.from(set);
  }, [products]);

  if (!canAccessSection(settings, section)) {
    return (
      <div className="px-4 py-12 flex flex-col items-center text-center gap-3">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#FFF5F5] text-[#ED4545] border border-[#F7C6C6]">
          <Lock className="h-7 w-7" />
        </div>
        <h2 className="text-[16px] font-extrabold text-[#17182D]">
          هذا القسم مقيد بصلاحيات الحساب الحالي
        </h2>
        <p className="text-[12.5px] text-[#565A85] max-w-[300px]">
          لا يملك المستخدم الحالي ({settings.cashierName}) صلاحية الوصول إلى هذه الشاشة. يمكنك تبديل المستخدم أو تعديل الصلاحيات من حساب المدير.
        </p>
        <button
          type="button"
          onClick={onBackToSales}
          className="h-11 px-6 rounded-2xl pos-gradient-primary text-white text-[13px] font-bold"
        >
          العودة إلى شاشة البيع
        </button>
      </div>
    );
  }

  /* 1. Sales Shortcuts Screen */
  if (section === 'sales_shortcuts') {
    const shortcuts = products.filter((p) => p.isShortcut);
    const filteredPool = products.filter((p) => {
      const catOk = shortcutCat === 'الكل' || p.category === shortcutCat;
      const q = shortcutSearch.trim().toLowerCase();
      const qOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q);
      return catOk && qOk;
    });

    return (
      <div className="px-3 sm:px-3.5 pt-3.5 pb-6 min-w-0 w-full">
        <SectionBar title="شاشة إعداد الاختصارات السريعة" onBack={onBackToSales} />

        <div className="bg-white rounded-[20px] p-3.5 border border-[#E1E4FC] pos-card-shadow mb-3 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
            <div className="flex items-center gap-2 text-[13px] font-bold text-[#17182D]">
              <LayoutGrid className="h-4 w-4 text-[#633BFA] shrink-0" />
              <span>الاختصارات النشطة ({shortcuts.length})</span>
            </div>
            <span className="text-[10.5px] font-semibold text-[#8589B5]">
              اضغط لإضافة الصنف للفاتورة
            </span>
          </div>
          {shortcuts.length === 0 ? (
            <div className="py-4 text-center text-[12px] text-[#8589B5]">
              لم تقم بتحديد أي اختصارات بعد — اختر من القائمة أدناه
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 min-w-0">
              {shortcuts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onAddShortcutToInvoice(p)}
                  className="min-w-0 rounded-2xl bg-[#F5F3FF] border border-[#DED5FF] p-2.5 text-right active:scale-95 transition-transform"
                >
                  <div className="text-[12.5px] font-bold text-[#17182D] truncate">{p.name}</div>
                  <div className="mt-1 flex items-center justify-between gap-1 text-[11px] tabular-nums">
                    <span className="font-extrabold text-[#633BFA] truncate">
                      {formatMoney(p.price)} د.ل
                    </span>
                    <span
                      className={`font-semibold shrink-0 ${
                        p.stock > 0 ? 'text-[#159447]' : 'text-[#ED4545]'
                      }`}
                    >
                      متاح: {p.stock}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-[20px] p-3.5 border border-[#E1E4FC] pos-card-shadow min-w-0">
          <h3 className="text-[13px] font-bold text-[#17182D] mb-2">تحديد الأصناف في الاختصارات</h3>

          <div className="flex items-center gap-2 rounded-2xl bg-[#F8F9FF] px-3 h-10 border border-[#E1E4FC] mb-2 min-w-0">
            <Search className="h-4 w-4 text-[#8589B5] shrink-0" />
            <input
              type="text"
              value={shortcutSearch}
              onChange={(e) => setShortcutSearch(e.target.value)}
              placeholder="ابحث بالاسم أو الباركود..."
              className="flex-1 min-w-0 w-full bg-transparent text-[12.5px] text-[#17182D] outline-none"
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-2 mb-2 pos-scroll">
            {productCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setShortcutCat(cat)}
                className={`shrink-0 rounded-xl px-2.5 py-1 text-[11px] font-bold ${
                  shortcutCat === cat
                    ? 'bg-[#633BFA] text-white'
                    : 'bg-[#F1F2FF] text-[#565A85]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2">
            {filteredPool.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onToggleShortcut(p.id)}
                className="flex items-center justify-between rounded-2xl border border-[#ECEEFF] p-2.5 text-right hover:bg-[#F8F9FF]"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-bold text-[#17182D] truncate">{p.name}</div>
                  <div className="text-[11px] text-[#8589B5] tabular-nums">
                    {p.category} · {formatMoney(p.price)} د.ل · رصيد: {p.stock}
                  </div>
                </div>
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                    p.isShortcut ? 'bg-[#633BFA] text-white' : 'bg-[#F1F2FF] text-[#8589B5]'
                  }`}
                >
                  <Star className="h-4 w-4" />
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  /* 2. Proforma / Draft Invoices */
  if (section === 'sales_proforma') {
    const q = proformaSearch.trim().toLowerCase();
    const filteredDrafts = savedDrafts.filter(
      (d) =>
        !q ||
        d.number.toLowerCase().includes(q) ||
        (d.customerName ?? 'عميل نقدي').toLowerCase().includes(q)
    );
    const draftsTotalValue = savedDrafts.reduce(
      (sum, d) => sum + calculateInvoiceTotals(d, settings.taxEnabled).grandTotal,
      0
    );

    return (
      <div className="px-3 sm:px-5 pt-3 sm:pt-4 pb-6 flex flex-col gap-3 min-w-0 w-full">
        <SectionBar title="الفواتير المبدئية (المسودات)" onBack={onBackToSales} />

        <div className="grid grid-cols-2 gap-2 min-w-0">
          <div className="min-w-0 pos-gradient-primary rounded-[18px] p-3 text-white pos-purple-shadow">
            <div className="text-[11px] text-[#DFDBFF]">عدد الفواتير المعلقة</div>
            <div className="mt-1 text-[20px] font-extrabold tabular-nums">
              {savedDrafts.length} فاتورة
            </div>
          </div>
          <div className="min-w-0 bg-white rounded-[18px] p-3 border border-[#E1E4FC] pos-card-shadow">
            <div className="text-[11px] text-[#8589B5]">القيمة الإجمالية للمسودات</div>
            <div className="mt-1 text-[18px] font-extrabold text-[#17182D] tabular-nums truncate">
              {formatMoney(draftsTotalValue)} د.ل
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-2xl bg-white px-3.5 h-10 border border-[#E1E4FC] pos-card-shadow min-w-0">
          <Search className="h-4 w-4 text-[#8589B5] shrink-0" />
          <input
            type="text"
            value={proformaSearch}
            onChange={(e) => setProformaSearch(e.target.value)}
            placeholder="ابحث برقم الفاتورة المبدئية أو اسم العميل..."
            className="flex-1 min-w-0 w-full bg-transparent text-[12.5px] text-[#17182D] outline-none"
          />
        </div>

        <div className="bg-white rounded-[20px] p-3.5 border border-[#E1E4FC] pos-card-shadow">
          {filteredDrafts.length === 0 ? (
            <div className="py-8 text-center text-[13px] text-[#8589B5]">
              لا توجد فواتير مبدئية محفوظة حالياً. يمكنك حفظ أي فاتورة من زر "حفظ" في شاشة المبيعات.
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {filteredDrafts.map((d) => {
                const t = calculateInvoiceTotals(d, settings.taxEnabled);
                return (
                  <div
                    key={d.id}
                    className="rounded-2xl border border-[#ECEEFF] p-3 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-[13.5px] font-bold text-[#17182D] tabular-nums truncate">
                          {d.number} · {d.customerName ?? 'عميل نقدي'}
                        </div>
                        <div className="text-[11.5px] text-[#8589B5]">
                          {d.date} · {d.time} · {d.items.length} أصناف
                        </div>
                      </div>
                      <span className="text-[14px] font-extrabold text-[#633BFA] tabular-nums shrink-0">
                        {formatMoney(t.grandTotal)} د.ل
                      </span>
                    </div>

                    <div className="rounded-xl bg-[#F8F9FF] px-2.5 py-2 text-[11px] text-[#565A85] flex flex-wrap gap-x-3 gap-y-1">
                      {d.items.slice(0, 4).map((it) => (
                        <span key={it.id}>
                          • {it.name} (×{it.quantity})
                        </span>
                      ))}
                      {d.items.length > 4 && (
                        <span className="text-[#633BFA] font-bold">
                          +{d.items.length - 4} أصناف أخرى
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onLoadDraft(d.id);
                          onBackToSales();
                        }}
                        className="flex-1 rounded-xl pos-gradient-primary py-2 text-[12px] font-bold text-white"
                      >
                        استكمال الفاتورة في شاشة البيع
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteDraft(d.id)}
                        aria-label={`حذف المسودة ${d.number}`}
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF5F5] text-[#ED4545] hover:bg-[#FEECEC]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  /* 3. Purchases Invoice (Full Multi-Item Purchase + Returns + Suppliers) */
  if (section === 'purchases_invoice') {
    return (
      <PurchaseInvoicePanel
        products={products}
        suppliers={suppliers}
        purchases={purchases}
        vouchers={vouchers}
        onBackToSales={onBackToSales}
        onNavigate={onNavigate}
        onRecordMultiPurchase={onRecordMultiPurchase}
        onUpdatePurchase={onUpdatePurchase}
        onDeletePurchase={onDeletePurchase}
        onAddSupplier={onAddSupplier}
        onDeleteSupplier={onDeleteSupplier}
      />
    );
  }

  /* 3a. Online Storefront Products Management (إدارة منتجات المتجر) */
  if (section === 'online_products') {
    return (
      <OnlineProductsPanel
        posProducts={products}
        onBackToSales={onBackToSales}
        onNavigate={onNavigate}
        onOpenShop={onOpenShop}
        onReloadFromServerState={onReloadFromServerState}
      />
    );
  }

  /* 3b. Online Storefront Orders Panel */
  if (section === 'online_orders') {
    return (
      <OnlineOrdersPanel
        onBackToSales={onBackToSales}
        onNavigate={onNavigate}
        onOpenShop={onOpenShop}
        onReloadFromServerState={onReloadFromServerState}
      />
    );
  }

  /* 3b. Inventory Physical Stocktaking (الجرد الفعلي للمخزون) */
  if (section === 'inventory_stocktaking') {
    const categories = ['الكل', ...Array.from(new Set(products.map((p) => p.category)))];
    const q = stocktakeSearch.trim().toLowerCase();

    const getCountValue = (p: Product) => {
      const raw = stocktakeCounts[p.id];
      if (raw === undefined) return p.stock;
      const parsed = parseInt(raw, 10);
      return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
    };

    let modifiedItems = 0;
    let surplusUnits = 0;
    let shortageUnits = 0;
    let netDiffCost = 0;

    for (const p of products) {
      const actual = getCountValue(p);
      const diff = actual - p.stock;
      if (diff !== 0) {
        modifiedItems += 1;
        if (diff > 0) surplusUnits += diff;
        else shortageUnits += Math.abs(diff);
        netDiffCost += diff * p.costPrice;
      }
    }

    const filteredProducts = products.filter((p) => {
      if (stocktakeCategory !== 'الكل' && p.category !== stocktakeCategory) return false;
      if (stocktakeOnlyDiff && getCountValue(p) === p.stock) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.location ?? '').toLowerCase().includes(q)
      );
    });

    const handleResetToBook = () => {
      const next: Record<string, string> = {};
      for (const p of products) next[p.id] = String(p.stock);
      setStocktakeCounts(next);
      setStocktakeMessage(null);
    };

    const handleZeroFiltered = () => {
      const next: Record<string, string> = { ...stocktakeCounts };
      for (const p of filteredProducts) next[p.id] = '0';
      setStocktakeCounts(next);
      setStocktakeMessage(null);
    };

    const handleApplyAll = () => {
      const parsed: Record<string, number> = {};
      for (const p of products) {
        parsed[p.id] = getCountValue(p);
      }
      onApplyStocktaking(parsed);
      setStocktakeCounts({});
      setStocktakeMessage(
        modifiedItems > 0
          ? `تم اعتماد الجرد وتحديث أرصدة ${modifiedItems} صنف بنجاح`
          : 'تم اعتماد الجرد — جميع الكميات مطابقة للدفتري'
      );
    };

    return (
      <div className="px-3 sm:px-5 pt-3 sm:pt-4 pb-6 flex flex-col gap-3 min-w-0 w-full">
        <SectionBar
          title="الجرد الفعلي للمخزون"
          onBack={onBackToSales}
          actions={
            <button
              type="button"
              onClick={() => onNavigate('inventory_cards')}
              className="rounded-xl bg-[#EEF0FF] border border-[#DCE0FA] px-2.5 sm:px-3 py-1.5 text-[11.5px] font-bold text-[#3155F5] whitespace-nowrap shrink-0"
            >
              بطاقة صنف
            </button>
          }
        />

        {/* KPI Summary Cards */}
        <div className="grid grid-cols-3 gap-2 min-w-0">
          <div className="bg-white rounded-2xl p-3 border border-[#E1E4FC] pos-card-shadow text-center">
            <div className="text-[10.5px] sm:text-[11px] font-semibold text-[#8589B5]">
              أصناف معدلة
            </div>
            <div className="mt-0.5 text-[16px] sm:text-[18px] font-extrabold text-[#633BFA] tabular-nums">
              {modifiedItems} <span className="text-[11px] font-semibold text-[#8589B5]">/ {products.length}</span>
            </div>
          </div>

          <div className="bg-[#FFF5F5] rounded-2xl p-3 border border-[#F7C6C6] text-center">
            <div className="text-[10.5px] sm:text-[11px] font-semibold text-[#ED4545]">
              العجز (ناقص)
            </div>
            <div className="mt-0.5 text-[16px] sm:text-[18px] font-extrabold text-[#ED4545] tabular-nums">
              -{shortageUnits} قطعة
            </div>
          </div>

          <div className="bg-[#E9F7EE] rounded-2xl p-3 border border-[#BFEAD0] text-center">
            <div className="text-[10.5px] sm:text-[11px] font-semibold text-[#159447]">
              الزيادة (فائض)
            </div>
            <div className="mt-0.5 text-[16px] sm:text-[18px] font-extrabold text-[#159447] tabular-nums">
              +{surplusUnits} قطعة
            </div>
          </div>
        </div>

        {/* Search & Quick Helpers */}
        <div className="bg-white rounded-[20px] p-3 border border-[#E1E4FC] pos-card-shadow flex flex-col gap-2.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <div className="flex-1 min-w-[200px] flex items-center gap-2 rounded-xl bg-[#F8F9FF] px-3 h-10 border border-[#E1E4FC]">
              <Search className="h-4 w-4 text-[#8589B5] shrink-0" />
              <input
                type="text"
                value={stocktakeSearch}
                onChange={(e) => setStocktakeSearch(e.target.value)}
                placeholder="بحث بالاسم أو الباركود أو الموقع..."
                className="w-full min-w-0 bg-transparent text-[12.5px] outline-none"
              />
              <button
                type="button"
                onClick={() => setStocktakeCameraOpen(true)}
                aria-label="مسح باركود الصنف بالكاميرا للجرد"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EEF0FF] text-[#633BFA] hover:bg-[#E2E6FF]"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleResetToBook}
                className="h-10 px-2.5 rounded-xl bg-[#EEF0FF] text-[#3155F5] text-[11.5px] font-bold flex items-center gap-1 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>مطابقة الدفتري</span>
              </button>
              <button
                type="button"
                onClick={handleZeroFiltered}
                className="h-10 px-2.5 rounded-xl bg-[#FFF5E8] border border-[#FED7AA] text-[#D97706] text-[11.5px] font-bold whitespace-nowrap"
              >
                تصفير للجرد الأعمى
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pos-scroll pb-0.5">
            <button
              type="button"
              onClick={() => setStocktakeOnlyDiff((v) => !v)}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-[11.5px] font-bold transition-colors ${
                stocktakeOnlyDiff
                  ? 'bg-[#ED4545] text-white'
                  : 'bg-[#F8F9FF] border border-[#E1E4FC] text-[#565A85]'
              }`}
            >
              فروقات فقط ({modifiedItems})
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setStocktakeCategory(cat)}
                className={`shrink-0 rounded-xl px-3 py-1.5 text-[11.5px] font-bold transition-colors ${
                  stocktakeCategory === cat
                    ? 'bg-[#633BFA] text-white'
                    : 'bg-[#F8F9FF] border border-[#E1E4FC] text-[#565A85]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {stocktakeMessage && (
          <div className="rounded-2xl bg-[#E9F7EE] border border-[#BFEAD0] px-3.5 py-2.5 text-[12.5px] font-bold text-[#159447] flex items-center justify-between gap-2">
            <span>{stocktakeMessage}</span>
            <button
              type="button"
              onClick={() => setStocktakeMessage(null)}
              className="text-[#159447]/70 hover:text-[#159447]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Product Stocktaking Grid */}
        {filteredProducts.length === 0 ? (
          <div className="bg-white rounded-[20px] p-6 border border-[#E1E4FC] text-center text-[12.5px] text-[#8589B5]">
            لا توجد أصناف مطابقة لخيارات البحث أو الفلتر
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 min-w-0">
            {filteredProducts.map((p) => {
              const actual = getCountValue(p);
              const diff = actual - p.stock;
              const diffCost = diff * p.costPrice;
              return (
                <div
                  key={p.id}
                  className={`bg-white rounded-2xl p-3 border pos-card-shadow flex flex-col gap-2 min-w-0 ${
                    diff !== 0 ? 'border-[#633BFA]/45 ring-1 ring-[#633BFA]/10' : 'border-[#E1E4FC]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 min-w-0">
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-bold text-[#17182D] truncate">{p.name}</div>
                      <div className="text-[11px] text-[#8589B5] tabular-nums truncate">
                        {p.category} · {p.location ? `رف ${p.location} · ` : ''}باركود {p.barcode || p.sku}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-xl px-2 py-0.5 text-[11px] font-extrabold tabular-nums ${
                        diff === 0
                          ? 'bg-[#F4F5FF] text-[#8589B5]'
                          : diff > 0
                          ? 'bg-[#E9F7EE] text-[#159447]'
                          : 'bg-[#FFF5F5] text-[#ED4545]'
                      }`}
                    >
                      {diff === 0 ? 'مطابق' : diff > 0 ? `زيادة +${diff}` : `عجز ${diff}`}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F8F9FF] px-2.5 py-2 border border-[#ECEEFF]">
                    <div className="text-[11px] leading-tight">
                      <div className="text-[#8589B5]">الرصيد الدفتري</div>
                      <div className="font-extrabold text-[#17182D] tabular-nums text-[12.5px]">
                        {p.stock} قطعة
                      </div>
                      {diff !== 0 && (
                        <div
                          className={`text-[10.5px] font-bold tabular-nums ${
                            diff > 0 ? 'text-[#159447]' : 'text-[#ED4545]'
                          }`}
                        >
                          أثر التكلفة: {diffCost > 0 ? '+' : ''}
                          {formatMoney(diffCost)} د.ل
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setStocktakeCounts((prev) => ({
                            ...prev,
                            [p.id]: String(Math.max(0, actual - 1)),
                          }))
                        }
                        aria-label="إنقاص"
                        className="h-9 w-9 rounded-xl bg-white border border-[#DCE0FA] text-[#211C50] flex items-center justify-center active:scale-95"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <input
                        type="number"
                        min="0"
                        value={stocktakeCounts[p.id] ?? String(p.stock)}
                        onChange={(e) =>
                          setStocktakeCounts((prev) => ({ ...prev, [p.id]: e.target.value }))
                        }
                        className="w-16 h-9 rounded-xl border border-[#DCE0FA] bg-white px-2 text-center text-[13px] font-extrabold text-[#17182D] tabular-nums outline-none focus:border-[#633BFA]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setStocktakeCounts((prev) => ({
                            ...prev,
                            [p.id]: String(actual + 1),
                          }))
                        }
                        aria-label="زيادة"
                        className="h-9 w-9 rounded-xl bg-white border border-[#DCE0FA] text-[#211C50] flex items-center justify-center active:scale-95"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Apply Stocktaking Action Card */}
        <div className="bg-white rounded-[20px] p-3.5 border border-[#E1E4FC] pos-card-shadow flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="text-[12px]">
            <div className="font-bold text-[#17182D]">
              صافي أثر الجرد على قيمة المخزون:
              <span
                className={`mr-1.5 tabular-nums font-extrabold ${
                  netDiffCost === 0
                    ? 'text-[#565A85]'
                    : netDiffCost > 0
                    ? 'text-[#159447]'
                    : 'text-[#ED4545]'
                }`}
              >
                {netDiffCost > 0 ? '+' : ''}
                {formatMoney(netDiffCost)} د.ل
              </span>
            </div>
            <div className="text-[11px] text-[#8589B5]">
              سيتم تحديث كميات المخزون الفعلية ومزامنتها تلقائياً عند الاعتماد
            </div>
          </div>

          <button
            type="button"
            onClick={handleApplyAll}
            className="h-11 px-5 rounded-2xl pos-gradient-primary pos-purple-shadow text-white text-[13px] font-bold flex items-center justify-center gap-2 shrink-0"
          >
            <ClipboardCheck className="h-4 w-4" />
            <span>اعتماد الجرد وتعديل المخزون</span>
          </button>
        </div>

        {stocktakeCameraOpen && (
          <CameraBarcodeModal
            title="مسح باركود الصنف للجرد"
            onDetected={(scanned) => setStocktakeSearch(scanned)}
            onClose={() => setStocktakeCameraOpen(false)}
          />
        )}
      </div>
    );
  }

  /* 4. Inventory Initial Data (Opening Cash + Bulk Opening Stock Balances + Category Valuation) */
  if (section === 'inventory_initial') {
    const categoriesMap = new Map<string, { count: number; value: number }>();
    for (const p of products) {
      const cur = categoriesMap.get(p.category) ?? { count: 0, value: 0 };
      categoriesMap.set(p.category, {
        count: cur.count + p.stock,
        value: cur.value + p.stock * p.costPrice,
      });
    }

    const q = initialStockSearch.trim().toLowerCase();
    const filteredProducts = products.filter(
      (p) => !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)
    );

    const handleSaveOpeningBalances = () => {
      const counts: Record<string, number> = {};
      for (const [id, val] of Object.entries(openingStockDrafts)) {
        const parsed = parseInt(val, 10);
        if (Number.isFinite(parsed) && parsed >= 0) {
          counts[id] = parsed;
        }
      }
      if (Object.keys(counts).length > 0) {
        onApplyStocktaking(counts);
        setOpeningStockDrafts({});
      }
    };

    return (
      <div className="px-3 sm:px-5 pt-3 sm:pt-4 pb-6 flex flex-col gap-3 min-w-0 w-full">
        <SectionBar title="البيانات الأولية والأرصدة الافتتاحية" onBack={onBackToSales} />

        <div className="bg-white rounded-[20px] p-3.5 border border-[#E1E4FC] pos-card-shadow min-w-0">
          <div className="flex items-center gap-2 text-[13.5px] font-bold text-[#17182D] mb-2.5">
            <Database className="h-4 w-4 text-[#3155F5] shrink-0" />
            <span>الرصيد الافتتاحي لدرج النقدية</span>
          </div>
          <div className="flex items-center gap-2 min-w-0">
            <input
              type="number"
              step="0.01"
              value={openingCashInput}
              onChange={(e) => setOpeningCashInput(e.target.value)}
              className="flex-1 min-w-0 w-full h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[14px] font-bold tabular-nums outline-none"
            />
            <button
              type="button"
              onClick={() => onUpdateSettings({ openingCash: parseFloat(openingCashInput) || 0 })}
              className="h-10 px-3.5 sm:px-4 rounded-xl pos-gradient-primary text-white text-[12px] sm:text-[12.5px] font-bold shrink-0 whitespace-nowrap"
            >
              حفظ الرصيد
            </button>
          </div>
        </div>

        <div className="bg-white rounded-[20px] p-3.5 border border-[#E1E4FC] pos-card-shadow min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 text-[13.5px] font-bold text-[#17182D] min-w-0">
              <PackageCheck className="h-4 w-4 text-[#633BFA] shrink-0" />
              <span className="truncate">إدخال أرصدة أول المدة للأصناف</span>
            </div>
            {Object.keys(openingStockDrafts).length > 0 && (
              <button
                type="button"
                onClick={handleSaveOpeningBalances}
                className="rounded-xl pos-gradient-primary px-3 py-1.5 text-[11.5px] font-bold text-white shrink-0 whitespace-nowrap"
              >
                اعتماد ({Object.keys(openingStockDrafts).length})
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 rounded-2xl bg-[#F8F9FF] px-3 h-9 border border-[#E1E4FC] mb-2.5 min-w-0">
            <Search className="h-3.5 w-3.5 text-[#8589B5] shrink-0" />
            <input
              type="text"
              value={initialStockSearch}
              onChange={(e) => setInitialStockSearch(e.target.value)}
              placeholder="بحث في الأصناف..."
              className="flex-1 min-w-0 w-full bg-transparent text-[12px] outline-none"
            />
          </div>

          <div className="flex flex-col gap-2 max-h-[290px] overflow-y-auto pos-scroll min-w-0">
            {filteredProducts.map((p) => {
              const draftVal = openingStockDrafts[p.id] ?? String(p.stock);
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-[#ECEEFF] px-2.5 py-2 min-w-0"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-[12.5px] font-bold text-[#17182D] truncate">{p.name}</div>
                    <div className="text-[10.5px] text-[#8589B5] tabular-nums truncate">
                      التكلفة: {formatMoney(p.costPrice)} د.ل · الحالي: {p.stock}
                    </div>
                  </div>
                  <input
                    type="number"
                    min="0"
                    value={draftVal}
                    onChange={(e) =>
                      setOpeningStockDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))
                    }
                    className="w-20 shrink-0 h-9 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-2 text-center text-[13px] font-extrabold tabular-nums outline-none"
                  />
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-[20px] p-3.5 border border-[#E1E4FC] pos-card-shadow">
          <h3 className="text-[13.5px] font-bold text-[#17182D] mb-2.5">تقييم الأقسام والمخزون</h3>
          <div className="flex flex-col gap-2">
            {Array.from(categoriesMap.entries()).map(([cat, info]) => (
              <div
                key={cat}
                className="flex items-center justify-between rounded-2xl border border-[#ECEEFF] p-3"
              >
                <div>
                  <div className="text-[13px] font-bold text-[#17182D]">{cat}</div>
                  <div className="text-[11px] text-[#8589B5] tabular-nums">
                    إجمالي القطع: {info.count}
                  </div>
                </div>
                <span className="text-[13px] font-bold text-[#159447] tabular-nums">
                  {formatMoney(info.value)} د.ل
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  /* 5. Damaged Stock Invoice */
  if (section === 'inventory_damaged') {
    const selectedDmgProd = products.find((p) => p.id === dmgProductId) ?? products[0];
    const dmgQtyNum = parseInt(dmgQty, 10) || 0;
    const totalDamagedUnits = damagedRecords.reduce((s, d) => s + d.quantity, 0);
    const dq = dmgSearch.trim().toLowerCase();
    const filteredDamaged = damagedRecords.filter(
      (d) =>
        !dq ||
        d.number.toLowerCase().includes(dq) ||
        d.productName.toLowerCase().includes(dq) ||
        d.reason.toLowerCase().includes(dq)
    );

    return (
      <div className="px-3 sm:px-5 pt-3 sm:pt-4 pb-6 flex flex-col gap-3 min-w-0 w-full">
        <SectionBar
          title="فاتورة تالف مخزني"
          onBack={onBackToSales}
          actions={
            <button
              type="button"
              onClick={() => window.print()}
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-white border border-[#E1E4FC] text-[#633BFA]"
              aria-label="طباعة سجل التالف"
            >
              <Printer className="h-4 w-4" />
            </button>
          }
        />

        <div className="grid grid-cols-2 gap-2 min-w-0">
          <div className="min-w-0 rounded-[18px] bg-[#ED4545] p-3 text-white shadow-sm">
            <div className="text-[11px] text-white/85">إجمالي خسائر التالف</div>
            <div className="mt-1 text-[19px] font-extrabold tabular-nums truncate">
              {formatMoney(financialSummary.totalDamagedLoss)} د.ل
            </div>
          </div>
          <div className="min-w-0 bg-white rounded-[18px] p-3 border border-[#E1E4FC] pos-card-shadow">
            <div className="text-[11px] text-[#8589B5]">إجمالي القطع التالفة</div>
            <div className="mt-1 text-[19px] font-extrabold text-[#17182D] tabular-nums truncate">
              {totalDamagedUnits} قطعة
            </div>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!selectedDmgProd || selectedDmgProd.stock <= 0 || dmgQtyNum <= 0) return;
            onRecordDamaged(selectedDmgProd.id, dmgQtyNum, dmgReason);
            setDmgQty('1');
          }}
          className="bg-white rounded-[22px] p-3.5 border border-[#E1E4FC] pos-card-shadow flex flex-col gap-3 min-w-0"
        >
          <div className="flex items-center gap-2 text-[13.5px] font-bold text-[#ED4545]">
            <PackageX className="h-4 w-4 shrink-0" />
            <span>إتلاف كمية وخصمها من المخزون وصافي الربح</span>
          </div>

          {products.length === 0 ? (
            <div className="rounded-2xl bg-[#F8F9FF] border border-[#E1E4FC] p-3 text-center flex flex-col items-center gap-2">
              <span className="text-[12px] text-[#8589B5]">لا توجد أصناف مسجلة في المخزون حالياً</span>
              <button
                type="button"
                onClick={() => onNavigate('inventory_cards')}
                className="h-9 px-3 rounded-xl pos-gradient-primary text-white text-[11.5px] font-bold"
              >
                إضافة أصناف للمخزون
              </button>
            </div>
          ) : (
            <select
              value={selectedDmgProd?.id ?? ''}
              onChange={(e) => setDmgProductId(e.target.value)}
              className="w-full min-w-0 h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13px] font-bold outline-none"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (المتاح: {p.stock} · التكلفة: {formatMoney(p.costPrice)} د.ل)
                </option>
              ))}
            </select>
          )}

          <div className="grid grid-cols-2 gap-2 min-w-0">
            <input
              type="number"
              min="1"
              required
              value={dmgQty}
              onChange={(e) => setDmgQty(e.target.value)}
              placeholder="الكمية التالفة"
              className="h-10 min-w-0 w-full rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13px] font-bold tabular-nums outline-none"
            />
            <input
              type="text"
              value={dmgReason}
              onChange={(e) => setDmgReason(e.target.value)}
              placeholder="السبب"
              className="h-10 min-w-0 w-full rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13px] outline-none"
            />
          </div>

          {selectedDmgProd && selectedDmgProd.stock <= 0 && (
            <div className="flex items-center gap-1.5 rounded-xl bg-[#FFF5F5] border border-[#FEECEC] px-3 py-2 text-[11.5px] font-bold text-[#ED4545]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>لا يوجد رصيد متاح لهذا الصنف لتسجيل تالف.</span>
            </div>
          )}

          {selectedDmgProd && dmgQtyNum > selectedDmgProd.stock && selectedDmgProd.stock > 0 && (
            <div className="flex items-center gap-1.5 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] px-3 py-2 text-[11.5px] font-bold text-[#D97706]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>سيتم خصم المتاح فقط ({selectedDmgProd.stock} قطعة).</span>
            </div>
          )}

          <button
            type="submit"
            disabled={!selectedDmgProd || selectedDmgProd.stock <= 0}
            className="h-11 rounded-2xl bg-[#ED4545] disabled:opacity-50 text-white text-[13.5px] font-bold"
          >
            اعتماد فاتورة التالف
          </button>
        </form>

        <div className="bg-white rounded-[20px] p-3.5 border border-[#E1E4FC] pos-card-shadow min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <h3 className="text-[13.5px] font-bold text-[#17182D]">
              سجل التالف ({filteredDamaged.length})
            </h3>
            <div className="flex items-center gap-1.5 rounded-xl bg-[#F8F9FF] px-2.5 h-8 border border-[#E1E4FC] w-full sm:w-44 min-w-0">
              <Search className="h-3.5 w-3.5 text-[#8589B5] shrink-0" />
              <input
                type="text"
                value={dmgSearch}
                onChange={(e) => setDmgSearch(e.target.value)}
                placeholder="بحث في التالف..."
                className="flex-1 min-w-0 w-full bg-transparent text-[11.5px] outline-none"
              />
            </div>
          </div>

          {filteredDamaged.length === 0 ? (
            <div className="py-5 text-center text-[12px] text-[#8589B5]">
              لا توجد فواتير تالف مطابقة
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {filteredDamaged.map((d) => (
                <div
                  key={d.id}
                  className="rounded-2xl border border-[#FEECEC] bg-[#FFF8F8] p-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-bold text-[#17182D] truncate">
                      {d.number} · {d.productName} (×{d.quantity})
                    </div>
                    <div className="text-[11px] text-[#8589B5] truncate">
                      {d.date} · {d.reason}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[12.5px] font-bold text-[#ED4545] tabular-nums">
                      -{formatMoney(d.totalLoss)} د.ل
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteDamaged(d.id)}
                      aria-label={`حذف سجل التالف ${d.number}`}
                      className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#ED4545] border border-[#FEECEC]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  /* 6. Price Management & Bulk Price Adjustment */
  if (section === 'inventory_prices') {
    const q = priceSearch.trim().toLowerCase();
    const filteredProducts = products.filter((p) => {
      const catOk = priceCategory === 'الكل' || p.category === priceCategory;
      const qOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q);
      return catOk && qOk;
    });

    return (
      <div className="px-3 sm:px-5 pt-3 sm:pt-4 pb-6 flex flex-col gap-3 min-w-0 w-full">
        <SectionBar title="تغيير الأسعار وهوامش الربح" onBack={onBackToSales} />

        {/* Bulk Price Adjustment Tool */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onBulkAdjustPrices({
              category: bulkCat,
              mode: bulkMode,
              percent: parseFloat(bulkPercent) || 0,
            });
            setPriceEdits({});
          }}
          className="bg-white rounded-[20px] p-3.5 border border-[#DED5FF] pos-card-shadow flex flex-col gap-2.5 min-w-0"
        >
          <div className="flex items-center gap-2 text-[13.5px] font-bold text-[#633BFA]">
            <Percent className="h-4 w-4 shrink-0" />
            <span>تعديل جماعي لأسعار البيع</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 min-w-0">
            <select
              value={bulkCat}
              onChange={(e) => setBulkCat(e.target.value)}
              className="h-9 min-w-0 w-full rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-2 text-[12px] font-bold outline-none"
            >
              {productCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={bulkMode}
              onChange={(e) => setBulkMode(e.target.value as BulkPriceMode)}
              className="h-9 min-w-0 w-full rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-2 text-[11.5px] font-bold outline-none"
            >
              <option value="increase_pct">زيادة %</option>
              <option value="decrease_pct">تخفيض %</option>
              <option value="markup_from_cost">هامش فوق التكلفة %</option>
            </select>
            <input
              type="number"
              min="1"
              max="500"
              value={bulkPercent}
              onChange={(e) => setBulkPercent(e.target.value)}
              placeholder="النسبة %"
              className="col-span-2 sm:col-span-1 h-9 min-w-0 w-full rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-2.5 text-[12.5px] font-extrabold text-center tabular-nums outline-none"
            />
          </div>
          <button
            type="submit"
            className="h-10 rounded-xl pos-gradient-primary text-white text-[12.5px] font-bold"
          >
            تطبيق التعديل الجماعي على الأسعار
          </button>
        </form>

        {/* Search & Category Filter */}
        <div className="flex items-center gap-2 rounded-2xl bg-white px-3.5 h-10 border border-[#E1E4FC] pos-card-shadow min-w-0">
          <Search className="h-4 w-4 text-[#8589B5] shrink-0" />
          <input
            type="text"
            value={priceSearch}
            onChange={(e) => setPriceSearch(e.target.value)}
            placeholder="بحث في الأصناف بالاسم أو الكود..."
            className="flex-1 min-w-0 w-full bg-transparent text-[12.5px] outline-none"
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1 pos-scroll">
          {productCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setPriceCategory(cat)}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-[11.5px] font-bold ${
                priceCategory === cat
                  ? 'bg-[#633BFA] text-white'
                  : 'bg-white border border-[#E1E4FC] text-[#565A85]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2.5">
          {filteredProducts.map((p) => {
            const edit = priceEdits[p.id] ?? {
              price: String(p.price),
              cost: String(p.costPrice),
              wholesale: String(p.wholesalePrice ?? p.price),
              minPrice: String(p.minPrice ?? 0),
            };
            const pNum = parseFloat(edit.price) || 0;
            const cNum = parseFloat(edit.cost) || 0;
            const wNum = parseFloat(edit.wholesale) || 0;
            const mNum = parseFloat(edit.minPrice) || 0;
            const margin = pNum - cNum;
            const marginPct = pNum > 0 ? Math.round((margin / pNum) * 100) : 0;

            return (
              <div
                key={p.id}
                className="bg-white rounded-[20px] p-3 border border-[#E1E4FC] pos-card-shadow"
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Tag className="h-4 w-4 text-[#633BFA] shrink-0" />
                    <span className="text-[13.5px] font-bold text-[#17182D] truncate">{p.name}</span>
                  </div>
                  <span
                    className={`text-[11px] font-bold tabular-nums shrink-0 ${
                      margin >= 0 ? 'text-[#159447]' : 'text-[#ED4545]'
                    }`}
                  >
                    الربح: {formatMoney(margin)} د.ل ({marginPct}%)
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 mb-2">
                  <div>
                    <label className="block text-[10px] text-[#8589B5] mb-0.5">التكلفة</label>
                    <input
                      type="number"
                      step="0.01"
                      value={edit.cost}
                      onChange={(e) =>
                        setPriceEdits((prev) => ({
                          ...prev,
                          [p.id]: { ...edit, cost: e.target.value },
                        }))
                      }
                      className="w-full h-9 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-2.5 text-[12.5px] font-bold tabular-nums outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#8589B5] mb-0.5">سعر البيع</label>
                    <input
                      type="number"
                      step="0.01"
                      value={edit.price}
                      onChange={(e) =>
                        setPriceEdits((prev) => ({
                          ...prev,
                          [p.id]: { ...edit, price: e.target.value },
                        }))
                      }
                      className="w-full h-9 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-2.5 text-[12.5px] font-bold tabular-nums outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#8589B5] mb-0.5">سعر الجملة</label>
                    <input
                      type="number"
                      step="0.01"
                      value={edit.wholesale}
                      onChange={(e) =>
                        setPriceEdits((prev) => ({
                          ...prev,
                          [p.id]: { ...edit, wholesale: e.target.value },
                        }))
                      }
                      className="w-full h-9 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-2.5 text-[12.5px] font-bold tabular-nums outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#8589B5] mb-0.5">أقل سعر مسموح</label>
                    <input
                      type="number"
                      step="0.01"
                      value={edit.minPrice}
                      onChange={(e) =>
                        setPriceEdits((prev) => ({
                          ...prev,
                          [p.id]: { ...edit, minPrice: e.target.value },
                        }))
                      }
                      className="w-full h-9 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-2.5 text-[12.5px] font-bold tabular-nums outline-none"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateProduct(p.id, {
                      price: Math.max(0, pNum),
                      costPrice: Math.max(0, cNum),
                      wholesalePrice: Math.max(0, wNum),
                      minPrice: Math.max(0, mNum),
                    })
                  }
                  className="w-full h-9 rounded-xl pos-gradient-primary text-white text-[12px] font-bold"
                >
                  حفظ أسعار الصنف
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  /* 7. Accounts: End of Day (Z-Report + Close Shift Action) */
  if (section === 'accounts_eod') {
    const actualVal = parseFloat(actualCashInput) || 0;
    const variance = actualVal - financialSummary.cashDrawerBalance;

    return (
      <div className="px-3 sm:px-5 pt-3 sm:pt-4 pb-6 min-w-0 w-full">
        <SectionBar
          title="إنهاء الوردية وحساب آخر اليوم"
          onBack={onBackToSales}
          actions={
            <button
              type="button"
              onClick={() => window.print()}
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-white border border-[#E1E4FC] text-[#633BFA]"
              aria-label="طباعة تقرير الإقفال"
            >
              <Printer className="h-4 w-4" />
            </button>
          }
        />

        <div className="pos-gradient-total rounded-[22px] p-4 text-white pos-purple-shadow mb-3 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] text-[#DFDBFF]">صافي النقدية المتوقعة بالدرج</span>
            <Wallet className="h-5 w-5 text-[#B4A7FF] shrink-0" />
          </div>
          <div className="mt-1.5 text-[26px] font-extrabold tabular-nums">
            {formatMoney(financialSummary.cashDrawerBalance)} د.ل
          </div>
          <div className="mt-2 pt-2 border-t border-white/15 grid grid-cols-2 gap-2 text-[11px] min-w-0">
            <div className="min-w-0">
              <span className="text-[#DFDBFF]">ذمم العملاء: </span>
              <span className="font-bold tabular-nums">
                {formatMoney(financialSummary.totalReceivables)} د.ل
              </span>
            </div>
            <div className="min-w-0">
              <span className="text-[#DFDBFF]">مستحقات الموردين: </span>
              <span className="font-bold tabular-nums">
                {formatMoney(financialSummary.totalPayables)} د.ل
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-[22px] p-3.5 border border-[#E1E4FC] pos-card-shadow divide-y divide-[#F1F2FF] text-[12px] sm:text-[12.5px] mb-3.5 min-w-0">
          <div className="flex justify-between gap-2 py-2">
            <span className="text-[#565A85] min-w-0">الرصيد الافتتاحي</span>
            <span className="font-bold tabular-nums shrink-0">{formatMoney(settings.openingCash)} د.ل</span>
          </div>
          <div className="flex justify-between gap-2 py-2">
            <span className="text-[#565A85] min-w-0">المبيعات النقدية المحصلة</span>
            <span className="font-bold text-[#159447] tabular-nums shrink-0">
              +{formatMoney(financialSummary.cashSalesPaid)} د.ل
            </span>
          </div>
          <div className="flex justify-between gap-2 py-2">
            <span className="text-[#565A85] min-w-0">مبيعات البطاقة والمصرف</span>
            <span className="font-bold text-[#3155F5] tabular-nums shrink-0">
              {formatMoney(financialSummary.bankCardSalesPaid)} د.ل
            </span>
          </div>
          <div className="flex justify-between gap-2 py-2">
            <span className="text-[#565A85] min-w-0">إيصالات القبض (تحصيل ذمم)</span>
            <span className="font-bold text-[#159447] tabular-nums shrink-0">
              +{formatMoney(financialSummary.totalReceipts)} د.ل
            </span>
          </div>
          <div className="flex justify-between gap-2 py-2">
            <span className="text-[#565A85] min-w-0">المرتجعات النقدية</span>
            <span className="font-bold text-[#ED4545] tabular-nums shrink-0">
              -{formatMoney(financialSummary.cashRefunds)} د.ل
            </span>
          </div>
          <div className="flex justify-between gap-2 py-2">
            <span className="text-[#565A85] min-w-0">مشتريات مسددة من الخزينة</span>
            <span className="font-bold text-[#ED4545] tabular-nums shrink-0">
              -{formatMoney(financialSummary.cashPurchasesPaid)} د.ل
            </span>
          </div>
          <div className="flex justify-between gap-2 py-2">
            <span className="text-[#565A85] min-w-0">المصاريف وإيصالات الدفع</span>
            <span className="font-bold text-[#ED4545] tabular-nums shrink-0">
              -{formatMoney(financialSummary.totalExpenses + financialSummary.totalPaymentsOut)} د.ل
            </span>
          </div>
          <div className="flex justify-between gap-2 py-2">
            <span className="text-[#565A85] min-w-0">المسحوبات والتحويل المصرفي</span>
            <span className="font-bold text-[#F59A27] tabular-nums shrink-0">
              -
              {formatMoney(
                financialSummary.totalWithdrawals + financialSummary.totalBankWithdrawals
              )}{' '}
              د.ل
            </span>
          </div>
          <div className="flex justify-between gap-2 py-2">
            <span className="font-bold text-[#17182D] min-w-0">صافي الربح الفعلي للفترة</span>
            <span
              className={`font-extrabold tabular-nums shrink-0 ${
                financialSummary.netProfit >= 0 ? 'text-[#159447]' : 'text-[#ED4545]'
              }`}
            >
              {formatMoney(financialSummary.netProfit)} د.ل
            </span>
          </div>
        </div>

        {/* Shift Closing Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onCloseEod(actualVal, eodNotes);
            setEodNotes('');
          }}
          className="bg-white rounded-[22px] p-3.5 border border-[#E1E4FC] pos-card-shadow flex flex-col gap-2.5 mb-3.5 min-w-0"
        >
          <div className="text-[13.5px] font-bold text-[#17182D]">اعتماد إقفال الوردية (Z-Report)</div>
          <div className="grid grid-cols-2 gap-2 min-w-0">
            <div className="min-w-0">
              <label className="block text-[11px] font-semibold text-[#565A85] mb-1 truncate">
                النقدية الفعلية بالدرج
              </label>
              <input
                type="number"
                step="0.01"
                value={actualCashInput}
                onChange={(e) => setActualCashInput(e.target.value)}
                className="w-full min-w-0 h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13.5px] font-bold tabular-nums outline-none"
              />
            </div>
            <div className="min-w-0 rounded-xl bg-[#F8F9FF] border border-[#ECEEFF] px-3 py-1.5 flex flex-col justify-center">
              <span className="text-[10.5px] text-[#8589B5] truncate">العجز / الزيادة</span>
              <span
                className={`text-[13.5px] font-extrabold tabular-nums truncate ${
                  Math.abs(variance) < 0.01
                    ? 'text-[#159447]'
                    : variance < 0
                    ? 'text-[#ED4545]'
                    : 'text-[#3155F5]'
                }`}
              >
                {variance > 0 ? '+' : ''}
                {formatMoney(variance)} د.ل
              </span>
            </div>
          </div>
          <input
            type="text"
            value={eodNotes}
            onChange={(e) => setEodNotes(e.target.value)}
            placeholder="ملاحظات الإقفال (اختياري)"
            className="h-10 min-w-0 w-full rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13px] outline-none"
          />
          <div className={`grid gap-2 ${onEndShiftAndLogout ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
            <button
              type="submit"
              className="h-11 rounded-2xl pos-gradient-primary text-white text-[12.5px] font-bold px-3"
            >
              اعتماد وحفظ الإقفال
            </button>
            {onEndShiftAndLogout && (
              <button
                type="button"
                onClick={() => {
                  onCloseEod(actualVal, eodNotes);
                  setEodNotes('');
                  onEndShiftAndLogout();
                }}
                className="h-11 rounded-2xl bg-[#171B46] text-white text-[12px] font-bold px-3"
              >
                إقفال الوردية وتسجيل خروج
              </button>
            )}
          </div>
        </form>

        {eodClosings.length > 0 && (
          <div className="bg-white rounded-[20px] p-3.5 border border-[#E1E4FC] pos-card-shadow">
            <h3 className="text-[13.5px] font-bold text-[#17182D] mb-2">
              سجل الإقفالات السابقة ({eodClosings.length})
            </h3>
            <div className="flex flex-col gap-2">
              {eodClosings.map((c) => (
                <div
                  key={c.id}
                  className="rounded-2xl border border-[#ECEEFF] p-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-[12.5px] font-bold text-[#17182D] tabular-nums truncate">
                      {c.number} · {c.cashierName}
                    </div>
                    <div className="text-[11px] text-[#8589B5] truncate">
                      {c.date} · {c.time} · صافي الربح: {formatMoney(c.netProfit)} د.ل
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="text-left">
                      <div className="text-[12.5px] font-bold text-[#159447] tabular-nums">
                        {formatMoney(c.actualCash)} د.ل
                      </div>
                      <div className="text-[10.5px] text-[#8589B5] tabular-nums">
                        فارق: {formatMoney(c.variance)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteEodClosing(c.id)}
                      aria-label={`حذف الإقفال ${c.number}`}
                      className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF5F5] text-[#ED4545]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  /* 8. Accounts: General Filterable Ledger Statement */
  if (section === 'accounts_statement') {
    const voucherLabels: Record<VoucherType, string> = {
      payment: 'إيصال دفع',
      receipt: 'إيصال قبض',
      expense: 'مصروفات',
      withdrawal: 'مسحوبات',
      bank_withdrawal: 'سحب مصرفي',
    };

    const allLedgerRows: LedgerRow[] = [];

    for (const v of vouchers) {
      allLedgerRows.push({
        id: `v-${v.id}`,
        category: v.type,
        label: voucherLabels[v.type],
        reference: v.number,
        party: v.partyName,
        date: v.date,
        time: v.time,
        note: v.note,
        amount: v.amount,
        direction: v.type === 'receipt' ? 'in' : 'out',
        sortKey: v.createdAt || 0,
        voucherId: v.id,
      });
    }

    for (const inv of completedInvoices) {
      const t = calculateInvoiceTotals(inv, settings.taxEnabled);
      allLedgerRows.push({
        id: `s-${inv.id}`,
        category: 'sale',
        label: 'فاتورة مبيعات',
        reference: inv.number,
        party: inv.customerName ?? 'عميل نقدي',
        date: inv.date,
        time: inv.time,
        note:
          t.remainingAmount > 0
            ? `مدفوع ${formatMoney(t.paidAmount)} · آجل ${formatMoney(t.remainingAmount)} د.ل`
            : `مدفوع بالكامل (${formatMoney(t.paidAmount)} د.ل)`,
        amount: t.grandTotal,
        direction: 'in',
        sortKey: inv.createdAt || parseLedgerDateTime(inv.date, inv.time),
      });
    }

    for (const pur of purchases) {
      allLedgerRows.push({
        id: `p-${pur.id}`,
        category: 'purchase',
        label: pur.isReturn ? 'مرتجع مشتريات' : 'فاتورة مشتريات',
        reference: pur.number,
        party: pur.supplierName,
        date: pur.date,
        time: pur.time,
        note: `${pur.items.length} أصناف · مسدد ${formatMoney(pur.paidAmount)}`,
        amount: pur.totalCost,
        direction: pur.isReturn ? 'in' : 'out',
        sortKey: parseLedgerDateTime(pur.date, pur.time),
      });
    }

    for (const ret of fullState.returns) {
      const linkedInv = completedInvoices.find(
        (i) => i.id === ret.invoiceId || i.number === ret.invoiceNumber
      );
      allLedgerRows.push({
        id: `r-${ret.id}`,
        category: 'return',
        label: 'مرتجع مبيعات',
        reference: ret.invoiceNumber,
        party: linkedInv?.customerName ?? 'عميل نقدي',
        date: ret.date,
        time: ret.time,
        note: ret.reason,
        amount: ret.refundTotal,
        direction: 'out',
        sortKey: parseLedgerDateTime(ret.date, ret.time),
      });
    }

    for (const dmg of damagedRecords) {
      allLedgerRows.push({
        id: `d-${dmg.id}`,
        category: 'damaged',
        label: 'تالف مخزني',
        reference: dmg.number,
        party: dmg.productName,
        date: dmg.date,
        time: dmg.time,
        note: `${dmg.quantity} قطعة · ${dmg.reason}`,
        amount: dmg.totalLoss,
        direction: 'out',
        sortKey: parseLedgerDateTime(dmg.date, dmg.time),
      });
    }

    allLedgerRows.sort((a, b) => b.sortKey - a.sortKey);

    const lq = ledgerSearch.trim().toLowerCase();
    const filteredRows = allLedgerRows.filter((row) => {
      const catOk = ledgerFilter === 'all' || row.category === ledgerFilter;
      const qOk =
        !lq ||
        row.reference.toLowerCase().includes(lq) ||
        row.party.toLowerCase().includes(lq) ||
        row.label.toLowerCase().includes(lq) ||
        row.note.toLowerCase().includes(lq);
      return catOk && qOk;
    });

    const totalInflows = filteredRows
      .filter((r) => r.direction === 'in')
      .reduce((s, r) => s + r.amount, 0);
    const totalOutflows = filteredRows
      .filter((r) => r.direction === 'out')
      .reduce((s, r) => s + r.amount, 0);
    const netLedger = totalInflows - totalOutflows;

    const handleExportLedgerCsv = () => {
      const header = ['المرجع', 'النوع', 'الطرف / البند', 'التاريخ', 'الملاحظة', 'الاتجاه', 'المبلغ'];
      const lines = filteredRows.map((r) => [
        r.reference,
        r.label,
        `"${r.party.replace(/"/g, '""')}"`,
        r.date,
        `"${(r.note || '').replace(/"/g, '""')}"`,
        r.direction === 'in' ? 'وارد' : 'صادر',
        r.amount.toFixed(2),
      ]);
      const csv = '\uFEFF' + [header.join(','), ...lines.map((l) => l.join(','))].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `general-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    };

    const filterTabs: { id: LedgerCategory; label: string }[] = [
      { id: 'all', label: 'الكل' },
      { id: 'sale', label: 'مبيعات' },
      { id: 'purchase', label: 'مشتريات' },
      { id: 'return', label: 'مرتجعات' },
      { id: 'receipt', label: 'قبض' },
      { id: 'payment', label: 'دفع' },
      { id: 'expense', label: 'مصاريف' },
      { id: 'withdrawal', label: 'مسحوبات' },
      { id: 'bank_withdrawal', label: 'مصرفي' },
      { id: 'damaged', label: 'تالف' },
    ];

    return (
      <div className="px-3 sm:px-5 pt-3 sm:pt-4 pb-6 flex flex-col gap-3 min-w-0 w-full">
        <SectionBar
          title="كشف الحساب العام الموحد"
          onBack={onBackToSales}
          actions={
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleExportLedgerCsv}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white border border-[#E1E4FC] text-[#159447]"
                aria-label="تصدير CSV"
              >
                <Download className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white border border-[#E1E4FC] text-[#633BFA]"
                aria-label="طباعة كشف الحساب"
              >
                <Printer className="h-4 w-4" />
              </button>
            </div>
          }
        />

        <div className="grid grid-cols-3 gap-1.5 sm:gap-2 text-center min-w-0">
          <div className="min-w-0 rounded-2xl bg-[#E9F7EE] p-2 sm:p-2.5 border border-[#C6EDD3]">
            <div className="text-[10.5px] font-semibold text-[#159447]">الوارد</div>
            <div className="mt-0.5 text-[12.5px] sm:text-[13px] font-extrabold text-[#159447] tabular-nums truncate">
              +{formatMoney(totalInflows)}
            </div>
          </div>
          <div className="min-w-0 rounded-2xl bg-[#FFF5F5] p-2 sm:p-2.5 border border-[#FEECEC]">
            <div className="text-[10.5px] font-semibold text-[#ED4545]">الصادر</div>
            <div className="mt-0.5 text-[12.5px] sm:text-[13px] font-extrabold text-[#ED4545] tabular-nums truncate">
              -{formatMoney(totalOutflows)}
            </div>
          </div>
          <div className="min-w-0 rounded-2xl bg-white p-2 sm:p-2.5 border border-[#E1E4FC] pos-card-shadow">
            <div className="text-[10.5px] font-semibold text-[#8589B5]">الصافي</div>
            <div
              className={`mt-0.5 text-[12.5px] sm:text-[13px] font-extrabold tabular-nums truncate ${
                netLedger >= 0 ? 'text-[#3155F5]' : 'text-[#ED4545]'
              }`}
            >
              {netLedger >= 0 ? '+' : ''}
              {formatMoney(netLedger)}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-[11px] min-w-0">
          <div className="min-w-0 rounded-xl bg-[#F8F9FF] border border-[#E1E4FC] px-2.5 sm:px-3 py-2 flex items-center justify-between gap-1">
            <span className="text-[#565A85] font-semibold truncate">رصيد الخزينة</span>
            <span className="font-extrabold text-[#17182D] tabular-nums shrink-0">
              {formatMoney(financialSummary.cashDrawerBalance)} د.ل
            </span>
          </div>
          <div className="min-w-0 rounded-xl bg-[#F8F9FF] border border-[#E1E4FC] px-2.5 sm:px-3 py-2 flex items-center justify-between gap-1">
            <span className="text-[#565A85] font-semibold truncate">صافي الربح</span>
            <span
              className={`font-extrabold tabular-nums shrink-0 ${
                financialSummary.netProfit >= 0 ? 'text-[#159447]' : 'text-[#ED4545]'
              }`}
            >
              {formatMoney(financialSummary.netProfit)} د.ل
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-2xl bg-white px-3.5 h-10 border border-[#E1E4FC] pos-card-shadow min-w-0">
          <Search className="h-4 w-4 text-[#8589B5] shrink-0" />
          <input
            type="text"
            value={ledgerSearch}
            onChange={(e) => setLedgerSearch(e.target.value)}
            placeholder="بحث برقم السند أو الفاتورة أو الطرف..."
            className="flex-1 min-w-0 w-full bg-transparent text-[12.5px] outline-none"
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1 pos-scroll">
          {filterTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setLedgerFilter(t.id)}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-[11.5px] font-bold ${
                ledgerFilter === t.id
                  ? 'pos-gradient-primary text-white'
                  : 'bg-white border border-[#E1E4FC] text-[#565A85]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="bg-white rounded-[22px] p-3.5 border border-[#E1E4FC] pos-card-shadow flex flex-col gap-2">
          <div className="flex items-center gap-2 text-[13.5px] font-bold text-[#17182D] mb-1">
            <Scale className="h-4 w-4 text-[#3155F5]" />
            <span>القيود والحركات المالية ({filteredRows.length})</span>
          </div>

          {filteredRows.length === 0 ? (
            <div className="py-6 text-center text-[12.5px] text-[#8589B5]">
              لا توجد حركات مالية مطابقة
            </div>
          ) : (
            filteredRows.map((row) => (
              <div
                key={row.id}
                className="flex items-center justify-between rounded-2xl border border-[#ECEEFF] p-2.5 gap-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[12.5px] font-bold text-[#17182D] truncate">
                    {row.label} ({row.reference}) · {row.party}
                  </div>
                  <div className="text-[10.5px] text-[#8589B5] truncate">
                    {row.date} {row.time ? `· ${row.time}` : ''} {row.note ? `· ${row.note}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`text-[13px] font-extrabold tabular-nums ${
                      row.direction === 'in' ? 'text-[#159447]' : 'text-[#ED4545]'
                    }`}
                  >
                    {row.direction === 'in' ? '+' : '-'}
                    {formatMoney(row.amount)} د.ل
                  </span>
                  {row.voucherId && (
                    <button
                      type="button"
                      onClick={() => onDeleteVoucher(row.voucherId!)}
                      aria-label={`حذف السند ${row.reference}`}
                      className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF5F5] text-[#ED4545]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  /* 9. Accounts Vouchers (Payment / Receipt / Expenses / Withdrawals / Bank) */
  if (
    section === 'accounts_payment' ||
    section === 'accounts_receipt' ||
    section === 'accounts_expenses' ||
    section === 'accounts_withdrawals' ||
    section === 'accounts_bank'
  ) {
    const configMap: Record<
      string,
      {
        title: string;
        type: VoucherType;
        partyLabel: string;
        partyPlaceholder: string;
        icon: React.ComponentType<{ className?: string }>;
        accent: string;
      }
    > = {
      accounts_payment: {
        title: 'إيصال دفع (صرف نقدي لمورد)',
        type: 'payment',
        partyLabel: 'اسم المستفيد / المورد',
        partyPlaceholder: 'مثال: شركة التقنية الحديثة',
        icon: ArrowUpFromLine,
        accent: 'text-[#ED4545]',
      },
      accounts_receipt: {
        title: 'إيصال قبض (تحصيل من عميل)',
        type: 'receipt',
        partyLabel: 'العميل',
        partyPlaceholder: 'اسم العميل',
        icon: ArrowDownToLine,
        accent: 'text-[#159447]',
      },
      accounts_expenses: {
        title: 'تسجيل مصاريف تشغيلية',
        type: 'expense',
        partyLabel: 'بند المصروف',
        partyPlaceholder: 'مثال: إيجار، كهرباء، رواتب، إنترنت',
        icon: Receipt,
        accent: 'text-[#F59A27]',
      },
      accounts_withdrawals: {
        title: 'مسحوبات شخصية / مالك',
        type: 'withdrawal',
        partyLabel: 'اسم المستلم',
        partyPlaceholder: 'مثال: مسحوبات الشريك',
        icon: ArrowLeftRight,
        accent: 'text-[#633BFA]',
      },
      accounts_bank: {
        title: 'سحب / إيداع مصرفي',
        type: 'bank_withdrawal',
        partyLabel: 'المصرف / الحساب',
        partyPlaceholder: 'مثال: مصرف الجمهورية - حساب المتجر',
        icon: Landmark,
        accent: 'text-[#0284C7]',
      },
    };

    const cfg = configMap[section];
    const VIcon = cfg.icon;
    const filteredVouchers = vouchers.filter((v) => v.type === cfg.type);
    const totalVoucherAmount = filteredVouchers.reduce((s, v) => s + v.amount, 0);

    return (
      <div className="px-3 sm:px-5 pt-3 sm:pt-4 pb-6 min-w-0 w-full">
        <SectionBar
          title={cfg.title}
          onBack={onBackToSales}
          actions={
            <button
              type="button"
              onClick={() => window.print()}
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-white border border-[#E1E4FC] text-[#633BFA]"
              aria-label="طباعة السندات"
            >
              <Printer className="h-4 w-4" />
            </button>
          }
        />

        <div className="bg-white rounded-[18px] p-3 border border-[#E1E4FC] pos-card-shadow mb-3 flex flex-wrap items-center justify-between gap-2 min-w-0">
          <span className="text-[12px] font-semibold text-[#565A85]">
            إجمالي سندات هذا البند ({filteredVouchers.length})
          </span>
          <span className={`text-[16px] font-extrabold tabular-nums shrink-0 ${cfg.accent}`}>
            {formatMoney(totalVoucherAmount)} د.ل
          </span>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const amt = parseFloat(vchAmount) || 0;
            if (amt <= 0) return;

            if (cfg.type === 'receipt' && vchCustomerId) {
              const cust = customers.find((c) => c.id === vchCustomerId);
              onAddVoucher('receipt', amt, cust?.name ?? vchParty, vchNote, cust?.id);
            } else if (cfg.type === 'payment' && vchSupplierId && vchSupplierId !== 'other') {
              const sup = suppliers.find((s) => s.id === vchSupplierId);
              onAddVoucher('payment', amt, sup?.name ?? vchParty, vchNote, undefined, sup?.id);
            } else {
              onAddVoucher(cfg.type, amt, vchParty, vchNote);
            }
            setVchAmount('');
            setVchNote('');
          }}
          className="bg-white rounded-[22px] p-3.5 border border-[#E1E4FC] pos-card-shadow flex flex-col gap-3 mb-3.5"
        >
          <div className={`flex items-center gap-2 text-[13.5px] font-bold ${cfg.accent}`}>
            <VIcon className="h-4 w-4" />
            <span>إدخال سند جديد</span>
          </div>

          {cfg.type === 'receipt' ? (
            customers.length === 0 ? (
              <div>
                <label className="block text-[11.5px] font-semibold text-[#565A85] mb-1">
                  اسم العميل / دافع المبلغ (لا يوجد عملاء مسجلون)
                </label>
                <input
                  type="text"
                  required
                  value={vchParty}
                  onChange={(e) => setVchParty(e.target.value)}
                  placeholder={cfg.partyPlaceholder}
                  className="w-full h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13px] outline-none"
                />
              </div>
            ) : (
              <div>
                <label className="block text-[11.5px] font-semibold text-[#565A85] mb-1">
                  اختر العميل (يخصم تلقائياً من رصيده الآجل)
                </label>
                <select
                  value={vchCustomerId}
                  onChange={(e) => setVchCustomerId(e.target.value)}
                  className="w-full h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13px] font-bold outline-none"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (آجل: {formatMoney(c.balance)} د.ل)
                    </option>
                  ))}
                </select>
              </div>
            )
          ) : cfg.type === 'payment' ? (
            <div className="flex flex-col gap-2">
              {suppliers.length > 0 && (
                <div>
                  <label className="block text-[11.5px] font-semibold text-[#565A85] mb-1">
                    اختر المورد (يخصم تلقائياً من مستحقاته)
                  </label>
                  <select
                    value={vchSupplierId}
                    onChange={(e) => setVchSupplierId(e.target.value)}
                    className="w-full h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13px] font-bold outline-none"
                  >
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} (مستحق له: {formatMoney(s.balance)} د.ل)
                      </option>
                    ))}
                    <option value="other">مستفيد آخر (إدخال يدوي)</option>
                  </select>
                </div>
              )}
              {(suppliers.length === 0 || vchSupplierId === 'other') && (
                <input
                  type="text"
                  required
                  value={vchParty}
                  onChange={(e) => setVchParty(e.target.value)}
                  placeholder={cfg.partyPlaceholder}
                  className="w-full h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13px] outline-none"
                />
              )}
            </div>
          ) : (
            <div>
              <label className="block text-[11.5px] font-semibold text-[#565A85] mb-1">
                {cfg.partyLabel}
              </label>
              <input
                type="text"
                required
                value={vchParty}
                onChange={(e) => setVchParty(e.target.value)}
                placeholder={cfg.partyPlaceholder}
                className="w-full h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13px] outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-[11.5px] font-semibold text-[#565A85] mb-1">
              المبلغ (د.ل)
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={vchAmount}
              onChange={(e) => setVchAmount(e.target.value)}
              placeholder="0.00"
              className="w-full h-11 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[15px] font-bold tabular-nums outline-none"
            />
          </div>

          <div>
            <label className="block text-[11.5px] font-semibold text-[#565A85] mb-1">
              ملاحظات / البيان
            </label>
            <input
              type="text"
              value={vchNote}
              onChange={(e) => setVchNote(e.target.value)}
              placeholder="تفاصيل العملية..."
              className="w-full h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13px] outline-none"
            />
          </div>

          <button
            type="submit"
            className="h-11 rounded-2xl pos-gradient-primary text-white text-[13.5px] font-bold"
          >
            حفظ السند
          </button>
        </form>

        <div className="bg-white rounded-[20px] p-3.5 border border-[#E1E4FC] pos-card-shadow">
          <h3 className="text-[13.5px] font-bold text-[#17182D] mb-2">
            السندات المسجلة ({filteredVouchers.length})
          </h3>
          {filteredVouchers.length === 0 ? (
            <p className="py-4 text-center text-[12px] text-[#8589B5]">لا توجد سندات مسجلة بعد</p>
          ) : (
            <div className="flex flex-col gap-2">
              {filteredVouchers.map((v) =>
                editingVoucherId === v.id ? (
                  <div
                    key={v.id}
                    className="rounded-2xl border border-[#633BFA] bg-[#F8F9FF] p-3 flex flex-col gap-2"
                  >
                    <input
                      type="text"
                      value={editVchParty}
                      onChange={(e) => setEditVchParty(e.target.value)}
                      className="h-9 rounded-xl border border-[#E1E4FC] bg-white px-2.5 text-[12.5px] outline-none"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        step="0.01"
                        value={editVchAmount}
                        onChange={(e) => setEditVchAmount(e.target.value)}
                        className="h-9 rounded-xl border border-[#E1E4FC] bg-white px-2.5 text-[12.5px] font-bold tabular-nums outline-none"
                      />
                      <input
                        type="text"
                        value={editVchNote}
                        onChange={(e) => setEditVchNote(e.target.value)}
                        placeholder="ملاحظة"
                        className="h-9 rounded-xl border border-[#E1E4FC] bg-white px-2.5 text-[12.5px] outline-none"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateVoucher(v.id, {
                            partyName: editVchParty.trim() || v.partyName,
                            amount: Math.max(0.01, parseFloat(editVchAmount) || v.amount),
                            note: editVchNote,
                          });
                          setEditingVoucherId(null);
                        }}
                        className="flex-1 h-9 rounded-xl pos-gradient-primary text-white text-[12px] font-bold"
                      >
                        حفظ التعديل
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingVoucherId(null)}
                        className="h-9 px-3 rounded-xl bg-white border border-[#E1E4FC] text-[12px] font-semibold"
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    key={v.id}
                    className="flex items-center justify-between rounded-2xl border border-[#ECEEFF] p-2.5 gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-bold text-[#17182D] truncate">
                        {v.number} · {v.partyName}
                      </div>
                      <div className="text-[11px] text-[#8589B5] truncate">
                        {v.date} {v.note ? `· ${v.note}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className={`text-[13px] font-bold tabular-nums ${cfg.accent}`}>
                        {formatMoney(v.amount)} د.ل
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingVoucherId(v.id);
                          setEditVchAmount(String(v.amount));
                          setEditVchParty(v.partyName);
                          setEditVchNote(v.note);
                        }}
                        aria-label={`تعديل السند ${v.number}`}
                        className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F4F5FF] text-[#633BFA]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteVoucher(v.id)}
                        aria-label={`حذف السند ${v.number}`}
                        className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF5F5] text-[#ED4545]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  /* 10. User Management (Full Add / Edit / Delete / Role Presets / 11 Granular Permissions) */
  if (section === 'users') {
    const uq = userSearch.trim().toLowerCase();
    const filteredUsers = users.filter(
      (u) => !uq || u.name.toLowerCase().includes(uq) || u.role.toLowerCase().includes(uq)
    );
    const presetKeys: RolePresetKey[] = ['admin', 'supervisor', 'cashier', 'storekeeper'];

    return (
      <div className="px-3 sm:px-5 pt-3 sm:pt-4 pb-6 min-w-0 w-full">
        <SectionBar title="إدارة المستخدمين والصلاحيات" onBack={onBackToSales} />

        <div className="flex items-center gap-2 mb-3 min-w-0">
          <div className="flex-1 min-w-0 flex items-center gap-2 rounded-2xl bg-white px-3 h-11 border border-[#E1E4FC] pos-card-shadow">
            <Search className="h-4 w-4 text-[#8589B5] shrink-0" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="بحث باسم الموظف أو الدور..."
              className="flex-1 min-w-0 w-full bg-transparent text-[12.5px] outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowAddUser((v) => !v)}
            className="h-11 px-3 sm:px-3.5 rounded-2xl pos-gradient-primary pos-purple-shadow text-white text-[12px] sm:text-[12.5px] font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap"
          >
            <UserPlus className="h-4 w-4 shrink-0" />
            <span>إضافة موظف</span>
          </button>
        </div>

        {showAddUser && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newUserName.trim()) return;
              onAddUser({
                name: newUserName.trim(),
                role: newUserRole.trim() || 'كاشير مبيعات',
                pin: newUserPin.trim() || '0000',
                active: false,
                ...newUserPerms,
              });
              setNewUserName('');
              setNewUserPin('');
              setNewUserPreset('cashier');
              setNewUserRole(ROLE_PERMISSION_PRESETS.cashier.roleTitle);
              setNewUserPerms(ROLE_PERMISSION_PRESETS.cashier.permissions);
              setShowAddUser(false);
            }}
            className="bg-white rounded-[20px] p-3.5 border border-[#E1E4FC] pos-card-shadow flex flex-col gap-2.5 mb-3 min-w-0"
          >
            <div className="text-[12.5px] font-bold text-[#211C50]">قالب الصلاحيات الجاهز:</div>
            <div className="grid grid-cols-2 gap-1.5 min-w-0">
              {presetKeys.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setNewUserPreset(key);
                    setNewUserRole(ROLE_PERMISSION_PRESETS[key].roleTitle);
                    setNewUserPerms({ ...ROLE_PERMISSION_PRESETS[key].permissions });
                  }}
                  className={`h-8 min-w-0 px-2 rounded-xl text-[11px] font-bold border truncate ${
                    newUserPreset === key
                      ? 'bg-[#633BFA] border-[#633BFA] text-white'
                      : 'bg-[#F8F9FF] border-[#E1E4FC] text-[#565A85]'
                  }`}
                >
                  {ROLE_PERMISSION_PRESETS[key].label}
                </button>
              ))}
            </div>

            <input
              type="text"
              required
              value={newUserName}
              onChange={(e) => setNewUserName(e.target.value)}
              placeholder="اسم الموظف"
              className="h-10 min-w-0 w-full rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13px] outline-none"
            />
            <div className="grid grid-cols-2 gap-2 min-w-0">
              <input
                type="text"
                value={newUserRole}
                onChange={(e) => setNewUserRole(e.target.value)}
                placeholder="الدور الوظيفي"
                className="h-10 min-w-0 w-full rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13px] outline-none"
              />
              <input
                type="text"
                value={newUserPin}
                onChange={(e) => setNewUserPin(e.target.value)}
                placeholder="رمز الدخول PIN"
                className="h-10 min-w-0 w-full rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13px] tabular-nums outline-none"
              />
            </div>

            <div className="rounded-xl bg-[#F5F3FF] border border-[#DED5FF] p-2.5 flex flex-col gap-1.5 text-[11px] min-w-0">
              <div className="font-bold text-[#633BFA]">تحديد ظهور الرئيسية والأرباح والخسائر:</div>
              <div className="grid grid-cols-3 gap-1.5 min-w-0">
                <label className="flex items-center justify-between gap-1 rounded-lg bg-white px-2 py-1.5 cursor-pointer min-w-0">
                  <span className="truncate">الرئيسية</span>
                  <input
                    type="checkbox"
                    checked={newUserPerms.canViewHomeDashboard}
                    onChange={(e) =>
                      setNewUserPerms({ ...newUserPerms, canViewHomeDashboard: e.target.checked })
                    }
                    className="accent-[#633BFA] shrink-0"
                  />
                </label>
                <label className="flex items-center justify-between gap-1 rounded-lg bg-white px-2 py-1.5 cursor-pointer min-w-0">
                  <span className="truncate">الأرباح</span>
                  <input
                    type="checkbox"
                    checked={newUserPerms.canViewProfits}
                    onChange={(e) =>
                      setNewUserPerms({ ...newUserPerms, canViewProfits: e.target.checked })
                    }
                    className="accent-[#633BFA] shrink-0"
                  />
                </label>
                <label className="flex items-center justify-between gap-1 rounded-lg bg-white px-2 py-1.5 cursor-pointer min-w-0">
                  <span className="truncate">المالية</span>
                  <input
                    type="checkbox"
                    checked={newUserPerms.canViewFinancials}
                    onChange={(e) =>
                      setNewUserPerms({ ...newUserPerms, canViewFinancials: e.target.checked })
                    }
                    className="accent-[#633BFA] shrink-0"
                  />
                </label>
              </div>
            </div>

            <button
              type="submit"
              className="h-10 rounded-xl pos-gradient-primary text-white text-[13px] font-bold"
            >
              حفظ المستخدم
            </button>
          </form>
        )}

        <div className="flex flex-col gap-3 min-w-0">
          {filteredUsers.map((u) => {
            const activePermCount = [
              u.canOverridePrice,
              u.canNegativeStock,
              u.canGiveDiscount,
              u.canProcessReturns,
              u.canViewHomeDashboard,
              u.canViewProfits,
              u.canViewFinancials,
              u.canManageInventory,
              u.canManagePurchases,
              u.canManageUsers,
              u.canManageSettings,
            ].filter(Boolean).length;

            return (
              <div
                key={u.id}
                className={`bg-white rounded-[20px] p-3 sm:p-3.5 border pos-card-shadow min-w-0 ${
                  u.active ? 'border-[#633BFA]' : 'border-[#E1E4FC]'
                }`}
              >
                {editingUserId === u.id ? (
                  <div className="flex flex-col gap-2 mb-2.5 min-w-0">
                    <div className="flex justify-between items-center gap-2">
                      <span className="text-[12.5px] font-bold text-[#633BFA]">تعديل الموظف</span>
                      <button
                        type="button"
                        onClick={() => setEditingUserId(null)}
                        className="text-[#8589B5] shrink-0"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={editUserName}
                      onChange={(e) => setEditUserName(e.target.value)}
                      className="h-9 min-w-0 w-full rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[12.5px] outline-none"
                    />
                    <div className="grid grid-cols-2 gap-2 min-w-0">
                      <input
                        type="text"
                        value={editUserRole}
                        onChange={(e) => setEditUserRole(e.target.value)}
                        className="h-9 min-w-0 w-full rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[12.5px] outline-none"
                      />
                      <input
                        type="text"
                        value={editUserPin}
                        onChange={(e) => setEditUserPin(e.target.value)}
                        className="h-9 min-w-0 w-full rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[12.5px] tabular-nums outline-none"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {presetKeys.map((pk) => (
                        <button
                          key={pk}
                          type="button"
                          onClick={() => {
                            const preset = ROLE_PERMISSION_PRESETS[pk];
                            setEditUserRole(preset.roleTitle);
                            onUpdateUserPermissions(u.id, {
                              role: preset.roleTitle,
                              ...preset.permissions,
                            });
                          }}
                          className="rounded-lg bg-[#EEF0FF] px-2 py-1 text-[10.5px] font-bold text-[#3155F5]"
                        >
                          قالب: {ROLE_PERMISSION_PRESETS[pk].label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateUser(u.id, {
                          name: editUserName.trim() || u.name,
                          role: editUserRole.trim() || u.role,
                          pin: editUserPin.trim() || u.pin,
                        });
                        setEditingUserId(null);
                      }}
                      className="h-9 rounded-xl pos-gradient-primary text-white text-[12px] font-bold"
                    >
                      حفظ
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap sm:flex-nowrap items-center justify-between mb-2.5 gap-2 min-w-0">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EEF0FF] text-[#633BFA]">
                        <ShieldCheck className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13.5px] font-bold text-[#17182D] truncate">
                          {u.name}
                        </div>
                        <div className="text-[11px] text-[#8589B5] truncate tabular-nums">
                          {u.role} · PIN: •••• · {activePermCount}/11 صلاحيات
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {u.active ? (
                        <span className="inline-flex items-center gap-1 rounded-xl bg-[#E9F7EE] px-2.5 py-1 text-[11px] font-bold text-[#159447] whitespace-nowrap">
                          <Check className="h-3.5 w-3.5 shrink-0" /> نشط
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSwitchUser(u.id)}
                          className="rounded-xl bg-[#EEF0FF] px-2.5 py-1.5 text-[11px] font-bold text-[#3155F5] whitespace-nowrap"
                        >
                          تفعيل
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingUserId(u.id);
                          setEditUserName(u.name);
                          setEditUserRole(u.role);
                          setEditUserPin(u.pin);
                        }}
                        aria-label={`تعديل ${u.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F4F5FF] text-[#633BFA]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      {!u.active && (
                        <button
                          type="button"
                          onClick={() => onDeleteUser(u.id)}
                          aria-label={`حذف ${u.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF5F5] text-[#ED4545]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Group 1: Visibility of Home Dashboard, Profits & Losses, Financials */}
                <div className="rounded-2xl bg-[#F5F3FF] border border-[#E0D8FF] p-2.5 mb-2 min-w-0">
                  <div className="text-[11px] font-extrabold text-[#633BFA] mb-1.5 flex items-center gap-1">
                    <Eye className="h-3.5 w-3.5 shrink-0" />
                    <span>إظهار الرئيسية والأرباح والخسائر</span>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 text-[11.5px] min-w-0">
                    <label className="flex items-center justify-between gap-2 rounded-xl bg-white px-2.5 py-1.5 cursor-pointer min-w-0">
                      <span className="font-semibold text-[#17182D] truncate">عرض الشاشة الرئيسية</span>
                      <input
                        type="checkbox"
                        checked={u.canViewHomeDashboard}
                        onChange={(e) =>
                          onUpdateUserPermissions(u.id, { canViewHomeDashboard: e.target.checked })
                        }
                        className="accent-[#633BFA] shrink-0"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-2 rounded-xl bg-white px-2.5 py-1.5 cursor-pointer min-w-0">
                      <span className="font-semibold text-[#17182D] truncate">
                        عرض الأرباح والخسائر وهوامش الربح
                      </span>
                      <input
                        type="checkbox"
                        checked={u.canViewProfits}
                        onChange={(e) =>
                          onUpdateUserPermissions(u.id, { canViewProfits: e.target.checked })
                        }
                        className="accent-[#633BFA] shrink-0"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-2 rounded-xl bg-white px-2.5 py-1.5 cursor-pointer min-w-0">
                      <span className="font-semibold text-[#17182D] truncate">
                        عرض الحسابات والصندوق والمالية
                      </span>
                      <input
                        type="checkbox"
                        checked={u.canViewFinancials}
                        onChange={(e) =>
                          onUpdateUserPermissions(u.id, { canViewFinancials: e.target.checked })
                        }
                        className="accent-[#633BFA] shrink-0"
                      />
                    </label>
                  </div>
                </div>

                {/* Group 2 & 3: POS Cashier + Management Modules */}
                <div className="grid grid-cols-2 gap-1.5 text-[11px] sm:text-[11.5px] min-w-0">
                  <label className="flex items-center justify-between gap-1.5 rounded-xl bg-[#F8F9FF] px-2 sm:px-2.5 py-2 cursor-pointer min-w-0">
                    <span className="truncate">تعديل الأسعار</span>
                    <input
                      type="checkbox"
                      checked={u.canOverridePrice}
                      onChange={(e) =>
                        onUpdateUserPermissions(u.id, { canOverridePrice: e.target.checked })
                      }
                      className="accent-[#633BFA] shrink-0"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1.5 rounded-xl bg-[#F8F9FF] px-2 sm:px-2.5 py-2 cursor-pointer min-w-0">
                    <span className="truncate">مخزون سالب</span>
                    <input
                      type="checkbox"
                      checked={u.canNegativeStock}
                      onChange={(e) =>
                        onUpdateUserPermissions(u.id, { canNegativeStock: e.target.checked })
                      }
                      className="accent-[#633BFA] shrink-0"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1.5 rounded-xl bg-[#F8F9FF] px-2 sm:px-2.5 py-2 cursor-pointer min-w-0">
                    <span className="truncate">منح الخصومات</span>
                    <input
                      type="checkbox"
                      checked={u.canGiveDiscount}
                      onChange={(e) =>
                        onUpdateUserPermissions(u.id, { canGiveDiscount: e.target.checked })
                      }
                      className="accent-[#633BFA] shrink-0"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1.5 rounded-xl bg-[#F8F9FF] px-2 sm:px-2.5 py-2 cursor-pointer min-w-0">
                    <span className="truncate">معالجة المرتجعات</span>
                    <input
                      type="checkbox"
                      checked={u.canProcessReturns}
                      onChange={(e) =>
                        onUpdateUserPermissions(u.id, { canProcessReturns: e.target.checked })
                      }
                      className="accent-[#633BFA] shrink-0"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1.5 rounded-xl bg-[#F8F9FF] px-2 sm:px-2.5 py-2 cursor-pointer min-w-0">
                    <span className="truncate">إدارة المخزون</span>
                    <input
                      type="checkbox"
                      checked={u.canManageInventory}
                      onChange={(e) =>
                        onUpdateUserPermissions(u.id, { canManageInventory: e.target.checked })
                      }
                      className="accent-[#633BFA] shrink-0"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1.5 rounded-xl bg-[#F8F9FF] px-2 sm:px-2.5 py-2 cursor-pointer min-w-0">
                    <span className="truncate">إدارة المشتريات</span>
                    <input
                      type="checkbox"
                      checked={u.canManagePurchases}
                      onChange={(e) =>
                        onUpdateUserPermissions(u.id, { canManagePurchases: e.target.checked })
                      }
                      className="accent-[#633BFA] shrink-0"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1.5 rounded-xl bg-[#F8F9FF] px-2 sm:px-2.5 py-2 cursor-pointer min-w-0">
                    <span className="truncate">إدارة المستخدمين</span>
                    <input
                      type="checkbox"
                      checked={u.canManageUsers}
                      onChange={(e) =>
                        onUpdateUserPermissions(u.id, { canManageUsers: e.target.checked })
                      }
                      className="accent-[#633BFA] shrink-0"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1.5 rounded-xl bg-[#F8F9FF] px-2 sm:px-2.5 py-2 cursor-pointer min-w-0">
                    <span className="truncate">إعدادات النظام</span>
                    <input
                      type="checkbox"
                      checked={u.canManageSettings}
                      onChange={(e) =>
                        onUpdateUserPermissions(u.id, { canManageSettings: e.target.checked })
                      }
                      className="accent-[#633BFA] shrink-0"
                    />
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  /* 11. Settings, Backup/Restore & Factory Reset */
  const handleExportBackupJson = () => {
    const json = JSON.stringify(fullState, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `elite-pos-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMessage('تم تصدير النسخة الاحتياطية بنجاح');
  };

  const handleRestoreFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const ok = onImportBackup(text);
      setBackupMessage(
        ok ? 'تم استيراد النسخة الاحتياطية وتحديث النظام' : 'تعذر استيراد الملف — تحقق من صيغته'
      );
    } catch {
      setBackupMessage('حدث خطأ أثناء قراءة الملف');
    }
    e.target.value = '';
  };

  return (
    <div className="px-3 sm:px-5 pt-3 sm:pt-4 pb-6 flex flex-col gap-3 min-w-0 w-full">
      <SectionBar title="إعدادات وخيارات النظام" onBack={onBackToSales} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-start min-w-0">
      {/* Hardware, Bluetooth Thermal Printer & Scanner Card (Dedicated Home in Settings) */}
      <div className="bg-white rounded-[22px] p-3.5 border border-[#D5DCFF] pos-card-shadow flex flex-col gap-2.5 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#171B46] text-[#A5B4FC]">
              <Bluetooth className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[13.5px] font-bold text-[#17182D] truncate">
                البلوتوث والطابعات الحرارية والباركود
              </div>
              <div className="text-[10.5px] text-[#8589B5] truncate">
                ربط الطابعات الحرارية وماسح الباركود الخارجي
              </div>
            </div>
          </div>
          <span
            className={`shrink-0 rounded-xl px-2 py-0.5 text-[10px] font-extrabold ${
              printerConnected ? 'bg-[#E9F7EE] text-[#159447]' : 'bg-[#EEF2FF] text-[#3155F5]'
            }`}
          >
            {printerConnected ? `متصل: ${printerName || 'طابعة'}` : 'جاهز للربط'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#F1F2FF] p-1">
          {(['80mm', '58mm'] as const).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => onUpdateSettings({ printerPaperWidth: w })}
              className={`h-8 rounded-lg text-[11.5px] font-bold ${
                (settings.printerPaperWidth ?? '80mm') === w
                  ? 'bg-white text-[#633BFA] shadow-xs'
                  : 'text-[#565A85]'
              }`}
            >
              عرض الورق {w}
            </button>
          ))}
        </div>

        <label className="flex items-center justify-between rounded-2xl border border-[#ECEEFF] p-2.5 cursor-pointer">
          <span className="text-[12px] font-bold text-[#17182D]">طباعة تلقائية عند البيع</span>
          <input
            type="checkbox"
            checked={Boolean(settings.autoPrintOnSale)}
            onChange={(e) => onUpdateSettings({ autoPrintOnSale: e.target.checked })}
            className="h-4 w-4 accent-[#633BFA]"
          />
        </label>

        {onOpenHardware && (
          <button
            type="button"
            onClick={onOpenHardware}
            className="h-10 rounded-xl bg-[#171B46] text-white text-[12.5px] font-bold flex items-center justify-center gap-2"
          >
            <Bluetooth className="h-4 w-4 text-[#A5B4FC]" />
            <span>فتح مركز ربط البلوتوث والطابعات والماسح</span>
          </button>
        )}
      </div>

      {/* Supabase Cloud Database & Multi-Device Sync Card */}
      <div className="bg-white rounded-[22px] p-3.5 border border-[#D3F3DF] pos-card-shadow flex flex-col gap-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E9F7EE] text-[#159447]">
              <Cloud className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[13.5px] font-bold text-[#17182D] leading-snug">
                قاعدة البيانات السحابية (Supabase)
              </div>
              <div className="text-[10.5px] text-[#8589B5] leading-relaxed">
                {supabaseConfigured
                  ? 'مزامنة تلقائية لحظية بين الأجهزة عبر 13 جدولاً'
                  : 'التخزين المحلي نشط — أضف متغيرات البيئة في Vercel للتفعيل'}
              </div>
            </div>
          </div>
          <span
            className={`shrink-0 rounded-xl px-2 py-0.5 text-[10px] font-extrabold ${
              cloudStatus === 'connected'
                ? 'bg-[#E9F7EE] text-[#159447]'
                : cloudStatus === 'syncing'
                ? 'bg-[#EEF2FF] text-[#3155F5]'
                : cloudStatus === 'error'
                ? 'bg-[#FFF5F5] text-[#ED4545]'
                : 'bg-[#FFF5E8] text-[#D97706]'
            }`}
          >
            {cloudStatus === 'connected'
              ? 'متصل ومزامن'
              : cloudStatus === 'syncing'
              ? 'جاري المزامنة...'
              : cloudStatus === 'offline'
              ? 'بانتظار الإنترنت'
              : cloudStatus === 'error'
              ? 'خطأ اتصال'
              : 'وضع محلي'}
          </span>
        </div>

        {cloudError && (
          <div className="rounded-xl bg-[#FFF5F5] border border-[#F7C6C6] px-3 py-2 text-[11px] font-semibold text-[#ED4545]">
            {cloudError}
          </div>
        )}

        <div className="flex items-center justify-between rounded-xl bg-[#F8F9FF] border border-[#ECEEFF] px-3 py-2 text-[11px]">
          <span className="text-[#565A85] font-semibold">آخر مزامنة ناجحة</span>
          <span className="font-bold text-[#17182D] tabular-nums">
            {lastSyncedAt
              ? new Date(lastSyncedAt).toLocaleTimeString('ar-LY', {
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : 'لم تتم المزامنة بعد'}
          </span>
        </div>

        {supabaseConfigured && onSyncNow && (
          <button
            type="button"
            disabled={cloudBusy || cloudStatus === 'syncing'}
            onClick={async () => {
              setCloudBusy(true);
              await onSyncNow();
              setCloudBusy(false);
            }}
            className="h-10 rounded-xl bg-[#159447] text-white text-[12.5px] font-bold flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${cloudStatus === 'syncing' ? 'animate-spin' : ''}`} />
            <span>مزامنة فورية مع Supabase الآن</span>
          </button>
        )}

        {supabaseConfigured && onSignInCloud && onSignUpCloud && (
          <div className="rounded-2xl border border-[#ECEEFF] bg-[#FAF9FF] p-2.5 flex flex-col gap-2">
            {supabaseUserEmail ? (
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[#159447]">حساب السحابة مسجل</div>
                  <div className="text-[11px] text-[#565A85] truncate">{supabaseUserEmail}</div>
                </div>
                {onSignOutCloud && (
                  <button
                    type="button"
                    onClick={() => void onSignOutCloud()}
                    className="h-8 rounded-xl bg-[#FFF5F5] px-2.5 text-[11px] font-bold text-[#ED4545] flex items-center gap-1"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>خروج</span>
                  </button>
                )}
              </div>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!cloudEmail.trim() || !cloudPassword) return;
                  setCloudBusy(true);
                  if (cloudAuthMode === 'signin') {
                    await onSignInCloud(cloudEmail.trim(), cloudPassword);
                  } else {
                    await onSignUpCloud(cloudEmail.trim(), cloudPassword);
                  }
                  setCloudBusy(false);
                }}
                className="flex flex-col gap-2"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-[#17182D]">حساب مزامنة السحابة (اختياري)</span>
                  <button
                    type="button"
                    onClick={() =>
                      setCloudAuthMode((m) => (m === 'signin' ? 'signup' : 'signin'))
                    }
                    className="font-bold text-[#633BFA]"
                  >
                    {cloudAuthMode === 'signin' ? 'حساب جديد' : 'لديك حساب؟'}
                  </button>
                </div>
                <input
                  type="email"
                  value={cloudEmail}
                  onChange={(e) => setCloudEmail(e.target.value)}
                  placeholder="البريد الإلكتروني"
                  className="h-9 rounded-xl border border-[#E1E4FC] bg-white px-2.5 text-[12px] outline-none"
                />
                <input
                  type="password"
                  value={cloudPassword}
                  onChange={(e) => setCloudPassword(e.target.value)}
                  placeholder="كلمة المرور"
                  className="h-9 rounded-xl border border-[#E1E4FC] bg-white px-2.5 text-[12px] outline-none"
                />
                <button
                  type="submit"
                  disabled={cloudBusy}
                  className="h-9 rounded-xl pos-gradient-primary text-white text-[12px] font-bold disabled:opacity-60"
                >
                  {cloudAuthMode === 'signin' ? 'تسجيل الدخول السحابي' : 'إنشاء حساب سحابي'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const pct = Math.max(0, Math.min(50, parseFloat(taxRatePctInput) || 0));
          onUpdateSettings({
            storeName: storeNameInput.trim() || 'الأميرة للهاتف النقال',
            storeSubtitle: storeSubtitleInput.trim() || 'نظام نقاط بيع وإدارة الأعمال',
            storePhone: storePhoneInput.trim(),
            storeAddress: storeAddressInput.trim(),
            invoiceFooterNote: invoiceFooterNoteInput.trim(),
            taxRate: Number((pct / 100).toFixed(4)),
          });
        }}
        className="bg-white rounded-[22px] p-3.5 border border-[#E1E4FC] pos-card-shadow flex flex-col gap-2.5"
      >
        <div className="flex items-center gap-2.5">
          <div className="h-11 w-11 shrink-0 rounded-full bg-white border border-[#C89D28] overflow-hidden">
            <img
              src="/logo.png"
              alt={settings.storeName}
              referrerPolicy="no-referrer"
              className="h-full w-full rounded-full object-contain scale-[1.1]"
            />
          </div>
          <div>
            <div className="text-[13.5px] font-bold text-[#17182D]">هوية المتجر وترويسة الفواتير</div>
            <div className="text-[10.5px] text-[#8589B5]">تظهر في الشعار والفاتورة الحرارية وملصق الباركود</div>
          </div>
        </div>
        <input
          type="text"
          value={storeNameInput}
          onChange={(e) => setStoreNameInput(e.target.value)}
          placeholder="اسم المتجر"
          className="h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13px] font-bold outline-none"
        />
        <input
          type="text"
          value={storeSubtitleInput}
          onChange={(e) => setStoreSubtitleInput(e.target.value)}
          placeholder="الوصف"
          className="h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[12.5px] outline-none"
        />
        <div className="grid grid-cols-2 gap-2 min-w-0">
          <input
            type="text"
            value={storePhoneInput}
            onChange={(e) => setStorePhoneInput(e.target.value)}
            placeholder="هاتف المتجر"
            className="h-10 min-w-0 w-full rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[12.5px] tabular-nums outline-none"
          />
          <input
            type="text"
            value={storeAddressInput}
            onChange={(e) => setStoreAddressInput(e.target.value)}
            placeholder="عنوان الفرع"
            className="h-10 min-w-0 w-full rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[12.5px] outline-none"
          />
        </div>
        <input
          type="text"
          value={invoiceFooterNoteInput}
          onChange={(e) => setInvoiceFooterNoteInput(e.target.value)}
          placeholder="ملاحظة أسفل الفاتورة (الضمان / الاسترجاع)"
          className="h-10 min-w-0 w-full rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[12px] outline-none"
        />
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0">
          <span className="text-[12px] font-semibold text-[#565A85] shrink-0">نسبة الضريبة (%):</span>
          <input
            type="number"
            min="0"
            max="50"
            value={taxRatePctInput}
            onChange={(e) => setTaxRatePctInput(e.target.value)}
            className="flex-1 min-w-[80px] w-full h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13px] font-bold tabular-nums outline-none"
          />
          <button
            type="submit"
            className="h-10 px-4 rounded-xl pos-gradient-primary text-white text-[12.5px] font-bold shrink-0 whitespace-nowrap"
          >
            حفظ
          </button>
        </div>
      </form>

      <div className="bg-white rounded-[22px] p-3.5 border border-[#E1E4FC] pos-card-shadow flex flex-col gap-2.5 min-w-0">
        <label className="flex items-center justify-between gap-2 rounded-2xl border border-[#ECEEFF] p-3 cursor-pointer">
          <div className="min-w-0">
            <div className="text-[13px] font-bold text-[#17182D]">تعديل أسعار البيع</div>
            <div className="text-[11px] text-[#8589B5]">السماح بتعديل السعر أثناء الفاتورة</div>
          </div>
          <input
            type="checkbox"
            checked={settings.allowPriceOverride}
            onChange={(e) => onUpdateSettings({ allowPriceOverride: e.target.checked })}
            className="h-5 w-5 accent-[#633BFA] shrink-0"
          />
        </label>

        <label className="flex items-center justify-between gap-2 rounded-2xl border border-[#ECEEFF] p-3 cursor-pointer">
          <div className="min-w-0">
            <div className="text-[13px] font-bold text-[#17182D]">السماح بالمخزون السالب</div>
            <div className="text-[11px] text-[#8589B5]">اعتماد الفاتورة عند نفاد الرصيد</div>
          </div>
          <input
            type="checkbox"
            checked={settings.allowNegativeStock}
            onChange={(e) => onUpdateSettings({ allowNegativeStock: e.target.checked })}
            className="h-5 w-5 accent-[#633BFA] shrink-0"
          />
        </label>

        <label className="flex items-center justify-between gap-2 rounded-2xl border border-[#ECEEFF] p-3 cursor-pointer">
          <div className="min-w-0">
            <div className="text-[13px] font-bold text-[#17182D]">تفعيل الضريبة</div>
            <div className="text-[11px] text-[#8589B5]">تطبيق ضريبة القيمة المضافة على المبيعات</div>
          </div>
          <input
            type="checkbox"
            checked={settings.taxEnabled}
            onChange={(e) => onUpdateSettings({ taxEnabled: e.target.checked })}
            className="h-5 w-5 accent-[#633BFA] shrink-0"
          />
        </label>
      </div>

      {/* PWA App Status, Offline Sync & Notification Settings */}
      <div className="bg-white rounded-[22px] p-3.5 border border-[#E1E4FC] pos-card-shadow flex flex-col gap-2.5 min-w-0">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Smartphone className="h-4 w-4 text-[#633BFA] shrink-0" />
            <span className="text-[13px] sm:text-[13.5px] font-bold text-[#17182D] truncate">
              تطبيق الويب التقدمي (PWA) والإشعارات
            </span>
          </div>
          <span
            className={`shrink-0 rounded-xl px-2 py-0.5 text-[10.5px] font-extrabold flex items-center gap-1 ${
              isOnline ? 'bg-[#E9F7EE] text-[#159447]' : 'bg-[#FFF5E8] text-[#D97706]'
            }`}
          >
            {isOnline ? <Wifi className="h-3 w-3" /> : <CloudOff className="h-3 w-3" />}
            <span>{isOnline ? 'متصل' : 'دون اتصال'}</span>
          </span>
        </div>

        <PWAInstallButton variant="card" />

        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <div className="rounded-xl bg-[#F8F9FF] border border-[#ECEEFF] px-2.5 py-2">
            <div className="text-[#8589B5] font-semibold">العمل دون إنترنت</div>
            <div className="font-extrabold text-[#159447] mt-0.5">
              {typeof navigator !== 'undefined' && 'serviceWorker' in navigator
                ? 'مدعوم ومفعّل'
                : 'تخزين محلي نشط'}
            </div>
          </div>
          <div className="rounded-xl bg-[#F8F9FF] border border-[#ECEEFF] px-2.5 py-2">
            <div className="text-[#8589B5] font-semibold">حالة المزامنة</div>
            <div
              className={`font-extrabold mt-0.5 ${
                pendingOfflineSync ? 'text-[#F59A27]' : 'text-[#3155F5]'
              }`}
            >
              {pendingOfflineSync ? 'عمليات بانتظار المزامنة' : 'متزامن بالكامل'}
            </div>
          </div>
        </div>

        <label className="flex items-center justify-between rounded-2xl border border-[#ECEEFF] p-3 cursor-pointer">
          <div className="flex items-center gap-2">
            {settings.soundAlerts !== false ? (
              <Volume2 className="h-4 w-4 text-[#633BFA]" />
            ) : (
              <VolumeX className="h-4 w-4 text-[#8589B5]" />
            )}
            <div>
              <div className="text-[12.5px] font-bold text-[#17182D]">أصوات التنبيهات</div>
              <div className="text-[10.5px] text-[#8589B5]">تشغيل نغمة عند صدور تنبيه جديد</div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.soundAlerts !== false}
            onChange={(e) => onUpdateSettings({ soundAlerts: e.target.checked })}
            className="h-5 w-5 accent-[#633BFA]"
          />
        </label>

        <div className="rounded-2xl border border-[#ECEEFF] bg-[#F8F9FF] p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#17182D]">
              <BellRing className="h-4 w-4 text-[#3155F5]" />
              <span>إشعارات الجهاز (Push)</span>
            </span>
            <span
              className={`rounded-lg px-2 py-0.5 text-[10px] font-extrabold ${
                notifPerm === 'granted'
                  ? 'bg-[#E9F7EE] text-[#159447]'
                  : notifPerm === 'denied'
                  ? 'bg-[#FFF5F5] text-[#ED4545]'
                  : 'bg-[#EEF0FF] text-[#3155F5]'
              }`}
            >
              {notifPerm === 'granted'
                ? 'مفعّلة'
                : notifPerm === 'denied'
                ? 'محظورة'
                : notifPerm === 'unsupported'
                ? 'غير مدعومة'
                : 'تنتظر الإذن'}
            </span>
          </div>
          <div className="flex gap-2">
            {notifPerm !== 'granted' && notifPerm !== 'unsupported' && (
              <button
                type="button"
                onClick={async () => {
                  const res = await requestBrowserNotificationPermission();
                  setNotifPerm(res);
                  onUpdateSettings({ pushNotifications: res === 'granted' });
                }}
                className="flex-1 h-9 rounded-xl pos-gradient-primary text-white text-[11.5px] font-bold flex items-center justify-center gap-1"
              >
                <Bell className="h-3.5 w-3.5" />
                <span>تفعيل الإذن</span>
              </button>
            )}
            {onTriggerTestNotification && (
              <button
                type="button"
                onClick={onTriggerTestNotification}
                className="flex-1 h-9 rounded-xl bg-[#EEF0FF] text-[#3155F5] text-[11.5px] font-bold flex items-center justify-center gap-1"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>إشعار تجريبي</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Backup & Restore */}
      <div className="bg-white rounded-[22px] p-3.5 border border-[#E1E4FC] pos-card-shadow flex flex-col gap-2.5">
        <div className="text-[13.5px] font-bold text-[#17182D]">النسخ الاحتياطي والاستعادة</div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleExportBackupJson}
            className="h-10 rounded-xl bg-[#EEF0FF] text-[#3155F5] text-[12px] font-bold flex items-center justify-center gap-1.5"
          >
            <Download className="h-4 w-4" />
            <span>تصدير JSON</span>
          </button>
          <button
            type="button"
            onClick={() => restoreInputRef.current?.click()}
            className="h-10 rounded-xl bg-[#E9F7EE] text-[#159447] text-[12px] font-bold flex items-center justify-center gap-1.5"
          >
            <Upload className="h-4 w-4" />
            <span>استعادة JSON</span>
          </button>
          <input
            ref={restoreInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleRestoreFileChange}
            className="hidden"
          />
        </div>
        {backupMessage && (
          <div className="text-[11.5px] font-bold text-[#633BFA] text-center">{backupMessage}</div>
        )}
      </div>

      {/* Clean Slate / Start From Zero & Demo Seed Reset */}
      <div className="bg-white rounded-[22px] p-3.5 border border-[#F7C6C6] pos-card-shadow flex flex-col gap-2.5">
        <div className="flex items-start gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF5F5] text-[#ED4545]">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="text-[13.5px] font-bold text-[#17182D]">
              تنظيف المنظومة والبدء من الصفر
            </div>
            <div className="text-[11px] text-[#8589B5] leading-relaxed">
              تصفير كافة الحسابات والخزينة والفواتير والسندات والبدء الفعلي برصيد 0.00 د.ل مع مزامنة فورية لـ Supabase.
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setZeroStockOnClean(false);
            setCleanSlateModalMode('full');
          }}
          className="w-full h-11 rounded-xl bg-[#ED4545] text-white text-[12.5px] font-bold flex items-center justify-center gap-2 shadow-xs"
        >
          <Trash2 className="h-4 w-4" />
          <span>تنظيف المنظومة بالكامل (البدء من الصفر)</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setZeroStockOnClean(false);
            setCleanSlateModalMode('accounts_only');
          }}
          className="w-full h-10 rounded-xl bg-[#FFF5E8] border border-[#FED7AA] text-[#D97706] text-[12px] font-bold flex items-center justify-center gap-2"
        >
          <Scale className="h-4 w-4" />
          <span>تصفير الحسابات والفواتير (مع إبقاء الأصناف والعملاء)</span>
        </button>

        <div className="pt-1 border-t border-[#F1F2FF]">
          {confirmReset ? (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[11.5px] font-bold text-[#565A85]">
                تأكيد استعادة البيانات التجريبية؟
              </span>
              <div className="flex gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onResetAllData();
                    setConfirmReset(false);
                  }}
                  className="rounded-xl bg-[#633BFA] px-3 py-1.5 text-[11.5px] font-bold text-white"
                >
                  تأكيد
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-xl bg-[#F1F2FF] px-3 py-1.5 text-[11.5px] font-bold text-[#211C50]"
                >
                  إلغاء
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="w-full h-9 rounded-xl bg-[#F8F9FF] text-[#565A85] text-[11.5px] font-bold flex items-center justify-center gap-1.5 hover:bg-[#F1F2FF]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>إعادة البيانات التجريبية الافتراضية</span>
            </button>
          )}
        </div>
      </div>
      </div>

      {/* Clean Slate Confirmation Modal */}
      {cleanSlateModalMode && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#17182D]/55 backdrop-blur-[3px] p-0 sm:p-4"
          onClick={() => setCleanSlateModalMode(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] max-h-[90dvh] overflow-y-auto overflow-x-hidden min-w-0 rounded-t-[26px] sm:rounded-[26px] bg-white p-4 pb-[max(env(safe-area-inset-bottom),16px)] sm:pb-4 border border-[#F7C6C6] shadow-2xl flex flex-col gap-3 overscroll-y-contain"
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-[#F2CACA] sm:hidden shrink-0" />
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FFF5F5] text-[#ED4545]">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-[14.5px] font-extrabold text-[#17182D]">
                    {cleanSlateModalMode === 'full'
                      ? 'تأكيد التنظيف الشامل (البدء من الصفر)'
                      : 'تأكيد تصفير الحسابات والفواتير'}
                  </h3>
                  <p className="text-[11px] text-[#8589B5]">
                    يُنصح بتصدير نسخة احتياطية JSON قبل التنفيذ
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCleanSlateModalMode(null)}
                className="h-8 w-8 rounded-full bg-[#F1F2FF] flex items-center justify-center text-[#565A85]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#F8F9FF] border border-[#E1E4FC] p-3 text-[11.5px] text-[#565A85] flex flex-col gap-1.5">
              <div className="font-bold text-[#17182D]">سيتم مسح وتصفير الآتي فوراً:</div>
              <div>• كافة فواتير المبيعات والمسودات والمرتجعات (#000001 من جديد)</div>
              <div>• فواتير المشتريات وسجلات التالف وإقفالات اليومية</div>
              <div>• جميع السندات المالية (القبض والدفع والمصاريف والمسحوبات)</div>
              <div>• تصفير الرصيد الافتتاحي للخزينة (0.00 د.ل) وكل الأرصدة</div>
              {cleanSlateModalMode === 'full' ? (
                <div className="font-bold text-[#ED4545]">
                  • حذف كافة بطاقات الأصناف والعملاء والموردين بالكامل
                </div>
              ) : (
                <div className="font-bold text-[#159447]">
                  • الإبقاء على بطاقات الأصناف والعملاء والموردين مع تصفير ديونهم (0.00 د.ل)
                </div>
              )}
              <div className="text-[#3155F5] font-semibold">
                ✓ يتم الحفاظ على حسابات الموظفين ورموز PIN وهوية المتجر وإعدادات الطابعة.
              </div>
            </div>

            {cleanSlateModalMode === 'accounts_only' && (
              <label className="flex items-center justify-between rounded-2xl border border-[#ECEEFF] p-3 cursor-pointer">
                <div>
                  <div className="text-[12.5px] font-bold text-[#17182D]">
                    تصفير كميات المخزون أيضاً
                  </div>
                  <div className="text-[10.5px] text-[#8589B5]">
                    ضبط كمية كل صنف إلى 0 للجرد من جديد
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={zeroStockOnClean}
                  onChange={(e) => setZeroStockOnClean(e.target.checked)}
                  className="h-5 w-5 accent-[#633BFA]"
                />
              </label>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onStartFromZero({
                    keepCatalog: cleanSlateModalMode === 'accounts_only',
                    zeroStockWhenKeepingCatalog:
                      cleanSlateModalMode === 'accounts_only' ? zeroStockOnClean : false,
                  });
                  setCleanSlateModalMode(null);
                }}
                className="h-11 rounded-2xl bg-[#ED4545] text-white text-[13px] font-bold flex items-center justify-center gap-1.5"
              >
                <Check className="h-4 w-4" />
                <span>تأكيد التنظيف الآن</span>
              </button>
              <button
                type="button"
                onClick={() => setCleanSlateModalMode(null)}
                className="h-11 rounded-2xl bg-[#F1F2FF] text-[#211C50] text-[13px] font-bold"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
