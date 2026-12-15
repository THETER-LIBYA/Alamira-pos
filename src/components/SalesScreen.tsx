import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BadgePercent,
  Banknote,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  CreditCard,
  FileText,
  Minus,
  MoreHorizontal,
  Package,
  Plus,
  Printer,
  Save,
  ScanBarcode,
  Search,
  ShoppingCart,
  Tag,
  Trash2,
  Undo2,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { formatMoney } from '../hooks/usePosStore';
import {
  CashierSettings,
  Invoice,
  InvoiceItem,
  InvoiceTotals,
  PaymentMethod,
  Product,
} from '../types/pos';

interface SalesScreenProps {
  invoice: Invoice;
  totals: InvoiceTotals;
  products: Product[];
  selectedProduct: Product;
  selectedQty: number;
  settings: CashierSettings;
  onChangeSelectedQty: (qty: number) => void;
  onSelectProduct: (product: Product) => void;
  onAddProductToInvoice: (product: Product, qty: number) => void;
  onBarcodeScan?: (code: string) => boolean;
  onUpdateRowQty: (rowId: string, qty: number) => void;
  onRemoveRow: (rowId: string) => void;
  onChangePaymentMethod: (method: PaymentMethod) => void;
  onOpenInvoiceModal: () => void;
  onOpenCustomerModal: () => void;
  onOpenBarcodeModal: () => void;
  onOpenPriceModal: (target: { type: 'product'; product: Product } | { type: 'row'; row: InvoiceItem }) => void;
  onOpenDiscountModal: () => void;
  onOpenPaymentModal: () => void;
  onCompleteSale: () => void;
  onSaveDraft: () => void;
  onPrintInvoice: () => void;
  onOpenReturnsModal: () => void;
  onOpenMoreModal: () => void;
}

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'نقدي',
  bank: 'مصرفي',
  card: 'بطاقة',
  credit: 'آجل',
};

export const SalesScreen: React.FC<SalesScreenProps> = ({
  invoice,
  totals,
  products,
  selectedProduct,
  selectedQty,
  settings,
  onChangeSelectedQty,
  onSelectProduct,
  onAddProductToInvoice,
  onUpdateRowQty,
  onRemoveRow,
  onChangePaymentMethod,
  onOpenInvoiceModal,
  onOpenCustomerModal,
  onOpenBarcodeModal,
  onOpenPriceModal,
  onOpenDiscountModal,
  onOpenPaymentModal,
  onCompleteSale,
  onSaveDraft,
  onPrintInvoice,
  onOpenReturnsModal,
  onOpenMoreModal,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [paymentMenuOpen, setPaymentMenuOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);

  // Close search dropdown & payment menu on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return products.filter(
      (p) =>
        !p.hidden &&
        (p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.barcode.toLowerCase().includes(q) ||
          (p.extraBarcodes ?? []).some((b) => b.toLowerCase().includes(q)) ||
          p.category.toLowerCase().includes(q) ||
          (p.company ?? '').toLowerCase().includes(q))
    );
  }, [products, searchQuery]);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && searchQuery.trim()) {
      e.preventDefault();
      const q = searchQuery.trim().toLowerCase();
      const exactBarcode = products.find(
        (p) =>
          p.barcode.toLowerCase() === q ||
          p.sku.toLowerCase() === q ||
          (p.extraBarcodes ?? []).some((b) => b.toLowerCase() === q)
      );
      if (exactBarcode) {
        onSelectProduct(exactBarcode);
        onAddProductToInvoice(exactBarcode, 1);
        setSearchQuery('');
        setSearchFocused(false);
        return;
      }
      if (searchResults.length === 1) {
        onSelectProduct(searchResults[0]);
        onAddProductToInvoice(searchResults[0], 1);
        setSearchQuery('');
        setSearchFocused(false);
      }
    }
  };

  const stockTone =
    selectedProduct.stock <= 0
      ? {
          bg: 'bg-[#FEECEC]',
          text: 'text-[#ED4545]',
          label: 'نفذت الكمية',
          icon: AlertCircle,
        }
      : selectedProduct.stock <= 10
      ? {
          bg: 'bg-[#FFF5E8]',
          text: 'text-[#F59A27]',
          label: 'مخزون منخفض',
          icon: AlertCircle,
        }
      : {
          bg: 'bg-[#E9F7EE]',
          text: 'text-[#159447]',
          label: 'متوفر',
          icon: CheckCircle2,
        };

  const StockIcon = stockTone.icon;

  return (
    <div className="flex flex-col gap-3 px-3 sm:px-3.5 pt-3.5 pb-4 min-w-0 w-full">
      {/* 1. Invoice & Date/Time Cards (Matching reference screenshot geometry) */}
      <section aria-label="بيانات الفاتورة والتاريخ" className="grid grid-cols-[minmax(0,1.04fr)_minmax(0,1.3fr)] gap-2.5 items-stretch min-w-0">
        {/* Right Card: Date & Time */}
        <div className="bg-white rounded-[20px] px-2.5 py-2.5 border border-[#E1E4FC] pos-card-shadow flex flex-col justify-center gap-2 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EEF0FF] text-[#4C42E6]">
              <Calendar className="h-[17px] w-[17px] stroke-[2]" />
            </div>
            <div className="flex flex-col items-end text-left min-w-0">
              <span className="text-[10px] font-medium text-[#8589B5] leading-tight">التاريخ</span>
              <span className="text-[12.5px] font-bold text-[#17182D] tabular-nums leading-tight mt-0.5">
                {invoice.date}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EEF0FF] text-[#4C42E6]">
              <Clock className="h-[17px] w-[17px] stroke-[2]" />
            </div>
            <div className="flex flex-col items-end text-left min-w-0">
              <span className="text-[10px] font-medium text-[#8589B5] leading-tight">الوقت</span>
              <span className="text-[12.5px] font-bold text-[#17182D] tabular-nums leading-tight mt-0.5">
                {invoice.time}
              </span>
            </div>
          </div>
        </div>

        {/* Left Card: Invoice Number Gradient Card */}
        <button
          type="button"
          onClick={onOpenInvoiceModal}
          className="pos-gradient-invoice pos-purple-shadow rounded-[20px] px-3 py-2.5 text-white flex items-center justify-between gap-2 text-right active:scale-[0.985] transition-transform"
        >
          <ChevronRight className="h-5 w-5 text-white/90 shrink-0" />
          <div className="flex flex-col items-center justify-center min-w-0">
            <span className="text-[11px] font-medium text-[#DFDBFF] leading-tight">
              رقم الفاتورة
            </span>
            <span className="mt-1 text-[18px] font-bold tracking-wide tabular-nums leading-none text-white">
              {invoice.number}
            </span>
          </div>
          <div className="flex h-11 w-10 shrink-0 items-center justify-center rounded-[13px] bg-white shadow-sm">
            <FileText className="h-5 w-5 text-[#633BFA] stroke-[2.2]" />
          </div>
        </button>
      </section>

      {/* 2. Customer Selection Card */}
      <section aria-label="اختيار العميل">
        <div
          onClick={onOpenCustomerModal}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onOpenCustomerModal();
            }
          }}
          className="w-full cursor-pointer bg-white rounded-[20px] px-3 py-2.5 border border-[#E1E4FC] pos-card-shadow flex items-center justify-between gap-3 hover:border-[#633BFA]/40 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#ECEEFF] text-[#211C50]">
              <User className="h-5 w-5 stroke-[2.1]" />
            </div>
            <div className="flex flex-col min-w-0">
              <span
                className={`text-[14px] truncate ${
                  invoice.customerName
                    ? 'font-bold text-[#17182D]'
                    : 'font-semibold text-[#8589B5]'
                }`}
              >
                {invoice.customerName ?? 'العميل (اختياري)'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenCustomerModal();
            }}
            aria-label="إضافة أو اختيار عميل"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F5F6FF] border border-[#E1E4FC] text-[#3155F5] hover:bg-[#ECEEFF] active:scale-95 transition-all"
          >
            <Plus className="h-5 w-5 stroke-[2.4]" />
          </button>
        </div>
      </section>

      {/* 3. Search & Barcode Scanner Row */}
      <section
        aria-label="البحث عن الأصناف والباركود"
        ref={searchContainerRef}
        data-keyboard-anchor="search"
        className="relative scroll-mt-2.5"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`flex-1 min-w-0 bg-white rounded-[18px] h-12 px-3.5 border pos-card-shadow flex items-center gap-2 transition-all ${
              searchFocused
                ? 'border-[#633BFA] ring-2 ring-[#633BFA]/20'
                : 'border-[#E1E4FC]'
            }`}
          >
            <Search className="h-5 w-5 text-[#666C9E] shrink-0 stroke-[2]" />
            <input
              type="text"
              value={searchQuery}
              data-scroll-block="start"
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocused(true);
              }}
              onKeyDown={handleSearchKeyDown}
              placeholder="ابحث عن صنف أو امسح الباركود..."
              className="w-full min-w-0 bg-transparent text-[13.5px] font-medium text-[#17182D] placeholder:text-[#8589B5] outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="مسح البحث"
                className="flex h-7 w-7 items-center justify-center rounded-full text-[#8589B5] hover:bg-[#F1F2FF]"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              searchFocused && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setSearchFocused(false);
                    (document.activeElement as HTMLElement | null)?.blur();
                  }}
                  className="shrink-0 rounded-xl bg-[#F1F2FF] px-2.5 py-1 text-[11px] font-bold text-[#633BFA]"
                >
                  تم
                </button>
              )
            )}
          </div>

          <button
            type="button"
            onClick={onOpenBarcodeModal}
            aria-label="مسح الباركود"
            className="pos-gradient-invoice pos-purple-shadow flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] text-white active:scale-95 transition-transform"
          >
            <ScanBarcode className="h-6 w-6 stroke-[2]" />
          </button>
        </div>

        {/* Instant Search Results Dropdown */}
        {searchFocused && searchQuery.trim().length > 0 && (
          <div className="mt-1.5 max-h-[38dvh] overflow-y-auto rounded-[20px] bg-white border border-[#E1E4FC] shadow-[0_14px_34px_rgba(33,28,80,0.16)] p-1.5 pos-scroll">
            {searchResults.length === 0 ? (
              <div className="py-4 px-3 text-center text-[13px] text-[#8589B5]">
                لا توجد أصناف مطابقة للبحث "{searchQuery}"
              </div>
            ) : (
              searchResults.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2.5 rounded-[14px] p-2 hover:bg-[#F4F5FF] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectProduct(item);
                      setSearchQuery('');
                      setSearchFocused(false);
                    }}
                    className="flex flex-1 items-center gap-2.5 text-right min-w-0"
                  >
                    <div className="h-10 w-10 shrink-0 rounded-xl bg-[#F5F6FF] border border-[#E1E4FC] overflow-hidden flex items-center justify-center">
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Package className="h-5 w-5 text-[#633BFA]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-bold text-[#17182D] truncate">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-[#8589B5] flex items-center gap-1.5">
                        <span>{item.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{item.sku}</span>
                        <span aria-hidden="true">·</span>
                        <span className={item.stock > 0 ? 'text-[#159447]' : 'text-[#ED4545]'}>
                          المتاح {item.stock}
                        </span>
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[12.5px] font-bold text-[#3155F5] tabular-nums">
                      {formatMoney(item.price)} د.ل
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectProduct(item);
                        onAddProductToInvoice(item, 1);
                        setSearchQuery('');
                        setSearchFocused(false);
                      }}
                      className="pos-gradient-primary rounded-xl px-2.5 py-1.5 text-[11.5px] font-bold text-white active:scale-95 transition-transform"
                    >
                      إضافة
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </section>

      {/* 4. Selected Item Card */}
      <section aria-label="الصنف المحدد">
        <div className="bg-white rounded-[22px] p-2.5 border border-[#E1E4FC] pos-card-shadow flex items-center justify-between gap-2">
          {/* Right Section: Product Thumbnail + Name + Category */}
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="h-14 w-14 shrink-0 rounded-[14px] bg-[#F4F5FF] border border-[#E6E8FC] overflow-hidden flex items-center justify-center">
              {selectedProduct.image ? (
                <img
                  src={selectedProduct.image}
                  alt={selectedProduct.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <Package className="h-6 w-6 text-[#633BFA]" />
              )}
            </div>
            <div className="flex flex-col min-w-0">
              <h2 className="text-[13.5px] font-bold text-[#17182D] leading-snug truncate">
                {selectedProduct.name}
              </h2>
              <span className="mt-0.5 text-[11.5px] font-medium text-[#8589B5] truncate">
                {selectedProduct.category}
              </span>
            </div>
          </div>

          {/* Middle Section: Price (clickable when permission allows) */}
          <button
            type="button"
            onClick={() => onOpenPriceModal({ type: 'product', product: selectedProduct })}
            disabled={!settings.allowPriceOverride || selectedProduct.id === 'empty'}
            title={settings.allowPriceOverride ? 'اضغط لتعديل السعر' : 'السعر'}
            className="flex flex-col items-center justify-center px-2.5 border-r border-[#ECEEFF] shrink-0 group disabled:cursor-default disabled:opacity-60"
          >
            <div className="flex items-center gap-1">
              <Tag className="h-3.5 w-3.5 text-[#3155F5] stroke-[2.2]" />
              <span className="text-[11px] font-medium text-[#8589B5]">السعر</span>
            </div>
            <span className="mt-0.5 text-[13.5px] font-bold text-[#3155F5] tabular-nums whitespace-nowrap group-hover:underline">
              {formatMoney(selectedProduct.price)} د.ل
            </span>
          </button>

          {/* Left Section: Stock Availability */}
          <div
            className={`${stockTone.bg} rounded-[16px] px-2.5 py-1.5 flex flex-col items-center justify-center min-w-[78px] shrink-0`}
          >
            <div className="flex items-center gap-1">
              <StockIcon className={`h-3.5 w-3.5 ${stockTone.text} stroke-[2.3]`} />
              <span className={`text-[11px] font-bold ${stockTone.text} whitespace-nowrap`}>
                {stockTone.label}
              </span>
            </div>
            <span className="mt-0.5 text-[15px] font-extrabold text-[#17182D] tabular-nums leading-tight">
              {selectedProduct.stock}
            </span>
            <span className="text-[10px] font-medium text-[#5A6275] whitespace-nowrap">
              في المخزون
            </span>
          </div>
        </div>
      </section>

      {/* 5. Quantity & Add Row */}
      <section aria-label="الكمية وإضافة الصنف" className="grid grid-cols-[1.05fr_1.15fr] gap-2.5 items-center">
        {/* Right: Large Add Button */}
        <button
          type="button"
          disabled={selectedProduct.id === 'empty'}
          onClick={() => onAddProductToInvoice(selectedProduct, selectedQty)}
          className="pos-gradient-primary pos-purple-shadow h-12 rounded-[18px] px-4 text-white flex items-center justify-center gap-2 font-bold text-[15px] active:scale-[0.98] transition-transform disabled:opacity-50"
        >
          <ShoppingCart className="h-5 w-5 stroke-[2.2]" />
          <span>إضافة</span>
        </button>

        {/* Left: Plus / Qty / Minus Pill */}
        <div className="bg-white h-12 rounded-[18px] px-2 border border-[#E1E4FC] pos-card-shadow flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onChangeSelectedQty(selectedQty + 1)}
            aria-label="زيادة الكمية"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#ECEEFF] text-[#3155F5] hover:bg-[#E0E4FF] active:scale-95 transition-all"
          >
            <Plus className="h-4 w-4 stroke-[2.6]" />
          </button>

          <input
            type="number"
            min={1}
            value={selectedQty}
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              onChangeSelectedQty(Number.isNaN(val) || val < 1 ? 1 : val);
            }}
            aria-label="الكمية المراد إضافتها"
            className="w-10 bg-transparent text-center text-[16px] font-bold text-[#17182D] tabular-nums outline-none"
          />

          <button
            type="button"
            onClick={() => onChangeSelectedQty(Math.max(1, selectedQty - 1))}
            aria-label="إنقاص الكمية"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#ECEEFF] text-[#3155F5] hover:bg-[#E0E4FF] active:scale-95 transition-all"
          >
            <Minus className="h-4 w-4 stroke-[2.6]" />
          </button>
        </div>
      </section>

      {/* 6. Sales Invoice Table */}
      <section aria-label="جدول فاتورة المبيعات">
        <div className="bg-white rounded-[20px] border border-[#E1E4FC] pos-card-shadow overflow-hidden">
          <div className="overflow-x-auto pos-scroll">
            <table className="w-full text-right border-collapse min-w-[330px]">
              <thead>
                <tr className="bg-[#1D1B4B] text-white">
                  <th className="py-2.5 pr-3 pl-1.5 text-[11.5px] font-semibold text-center w-8">
                    #
                  </th>
                  <th className="py-2.5 px-2 text-[11.5px] font-semibold">الصنف</th>
                  <th className="py-2.5 px-2 text-[11.5px] font-semibold text-center text-[#D7D9FA]">
                    الكمية
                  </th>
                  <th className="py-2.5 px-2 text-[11.5px] font-semibold text-center text-[#8EA9FF]">
                    السعر
                  </th>
                  <th className="py-2.5 px-2 text-[11.5px] font-semibold text-center">الإجمالي</th>
                  <th className="py-2.5 pl-2.5 pr-1 text-[11px] font-semibold text-center w-10">
                    <span className="sr-only">حذف</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {invoice.items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 px-4 text-center text-[13px] text-[#8589B5]">
                      الفاتورة فارغة — ابحث عن صنف أو امسح الباركود لإضافته
                    </td>
                  </tr>
                ) : (
                  invoice.items.map((row, idx) => {
                    const rowTotal = row.unitPrice * row.quantity;
                    const isEditingQty = editingRowId === row.id;

                    return (
                      <tr
                        key={row.id}
                        className="border-b border-[#ECEEFF] last:border-b-0 bg-white hover:bg-[#F9FAFF] transition-colors"
                      >
                        <td className="py-2.5 pr-3 pl-1.5 text-[12.5px] font-semibold text-[#17182D] tabular-nums text-center">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-2 text-[12.5px] font-bold text-[#17182D]">
                          <button
                            type="button"
                            onClick={() => {
                              const found = products.find((p) => p.id === row.productId);
                              if (found) onSelectProduct(found);
                            }}
                            className="text-right hover:text-[#633BFA] transition-colors"
                          >
                            {row.name}
                          </button>
                        </td>
                        <td className="py-1.5 px-1 text-center">
                          {isEditingQty ? (
                            <div className="inline-flex items-center gap-1 rounded-xl bg-[#F1F2FF] px-1 py-0.5">
                              <button
                                type="button"
                                onClick={() => onUpdateRowQty(row.id, row.quantity + 1)}
                                className="flex h-6 w-6 items-center justify-center rounded-lg bg-white text-[#3155F5] shadow-xs"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                              <span className="min-w-[18px] text-[12.5px] font-bold text-[#17182D] tabular-nums">
                                {row.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateRowQty(row.id, row.quantity - 1)}
                                className="flex h-6 w-6 items-center justify-center rounded-lg bg-white text-[#ED4545] shadow-xs"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingRowId(null)}
                                className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#633BFA] text-white"
                              >
                                <Check className="h-3 w-3" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setEditingRowId(row.id)}
                              title="اضغط لتعديل الكمية"
                              className="inline-flex min-w-[32px] items-center justify-center rounded-lg px-2 py-1 text-[13px] font-bold text-[#17182D] tabular-nums hover:bg-[#EEF0FF] transition-colors"
                            >
                              {row.quantity}
                            </button>
                          )}
                        </td>
                        <td className="py-2 px-1 text-center">
                          <button
                            type="button"
                            onClick={() => onOpenPriceModal({ type: 'row', row })}
                            disabled={!settings.allowPriceOverride}
                            title={settings.allowPriceOverride ? 'تعديل سعر البيع' : undefined}
                            className="inline-flex items-center justify-center rounded-lg px-1.5 py-1 text-[12.5px] font-semibold text-[#17182D] tabular-nums hover:bg-[#EEF0FF] hover:text-[#3155F5] disabled:hover:bg-transparent disabled:hover:text-[#17182D] transition-colors"
                          >
                            {formatMoney(row.unitPrice)}
                          </button>
                        </td>
                        <td className="py-2.5 px-2 text-[13px] font-bold text-[#17182D] tabular-nums text-center">
                          {formatMoney(rowTotal)}
                        </td>
                        <td className="py-1.5 pl-2.5 pr-1 text-center">
                          <button
                            type="button"
                            onClick={() => onRemoveRow(row.id)}
                            aria-label={`حذف ${row.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[#ED4545] hover:bg-[#FEECEC] active:scale-95 transition-all"
                          >
                            <Trash2 className="h-[17px] w-[17px] stroke-[2]" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 7. Invoice Summary & Grand Total Card */}
      <section aria-label="ملخص الفاتورة والإجماليات" className="min-w-0">
        <div className="bg-white rounded-[22px] p-1.5 border border-[#E1E4FC] pos-card-shadow grid grid-cols-[minmax(0,1.02fr)_minmax(0,1.18fr)] items-stretch gap-1.5 min-w-0">
          {/* Right: Grand Total Gradient Card */}
          <div className="pos-gradient-total rounded-[18px] px-2.5 sm:px-3 py-3 text-white flex flex-col justify-between pos-purple-shadow min-w-0">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-white/15 text-[#B4A7FF]">
                <Wallet className="h-4 w-4 stroke-[2]" />
              </div>
              <span className="text-[12px] font-semibold text-[#E5E0FF] whitespace-nowrap">
                الإجمالي الكلي
              </span>
            </div>

            <div className="mt-2 flex items-baseline justify-end gap-1.5 text-left" dir="ltr">
              <span className="text-[22px] font-extrabold tracking-tight tabular-nums leading-none text-white">
                {formatMoney(totals.grandTotal)}
              </span>
              <span className="text-[12px] font-semibold text-[#D6CEFF]">د.ل</span>
            </div>
          </div>

          {/* Left: Breakdown (Subtotal, Discount, Tax) */}
          <div className="px-2.5 py-2 flex flex-col justify-center gap-2">
            {/* Subtotal */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-bold text-[#17182D]">المجموع الفرعي</span>
              <span className="text-[12.5px] font-bold text-[#17182D] tabular-nums whitespace-nowrap">
                {formatMoney(totals.subtotal)} د.ل
              </span>
            </div>

            {/* Discount (clickable) */}
            <button
              type="button"
              onClick={onOpenDiscountModal}
              className="flex items-center justify-between gap-2 text-right rounded-lg hover:bg-[#F4F5FF] transition-colors py-0.5 -mx-1 px-1"
            >
              <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#565A85]">
                <BadgePercent className="h-4 w-4 text-[#159447] shrink-0" />
                <span>الخصم</span>
              </span>
              <span className="text-[12.5px] font-bold text-[#159447] tabular-nums whitespace-nowrap">
                {formatMoney(totals.discountAmount)} د.ل
              </span>
            </button>

            {/* Tax */}
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#565A85]">
                <BadgePercent className="h-4 w-4 text-[#F59A27] shrink-0" />
                <span>
                  الضريبة ({settings.taxEnabled ? Math.round(invoice.taxRate * 100) : 0}%)
                </span>
              </span>
              <span className="text-[12.5px] font-bold text-[#F59A27] tabular-nums whitespace-nowrap">
                {formatMoney(totals.taxAmount)} د.ل
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Payment & Invoice Status Row (3 horizontal cards) */}
      <section aria-label="الدفع وحالة الفاتورة" className="grid grid-cols-3 gap-1.5 sm:gap-2 relative min-w-0">
        {/* Card 1 (Right): Payment Method */}
        <div className="relative min-w-0">
          <button
            type="button"
            onClick={() => setPaymentMenuOpen((v) => !v)}
            className="w-full h-full min-h-[54px] pos-gradient-method pos-navy-shadow rounded-[16px] px-2 sm:px-2.5 py-2 text-white flex items-center justify-between gap-1 text-right active:scale-[0.98] transition-transform min-w-0"
          >
            <CreditCard className="h-[16px] sm:h-[18px] w-[16px] sm:w-[18px] text-[#9EB2FF] shrink-0" />
            <div className="flex flex-col items-start min-w-0 flex-1">
              <span className="text-[10px] sm:text-[10.5px] font-semibold text-white/95 leading-tight truncate w-full">
                طريقة الدفع
              </span>
              <span className="text-[10px] sm:text-[10.5px] font-bold text-[#A5B4FC] leading-tight mt-0.5 truncate w-full">
                {PAYMENT_LABELS[invoice.paymentMethod]}
              </span>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-white/80 shrink-0" />
          </button>

          {paymentMenuOpen && (
            <div className="absolute right-0 bottom-[60px] z-30 w-36 rounded-[16px] bg-white border border-[#E1E4FC] shadow-[0_12px_30px_rgba(33,28,80,0.18)] p-1.5">
              {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => {
                    onChangePaymentMethod(method);
                    setPaymentMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-[12.5px] font-semibold transition-colors ${
                    invoice.paymentMethod === method
                      ? 'bg-[#633BFA] text-white'
                      : 'text-[#17182D] hover:bg-[#F1F2FF]'
                  }`}
                >
                  <span>{PAYMENT_LABELS[method]}</span>
                  {invoice.paymentMethod === method && <Check className="h-3.5 w-3.5" />}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Card 2 (Middle): Paid Amount */}
        <button
          type="button"
          onClick={onOpenPaymentModal}
          className="min-w-0 min-h-[54px] bg-white rounded-[16px] px-2 sm:px-2.5 py-2 border border-[#E1E4FC] pos-card-shadow flex items-center justify-between gap-1 text-right hover:border-[#633BFA]/40 active:scale-[0.98] transition-all"
        >
          <div className="flex h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-lg bg-[#E9F7EE] text-[#159447]">
            <Banknote className="h-3.5 w-3.5 sm:h-4 sm:w-4 stroke-[2]" />
          </div>
          <div className="flex flex-col items-end min-w-0 flex-1">
            <span className="text-[10px] sm:text-[10.5px] font-medium text-[#8589B5] leading-tight truncate w-full text-left">
              المدفوع
            </span>
            <span className="mt-0.5 text-[11px] sm:text-[11.5px] font-bold text-[#17182D] tabular-nums truncate w-full text-left">
              {formatMoney(totals.paidAmount)} د.ل
            </span>
          </div>
        </button>

        {/* Card 3 (Left): Remaining Amount */}
        <button
          type="button"
          onClick={onOpenPaymentModal}
          className={`min-w-0 min-h-[54px] rounded-[16px] px-2 sm:px-2.5 py-2 border flex items-center justify-between gap-1 text-right active:scale-[0.98] transition-all ${
            totals.remainingAmount > 0
              ? 'bg-[#FFF5E8] border-[#FAD7A5]'
              : 'bg-[#E8F6ED] border-[#CBEAD5]'
          }`}
        >
          <div className="flex shrink-0 items-center justify-center">
            {totals.remainingAmount > 0 ? (
              <AlertCircle className="h-4 w-4 sm:h-5 sm:w-5 text-[#F59A27] stroke-[2.2]" />
            ) : (
              <CheckCircle2 className="h-4 w-4 sm:h-5 sm:w-5 text-[#159447] stroke-[2.2]" />
            )}
          </div>
          <div className="flex flex-col items-end min-w-0 flex-1">
            <span className="text-[10px] sm:text-[10.5px] font-medium text-[#5A6275] leading-tight truncate w-full text-left">
              المتبقي
            </span>
            <span
              className={`mt-0.5 text-[11px] sm:text-[11.5px] font-bold tabular-nums truncate w-full text-left ${
                totals.remainingAmount > 0 ? 'text-[#D97706]' : 'text-[#159447]'
              }`}
            >
              {formatMoney(totals.remainingAmount)} د.ل
            </span>
          </div>
        </button>
      </section>

      {/* 9. 5 Action Buttons Row */}
      <section
        aria-label="عمليات الفاتورة"
        className="grid grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] gap-1.5 items-stretch pt-0.5 min-w-0"
      >
        {/* 1. Complete Sale (Primary CTA) */}
        <button
          type="button"
          onClick={onCompleteSale}
          className="min-w-0 pos-gradient-primary pos-purple-shadow min-h-[58px] rounded-[16px] px-1.5 py-2 text-white flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform"
        >
          <Check className="h-5 w-5 stroke-[2.6]" />
          <span className="text-[10.5px] sm:text-[11.5px] font-bold leading-none whitespace-nowrap">
            إتمام البيع
          </span>
        </button>

        {/* 2. Save Draft */}
        <button
          type="button"
          onClick={onSaveDraft}
          className="min-w-0 bg-white border border-[#E1E4FC] pos-card-shadow min-h-[58px] rounded-[16px] px-1 py-2 text-[#211C50] flex flex-col items-center justify-center gap-1.5 hover:border-[#633BFA]/40 active:scale-95 transition-all"
        >
          <Save className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px] stroke-[2]" />
          <span className="text-[10.5px] sm:text-[11px] font-semibold leading-none whitespace-nowrap">حفظ</span>
        </button>

        {/* 3. Print Invoice */}
        <button
          type="button"
          onClick={onPrintInvoice}
          className="min-w-0 bg-white border border-[#E1E4FC] pos-card-shadow min-h-[58px] rounded-[16px] px-1 py-2 text-[#211C50] flex flex-col items-center justify-center gap-1.5 hover:border-[#633BFA]/40 active:scale-95 transition-all"
        >
          <Printer className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px] stroke-[2]" />
          <span className="text-[10.5px] sm:text-[11px] font-semibold leading-none whitespace-nowrap">طباعة</span>
        </button>

        {/* 4. Returns */}
        <button
          type="button"
          onClick={onOpenReturnsModal}
          className="min-w-0 bg-white border border-[#E1E4FC] pos-card-shadow min-h-[58px] rounded-[16px] px-1 py-2 text-[#211C50] flex flex-col items-center justify-center gap-1.5 hover:border-[#633BFA]/40 active:scale-95 transition-all"
        >
          <Undo2 className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px] stroke-[2]" />
          <span className="text-[10.5px] sm:text-[11px] font-semibold leading-none whitespace-nowrap">مرتجعات</span>
        </button>

        {/* 5. More */}
        <button
          type="button"
          onClick={onOpenMoreModal}
          className="min-w-0 bg-white border border-[#E1E4FC] pos-card-shadow min-h-[58px] rounded-[16px] px-1 py-2 text-[#211C50] flex flex-col items-center justify-center gap-1.5 hover:border-[#633BFA]/40 active:scale-95 transition-all"
        >
          <MoreHorizontal className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px] stroke-[2.2]" />
          <span className="text-[10.5px] sm:text-[11px] font-semibold leading-none whitespace-nowrap">المزيد</span>
        </button>
      </section>
    </div>
  );
};
