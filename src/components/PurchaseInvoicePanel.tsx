import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Camera,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ClipboardList,
  FilePlus2,
  Package,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Scale,
  Trash2,
  Undo2,
  Wallet,
  X,
} from 'lucide-react';
import { formatCurrentDate, formatMoney } from '../hooks/usePosStore';
import { CameraBarcodeModal } from './CameraBarcodeModal';
import {
  AccountVoucher,
  AppSection,
  Product,
  PurchaseItem,
  PurchaseRecord,
  Supplier,
} from '../types/pos';

interface PurchaseInvoicePanelProps {
  products: Product[];
  suppliers: Supplier[];
  purchases: PurchaseRecord[];
  vouchers?: AccountVoucher[];
  onBackToSales: () => void;
  onNavigate: (section: AppSection) => void;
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
}

export const PurchaseInvoicePanel: React.FC<PurchaseInvoicePanelProps> = ({
  products,
  suppliers,
  purchases,
  vouchers = [],
  onBackToSales,
  onNavigate,
  onRecordMultiPurchase,
  onUpdatePurchase,
  onDeletePurchase,
  onAddSupplier,
  onDeleteSupplier,
}) => {
  const nextOrderNumber = useMemo(
    () => purchases.reduce((max, p) => Math.max(max, p.orderNumber ?? 0), 0) + 1,
    [purchases]
  );

  // Active mode: 'new' or viewing/editing an existing PurchaseRecord by id
  const [loadedPurchaseId, setLoadedPurchaseId] = useState<string | null>(null);
  const [isEditingLoaded, setIsEditingLoaded] = useState(false);

  const [orderNumber, setOrderNumber] = useState<number>(nextOrderNumber);
  const [dateEnabled, setDateEnabled] = useState(true);
  const [dateStr, setDateStr] = useState(formatCurrentDate());
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id ?? '');
  const [supplierName, setSupplierName] = useState(suppliers[0]?.name ?? '');
  const [supplierRef, setSupplierRef] = useState('');

  // Filters for item picker
  const [categoryFilter, setCategoryFilter] = useState('كل المجموعات');
  const [companyFilter, setCompanyFilter] = useState('كل الشركات');
  const [selectedProdId, setSelectedProdId] = useState(products[0]?.id ?? '');
  const [itemQty, setItemQty] = useState('1');
  const [itemBoxes, setItemBoxes] = useState('0');
  const [itemCost, setItemCost] = useState(String(products[0]?.costPrice ?? 0));

  // Invoice table items
  const [items, setItems] = useState<PurchaseItem[]>([]);
  const [isReturnMode, setIsReturnMode] = useState(false);
  const [updateRetailMargin, setUpdateRetailMargin] = useState(false);
  const [hasNote, setHasNote] = useState(false);
  const [notes, setNotes] = useState('');
  const [withdrawFromCash, setWithdrawFromCash] = useState(false);
  const [isPaid, setIsPaid] = useState(true);
  const [paidInput, setPaidInput] = useState('');

  // Sub-modals
  const [showSuppliersMgr, setShowSuppliersMgr] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [newSupName, setNewSupName] = useState('');
  const [newSupPhone, setNewSupPhone] = useState('');
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [showSupplierStatement, setShowSupplierStatement] = useState(false);

  const categories = useMemo(
    () => ['كل المجموعات', ...Array.from(new Set(products.map((p) => p.category)))],
    [products]
  );

  const companies = useMemo(
    () => [
      'كل الشركات',
      ...Array.from(new Set(products.map((p) => p.company ?? '').filter(Boolean))),
    ],
    [products]
  );

  const filteredProducts = useMemo(
    () =>
      products.filter((p) => {
        const cOk = categoryFilter === 'كل المجموعات' || p.category === categoryFilter;
        const mOk = companyFilter === 'كل الشركات' || (p.company ?? '') === companyFilter;
        return cOk && mOk;
      }),
    [products, categoryFilter, companyFilter]
  );

  const currentProd = useMemo(
    () =>
      products.find((p) => p.id === selectedProdId) ?? filteredProducts[0] ?? products[0],
    [products, filteredProducts, selectedProdId]
  );

  useEffect(() => {
    if (!loadedPurchaseId) {
      setOrderNumber(nextOrderNumber);
    }
  }, [loadedPurchaseId, nextOrderNumber]);

  useEffect(() => {
    if (loadedPurchaseId) return;
    if (suppliers.length === 0) {
      if (supplierId) setSupplierId('');
      return;
    }
    const stillExists = suppliers.some((s) => s.id === supplierId || s.name === supplierName);
    if (!stillExists || (!supplierId && !supplierName)) {
      setSupplierId(suppliers[0].id);
      setSupplierName(suppliers[0].name);
    }
  }, [suppliers, loadedPurchaseId, supplierId, supplierName]);

  useEffect(() => {
    if (products.length === 0) {
      setSelectedProdId('');
      setItemCost('0');
      return;
    }
    const match = products.find((p) => p.id === selectedProdId) ?? filteredProducts[0] ?? products[0];
    if (match && match.id !== selectedProdId) {
      setSelectedProdId(match.id);
      setItemCost(String(match.costPrice));
    }
  }, [products, filteredProducts, selectedProdId]);

  const totalCost = useMemo(
    () => Number(items.reduce((s, i) => s + i.quantity * i.unitCost, 0).toFixed(2)),
    [items]
  );

  const startNewInvoice = () => {
    setLoadedPurchaseId(null);
    setIsEditingLoaded(false);
    setIsReturnMode(false);
    setOrderNumber(nextOrderNumber);
    setDateStr(formatCurrentDate());
    setSupplierRef('');
    setItems([]);
    setNotes('');
    setHasNote(false);
    setWithdrawFromCash(false);
    setIsPaid(true);
    setPaidInput('');
  };

  const loadPurchase = (pur: PurchaseRecord) => {
    setLoadedPurchaseId(pur.id);
    setIsEditingLoaded(false);
    setIsReturnMode(Boolean(pur.isReturn));
    setOrderNumber(pur.orderNumber ?? 1);
    setDateStr(pur.date);
    setSupplierId(pur.supplierId ?? '');
    setSupplierName(pur.supplierName);
    setSupplierRef(pur.supplierRef ?? '');
    setItems(pur.items);
    setNotes(pur.notes ?? '');
    setHasNote(Boolean(pur.notes));
    setWithdrawFromCash(Boolean(pur.withdrawFromCash));
    setIsPaid(Boolean(pur.isPaid ?? pur.paidAmount >= pur.totalCost));
    setPaidInput(String(pur.paidAmount));
  };

  const handleInsertItem = () => {
    if (!currentProd) return;
    const qty = Math.max(1, parseInt(itemQty, 10) || 1);
    const boxes = Math.max(0, parseInt(itemBoxes, 10) || 0);
    const cost = Math.max(0, parseFloat(itemCost) || currentProd.costPrice);

    setItems((prev) => {
      const idx = prev.findIndex((x) => x.productId === currentProd.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          quantity: next[idx].quantity + qty,
          boxes: (next[idx].boxes ?? 0) + boxes,
          unitCost: cost,
        };
        return next;
      }
      return [
        ...prev,
        {
          productId: currentProd.id,
          name: currentProd.name,
          quantity: qty,
          boxes,
          unitCost: cost,
        },
      ];
    });
    setItemQty('1');
    setItemBoxes('0');
  };

  // Keyboard shortcuts F3, F4, F5, F6 matching Photo 2
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F3') {
        e.preventDefault();
        handleInsertItem();
      } else if (e.key === 'F4') {
        e.preventDefault();
        startNewInvoice();
      } else if (e.key === 'F6') {
        e.preventDefault();
        setShowPrintModal(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleLoadShortages = () => {
    const lowItems = products
      .filter((p) => p.stock <= 10)
      .map((p) => ({
        productId: p.id,
        name: p.name,
        quantity: Math.max(1, 20 - p.stock),
        boxes: 1,
        unitCost: p.costPrice,
      }));
    if (lowItems.length === 0) return;
    setItems(lowItems);
    setHasNote(true);
    setNotes('فاتورة نواقص المخزون التلقائية');
  };

  const handleSaveOrClose = () => {
    const effectivePaid = isPaid
      ? totalCost
      : Math.max(0, Math.min(totalCost, parseFloat(paidInput) || 0));

    if (loadedPurchaseId && isEditingLoaded) {
      onUpdatePurchase(loadedPurchaseId, {
        supplierId: supplierId || undefined,
        supplierName,
        supplierRef,
        date: dateEnabled ? dateStr : formatCurrentDate(),
        items,
        paidAmount: effectivePaid,
        withdrawFromCash,
        isPaid,
        notes: hasNote ? notes : '',
      });
      setIsEditingLoaded(false);
      return;
    }

    const created = onRecordMultiPurchase({
      supplierId: supplierId || undefined,
      supplierName,
      supplierRef,
      date: dateEnabled ? dateStr : formatCurrentDate(),
      items,
      paidAmount: effectivePaid,
      withdrawFromCash,
      isPaid,
      isReturn: isReturnMode,
      notes: hasNote ? notes : '',
      updateRetailMargin,
    });
    if (created) {
      startNewInvoice();
    }
  };

  const currentIdx = purchases.findIndex((p) => p.id === loadedPurchaseId);
  const readOnlyLoaded = Boolean(loadedPurchaseId && !isEditingLoaded);

  const activeSupplierObj = suppliers.find(
    (s) => s.id === supplierId || s.name === supplierName
  );
  const supplierHistory = purchases.filter(
    (p) =>
      (activeSupplierObj && p.supplierId === activeSupplierObj.id) ||
      p.supplierName === supplierName
  );
  const supplierPayments = vouchers.filter(
    (v) =>
      v.type === 'payment' &&
      ((activeSupplierObj && v.supplierId === activeSupplierObj.id) ||
        (!v.supplierId && v.partyName === supplierName))
  );

  return (
    <div className="px-3 sm:px-5 pt-3 sm:pt-4 pb-6 flex flex-col gap-3 min-w-0 w-full">
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-2 min-w-0">
        <h2 className="text-[15px] sm:text-[16px] font-extrabold text-[#17182D] min-w-0 flex-1 truncate">
          {isReturnMode ? 'مرتجع مشتريات (إرجاع بضاعة)' : 'فاتورة مشتريات (شراء لغرض البيع)'}
        </h2>
        <button
          type="button"
          onClick={onBackToSales}
          className="flex items-center gap-1 rounded-xl bg-white border border-[#E1E4FC] px-2.5 sm:px-3 py-1.5 text-[11.5px] sm:text-[12px] font-bold text-[#633BFA] shrink-0 whitespace-nowrap"
        >
          <ArrowRight className="h-3.5 w-3.5 shrink-0" />
          <span>شاشة البيع</span>
        </button>
      </div>

      {/* Top Navigation & Order Header Card (matching Photo 2 top strip) */}
      <div className="bg-white rounded-[22px] p-3.5 border border-[#E1E4FC] pos-card-shadow flex flex-col gap-2.5 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          {/* Navigation arrows between saved purchase orders */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={purchases.length === 0}
              onClick={() => purchases[0] && loadPurchase(purchases[0])}
              aria-label="أحدث فاتورة"
              className="h-8 w-8 rounded-lg bg-[#F1F2FF] text-[#211C50] flex items-center justify-center disabled:opacity-40"
            >
              <ChevronsRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={purchases.length === 0}
              onClick={() => {
                if (currentIdx > 0) loadPurchase(purchases[currentIdx - 1]);
                else if (currentIdx === -1 && purchases[0]) loadPurchase(purchases[0]);
              }}
              aria-label="الفاتورة السابقة"
              className="h-8 w-8 rounded-lg bg-[#F1F2FF] text-[#211C50] flex items-center justify-center disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <div className="px-2.5 h-8 rounded-lg bg-[#211C50] text-white text-[12px] font-extrabold tabular-nums flex items-center whitespace-nowrap">
              طلب #{orderNumber}
            </div>
            <button
              type="button"
              disabled={purchases.length === 0 || currentIdx >= purchases.length - 1}
              onClick={() => {
                if (currentIdx >= 0 && currentIdx < purchases.length - 1) {
                  loadPurchase(purchases[currentIdx + 1]);
                }
              }}
              aria-label="الفاتورة التالية"
              className="h-8 w-8 rounded-lg bg-[#F1F2FF] text-[#211C50] flex items-center justify-center disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={purchases.length === 0}
              onClick={() =>
                purchases[purchases.length - 1] &&
                loadPurchase(purchases[purchases.length - 1])
              }
              aria-label="أقدم فاتورة"
              className="h-8 w-8 rounded-lg bg-[#F1F2FF] text-[#211C50] flex items-center justify-center disabled:opacity-40"
            >
              <ChevronsLeft className="h-4 w-4" />
            </button>
          </div>

          <label className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#565A85] tabular-nums shrink-0">
            <input
              type="checkbox"
              checked={dateEnabled}
              onChange={(e) => setDateEnabled(e.target.checked)}
              className="accent-[#633BFA]"
            />
            <input
              type="text"
              value={dateStr}
              disabled={!dateEnabled || readOnlyLoaded}
              onChange={(e) => setDateStr(e.target.value)}
              className="w-24 h-8 rounded-lg border border-[#E1E4FC] bg-[#F8F9FF] px-2 text-center text-[11.5px] font-bold outline-none"
            />
          </label>
        </div>

        {/* Supplier + Supplier Invoice Number + Manage Suppliers */}
        <div className="grid grid-cols-[minmax(0,1fr)_96px] sm:grid-cols-[minmax(0,1fr)_112px] gap-2 items-end min-w-0">
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-1 mb-1">
              <label className="text-[11px] font-semibold text-[#565A85]">المورد</label>
              <button
                type="button"
                onClick={() => setShowSuppliersMgr((v) => !v)}
                className="text-[11px] font-bold text-[#633BFA] whitespace-nowrap"
              >
                {showSuppliersMgr ? 'إخفاء الموردين' : 'إدارة الموردين'}
              </button>
            </div>
            {suppliers.length === 0 ? (
              <input
                type="text"
                disabled={readOnlyLoaded}
                value={supplierName}
                onChange={(e) => {
                  setSupplierId('');
                  setSupplierName(e.target.value);
                }}
                placeholder="اكتب اسم المورد أو أضفه من إدارة الموردين"
                className="w-full min-w-0 h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-2.5 text-[12.5px] font-bold outline-none"
              />
            ) : (
              <select
                disabled={readOnlyLoaded}
                value={supplierName}
                onChange={(e) => {
                  const name = e.target.value;
                  setSupplierName(name);
                  const found = suppliers.find((s) => s.name === name);
                  setSupplierId(found?.id ?? '');
                }}
                className="w-full min-w-0 h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-2.5 text-[12.5px] font-bold outline-none"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name} (رصيد: {formatMoney(s.balance)} د.ل)
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="min-w-0">
            <label className="block text-[11px] font-semibold text-[#565A85] mb-1 truncate">
              رقم المورد
            </label>
            <input
              type="text"
              disabled={readOnlyLoaded}
              value={supplierRef}
              onChange={(e) => setSupplierRef(e.target.value)}
              placeholder="مستند #"
              className="w-full min-w-0 h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-2 text-[12px] tabular-nums outline-none"
            />
          </div>
        </div>

        {showSuppliersMgr && (
          <div className="rounded-2xl bg-[#F8F9FF] border border-[#E1E4FC] p-2.5 flex flex-col gap-2 min-w-0">
            <div className="flex flex-wrap sm:flex-nowrap gap-1.5 min-w-0">
              <input
                type="text"
                value={newSupName}
                onChange={(e) => setNewSupName(e.target.value)}
                placeholder="اسم المورد الجديد"
                className="flex-1 min-w-[120px] h-9 rounded-xl border border-[#E1E4FC] bg-white px-2.5 text-[12px] outline-none"
              />
              <input
                type="tel"
                value={newSupPhone}
                onChange={(e) => setNewSupPhone(e.target.value)}
                placeholder="الهاتف"
                className="w-24 shrink-0 h-9 rounded-xl border border-[#E1E4FC] bg-white px-2.5 text-[12px] tabular-nums outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newSupName.trim()) return;
                  onAddSupplier(newSupName, newSupPhone);
                  setSupplierName(newSupName.trim());
                  setNewSupName('');
                  setNewSupPhone('');
                }}
                className="h-9 px-3 rounded-xl bg-[#633BFA] text-white text-[12px] font-bold shrink-0"
              >
                إضافة
              </button>
            </div>
            <div className="flex flex-col gap-1">
              {suppliers.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-xl bg-white px-2.5 py-1.5 border border-[#ECEEFF]"
                >
                  <span className="text-[12px] font-semibold text-[#17182D]">
                    {s.name} · {s.phone} (له: {formatMoney(s.balance)} د.ل)
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteSupplier(s.id)}
                    aria-label={`حذف ${s.name}`}
                    className="text-[#ED4545] p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Category + Company Filters */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[10.5px] font-semibold text-[#565A85] mb-1">
              المجموعة
            </label>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full h-9 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-2 text-[12px] outline-none"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10.5px] font-semibold text-[#565A85] mb-1">
              الشركة
            </label>
            <select
              value={companyFilter}
              onChange={(e) => setCompanyFilter(e.target.value)}
              className="w-full h-9 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-2 text-[12px] outline-none"
            >
              {companies.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Item Picker + Current Stock + Qty + Boxes + Purchase Price + Insert (F3) */}
        {!readOnlyLoaded && (
          <div className="rounded-2xl bg-[#F8F9FF] border border-[#E1E4FC] p-2.5 flex flex-col gap-2">
            {products.length === 0 ? (
              <div className="py-2 text-center flex flex-col items-center gap-2">
                <p className="text-[12px] font-semibold text-[#8589B5]">
                  لا توجد أصناف مسجلة في المخزون حالياً
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('inventory_cards')}
                  className="h-9 px-3 rounded-xl pos-gradient-primary text-white text-[11.5px] font-bold"
                >
                  إضافة صنف جديد في المخزون
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-1.5 min-w-0">
                  <select
                    value={currentProd?.id ?? ''}
                    onChange={(e) => {
                      const pid = e.target.value;
                      setSelectedProdId(pid);
                      const found = products.find((p) => p.id === pid);
                      if (found) setItemCost(String(found.costPrice));
                    }}
                    className="flex-1 min-w-0 h-10 rounded-xl border border-[#E1E4FC] bg-white px-2.5 text-[12.5px] font-bold outline-none"
                  >
                    {filteredProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setCameraOpen(true)}
                    aria-label="اختيار صنف بالباركود عبر الكاميرا"
                    title="مسح باركود الصنف بالكاميرا"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF0FF] border border-[#D4DAFC] text-[#633BFA] hover:bg-[#E2E6FF] active:scale-95 transition-all"
                  >
                    <Camera className="h-4 w-4" />
                  </button>
                  <div className="h-10 px-2.5 rounded-xl bg-white border border-[#ECEEFF] flex items-center text-[11.5px] font-bold text-[#159447] tabular-nums shrink-0 whitespace-nowrap">
                    المخزون: {currentProd?.stock ?? 0}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 items-end min-w-0">
                  <div className="min-w-0">
                    <label className="block text-[10px] text-[#8589B5] mb-0.5 truncate">الكمية (قطع)</label>
                    <input
                      type="number"
                      min="1"
                      value={itemQty}
                      onChange={(e) => setItemQty(e.target.value)}
                      className="w-full min-w-0 h-9 rounded-xl border border-[#E1E4FC] bg-white px-2 text-[12.5px] font-bold tabular-nums outline-none"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="block text-[10px] text-[#8589B5] mb-0.5 truncate">صندوق</label>
                    <input
                      type="number"
                      min="0"
                      value={itemBoxes}
                      onChange={(e) => setItemBoxes(e.target.value)}
                      className="w-full min-w-0 h-9 rounded-xl border border-[#E1E4FC] bg-white px-2 text-[12.5px] font-bold tabular-nums outline-none"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="block text-[10px] text-[#8589B5] mb-0.5 truncate">سعر الشراء</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={itemCost}
                      onChange={(e) => setItemCost(e.target.value)}
                      className="w-full min-w-0 h-9 rounded-xl border border-[#E1E4FC] bg-white px-2 text-[12.5px] font-bold tabular-nums outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleInsertItem}
                    className="h-9 rounded-xl bg-[#159447] text-white text-[11.5px] font-bold flex items-center justify-center gap-1 whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                    <span>إدراج F3</span>
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Multi-Item Purchase Table matching Photo 2 columns */}
      <div className="bg-white rounded-[20px] border border-[#E1E4FC] pos-card-shadow overflow-hidden min-w-0">
        <div className="overflow-x-auto pos-scroll">
          <div className="min-w-[330px]">
            <div className="pos-gradient-table px-3 py-2.5 grid grid-cols-[minmax(0,1fr)_40px_42px_58px_62px_26px] gap-1 text-[11px] font-bold text-white items-center">
              <span>البيان</span>
              <span className="text-center">قطع</span>
              <span className="text-center">صندوق</span>
              <span className="text-center">السعر</span>
              <span className="text-center">الإجمالي</span>
              <span />
            </div>
            {items.length === 0 ? (
              <div className="p-5 text-center text-[12px] text-[#8589B5]">
                لم يتم إدراج أصناف في فاتورة المشتريات بعد
              </div>
            ) : (
              <div className="divide-y divide-[#F1F2FF]">
                {items.map((it) => (
                  <div
                    key={it.productId}
                    className="px-3 py-2 grid grid-cols-[minmax(0,1fr)_40px_42px_58px_62px_26px] gap-1 items-center text-[12px]"
                  >
                    <span className="font-bold text-[#17182D] truncate">{it.name}</span>
                    <span className="text-center font-bold tabular-nums">{it.quantity}</span>
                    <span className="text-center text-[#8589B5] tabular-nums">{it.boxes ?? 0}</span>
                    <span className="text-center tabular-nums">{formatMoney(it.unitCost)}</span>
                    <span className="text-center font-extrabold text-[#3155F5] tabular-nums">
                      {formatMoney(it.quantity * it.unitCost)}
                    </span>
                    {!readOnlyLoaded ? (
                      <button
                        type="button"
                        onClick={() =>
                          setItems((prev) => prev.filter((x) => x.productId !== it.productId))
                        }
                        aria-label={`إلغاء ${it.name}`}
                        className="text-[#ED4545] flex justify-center"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : (
                      <span />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Options, Shortage Button, Notes, Cash Drawer & Paid Controls */}
      <div className="bg-white rounded-[22px] p-3.5 border border-[#E1E4FC] pos-card-shadow flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={readOnlyLoaded}
            onClick={handleLoadShortages}
            className="rounded-xl bg-[#EEF0FF] px-3 py-2 text-[11.5px] font-bold text-[#3155F5] disabled:opacity-40"
          >
            إصدار فاتورة نواقص
          </button>
          <div className="text-left">
            <span className="text-[11px] text-[#8589B5] ml-1.5">الإجمالي:</span>
            <span className="text-[17px] font-extrabold text-[#17182D] tabular-nums">
              {formatMoney(totalCost)} د.ل
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-[11.5px]">
          <label className="flex items-center justify-between rounded-xl bg-[#F8F9FF] px-2.5 py-2 cursor-pointer">
            <span className="font-semibold text-[#565A85]">سحب من الخزينة</span>
            <input
              type="checkbox"
              disabled={readOnlyLoaded}
              checked={withdrawFromCash}
              onChange={(e) => setWithdrawFromCash(e.target.checked)}
              className="accent-[#633BFA]"
            />
          </label>
          <label className="flex items-center justify-between rounded-xl bg-[#F8F9FF] px-2.5 py-2 cursor-pointer">
            <span className="font-semibold text-[#565A85]">سداد الفاتورة بالكامل</span>
            <input
              type="checkbox"
              disabled={readOnlyLoaded}
              checked={isPaid}
              onChange={(e) => setIsPaid(e.target.checked)}
              className="accent-[#159447]"
            />
          </label>
        </div>

        {!isPaid && !readOnlyLoaded && (
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0">
            <span className="text-[11.5px] font-semibold text-[#565A85] shrink-0">
              المدفوع للمورد (د.ل):
            </span>
            <input
              type="number"
              step="0.01"
              min="0"
              max={totalCost}
              value={paidInput}
              onChange={(e) => setPaidInput(e.target.value)}
              placeholder="0.00"
              className="flex-1 min-w-[100px] w-full h-9 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-2.5 text-[13px] font-bold tabular-nums outline-none"
            />
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 text-[11.5px]">
          <label className="flex items-center justify-between rounded-xl bg-[#F8F9FF] px-2.5 py-2 cursor-pointer">
            <span className="font-semibold text-[#565A85]">تحديث هامش البيع</span>
            <input
              type="checkbox"
              disabled={readOnlyLoaded}
              checked={updateRetailMargin}
              onChange={(e) => setUpdateRetailMargin(e.target.checked)}
              className="accent-[#633BFA]"
            />
          </label>
          <label className="flex items-center justify-between rounded-xl bg-[#F8F9FF] px-2.5 py-2 cursor-pointer">
            <span className="font-semibold text-[#565A85]">إرفاق ملاحظة</span>
            <input
              type="checkbox"
              disabled={readOnlyLoaded}
              checked={hasNote}
              onChange={(e) => setHasNote(e.target.checked)}
              className="accent-[#633BFA]"
            />
          </label>
        </div>

        {hasNote && (
          <input
            type="text"
            disabled={readOnlyLoaded}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="ملاحظة الفاتورة أو رقم المستند الأصلي..."
            className="h-9 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[12px] outline-none"
          />
        )}

        {/* Primary & Secondary Action Buttons matching Photo 2 */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          {readOnlyLoaded ? (
            <button
              type="button"
              onClick={() => setIsEditingLoaded(true)}
              className="h-11 rounded-2xl bg-[#3155F5] text-white text-[13px] font-bold flex items-center justify-center gap-1.5"
            >
              <Save className="h-4 w-4" />
              <span>تعديل الفاتورة</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSaveOrClose}
              className={`h-11 rounded-2xl text-white text-[13px] font-bold flex items-center justify-center gap-1.5 ${
                isReturnMode ? 'bg-[#ED4545]' : 'pos-gradient-primary'
              }`}
            >
              <FilePlus2 className="h-4 w-4" />
              <span>
                {loadedPurchaseId
                  ? 'حفظ التعديلات'
                  : isReturnMode
                  ? 'اعتماد إرجاع البضاعة'
                  : 'إغلاق الفاتورة (F5)'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={startNewInvoice}
            className="h-11 rounded-2xl bg-[#E9F7EE] text-[#159447] text-[13px] font-bold flex items-center justify-center gap-1.5"
          >
            <Plus className="h-4 w-4" />
            <span>فاتورة جديدة (F4)</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[11px] min-w-0">
          <button
            type="button"
            onClick={() => setShowPrintModal(true)}
            className="h-9 min-w-0 px-2 rounded-xl bg-[#F8F9FF] border border-[#E1E4FC] text-[#211C50] font-bold flex items-center justify-center gap-1"
          >
            <Printer className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">طباعة F6</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (loadedPurchaseId) startNewInvoice();
              setIsReturnMode((v) => !v);
            }}
            className={`h-9 min-w-0 px-2 rounded-xl font-bold flex items-center justify-center gap-1 ${
              isReturnMode
                ? 'bg-[#ED4545] text-white'
                : 'bg-[#FFF5F5] border border-[#FEECEC] text-[#ED4545]'
            }`}
          >
            <Undo2 className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">إرجاع بضاعة</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('inventory_cards')}
            className="h-9 min-w-0 px-2 rounded-xl bg-[#EEF0FF] text-[#3155F5] font-bold flex items-center justify-center gap-1"
          >
            <Package className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">بيانات الصنف F11</span>
          </button>
          <button
            type="button"
            onClick={() => setShowSupplierStatement(true)}
            className="h-9 min-w-0 px-2 rounded-xl bg-[#F8F9FF] border border-[#E1E4FC] text-[#211C50] font-bold flex items-center justify-center gap-1"
          >
            <Scale className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">كشف حساب</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('accounts_payment')}
            className="h-9 min-w-0 px-2 rounded-xl bg-[#F8F9FF] border border-[#E1E4FC] text-[#211C50] font-bold flex items-center justify-center gap-1"
          >
            <Wallet className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">سند دفع</span>
          </button>
          <button
            type="button"
            onClick={() => setItems([])}
            className="h-9 min-w-0 px-2 rounded-xl bg-[#F1F2FF] text-[#565A85] font-bold flex items-center justify-center gap-1"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">تفريغ</span>
          </button>
        </div>
      </div>

      {/* Saved Purchases History */}
      <div className="bg-white rounded-[20px] p-3.5 border border-[#E1E4FC] pos-card-shadow">
        <div className="flex items-center gap-1.5 text-[13.5px] font-bold text-[#17182D] mb-2">
          <ClipboardList className="h-4 w-4 text-[#3155F5]" />
          <span>سجل فواتير المشتريات ({purchases.length})</span>
        </div>
        <div className="flex flex-col gap-2">
          {purchases.map((pur) => (
            <div
              key={pur.id}
              className={`rounded-2xl border p-2.5 flex items-center justify-between gap-2 ${
                loadedPurchaseId === pur.id
                  ? 'border-[#633BFA] bg-[#F6F4FF]'
                  : 'border-[#ECEEFF]'
              }`}
            >
              <button
                type="button"
                onClick={() => loadPurchase(pur)}
                className="min-w-0 flex-1 text-right"
              >
                <div className="text-[12.5px] font-bold text-[#17182D] tabular-nums truncate">
                  {pur.number} {pur.isReturn ? '(مرتجع شراء)' : ''} · {pur.supplierName}
                </div>
                <div className="text-[11px] text-[#8589B5] truncate">
                  {pur.date} · {pur.items.length} أصناف ·{' '}
                  {pur.isPaid ? 'مسددة' : `مدفوع ${formatMoney(pur.paidAmount)}`}
                </div>
              </button>
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className={`text-[12.5px] font-bold tabular-nums ${
                    pur.isReturn ? 'text-[#ED4545]' : 'text-[#3155F5]'
                  }`}
                >
                  {pur.isReturn ? '-' : ''}
                  {formatMoney(pur.totalCost)} د.ل
                </span>
                <button
                  type="button"
                  onClick={() => onDeletePurchase(pur.id)}
                  aria-label={`حذف فاتورة الشراء ${pur.number}`}
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF5F5] text-[#ED4545]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Printable Purchase Invoice Modal */}
      {showPrintModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#17182D]/50 backdrop-blur-[3px] p-0 sm:p-4"
          onClick={() => setShowPrintModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] max-h-[90dvh] overflow-y-auto overflow-x-hidden min-w-0 rounded-t-[24px] sm:rounded-[24px] bg-white p-4 pb-[max(env(safe-area-inset-bottom),16px)] sm:pb-4 border border-[#E1E4FC] shadow-xl flex flex-col gap-3 overscroll-y-contain"
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-[#D5D8F0] sm:hidden shrink-0" />
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[14.5px] font-bold text-[#17182D] truncate">
                معاينة وطباعة فاتورة مشتريات #{orderNumber}
              </h3>
              <button
                type="button"
                onClick={() => setShowPrintModal(false)}
                className="h-8 w-8 shrink-0 rounded-full bg-[#F1F2FF] flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div
              id="pos-printable-receipt"
              className="rounded-2xl border border-dashed border-[#CBD0F7] p-3.5 text-[12px] bg-[#FCFCFF] overflow-x-auto"
            >
              <div className="text-center font-extrabold text-[14px] text-[#211C50] mb-1">
                {isReturnMode ? 'مرتجع مشتريات' : 'فاتورة مشتريات'} — طلب #{orderNumber}
              </div>
              <div className="text-center text-[11px] text-[#8589B5] mb-2">
                المورد: {supplierName} · التاريخ: {dateStr}
              </div>
              <table className="w-full text-right border-collapse mb-2">
                <thead>
                  <tr className="border-b border-[#E1E4FC] text-[10.5px] text-[#8589B5]">
                    <th className="py-1">الصنف</th>
                    <th className="py-1 text-center">قطع</th>
                    <th className="py-1 text-center">السعر</th>
                    <th className="py-1 text-left">الإجمالي</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((it) => (
                    <tr key={it.productId} className="border-b border-[#F1F2FF]">
                      <td className="py-1 font-semibold">{it.name}</td>
                      <td className="py-1 text-center tabular-nums">{it.quantity}</td>
                      <td className="py-1 text-center tabular-nums">{formatMoney(it.unitCost)}</td>
                      <td className="py-1 text-left font-bold tabular-nums">
                        {formatMoney(it.quantity * it.unitCost)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex justify-between font-extrabold text-[13.5px] pt-1 border-t border-[#E1E4FC]">
                <span>الإجمالي</span>
                <span className="tabular-nums">{formatMoney(totalCost)} د.ل</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="h-11 rounded-2xl pos-gradient-primary text-white text-[13px] font-bold flex items-center justify-center gap-2 shrink-0"
            >
              <Printer className="h-4 w-4" />
              <span>طباعة الآن</span>
            </button>
          </div>
        </div>
      )}

      {/* Supplier Account Statement Modal (كشف حساب المورد) */}
      {showSupplierStatement && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#17182D]/50 backdrop-blur-[3px] p-0 sm:p-4"
          onClick={() => setShowSupplierStatement(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] max-h-[88dvh] overflow-y-auto overflow-x-hidden min-w-0 rounded-t-[24px] sm:rounded-[24px] bg-white p-4 pb-[max(env(safe-area-inset-bottom),16px)] sm:pb-4 border border-[#E1E4FC] shadow-xl flex flex-col gap-3 overscroll-y-contain"
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-[#D5D8F0] sm:hidden shrink-0" />
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[14.5px] font-bold text-[#17182D] truncate">
                كشف حساب المورد: {supplierName || 'غير محدد'}
              </h3>
              <button
                type="button"
                onClick={() => setShowSupplierStatement(false)}
                className="h-8 w-8 shrink-0 rounded-full bg-[#F1F2FF] flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-[#F8F9FF] border border-[#E1E4FC] p-2">
                <div className="text-[10.5px] font-semibold text-[#8589B5]">صافي التوريد</div>
                <div className="text-[13px] font-extrabold text-[#3155F5] tabular-nums">
                  {formatMoney(
                    supplierHistory.reduce(
                      (s, h) => s + (h.isReturn ? -h.totalCost : h.totalCost),
                      0
                    )
                  )}
                </div>
              </div>
              <div className="rounded-2xl bg-[#E9F7EE] p-2">
                <div className="text-[10.5px] font-semibold text-[#159447]">السدادات</div>
                <div className="text-[13px] font-extrabold text-[#159447] tabular-nums">
                  {formatMoney(
                    supplierHistory.reduce(
                      (s, h) => s + (h.isReturn ? -h.paidAmount : h.paidAmount),
                      0
                    ) + supplierPayments.reduce((s, v) => s + v.amount, 0)
                  )}
                </div>
              </div>
              <div className="rounded-2xl bg-[#FFF5F5] border border-[#FEECEC] p-2">
                <div className="text-[10.5px] font-semibold text-[#ED4545]">المستحق</div>
                <div className="text-[13px] font-extrabold text-[#ED4545] tabular-nums">
                  {formatMoney(activeSupplierObj?.balance ?? 0)}
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              {supplierHistory.length === 0 && supplierPayments.length === 0 ? (
                <p className="text-center text-[12px] text-[#8589B5] py-4">
                  لا توجد حركات مسجلة لهذا المورد
                </p>
              ) : (
                <>
                  {supplierHistory.map((h) => (
                    <div
                      key={h.id}
                      className="rounded-xl border border-[#ECEEFF] p-2.5 flex justify-between items-center text-[12px]"
                    >
                      <div>
                        <div className="font-bold text-[#17182D]">
                          {h.number} {h.isReturn ? '(مرتجع مشتريات)' : '(فاتورة توريد)'}
                        </div>
                        <div className="text-[11px] text-[#8589B5]">
                          {h.date} · مدفوع {formatMoney(h.paidAmount)} د.ل
                        </div>
                      </div>
                      <span
                        className={`font-bold tabular-nums ${
                          h.isReturn ? 'text-[#159447]' : 'text-[#3155F5]'
                        }`}
                      >
                        {h.isReturn ? '-' : ''}
                        {formatMoney(h.totalCost)} د.ل
                      </span>
                    </div>
                  ))}
                  {supplierPayments.map((v) => (
                    <div
                      key={v.id}
                      className="rounded-xl border border-[#D3F3DF] bg-[#F8FEFA] p-2.5 flex justify-between items-center text-[12px]"
                    >
                      <div>
                        <div className="font-bold text-[#159447]">
                          سند دفع للمورد {v.number}
                        </div>
                        <div className="text-[11px] text-[#8589B5]">
                          {v.date} · {v.note || 'سداد مستحقات مورد'}
                        </div>
                      </div>
                      <span className="font-bold text-[#159447] tabular-nums">
                        -{formatMoney(v.amount)} د.ل
                      </span>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>
      )}
      {cameraOpen && (
        <CameraBarcodeModal
          title="مسح باركود الصنف للمشتريات"
          onDetected={(scanned) => {
            const q = scanned.trim().toLowerCase();
            const found = products.find(
              (p) =>
                p.barcode.toLowerCase() === q ||
                p.sku.toLowerCase() === q ||
                (p.extraBarcodes ?? []).some((b) => b.toLowerCase() === q)
            );
            if (found) {
              setCategoryFilter('كل المجموعات');
              setCompanyFilter('كل الشركات');
              setSelectedProdId(found.id);
              setItemCost(String(found.costPrice));
            }
          }}
          onClose={() => setCameraOpen(false)}
        />
      )}
    </div>
  );
};
