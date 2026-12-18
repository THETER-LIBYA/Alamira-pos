import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Barcode,
  Bluetooth,
  Camera,
  ClipboardCheck,
  Edit3,
  EyeOff,
  FileBarChart2,
  Layers,
  Minus,
  Package,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { BarcodeSvg } from './BarcodeGraphic';
import { CameraBarcodeModal } from './CameraBarcodeModal';
import {
  SmartCapturedProductFields,
  SmartProductCaptureModal,
} from './SmartProductCaptureModal';
import { formatMoney } from '../hooks/usePosStore';
import {
  DamagedRecord,
  Invoice,
  PriceTier,
  Product,
  ProductItemType,
  PurchaseRecord,
} from '../types/pos';
import {
  collectExistingBarcodes,
  findProductsMissingBarcode,
  generateValidEan13,
  isMissingBarcode,
} from '../utils/barcodeGenerator';

interface ItemCardPanelProps {
  products: Product[];
  damagedRecords: DamagedRecord[];
  completedInvoices: Invoice[];
  purchases: PurchaseRecord[];
  storeName?: string;
  printerConnected?: boolean;
  onAdjustStock: (id: string, delta: number) => void;
  onApplyStocktaking: (counts: Record<string, number>) => void;
  onAddProduct: (data: Omit<Product, 'id'>) => Product;
  onUpdateProduct: (id: string, patch: Partial<Product>) => void;
  onDeleteProduct: (id: string) => void;
  onSelectForSale: (product: Product) => void;
  onGenerateMissingBarcodes?: () => number;
  onPrintBarcodeThermal?: (name: string, barcode: string, price: number) => void;
  onOpenStocktaking?: () => void;
}

const ITEM_TYPE_LABELS: Record<ProductItemType, string> = {
  goods: 'بضاعة',
  service: 'خدمة',
  bundle: 'تجميعي',
};

export const ItemCardPanel: React.FC<ItemCardPanelProps> = ({
  products,
  damagedRecords,
  completedInvoices,
  purchases,
  storeName = 'الأميرة للهاتف النقال',
  printerConnected = false,
  onAdjustStock,
  onApplyStocktaking,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onSelectForSale,
  onGenerateMissingBarcodes,
  onPrintBarcodeThermal,
  onOpenStocktaking,
}) => {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('الكل');
  const [onlyNoBarcode, setOnlyNoBarcode] = useState(false);

  // Active sub-views / modals inside Item Card
  const [cardOpen, setCardOpen] = useState(false);
  const [mode, setMode] = useState<'new' | 'edit'>('edit');
  const [selectedId, setSelectedId] = useState<string>(products[0]?.id ?? '');
  const [activeSubTab, setActiveSubTab] = useState<'info' | 'tiers'>('info');
  const [showExtraBarcodes, setShowExtraBarcodes] = useState(false);
  const [extraBarcodeInput, setExtraBarcodeInput] = useState('');
  const [newTierQty, setNewTierQty] = useState('');
  const [newTierPrice, setNewTierPrice] = useState('');

  const [showStocktaking, setShowStocktaking] = useState(false);
  const [stockCounts, setStockCounts] = useState<Record<string, string>>({});
  const [showBarcodePreview, setShowBarcodePreview] = useState(false);
  const [showItemReport, setShowItemReport] = useState(false);
  const [cameraTarget, setCameraTarget] = useState<'primary' | 'extra' | 'search' | null>(null);
  const [smartCaptureOpen, setSmartCaptureOpen] = useState(false);
  const priceInputRef = React.useRef<HTMLInputElement | null>(null);

  // Form fields matching Reference Photo 1 (بطاقة صنف)
  const [form, setForm] = useState({
    itemType: 'goods' as ProductItemType,
    barcode: '',
    extraBarcodes: [] as string[],
    hidden: false,
    name: '',
    category: 'إلكترونيات',
    company: '',
    sku: '',
    price: '',
    wholesalePrice: '',
    minPrice: '',
    location: '',
    costPrice: '',
    lastCost: '',
    avgCost: '',
    stock: '0',
    expiryDate: '',
    priceTiers: [] as PriceTier[],
  });

  const loadProductIntoForm = (p: Product) => {
    setMode('edit');
    setSelectedId(p.id);
    setForm({
      itemType: p.itemType ?? 'goods',
      barcode: p.barcode ?? '',
      extraBarcodes: p.extraBarcodes ?? [],
      hidden: Boolean(p.hidden),
      name: p.name,
      category: p.category,
      company: p.company ?? '',
      sku: p.sku,
      price: String(p.price),
      wholesalePrice: String(p.wholesalePrice ?? ''),
      minPrice: String(p.minPrice ?? ''),
      location: p.location ?? '',
      costPrice: String(p.costPrice),
      lastCost: String(p.lastCost ?? p.costPrice),
      avgCost: String(p.avgCost ?? p.costPrice),
      stock: String(p.stock),
      expiryDate: p.expiryDate ?? '',
      priceTiers: p.priceTiers ?? [],
    });
    setCardOpen(true);
  };

  const resetFormToNew = () => {
    setMode('new');
    setSelectedId('');
    setActiveSubTab('info');
    setForm({
      itemType: 'goods',
      barcode: '',
      extraBarcodes: [],
      hidden: false,
      name: '',
      category: 'إلكترونيات',
      company: '',
      sku: '',
      price: '',
      wholesalePrice: '',
      minPrice: '',
      location: '',
      costPrice: '',
      lastCost: '',
      avgCost: '',
      stock: '0',
      expiryDate: '',
      priceTiers: [],
    });
    setCardOpen(true);
  };

  const applySmartCapturedFields = (fields: SmartCapturedProductFields) => {
    setMode('new');
    setSelectedId('');
    setActiveSubTab('info');
    setForm({
      itemType: 'goods',
      barcode: fields.barcode.trim(),
      extraBarcodes: [],
      hidden: false,
      name: fields.name.trim(),
      category: fields.category.trim() || 'إلكترونيات',
      company: fields.brand.trim(),
      sku: (fields.skuHint || fields.model).trim(),
      price: '',
      wholesalePrice: '',
      minPrice: '',
      location: '',
      costPrice: '',
      lastCost: '',
      avgCost: '',
      stock: '1',
      expiryDate: '',
      priceTiers: [],
    });
    setCardOpen(true);
    window.setTimeout(() => {
      priceInputRef.current?.focus();
    }, 120);
  };

  // Keyboard shortcuts F1, F2, F4, F5 when Item Card is open
  useEffect(() => {
    if (!cardOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F1') {
        e.preventDefault();
        setShowExtraBarcodes((v) => !v);
      } else if (e.key === 'F2') {
        e.preventDefault();
        setForm((prev) => ({
          ...prev,
          barcode: generateValidEan13(collectExistingBarcodes(products)),
        }));
      } else if (e.key === 'F4') {
        e.preventDefault();
        resetFormToNew();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cardOpen, products]);

  const missingBarcodeProducts = useMemo(() => findProductsMissingBarcode(products), [products]);

  const categories = useMemo(
    () => ['الكل', ...Array.from(new Set(products.map((p) => p.category)))],
    [products]
  );

  const uniqueCategories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category).filter(Boolean))),
    [products]
  );

  const uniqueCompanies = useMemo(
    () => Array.from(new Set(products.map((p) => p.company ?? '').filter(Boolean))),
    [products]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      const catMatch = categoryFilter === 'الكل' || p.category === categoryFilter;
      const noBarcodeMatch = !onlyNoBarcode || isMissingBarcode(p.barcode);
      const textMatch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        (p.company ?? '').toLowerCase().includes(q) ||
        (p.extraBarcodes ?? []).some((eb) => eb.toLowerCase().includes(q));
      return catMatch && noBarcodeMatch && textMatch;
    });
  }, [products, query, categoryFilter, onlyNoBarcode]);

  // Live calculations for Item Card summary
  const costNum = parseFloat(form.costPrice) || 0;
  const priceNum = parseFloat(form.price) || 0;
  const stockNum = parseInt(form.stock, 10) || 0;
  const profitMarginPct = costNum > 0 ? ((priceNum - costNum) / costNum) * 100 : 0;
  const totalStockValue = stockNum * costNum;

  const damagedForSelected = useMemo(() => {
    if (mode === 'new' || !selectedId) return { qty: 0, loss: 0 };
    return damagedRecords
      .filter((d) => d.productId === selectedId)
      .reduce(
        (acc, d) => ({ qty: acc.qty + d.quantity, loss: acc.loss + d.totalLoss }),
        { qty: 0, loss: 0 }
      );
  }, [damagedRecords, mode, selectedId]);

  const itemReportStats = useMemo(() => {
    if (!selectedId) return { soldQty: 0, soldTotal: 0, purchasedQty: 0, purchasedTotal: 0 };
    let soldQty = 0;
    let soldTotal = 0;
    for (const inv of completedInvoices) {
      for (const it of inv.items) {
        if (it.productId === selectedId) {
          soldQty += it.quantity;
          soldTotal += it.quantity * it.unitPrice;
        }
      }
    }
    let purchasedQty = 0;
    let purchasedTotal = 0;
    for (const pur of purchases) {
      for (const it of pur.items) {
        if (it.productId === selectedId) {
          const sign = pur.isReturn ? -1 : 1;
          purchasedQty += sign * it.quantity;
          purchasedTotal += sign * it.quantity * it.unitCost;
        }
      }
    }
    return { soldQty, soldTotal, purchasedQty, purchasedTotal };
  }, [completedInvoices, purchases, selectedId]);

  const handleSaveCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const pVal = Math.max(0, parseFloat(form.price) || 0);
    const cVal = Math.max(0, parseFloat(form.costPrice) || Number((pVal * 0.65).toFixed(2)));
    const payload: Omit<Product, 'id'> = {
      itemType: form.itemType,
      name: form.name.trim(),
      category: form.category.trim() || 'إلكترونيات',
      company: form.company.trim(),
      sku: form.sku.trim() || `SKU-${Date.now().toString().slice(-4)}`,
      barcode: form.barcode.trim(),
      extraBarcodes: form.extraBarcodes,
      hidden: form.hidden,
      price: pVal,
      wholesalePrice: Math.max(0, parseFloat(form.wholesalePrice) || 0),
      minPrice: Math.max(0, parseFloat(form.minPrice) || 0),
      costPrice: cVal,
      lastCost: Math.max(0, parseFloat(form.lastCost) || cVal),
      avgCost: Math.max(0, parseFloat(form.avgCost) || cVal),
      stock: Math.max(0, parseInt(form.stock, 10) || 0),
      location: form.location.trim(),
      expiryDate: form.expiryDate.trim(),
      priceTiers: form.priceTiers,
    };

    if (mode === 'new') {
      const created = onAddProduct(payload);
      setMode('edit');
      setSelectedId(created.id);
    } else if (selectedId) {
      onUpdateProduct(selectedId, payload);
    }
  };

  const openStocktaking = () => {
    if (onOpenStocktaking) {
      onOpenStocktaking();
      return;
    }
    const initial: Record<string, string> = {};
    for (const p of products) {
      initial[p.id] = String(p.stock);
    }
    setStockCounts(initial);
    setShowStocktaking(true);
  };

  /* Stocktaking View (قائمة الجرد) */
  if (showStocktaking) {
    return (
      <div className="flex flex-col gap-3 px-3 sm:px-5 pt-3 sm:pt-4 pb-6 min-w-0 w-full">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <h2 className="text-[15px] sm:text-[16px] font-extrabold text-[#17182D] min-w-0 flex-1 truncate">
            قائمة الجرد الفعلي للمخزون
          </h2>
          <button
            type="button"
            onClick={() => setShowStocktaking(false)}
            className="rounded-xl bg-white border border-[#E1E4FC] px-3 py-1.5 text-[11.5px] sm:text-[12px] font-bold text-[#633BFA] shrink-0 whitespace-nowrap"
          >
            رجوع لبطاقة الصنف
          </button>
        </div>

        <div className="bg-white rounded-[20px] p-3.5 border border-[#E1E4FC] pos-card-shadow flex flex-col gap-2.5">
          {products.map((p) => {
            const actual = parseInt(stockCounts[p.id] ?? String(p.stock), 10) || 0;
            const diff = actual - p.stock;
            return (
              <div
                key={p.id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-[#ECEEFF] p-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-bold text-[#17182D] truncate">{p.name}</div>
                  <div className="text-[11px] text-[#8589B5] tabular-nums">
                    الدفتري: {p.stock} · {p.location || p.category}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-[11px] font-bold tabular-nums min-w-[36px] text-center ${
                      diff === 0
                        ? 'text-[#8589B5]'
                        : diff > 0
                        ? 'text-[#159447]'
                        : 'text-[#ED4545]'
                    }`}
                  >
                    {diff > 0 ? `+${diff}` : diff}
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={stockCounts[p.id] ?? String(p.stock)}
                    onChange={(e) =>
                      setStockCounts((prev) => ({ ...prev, [p.id]: e.target.value }))
                    }
                    className="w-16 h-9 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-2 text-center text-[13px] font-bold tabular-nums outline-none"
                  />
                </div>
              </div>
            );
          })}
          <button
            type="button"
            onClick={() => {
              const parsed: Record<string, number> = {};
              for (const [id, val] of Object.entries(stockCounts)) {
                parsed[id] = Math.max(0, parseInt(val, 10) || 0);
              }
              onApplyStocktaking(parsed);
              setShowStocktaking(false);
            }}
            className="mt-1 h-11 rounded-2xl pos-gradient-primary text-white text-[13.5px] font-bold flex items-center justify-center gap-2"
          >
            <ClipboardCheck className="h-4 w-4" />
            <span>اعتماد الجرد وتعديل المخزون</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 px-3 sm:px-5 pt-3 sm:pt-4 pb-6 min-w-0 w-full">
      {/* Top Search + New Item Card + Stocktaking Actions */}
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0">
        <div className="basis-full sm:basis-auto flex-1 min-w-0 bg-white rounded-[18px] h-11 px-3 border border-[#E1E4FC] pos-card-shadow flex items-center gap-2">
          <Search className="h-4 w-4 text-[#8589B5] shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="بحث بالاسم أو الباركود أو الشركة..."
            className="w-full min-w-0 bg-transparent text-[13px] outline-none"
          />
          <button
            type="button"
            onClick={() => setCameraTarget('search')}
            aria-label="مسح باركود الصنف بالكاميرا"
            title="مسح باركود بالكاميرا"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EEF0FF] text-[#633BFA] hover:bg-[#E2E6FF] active:scale-95 transition-all"
          >
            <Camera className="h-4 w-4" />
          </button>
        </div>
        <button
          type="button"
          onClick={() => setSmartCaptureOpen(true)}
          className="h-11 px-3 sm:px-3.5 rounded-[16px] bg-[#E9F7EE] border border-[#BDE5CC] text-[#159447] hover:bg-[#DCF4E5] text-[12px] sm:text-[12.5px] font-extrabold flex items-center justify-center gap-1.5 flex-1 sm:flex-initial shrink-0 whitespace-nowrap"
          title="تصوير علبة المنتج لتعبئة الاسم والباركود والموديل تلقائياً"
        >
          <Sparkles className="h-4 w-4 shrink-0" />
          <span>إضافة ذكية</span>
        </button>
        <button
          type="button"
          onClick={resetFormToNew}
          className="pos-gradient-primary pos-purple-shadow h-11 px-3 sm:px-3.5 rounded-[16px] text-white text-[12px] sm:text-[12.5px] font-bold flex items-center justify-center gap-1.5 flex-1 sm:flex-initial shrink-0 whitespace-nowrap"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>بطاقة صنف</span>
        </button>
      </div>

      {/* Quick ERP Toolbar matching Photo 1 side actions */}
      <div className="flex items-center gap-1.5 overflow-x-auto pos-scroll pb-0.5">
        <button
          type="button"
          onClick={openStocktaking}
          className="shrink-0 rounded-xl bg-white border border-[#E1E4FC] px-3 py-1.5 text-[11.5px] font-bold text-[#3155F5] flex items-center gap-1"
        >
          <ClipboardCheck className="h-3.5 w-3.5" />
          <span>قائمة الجرد</span>
        </button>
        <button
          type="button"
          onClick={() => setOnlyNoBarcode((v) => !v)}
          className={`shrink-0 rounded-xl px-3 py-1.5 text-[11.5px] font-bold flex items-center gap-1 ${
            onlyNoBarcode
              ? 'bg-[#F59A27] text-white'
              : 'bg-white border border-[#E1E4FC] text-[#565A85]'
          }`}
        >
          <Barcode className="h-3.5 w-3.5" />
          <span>أصناف بدون باركود ({missingBarcodeProducts.length})</span>
        </button>
        {missingBarcodeProducts.length > 0 && onGenerateMissingBarcodes && (
          <button
            type="button"
            onClick={() => onGenerateMissingBarcodes()}
            className="shrink-0 rounded-xl bg-[#E9F7EE] border border-[#159447]/30 px-3 py-1.5 text-[11.5px] font-extrabold text-[#159447] flex items-center gap-1"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>توليد باركود للناقص ({missingBarcodeProducts.length})</span>
          </button>
        )}
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`shrink-0 rounded-xl px-3 py-1.5 text-[11.5px] font-bold transition-colors ${
              categoryFilter === cat
                ? 'bg-[#633BFA] text-white'
                : 'bg-white border border-[#E1E4FC] text-[#565A85]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Full ERP Item Card Editor Form (matching Photo 1 completely) */}
      {cardOpen && (
        <form
          onSubmit={handleSaveCard}
          className="bg-white rounded-[22px] p-3.5 border-2 border-[#633BFA]/40 pos-card-shadow flex flex-col gap-3"
        >
          {/* Card Header */}
          <div className="flex items-center justify-between gap-2 border-b border-[#F1F2FF] pb-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[14.5px] font-extrabold text-[#211C50] truncate">
                {mode === 'new' ? 'بطاقة صنف جديدة (F4)' : `بطاقة صنف: ${form.name}`}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {mode === 'new' && (
                <button
                  type="button"
                  onClick={() => setSmartCaptureOpen(true)}
                  className="h-8 px-2.5 rounded-xl bg-[#E9F7EE] border border-[#BDE5CC] text-[#159447] text-[11px] font-extrabold flex items-center gap-1 whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>إضافة ذكية</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setCardOpen(false)}
                aria-label="إغلاق البطاقة"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F1F2FF] text-[#565A85]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Row 1: نوع الصنف + إخفاء الصنف */}
          <div className="grid grid-cols-2 gap-2 items-center">
            <div>
              <label className="block text-[11px] font-semibold text-[#565A85] mb-1">
                نوع الصنف
              </label>
              <select
                value={form.itemType}
                onChange={(e) =>
                  setForm({ ...form, itemType: e.target.value as ProductItemType })
                }
                className="w-full h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-2.5 text-[12.5px] font-bold outline-none"
              >
                {(Object.keys(ITEM_TYPE_LABELS) as ProductItemType[]).map((t) => (
                  <option key={t} value={t}>
                    {ITEM_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-center justify-between rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 h-10 mt-4 cursor-pointer">
              <span className="text-[12px] font-bold text-[#565A85] flex items-center gap-1">
                <EyeOff className="h-3.5 w-3.5" />
                إخفاء الصنف
              </span>
              <input
                type="checkbox"
                checked={form.hidden}
                onChange={(e) => setForm({ ...form, hidden: e.target.checked })}
                className="h-4 w-4 accent-[#633BFA]"
              />
            </label>
          </div>

          {/* Row 2: الباركود + F1 باركود إضافي + F2 إصدار باركود */}
          <div className="min-w-0">
            <label className="block text-[11px] font-semibold text-[#565A85] mb-1">باركود</label>
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 min-w-0">
              <input
                type="text"
                value={form.barcode}
                onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.preventDefault();
                }}
                placeholder="الباركود الرئيسي"
                className="flex-1 min-w-[120px] w-full h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[12.5px] font-bold tabular-nums outline-none"
              />
              <button
                type="button"
                onClick={() => setCameraTarget('primary')}
                className="h-10 px-2.5 rounded-xl bg-[#633BFA] text-white text-[11px] font-bold flex items-center gap-1 shrink-0 whitespace-nowrap active:scale-95 transition-all"
                title="تصوير ومسح باركود المنتج بالكاميرا"
              >
                <Camera className="h-3.5 w-3.5 shrink-0" />
                <span>مسح</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    barcode: generateValidEan13(collectExistingBarcodes(products)),
                  })
                }
                className="h-10 px-2.5 rounded-xl bg-[#EEF0FF] text-[#3155F5] text-[11px] font-bold flex items-center gap-1 shrink-0 whitespace-nowrap"
                title="إصدار باركود EAN-13 تلقائي F2"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>إصدار F2</span>
              </button>
              <button
                type="button"
                onClick={() => setShowExtraBarcodes((v) => !v)}
                className={`h-10 px-2.5 rounded-xl text-[11px] font-bold flex items-center gap-1 shrink-0 whitespace-nowrap ${
                  showExtraBarcodes
                    ? 'bg-[#633BFA] text-white'
                    : 'bg-[#F5F3FF] text-[#633BFA] border border-[#DED5FF]'
                }`}
                title="باركود إضافي F1"
              >
                <span>إضافي F1 ({form.extraBarcodes.length})</span>
              </button>
            </div>

            {showExtraBarcodes && (
              <div className="mt-2 rounded-xl bg-[#F8F9FF] border border-[#E1E4FC] p-2.5 flex flex-col gap-2 min-w-0">
                <div className="flex gap-1.5 min-w-0">
                  <input
                    type="text"
                    value={extraBarcodeInput}
                    onChange={(e) => setExtraBarcodeInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const b = extraBarcodeInput.trim();
                        if (!b || form.extraBarcodes.includes(b)) return;
                        setForm({ ...form, extraBarcodes: [...form.extraBarcodes, b] });
                        setExtraBarcodeInput('');
                      }
                    }}
                    placeholder="أدخل باركود إضافي..."
                    className="flex-1 min-w-0 w-full h-9 rounded-lg border border-[#E1E4FC] bg-white px-2.5 text-[12px] tabular-nums outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setCameraTarget('extra')}
                    aria-label="تصوير باركود إضافي بالكاميرا"
                    className="h-9 px-2.5 rounded-lg bg-[#EEF0FF] text-[#633BFA] text-[11px] font-bold flex items-center gap-1 shrink-0"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <span>مسح</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const b = extraBarcodeInput.trim();
                      if (!b || form.extraBarcodes.includes(b)) return;
                      setForm({ ...form, extraBarcodes: [...form.extraBarcodes, b] });
                      setExtraBarcodeInput('');
                    }}
                    className="h-9 px-3 rounded-lg bg-[#633BFA] text-white text-[11.5px] font-bold shrink-0"
                  >
                    إضافة
                  </button>
                </div>
                {form.extraBarcodes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {form.extraBarcodes.map((eb) => (
                      <span
                        key={eb}
                        className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#E1E4FC] px-2 py-1 text-[11px] font-bold tabular-nums"
                      >
                        {eb}
                        <button
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              extraBarcodes: form.extraBarcodes.filter((x) => x !== eb),
                            })
                          }
                          className="text-[#ED4545]"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Row 3: الصنف + المجموعة + الشركة */}
          <div>
            <label className="block text-[11px] font-semibold text-[#565A85] mb-1">الصنف</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="اسم الصنف التجاري"
              className="w-full h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13px] font-bold outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-[#565A85] mb-1">
                المجموعة
              </label>
              <input
                type="text"
                list="item-categories-list"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder="كل المجموعات"
                className="w-full h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-2.5 text-[12.5px] outline-none"
              />
              <datalist id="item-categories-list">
                {uniqueCategories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#565A85] mb-1">الشركة</label>
              <input
                type="text"
                list="item-companies-list"
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                placeholder="كل الشركات"
                className="w-full h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-2.5 text-[12.5px] outline-none"
              />
              <datalist id="item-companies-list">
                {uniqueCompanies.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Row 4: سعر البيع + سعر بيع الجملة + أقل سعر */}
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[10.5px] font-semibold text-[#565A85] mb-1">
                سعر البيع
              </label>
              <input
                ref={priceInputRef}
                type="number"
                step="0.01"
                required
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                placeholder="0.00"
                className="w-full h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-2.5 text-[13px] font-extrabold text-[#3155F5] tabular-nums outline-none"
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-semibold text-[#565A85] mb-1">
                سعر بيع الجملة
              </label>
              <input
                type="number"
                step="0.01"
                value={form.wholesalePrice}
                onChange={(e) => setForm({ ...form, wholesalePrice: e.target.value })}
                placeholder="0.00"
                className="w-full h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-2.5 text-[13px] font-bold tabular-nums outline-none"
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-semibold text-[#565A85] mb-1">
                أقل سعر
              </label>
              <input
                type="number"
                step="0.01"
                value={form.minPrice}
                onChange={(e) => setForm({ ...form, minPrice: e.target.value })}
                placeholder="0.00"
                className="w-full h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-2.5 text-[13px] font-bold text-[#F59A27] tabular-nums outline-none"
              />
            </div>
          </div>

          {/* Row 5: مكان الصنف + رمز SKU + زر تقرير بطاقة صنف */}
          <div className="grid grid-cols-2 gap-2 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-[#565A85] mb-1">
                مكان الصنف
              </label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="مثال: رف A-01"
                className="w-full h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-2.5 text-[12.5px] outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#565A85] mb-1">
                رمز الصنف SKU
              </label>
              <input
                type="text"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                placeholder="SKU"
                className="w-full h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-2.5 text-[12.5px] tabular-nums outline-none"
              />
            </div>
          </div>

          {/* Sub-tabs: بيانات الصنف | كمية بسعر + تقرير بطاقة صنف */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 min-w-0">
            <div className="flex items-center gap-1 rounded-xl bg-[#F1F2FF] p-1">
              <button
                type="button"
                onClick={() => setActiveSubTab('info')}
                className={`rounded-lg px-3 py-1.5 text-[11.5px] sm:text-[12px] font-bold ${
                  activeSubTab === 'info' ? 'bg-white text-[#633BFA] shadow-xs' : 'text-[#565A85]'
                }`}
              >
                بيانات الصنف
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab('tiers')}
                className={`rounded-lg px-3 py-1.5 text-[11.5px] sm:text-[12px] font-bold ${
                  activeSubTab === 'tiers' ? 'bg-white text-[#633BFA] shadow-xs' : 'text-[#565A85]'
                }`}
              >
                كمية بسعر ({form.priceTiers.length})
              </button>
            </div>

            {mode === 'edit' && (
              <button
                type="button"
                onClick={() => setShowItemReport(true)}
                className="rounded-xl bg-[#EEF0FF] px-3 py-2 text-[11.5px] font-bold text-[#3155F5] flex items-center gap-1 shrink-0"
              >
                <FileBarChart2 className="h-3.5 w-3.5 shrink-0" />
                <span>تقرير بطاقة صنف</span>
              </button>
            )}
          </div>

          {activeSubTab === 'info' ? (
            <div className="rounded-2xl bg-[#F8F9FF] border border-[#E1E4FC] p-3 flex flex-col gap-2.5 min-w-0">
              {/* Editable Cost, Stock, Expiry */}
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2 min-w-0">
                <div className="min-w-0">
                  <label className="block text-[10.5px] font-semibold text-[#565A85] mb-1 truncate">
                    سعر الشراء
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.costPrice}
                    onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
                    placeholder="0.00"
                    className="w-full min-w-0 h-9 rounded-lg border border-[#E1E4FC] bg-white px-2 text-[12.5px] font-bold tabular-nums outline-none"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-[10.5px] font-semibold text-[#565A85] mb-1 truncate">
                    المخزون
                  </label>
                  <input
                    type="number"
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="w-full min-w-0 h-9 rounded-lg border border-[#E1E4FC] bg-white px-2 text-[12.5px] font-bold tabular-nums outline-none"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-[10.5px] font-semibold text-[#565A85] mb-1 truncate">
                    أقرب صلاحية
                  </label>
                  <input
                    type="text"
                    value={form.expiryDate}
                    onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                    placeholder="YYYY/MM/DD"
                    className="w-full min-w-0 h-9 rounded-lg border border-[#E1E4FC] bg-white px-2 text-[11px] tabular-nums outline-none"
                  />
                </div>
              </div>

              {/* Financial Stats Grid matching Photo 1 */}
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2 text-[11px] sm:text-[11.5px] pt-1 border-t border-[#E1E4FC] min-w-0">
                <div className="min-w-0 rounded-xl bg-white p-2 border border-[#ECEEFF]">
                  <div className="text-[#8589B5] text-[10.5px] truncate">آخر تكلفة</div>
                  <div className="font-bold text-[#17182D] tabular-nums truncate">
                    {formatMoney(parseFloat(form.lastCost) || costNum)} د.ل
                  </div>
                </div>
                <div className="min-w-0 rounded-xl bg-white p-2 border border-[#ECEEFF]">
                  <div className="text-[#8589B5] text-[10.5px] truncate">المتوسط</div>
                  <div className="font-bold text-[#17182D] tabular-nums truncate">
                    {formatMoney(parseFloat(form.avgCost) || costNum)} د.ل
                  </div>
                </div>
                <div className="min-w-0 rounded-xl bg-white p-2 border border-[#ECEEFF]">
                  <div className="text-[#8589B5] text-[10.5px] truncate">نسبة الربح</div>
                  <div className="font-bold text-[#159447] tabular-nums truncate">
                    {profitMarginPct.toFixed(1)}%
                  </div>
                </div>
                <div className="min-w-0 rounded-xl bg-white p-2 border border-[#ECEEFF] col-span-2">
                  <div className="text-[#8589B5] text-[10.5px] truncate">إجمالي قيمة المخزون</div>
                  <div className="font-extrabold text-[#3155F5] tabular-nums truncate">
                    {formatMoney(totalStockValue)} د.ل
                  </div>
                </div>
                <div className="min-w-0 rounded-xl bg-[#FFF8F8] p-2 border border-[#FEECEC]">
                  <div className="text-[#8589B5] text-[10.5px] truncate">إجمالي التالف</div>
                  <div className="font-bold text-[#ED4545] tabular-nums truncate">
                    {damagedForSelected.qty} ({formatMoney(damagedForSelected.loss)})
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#F8F9FF] border border-[#E1E4FC] p-3 flex flex-col gap-2 min-w-0">
              <div className="text-[11.5px] font-bold text-[#565A85]">
                تسعير تلقائي حسب الكمية عند البيع:
              </div>
              <div className="flex flex-wrap sm:flex-nowrap gap-1.5 min-w-0">
                <input
                  type="number"
                  min="2"
                  value={newTierQty}
                  onChange={(e) => setNewTierQty(e.target.value)}
                  placeholder="من كمية (5)"
                  className="flex-1 min-w-[90px] h-9 rounded-lg border border-[#E1E4FC] bg-white px-2.5 text-[12px] tabular-nums outline-none"
                />
                <input
                  type="number"
                  step="0.01"
                  value={newTierPrice}
                  onChange={(e) => setNewTierPrice(e.target.value)}
                  placeholder="السعر د.ل"
                  className="flex-1 min-w-[90px] h-9 rounded-lg border border-[#E1E4FC] bg-white px-2.5 text-[12px] tabular-nums outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const q = parseInt(newTierQty, 10) || 0;
                    const pr = parseFloat(newTierPrice) || 0;
                    if (q <= 0 || pr <= 0) return;
                    setForm({
                      ...form,
                      priceTiers: [
                        ...form.priceTiers.filter((t) => t.minQty !== q),
                        { minQty: q, price: pr },
                      ].sort((a, b) => a.minQty - b.minQty),
                    });
                    setNewTierQty('');
                    setNewTierPrice('');
                  }}
                  className="h-9 px-3 rounded-lg bg-[#633BFA] text-white text-[12px] font-bold shrink-0"
                >
                  إضافة
                </button>
              </div>

              {form.priceTiers.length === 0 ? (
                <div className="text-[11.5px] text-[#8589B5] text-center py-2">
                  لا توجد شرائح أسعار بالكمية لهذا الصنف
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {form.priceTiers.map((t) => (
                    <div
                      key={t.minQty}
                      className="flex items-center justify-between rounded-xl bg-white px-3 py-1.5 border border-[#ECEEFF]"
                    >
                      <span className="text-[12px] font-bold text-[#17182D] tabular-nums">
                        عند شراء {t.minQty}+ قطع ← {formatMoney(t.price)} د.ل
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            priceTiers: form.priceTiers.filter((x) => x.minQty !== t.minQty),
                          })
                        }
                        className="text-[#ED4545]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Action Buttons Bar matching Photo 1 */}
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2 pt-1 min-w-0">
            <button
              type="submit"
              className="h-10 min-w-0 px-1.5 rounded-xl pos-gradient-primary text-white text-[11.5px] sm:text-[12.5px] font-bold flex items-center justify-center gap-1"
            >
              <Save className="h-4 w-4 shrink-0" />
              <span className="truncate">حفظ (F5)</span>
            </button>
            <button
              type="button"
              onClick={resetFormToNew}
              className="h-10 min-w-0 px-1.5 rounded-xl bg-[#E9F7EE] text-[#159447] text-[11.5px] sm:text-[12px] font-bold flex items-center justify-center gap-1"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span className="truncate">جديد (F4)</span>
            </button>
            <button
              type="button"
              onClick={() => setShowBarcodePreview(true)}
              className="h-10 min-w-0 px-1.5 rounded-xl bg-[#EEF0FF] text-[#3155F5] text-[11px] sm:text-[12px] font-bold flex items-center justify-center gap-1"
            >
              <Barcode className="h-4 w-4 shrink-0" />
              <span className="truncate">باركود</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5 sm:gap-2 min-w-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="h-9 min-w-0 px-1.5 rounded-xl bg-[#F8F9FF] border border-[#E1E4FC] text-[#211C50] text-[11px] sm:text-[11.5px] font-bold flex items-center justify-center gap-1"
            >
              <Printer className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">طباعة</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (mode === 'edit' && selectedId) {
                  const orig = products.find((p) => p.id === selectedId);
                  if (orig) loadProductIntoForm(orig);
                } else {
                  setCardOpen(false);
                }
              }}
              className="h-9 min-w-0 px-1.5 rounded-xl bg-[#F8F9FF] border border-[#E1E4FC] text-[#565A85] text-[11px] sm:text-[11.5px] font-bold flex items-center justify-center gap-1"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">إلغاء الأمر</span>
            </button>
            {mode === 'edit' && selectedId ? (
              <button
                type="button"
                onClick={() => {
                  onDeleteProduct(selectedId);
                  setCardOpen(false);
                }}
                className="h-9 min-w-0 px-1.5 rounded-xl bg-[#FFF5F5] border border-[#FEECEC] text-[#ED4545] text-[11px] sm:text-[11.5px] font-bold flex items-center justify-center gap-1"
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">حذف الصنف</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setCardOpen(false)}
                className="h-9 min-w-0 px-1.5 rounded-xl bg-[#F1F2FF] text-[#211C50] text-[11.5px] font-bold"
              >
                خروج
              </button>
            )}
          </div>
        </form>
      )}

      {/* Product Cards List */}
      <div className="flex flex-col gap-2.5">
        {filtered.length === 0 ? (
          <div className="bg-white rounded-[20px] p-6 border border-[#E1E4FC] text-center flex flex-col items-center gap-2.5">
            <span className="text-[13px] font-semibold text-[#8589B5]">
              {products.length === 0
                ? 'لا توجد أصناف مسجلة في المخزون بعد — ابدأ بإضافة صنفك الأول'
                : 'لا توجد أصناف مطابقة للبحث'}
            </span>
            {products.length === 0 && (
              <button
                type="button"
                onClick={resetFormToNew}
                className="h-10 px-4 rounded-xl pos-gradient-primary text-white text-[12.5px] font-bold flex items-center gap-1.5"
              >
                <Plus className="h-4 w-4" />
                <span>إضافة صنف جديد</span>
              </button>
            )}
          </div>
        ) : (
          filtered.map((p) => (
            <div
              key={p.id}
              className={`bg-white rounded-[20px] p-2.5 border pos-card-shadow flex flex-col gap-2 ${
                p.hidden ? 'border-[#F59A27]/50 opacity-85' : 'border-[#E1E4FC]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => loadProductIntoForm(p)}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-right"
                >
                  <div className="h-12 w-12 shrink-0 rounded-xl bg-[#F4F5FF] border border-[#E1E4FC] overflow-hidden flex items-center justify-center">
                    {p.image ? (
                      <img
                        src={p.image}
                        alt={p.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Package className="h-5 w-5 text-[#633BFA]" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-[#17182D] truncate flex items-center gap-1.5">
                      <span>{p.name}</span>
                      {p.hidden && (
                        <span className="text-[10px] rounded bg-[#FFF5E8] text-[#F59A27] px-1.5 py-0.5">
                          مخفي
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#8589B5] flex items-center gap-1.5 tabular-nums flex-wrap">
                      <span>{p.category}</span>
                      {p.company && (
                        <>
                          <span>·</span>
                          <span>{p.company}</span>
                        </>
                      )}
                      <span>·</span>
                      <span className="text-[#3155F5] font-bold">{formatMoney(p.price)} د.ل</span>
                      {p.location && (
                        <>
                          <span>·</span>
                          <span>{p.location}</span>
                        </>
                      )}
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => loadProductIntoForm(p)}
                    aria-label={`فتح بطاقة ${p.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F4F5FF] text-[#633BFA]"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteProduct(p.id)}
                    aria-label={`حذف ${p.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF5F5] text-[#ED4545]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1.5 border-t border-[#F4F5FF]">
                <div className="flex items-center gap-1 rounded-xl bg-[#F4F5FF] p-1">
                  <button
                    type="button"
                    onClick={() => onAdjustStock(p.id, 1)}
                    aria-label="زيادة المخزون"
                    className="h-7 w-7 rounded-lg bg-white text-[#159447] flex items-center justify-center shadow-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                  <span
                    className={`min-w-[30px] text-center text-[12.5px] font-extrabold tabular-nums ${
                      p.stock <= 0
                        ? 'text-[#ED4545]'
                        : p.stock <= 10
                        ? 'text-[#F59A27]'
                        : 'text-[#159447]'
                    }`}
                  >
                    {p.stock}
                  </span>
                  <button
                    type="button"
                    onClick={() => onAdjustStock(p.id, -1)}
                    aria-label="إنقاص المخزون"
                    className="h-7 w-7 rounded-lg bg-white text-[#ED4545] flex items-center justify-center shadow-xs"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                </div>

                {isMissingBarcode(p.barcode) ? (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProduct(p.id, {
                        barcode: generateValidEan13(collectExistingBarcodes(products)),
                      })
                    }
                    className="rounded-xl bg-[#FFF5E8] border border-[#F59A27]/40 px-2.5 py-1 text-[10.5px] font-bold text-[#D97706] flex items-center gap-1"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>توليد باركود</span>
                  </button>
                ) : (
                  <span className="text-[11px] text-[#8589B5] tabular-nums">{p.barcode}</span>
                )}

                <button
                  type="button"
                  onClick={() => onSelectForSale(p)}
                  className="rounded-xl bg-[#633BFA] px-3 py-1.5 text-[11.5px] font-bold text-white"
                >
                  تحديد للبيع
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Printable Barcode Label Modal */}
      {showBarcodePreview && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#17182D]/50 backdrop-blur-[3px] p-0 sm:p-4"
          onClick={() => setShowBarcodePreview(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[400px] max-h-[90dvh] overflow-y-auto overflow-x-hidden min-w-0 rounded-t-[24px] sm:rounded-[24px] bg-white p-4 pb-[max(env(safe-area-inset-bottom),16px)] sm:pb-4 border border-[#E1E4FC] shadow-xl flex flex-col gap-3 overscroll-y-contain"
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-[#D5D8F0] sm:hidden shrink-0" />
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[14.5px] font-bold text-[#17182D] truncate">معاينة ملصق الباركود</h3>
              <button
                type="button"
                onClick={() => setShowBarcodePreview(false)}
                className="h-8 w-8 shrink-0 rounded-full bg-[#F1F2FF] flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div
              id="pos-printable-receipt"
              data-print-size="58mm"
              className="rounded-2xl border border-dashed border-[#CBD0F7] p-4 text-center bg-white flex flex-col items-center gap-1.5 overflow-x-auto"
            >
              <div className="flex items-center gap-1.5">
                <span className="h-5 w-5 rounded-full bg-white border border-[#C89D28] overflow-hidden shrink-0 inline-flex items-center justify-center">
                  <img
                    src="/logo.png"
                    alt={storeName}
                    referrerPolicy="no-referrer"
                    className="h-full w-full rounded-full object-contain scale-[1.1]"
                  />
                </span>
                <span className="text-[10.5px] font-bold text-[#565A85]">{storeName}</span>
              </div>
              <div className="text-[13px] font-extrabold text-[#17182D]">{form.name || 'صنف'}</div>
              <BarcodeSvg code={form.barcode || '6281001001012'} height={46} />
              <div className="text-[14px] font-extrabold text-[#633BFA] tabular-nums">
                {formatMoney(priceNum)} د.ل
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {onPrintBarcodeThermal && (
                <button
                  type="button"
                  onClick={() =>
                    onPrintBarcodeThermal(
                      form.name || 'صنف',
                      form.barcode || '6281001001012',
                      priceNum
                    )
                  }
                  className="h-11 rounded-2xl bg-[#171B46] text-white text-[12px] font-bold flex items-center justify-center gap-1.5"
                >
                  <Bluetooth className="h-4 w-4 text-[#A5B4FC]" />
                  <span>{printerConnected ? 'حراري بلوتوث' : 'طباعة حرارية'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className={`h-11 rounded-2xl pos-gradient-primary text-white text-[12.5px] font-bold flex items-center justify-center gap-1.5 ${
                  onPrintBarcodeThermal ? '' : 'col-span-2'
                }`}
              >
                <Printer className="h-4 w-4" />
                <span>طباعة الملصق</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Item Card Report Modal (تقرير بطاقة صنف) */}
      {showItemReport && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#17182D]/50 backdrop-blur-[3px] p-0 sm:p-4"
          onClick={() => setShowItemReport(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] max-h-[90dvh] overflow-y-auto overflow-x-hidden min-w-0 rounded-t-[24px] sm:rounded-[24px] bg-white p-4 pb-[max(env(safe-area-inset-bottom),16px)] sm:pb-4 border border-[#E1E4FC] shadow-xl flex flex-col gap-3 overscroll-y-contain"
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-[#D5D8F0] sm:hidden shrink-0" />
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[14.5px] font-bold text-[#17182D] truncate">
                تقرير بطاقة صنف: {form.name}
              </h3>
              <button
                type="button"
                onClick={() => setShowItemReport(false)}
                className="h-8 w-8 shrink-0 rounded-full bg-[#F1F2FF] flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[12px]">
              <div className="rounded-xl bg-[#F8F9FF] p-2.5 border border-[#ECEEFF]">
                <div className="text-[#8589B5]">إجمالي المبيعات (كمية)</div>
                <div className="font-extrabold text-[#159447] tabular-nums mt-0.5">
                  {itemReportStats.soldQty} قطعة ({formatMoney(itemReportStats.soldTotal)} د.ل)
                </div>
              </div>
              <div className="rounded-xl bg-[#F8F9FF] p-2.5 border border-[#ECEEFF]">
                <div className="text-[#8589B5]">إجمالي المشتريات (كمية)</div>
                <div className="font-extrabold text-[#3155F5] tabular-nums mt-0.5">
                  {itemReportStats.purchasedQty} قطعة ({formatMoney(itemReportStats.purchasedTotal)} د.ل)
                </div>
              </div>
              <div className="rounded-xl bg-[#F8F9FF] p-2.5 border border-[#ECEEFF]">
                <div className="text-[#8589B5]">الرصيد الحالي والتقييم</div>
                <div className="font-extrabold text-[#17182D] tabular-nums mt-0.5">
                  {stockNum} قطعة ({formatMoney(totalStockValue)} د.ل)
                </div>
              </div>
              <div className="rounded-xl bg-[#FFF8F8] p-2.5 border border-[#FEECEC]">
                <div className="text-[#8589B5] flex items-center gap-1">
                  <AlertTriangle className="h-3 w-3 text-[#ED4545]" />
                  <span>التالف المسجل</span>
                </div>
                <div className="font-extrabold text-[#ED4545] tabular-nums mt-0.5">
                  {damagedForSelected.qty} قطعة ({formatMoney(damagedForSelected.loss)} د.ل)
                </div>
              </div>
            </div>
            <div className="rounded-xl bg-[#F5F3FF] p-2.5 text-[11.5px] text-[#211C50] flex items-center justify-between">
              <span className="flex items-center gap-1 font-semibold">
                <Layers className="h-3.5 w-3.5 text-[#633BFA]" />
                هامش الربح المتوقع للوحدة
              </span>
              <span className="font-extrabold text-[#633BFA] tabular-nums">
                {formatMoney(priceNum - costNum)} د.ل ({profitMarginPct.toFixed(1)}%)
              </span>
            </div>
          </div>
        </div>
      )}

      {cameraTarget && (
        <CameraBarcodeModal
          title={
            cameraTarget === 'primary'
              ? 'تصوير باركود المنتج الأساسي'
              : cameraTarget === 'extra'
              ? 'تصوير باركود إضافي للصنف'
              : 'بحث بالباركود بالكاميرا'
          }
          onDetected={(scanned) => {
            if (cameraTarget === 'primary') {
              setForm((prev) => ({ ...prev, barcode: scanned }));
            } else if (cameraTarget === 'extra') {
              setForm((prev) => ({
                ...prev,
                extraBarcodes: prev.extraBarcodes.includes(scanned)
                  ? prev.extraBarcodes
                  : [...prev.extraBarcodes, scanned],
              }));
              setExtraBarcodeInput('');
            } else {
              setQuery(scanned);
            }
          }}
          onClose={() => setCameraTarget(null)}
        />
      )}

      {smartCaptureOpen && (
        <SmartProductCaptureModal
          existingCategories={uniqueCategories}
          onConfirm={applySmartCapturedFields}
          onClose={() => setSmartCaptureOpen(false)}
        />
      )}
    </div>
  );
};
