import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Barcode,
  Boxes,
  Camera,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Globe,
  ImagePlus,
  Layers,
  Megaphone,
  Package,
  Palette,
  Plus,
  RefreshCw,
  Search,
  Share2,
  ShoppingBag,
  Sliders,
  Smartphone,
  Star,
  Store,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { formatMoney } from '../hooks/usePosStore';
import type {
  AppSection,
  Product,
  ShopAdminListingView,
  ShopListingStatus,
  ShopProductListing,
  ShopStorefrontConfig,
} from '../types/pos';
import { createDefaultStorefrontConfig } from '../utils/shopConfigDefaults';
import { posFetch } from '../utils/posAuthClient';
import {
  buildAdminViewsFromPos,
  pullBrowserShopListingsRaw,
  pullBrowserStorefrontConfig,
  pushBrowserShopListings,
  pushBrowserStorefrontConfig,
  uploadBrowserShopImageFallback,
} from '../utils/shopCloudFallback';
import { isSupabaseConfigured } from '../utils/supabaseClient';
import { CameraBarcodeModal } from './CameraBarcodeModal';
import { ShopSettingsCustomizer, ShopCustomizerTab } from './ShopSettingsCustomizer';

interface OnlineProductsPanelProps {
  posProducts: Product[];
  onBackToSales: () => void;
  onNavigate?: (section: AppSection) => void;
  onOpenShop?: () => void;
  onReloadFromServerState?: () => Promise<void>;
}

interface PickerPosItem {
  id: string;
  name: string;
  sku: string;
  barcode: string;
  category: string;
  price: number;
  stock: number;
  image?: string;
  listingId?: string | null;
  listingStatus?: ShopListingStatus | null;
}

interface SetupProductTarget {
  id: string;
  name: string;
  sku: string;
  barcode: string;
  category: string;
  price: number;
  stock: number;
  image?: string;
}

const LISTING_STATUS_META: Record<
  ShopListingStatus,
  { label: string; badgeCls: string; dotCls: string }
> = {
  published: {
    label: 'منشور',
    badgeCls: 'bg-[#E9F7EE] text-[#159447] border-[#BDE5CC]',
    dotCls: 'bg-[#159447]',
  },
  draft: {
    label: 'مسودة',
    badgeCls: 'bg-[#FFF5E8] text-[#B45309] border-[#FDE1B6]',
    dotCls: 'bg-[#D97706]',
  },
  hidden: {
    label: 'مخفي',
    badgeCls: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
    dotCls: 'bg-[#64748B]',
  },
};

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('تعذر قراءة ملف الصورة'));
    };
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة'));
    reader.readAsDataURL(file);
  });
}

async function prepareUploadDataUrl(file: File): Promise<{ dataUrl: string; contentType: string }> {
  const rawUrl = await readFileAsDataUrl(file);
  // Keep animated GIFs or reasonably sized images untouched
  if (file.type === 'image/gif' || file.size <= 1.8 * 1024 * 1024) {
    return { dataUrl: rawUrl, contentType: file.type || 'image/jpeg' };
  }

  // Downscale oversized camera photos cleanly client-side before upload
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1400;
      const scale = Math.min(1, maxDim / Math.max(img.width || maxDim, img.height || maxDim));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ dataUrl: rawUrl, contentType: file.type || 'image/jpeg' });
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const outType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
      resolve({
        dataUrl: canvas.toDataURL(outType, 0.86),
        contentType: outType,
      });
    };
    img.onerror = () => resolve({ dataUrl: rawUrl, contentType: file.type || 'image/jpeg' });
    img.src = rawUrl;
  });
}

export const OnlineProductsPanel: React.FC<OnlineProductsPanelProps> = ({
  posProducts,
  onBackToSales,
  onNavigate,
  onOpenShop,
  onReloadFromServerState,
}) => {
  const [listings, setListings] = useState<ShopAdminListingView[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Control Center Tabs + Storefront Config Customization State
  const [panelTab, setPanelTab] = useState<'products' | ShopCustomizerTab>('products');
  const [storeConfig, setStoreConfig] = useState<ShopStorefrontConfig>(() =>
    createDefaultStorefrontConfig()
  );
  const [savedConfigSnapshot, setSavedConfigSnapshot] = useState<string>('');
  const [savingConfig, setSavingConfig] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewStamp, setPreviewStamp] = useState(() => Date.now());
  const [bulkBusy, setBulkBusy] = useState(false);

  // Filters for the managed listings table
  const [tableSearch, setTableSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ShopListingStatus>('all');
  const [busyListingId, setBusyListingId] = useState<string | null>(null);
  const [confirmDeleteListing, setConfirmDeleteListing] =
    useState<ShopAdminListingView | null>(null);

  // Modal 1: POS Product Picker ("إضافة منتج")
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerResults, setPickerResults] = useState<PickerPosItem[]>([]);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  // Modal 2: Product Listing Setup Form
  const [setupProduct, setSetupProduct] = useState<SetupProductTarget | null>(null);
  const [setupListingId, setSetupListingId] = useState<string | null>(null);
  const [setupCategory, setSetupCategory] = useState('');
  const [setupDescription, setSetupDescription] = useState('');
  const [setupImages, setSetupImages] = useState<string[]>([]);
  const [setupStatus, setSetupStatus] = useState<ShopListingStatus>('published');
  const [setupFeatured, setSetupFeatured] = useState(false);
  const [setupBadgeText, setSetupBadgeText] = useState('');
  const [setupCompareAtPrice, setSetupCompareAtPrice] = useState('');
  const [manualImageUrl, setManualImageUrl] = useState('');
  const [uploadingImages, setUploadingImages] = useState(false);
  const [savingListing, setSavingListing] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showToastBanner = useCallback((type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  }, []);

  const posProductsRef = useRef(posProducts);
  posProductsRef.current = posProducts;

  const loadListings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await posFetch('/api/pos/shop-listings', { cache: 'no-store' });
      if (!res.ok) {
        if (isSupabaseConfigured) {
          const browserListings = await pullBrowserShopListingsRaw();
          if (browserListings) {
            setListings(buildAdminViewsFromPos(browserListings, posProductsRef.current));
            return;
          }
        }
        showToastBanner('error', 'تعذر تحميل قائمة منتجات المتجر من الخادم');
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        listings?: ShopAdminListingView[];
        supabaseConfigured?: boolean;
        cloudSynced?: boolean;
      };
      const serverListings = Array.isArray(data.listings) ? data.listings : [];
      if ((!data.supabaseConfigured || serverListings.length === 0) && isSupabaseConfigured) {
        const browserListings = await pullBrowserShopListingsRaw();
        if (browserListings && browserListings.length > 0) {
          const mergedMap = new Map<string, ShopProductListing>();
          for (const view of serverListings) {
            mergedMap.set(view.listing.productId, view.listing);
          }
          for (const bl of browserListings) {
            const prev = mergedMap.get(bl.productId);
            if (!prev || bl.updatedAt >= prev.updatedAt) {
              mergedMap.set(bl.productId, bl);
            }
          }
          setListings(
            buildAdminViewsFromPos(Array.from(mergedMap.values()), posProductsRef.current)
          );
          return;
        }
      }
      setListings(serverListings);
    } catch {
      if (isSupabaseConfigured) {
        const browserListings = await pullBrowserShopListingsRaw();
        if (browserListings) {
          setListings(buildAdminViewsFromPos(browserListings, posProductsRef.current));
          return;
        }
      }
      showToastBanner('error', 'تعذر الاتصال بالخادم لتحميل منتجات المتجر');
    } finally {
      setLoading(false);
    }
  }, [showToastBanner]);

  const loadStoreConfig = useCallback(async () => {
    try {
      const res = await posFetch('/api/pos/shop-config', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as {
          ok?: boolean;
          config?: ShopStorefrontConfig;
        };
        if (data.ok && data.config) {
          let resolved = data.config;
          if (isSupabaseConfigured) {
            const browserCfg = await pullBrowserStorefrontConfig();
            if (browserCfg && browserCfg.updatedAt > resolved.updatedAt) {
              resolved = browserCfg;
            }
          }
          setStoreConfig(resolved);
          setSavedConfigSnapshot(JSON.stringify(resolved));
          return;
        }
      }
    } catch {
      // Fallback below
    }
    if (isSupabaseConfigured) {
      const browserCfg = await pullBrowserStorefrontConfig();
      if (browserCfg) {
        setStoreConfig(browserCfg);
        setSavedConfigSnapshot(JSON.stringify(browserCfg));
      }
    }
  }, []);

  useEffect(() => {
    void loadListings();
    void loadStoreConfig();
  }, [loadListings, loadStoreConfig]);

  // Overlay latest live POS product prices & stock onto listings so UI stays unified immediately
  const unifiedListings = useMemo(() => {
    const posMap = new Map(posProducts.map((p) => [p.id, p]));
    return listings.map((item) => {
      const livePos = posMap.get(item.listing.productId);
      if (!livePos) return item;
      const effectiveCategory =
        (item.listing.categoryOverride || livePos.category || 'عام').trim() || 'عام';
      return {
        ...item,
        productExists: true,
        posHidden: Boolean(livePos.hidden),
        name: livePos.name,
        sku: livePos.sku,
        barcode: livePos.barcode,
        posCategory: livePos.category,
        effectiveCategory,
        price: livePos.price,
        stock: livePos.stock,
        costPrice: livePos.costPrice,
        posImage: livePos.image,
      };
    });
  }, [listings, posProducts]);

  const stats = useMemo(() => {
    const published = unifiedListings.filter((l) => l.listing.status === 'published').length;
    const draftsOrHidden = unifiedListings.filter((l) => l.listing.status !== 'published').length;
    const outOfStock = unifiedListings.filter((l) => !l.productExists || l.stock <= 0).length;
    return {
      total: unifiedListings.length,
      published,
      draftsOrHidden,
      outOfStock,
    };
  }, [unifiedListings]);

  const filteredListings = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    return unifiedListings.filter((item) => {
      if (statusFilter !== 'all' && item.listing.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.barcode.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.listing.productId.toLowerCase().includes(q) ||
        item.effectiveCategory.toLowerCase().includes(q)
      );
    });
  }, [unifiedListings, tableSearch, statusFilter]);

  // Search POS products directly from backend AND merge unsynced client POS products
  const searchPosInventory = useCallback(
    async (queryText: string) => {
      setPickerLoading(true);
      const q = queryText.trim().toLowerCase();
      const listingByPid = new Map(unifiedListings.map((l) => [l.listing.productId, l]));

      const localFiltered: PickerPosItem[] = posProducts
        .filter((p) => !p.hidden)
        .filter((p) => {
          if (!q) return true;
          return (
            p.name.toLowerCase().includes(q) ||
            p.barcode.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            p.id.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q)
          );
        })
        .map((p) => {
          const ex = listingByPid.get(p.id);
          return {
            id: p.id,
            name: p.name,
            sku: p.sku,
            barcode: p.barcode,
            category: p.category,
            price: p.price,
            stock: p.stock,
            image: p.image,
            listingId: ex?.listing.id ?? null,
            listingStatus: ex?.listing.status ?? null,
          };
        });

      try {
        const res = await posFetch(
          `/api/pos/shop-products-search?q=${encodeURIComponent(queryText.trim())}`
        );
        if (res.ok) {
          const data = (await res.json()) as {
            products?: PickerPosItem[];
          };
          const serverItems = Array.isArray(data.products) ? data.products : [];
          // Merge local items not yet present on server so recently added POS items always appear
          const mergedMap = new Map<string, PickerPosItem>();
          for (const item of localFiltered) mergedMap.set(item.id, item);
          for (const item of serverItems) {
            const localMatch = mergedMap.get(item.id);
            mergedMap.set(item.id, localMatch ? { ...item, ...localMatch } : item);
          }
          setPickerResults(Array.from(mergedMap.values()));
          return;
        }
      } catch {
        // Fallback to local POS products if offline
      } finally {
        setPickerLoading(false);
      }

      setPickerResults(localFiltered);
    },
    [posProducts, unifiedListings]
  );

  useEffect(() => {
    if (!pickerOpen) return;
    const t = window.setTimeout(() => {
      void searchPosInventory(pickerQuery);
    }, 120);
    return () => window.clearTimeout(t);
  }, [pickerOpen, pickerQuery, searchPosInventory]);

  const openSetupForPosProduct = (product: PickerPosItem) => {
    const existing = unifiedListings.find((l) => l.listing.productId === product.id) ?? null;
    setSetupProduct({
      id: product.id,
      name: product.name,
      sku: product.sku,
      barcode: product.barcode,
      category: product.category,
      price: product.price,
      stock: product.stock,
      image: product.image,
    });
    setSetupListingId(existing?.listing.id ?? null);
    setSetupCategory(existing?.listing.categoryOverride || product.category || '');
    setSetupDescription(existing?.listing.description || '');
    setSetupImages(
      existing && existing.listing.images.length > 0
        ? existing.listing.images
        : product.image
        ? [product.image]
        : []
    );
    setSetupStatus(existing?.listing.status ?? 'published');
    setSetupFeatured(Boolean(existing?.listing.featured));
    setSetupBadgeText(existing?.listing.badgeText || '');
    setSetupCompareAtPrice(
      existing?.listing.compareAtPrice ? String(existing.listing.compareAtPrice) : ''
    );
    setManualImageUrl('');
    setSetupError(null);
    setPickerOpen(false);
  };

  const openSetupForExistingListing = (item: ShopAdminListingView) => {
    if (!item.productExists) {
      showToastBanner('error', 'تعذر العثور على بيانات الصنف الأصلية في منظومة المبيعات');
      return;
    }
    setSetupProduct({
      id: item.listing.productId,
      name: item.name,
      sku: item.sku,
      barcode: item.barcode,
      category: item.posCategory,
      price: item.price,
      stock: item.stock,
      image: item.posImage,
    });
    setSetupListingId(item.listing.id);
    setSetupCategory(item.listing.categoryOverride || item.posCategory || '');
    setSetupDescription(item.listing.description || '');
    setSetupImages(item.listing.images || []);
    setSetupStatus(item.listing.status);
    setSetupFeatured(Boolean(item.listing.featured));
    setSetupBadgeText(item.listing.badgeText || '');
    setSetupCompareAtPrice(
      item.listing.compareAtPrice ? String(item.listing.compareAtPrice) : ''
    );
    setManualImageUrl('');
    setSetupError(null);
  };

  const handleUploadImageFiles = async (files: FileList | null) => {
    if (!files || files.length === 0 || !setupProduct) return;
    setUploadingImages(true);
    setSetupError(null);

    const uploadedUrls: string[] = [];
    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) {
          setSetupError(`الملف "${file.name}" ليس صورة صالحة`);
          continue;
        }
        const prepared = await prepareUploadDataUrl(file);
        const res = await posFetch('/api/pos/shop-images', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            productId: setupProduct.id,
            filename: file.name,
            contentType: prepared.contentType,
            dataUrl: prepared.dataUrl,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          url?: string;
          storage?: 'supabase' | 'local';
          message?: string;
        };
        if (!res.ok || !data.ok || !data.url) {
          const fallbackUrl = await uploadBrowserShopImageFallback(file);
          if (fallbackUrl) {
            uploadedUrls.push(fallbackUrl);
          } else {
            setSetupError(data.message || `تعذر رفع الصورة "${file.name}"`);
          }
          continue;
        }
        if (data.storage === 'local') {
          const supaUrl = await uploadBrowserShopImageFallback(file);
          if (supaUrl) {
            uploadedUrls.push(supaUrl);
            continue;
          }
          const isDeployedHost =
            typeof window !== 'undefined' &&
            window.location.hostname !== 'localhost' &&
            window.location.hostname !== '127.0.0.1';
          if (isDeployedHost && prepared.dataUrl.length <= 450_000) {
            uploadedUrls.push(prepared.dataUrl);
            continue;
          }
        }
        uploadedUrls.push(data.url);
      }

      if (uploadedUrls.length > 0) {
        setSetupImages((prev) => Array.from(new Set([...prev, ...uploadedUrls])).slice(0, 10));
      }
    } catch {
      setSetupError('حدث خطأ أثناء رفع الصور إلى مساحة التخزين');
    } finally {
      setUploadingImages(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddManualImageUrl = () => {
    const cleaned = manualImageUrl.trim();
    if (!cleaned) return;
    if (!/^https?:\/\/|^\/api\/shop\/media\/|^\//i.test(cleaned)) {
      setSetupError('أدخل رابط صورة صحيح يبدأ بـ https:// أو مسار محلي صحيح');
      return;
    }
    setSetupImages((prev) => Array.from(new Set([...prev, cleaned])).slice(0, 10));
    setManualImageUrl('');
    setSetupError(null);
  };

  const moveSetupImage = (idx: number, direction: -1 | 1) => {
    const nextIdx = idx + direction;
    if (nextIdx < 0 || nextIdx >= setupImages.length) return;
    setSetupImages((prev) => {
      const next = [...prev];
      const [picked] = next.splice(idx, 1);
      next.splice(nextIdx, 0, picked);
      return next;
    });
  };

  const setPrimaryImage = (idx: number) => {
    if (idx <= 0 || idx >= setupImages.length) return;
    setSetupImages((prev) => {
      const next = [...prev];
      const [picked] = next.splice(idx, 1);
      return [picked, ...next];
    });
  };

  const removeSetupImage = (idx: number) => {
    setSetupImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveListing = async (targetStatus: ShopListingStatus) => {
    if (!setupProduct) return;
    setSavingListing(true);
    setSetupError(null);

    try {
      const fullPos = posProducts.find((p) => p.id === setupProduct.id);
      const parsedCompareAt = Number(setupCompareAtPrice);
      const compareAtPrice =
        setupCompareAtPrice.trim() && Number.isFinite(parsedCompareAt) && parsedCompareAt > 0
          ? parsedCompareAt
          : null;
      const payload = {
        productId: setupProduct.id,
        description: setupDescription.trim(),
        images: setupImages,
        categoryOverride:
          setupCategory.trim() && setupCategory.trim() !== setupProduct.category
            ? setupCategory.trim()
            : setupCategory.trim() || undefined,
        status: targetStatus,
        featured: setupFeatured,
        badgeText: setupBadgeText.trim(),
        compareAtPrice,
        productSnapshot: fullPos ?? {
          ...setupProduct,
          itemType: 'goods' as const,
          costPrice: Math.round(setupProduct.price * 0.65 * 100) / 100,
        },
      };

      const res = await posFetch('/api/pos/shop-listings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        listing?: ShopAdminListingView;
        cloudSynced?: boolean;
      };

      if (!res.ok || !data.ok) {
        setSetupError(data.message || 'تعذر حفظ بيانات عرض المنتج');
        return;
      }

      let cloudOk = Boolean(data.cloudSynced);
      if (data.listing) {
        const nextViews = [
          data.listing,
          ...listings.filter((l) => l.listing.productId !== data.listing!.listing.productId),
        ];
        setListings(nextViews);
        if (!cloudOk && isSupabaseConfigured) {
          cloudOk = await pushBrowserShopListings(nextViews.map((v) => v.listing));
        }
      }

      setSetupProduct(null);
      await loadListings();
      if (!cloudOk && !isSupabaseConfigured) {
        showToastBanner(
          'error',
          'تم حفظ المنتج في الجلسة الحالية فقط — تأكد من ضبط إعدادات Supabase على الخادم للحفظ الدائم'
        );
        return;
      }
      const statusText =
        targetStatus === 'published'
          ? 'تم نشر المنتج في المتجر الإلكتروني وحفظه سحابياً بنجاح'
          : targetStatus === 'draft'
          ? 'تم حفظ المنتج كمسودة بنجاح'
          : 'تم إلغاء نشر المنتج وإخفاؤه من المتجر';
      showToastBanner('success', statusText);
    } catch {
      setSetupError('تعذر الاتصال بالخادم لحفظ المنتج');
    } finally {
      setSavingListing(false);
    }
  };

  const handleQuickToggleStatus = async (item: ShopAdminListingView) => {
    const nextStatus: ShopListingStatus =
      item.listing.status === 'published' ? 'hidden' : 'published';
    setBusyListingId(item.listing.id);
    try {
      const res = await posFetch(
        `/api/pos/shop-listings/${encodeURIComponent(item.listing.id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        listing?: ShopAdminListingView;
        cloudSynced?: boolean;
      };
      if (!res.ok || !data.ok) {
        showToastBanner('error', data.message || 'تعذر تحديث حالة النشر');
        return;
      }
      if (!data.cloudSynced && isSupabaseConfigured && data.listing) {
        const nextViews = listings.map((l) =>
          l.listing.id === data.listing!.listing.id ? data.listing! : l
        );
        await pushBrowserShopListings(nextViews.map((v) => v.listing));
      }
      await loadListings();
      showToastBanner(
        'success',
        nextStatus === 'published'
          ? `تم نشر "${item.name || item.listing.productId}" في المتجر`
          : `تم إخفاء "${item.name || item.listing.productId}" من المتجر`
      );
    } catch {
      showToastBanner('error', 'تعذر الاتصال بالخادم');
    } finally {
      setBusyListingId(null);
    }
  };

  const handleConfirmDeleteListing = async () => {
    if (!confirmDeleteListing) return;
    const targetListingId = confirmDeleteListing.listing.id;
    setBusyListingId(targetListingId);
    try {
      const res = await posFetch(
        `/api/pos/shop-listings/${encodeURIComponent(targetListingId)}`,
        { method: 'DELETE' }
      );
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        cloudSynced?: boolean;
      };
      if (!res.ok || !data.ok) {
        showToastBanner('error', data.message || 'تعذر حذف المنتج من المتجر');
        return;
      }
      const targetProductId = confirmDeleteListing.listing.productId;
      const remaining = listings.filter((l) => l.listing.id !== targetListingId);
      setListings(remaining);
      if (!data.cloudSynced && isSupabaseConfigured) {
        await pushBrowserShopListings(
          remaining.map((l) => l.listing),
          { listingId: targetListingId, productId: targetProductId }
        );
      }
      showToastBanner(
        'success',
        `تم حذف "${confirmDeleteListing.name || confirmDeleteListing.listing.productId}" من واجهة المتجر مع بقاء الصنف الأصلي في منظومة المبيعات`
      );
      setConfirmDeleteListing(null);
    } catch {
      showToastBanner('error', 'تعذر الاتصال بالخادم');
    } finally {
      setBusyListingId(null);
    }
  };

  const handleToggleFeatured = async (item: ShopAdminListingView) => {
    const nextFeatured = !item.listing.featured;
    setBusyListingId(item.listing.id);
    try {
      const res = await posFetch(
        `/api/pos/shop-listings/${encodeURIComponent(item.listing.id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ featured: nextFeatured }),
        }
      );
      const data = (await res.json()) as {
        ok?: boolean;
        listing?: ShopAdminListingView;
        cloudSynced?: boolean;
      };
      if (!res.ok || !data.ok) {
        showToastBanner('error', 'تعذر تحديث حالة التمييز');
        return;
      }
      if (!data.cloudSynced && isSupabaseConfigured && data.listing) {
        const nextViews = listings.map((l) =>
          l.listing.id === data.listing!.listing.id ? data.listing! : l
        );
        await pushBrowserShopListings(nextViews.map((v) => v.listing));
      }
      await loadListings();
      showToastBanner(
        'success',
        nextFeatured
          ? `تم تثبيت "${item.name}" ضمن المنتجات المميزة أولاً`
          : `تمت إزالة التثبيت المميز عن "${item.name}"`
      );
    } catch {
      showToastBanner('error', 'تعذر الاتصال بالخادم');
    } finally {
      setBusyListingId(null);
    }
  };

  const handleMoveListingOrder = async (listingId: string, dir: -1 | 1) => {
    const orderedIds = unifiedListings.map((u) => u.listing.id);
    const idx = orderedIds.indexOf(listingId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= orderedIds.length) return;
    const [picked] = orderedIds.splice(idx, 1);
    orderedIds.splice(target, 0, picked);
    setBulkBusy(true);
    try {
      const res = await posFetch('/api/pos/shop-listings/bulk-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reorder', orderedIds }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        listings?: ShopAdminListingView[];
        cloudSynced?: boolean;
      };
      if (res.ok && data.ok && data.listings) {
        setListings(data.listings);
        if (!data.cloudSynced && isSupabaseConfigured) {
          await pushBrowserShopListings(data.listings.map((v) => v.listing));
        }
      }
    } finally {
      setBulkBusy(false);
    }
  };

  const handlePublishAllMissing = async () => {
    setBulkBusy(true);
    try {
      const res = await posFetch('/api/pos/shop-listings/publish-all', {
        method: 'POST',
      });
      const data = (await res.json()) as {
        ok?: boolean;
        createdCount?: number;
        listings?: ShopAdminListingView[];
        cloudSynced?: boolean;
        message?: string;
      };
      if (!res.ok || !data.ok) {
        showToastBanner('error', data.message || 'تعذرت مزامنة الأصناف');
        return;
      }
      if (data.listings) {
        setListings(data.listings);
        if (!data.cloudSynced && isSupabaseConfigured) {
          await pushBrowserShopListings(data.listings.map((v) => v.listing));
        }
      }
      showToastBanner(
        'success',
        data.createdCount && data.createdCount > 0
          ? `تم نشر ومزامنة ${data.createdCount} صنف جديد للمتجر`
          : 'جميع أصناف المنظومة غير المستبعدة منشورة بالفعل'
      );
    } catch {
      showToastBanner('error', 'تعذر الاتصال بالخادم');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkAction = async (action: 'publish_drafts' | 'hide_out_of_stock') => {
    setBulkBusy(true);
    try {
      const res = await posFetch('/api/pos/shop-listings/bulk-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        affectedCount?: number;
        listings?: ShopAdminListingView[];
        cloudSynced?: boolean;
      };
      if (!res.ok || !data.ok) {
        showToastBanner('error', 'تعذر تنفيذ الإجراء الجماعي');
        return;
      }
      if (data.listings) {
        setListings(data.listings);
        if (!data.cloudSynced && isSupabaseConfigured) {
          await pushBrowserShopListings(data.listings.map((v) => v.listing));
        }
      }
      showToastBanner(
        'success',
        action === 'publish_drafts'
          ? `تم نشر (${data.affectedCount ?? 0}) من المسودات بنجاح`
          : `تم إخفاء (${data.affectedCount ?? 0}) من الأصناف النافدة`
      );
    } catch {
      showToastBanner('error', 'تعذر الاتصال بالخادم');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleSaveStoreConfig = async (cfgToSave?: ShopStorefrontConfig) => {
    const target = cfgToSave ?? storeConfig;
    setSavingConfig(true);
    try {
      const res = await posFetch('/api/pos/shop-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(target),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        config?: ShopStorefrontConfig;
        cloudSynced?: boolean;
      };
      if (!res.ok || !data.ok || !data.config) {
        if (isSupabaseConfigured) {
          const okFallback = await pushBrowserStorefrontConfig(target);
          if (okFallback) {
            setSavedConfigSnapshot(JSON.stringify(target));
            setPreviewStamp(Date.now());
            showToastBanner('success', 'تم حفظ تخصيصات المتجر على السحابة بنجاح');
            return;
          }
        }
        showToastBanner('error', 'تعذر حفظ تخصيصات المتجر');
        return;
      }
      if (!data.cloudSynced && isSupabaseConfigured) {
        await pushBrowserStorefrontConfig(data.config);
      }
      setStoreConfig(data.config);
      setSavedConfigSnapshot(JSON.stringify(data.config));
      setPreviewStamp(Date.now());
      showToastBanner('success', 'تم حفظ ونشر جميع تخصيصات المتجر الإلكتروني بنجاح');
    } catch {
      showToastBanner('error', 'تعذر الاتصال بالخادم لحفظ التخصيصات');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleResetStoreConfig = async () => {
    const fresh = createDefaultStorefrontConfig();
    setStoreConfig(fresh);
    await handleSaveStoreConfig(fresh);
  };

  const handleRefreshAll = async () => {
    if (onReloadFromServerState) {
      await onReloadFromServerState();
    }
    await Promise.all([loadListings(), loadStoreConfig()]);
  };

  const hasUnsavedConfigChanges = useMemo(() => {
    if (!savedConfigSnapshot) return false;
    return JSON.stringify(storeConfig) !== savedConfigSnapshot;
  }, [storeConfig, savedConfigSnapshot]);

  const availableCategories = useMemo(() => {
    return Array.from(
      new Set([
        ...posProducts.map((p) => p.category).filter(Boolean),
        ...listings.map((l) => l.listing.categoryOverride).filter((x): x is string => Boolean(x)),
      ])
    );
  }, [posProducts, listings]);

  return (
    <div className="px-3 sm:px-5 pt-3.5 pb-6 flex flex-col gap-3.5 min-w-0">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 min-w-0">
        <div className="min-w-0 max-w-full">
          <h2 className="text-[16px] sm:text-[17px] font-extrabold text-[#17182D] flex items-center gap-2">
            <Layers className="h-5 w-5 text-[#633BFA] shrink-0" />
            <span className="truncate">لوحة تحكم وتخصيص المتجر الإلكتروني</span>
          </h2>
          <p className="text-[11.5px] text-[#7C81AC] mt-0.5 leading-snug">
            إدارة المنتجات، الألوان والهوية، البنرات الترويجية، رسوم التوصيل وبوابات الدفع من مكان واحد
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto min-w-0 max-w-full">
          <button
            type="button"
            onClick={() => {
              setPickerQuery('');
              setPickerOpen(true);
            }}
            className="h-9.5 sm:h-9 px-3.5 rounded-xl pos-gradient-primary pos-purple-shadow text-white text-[12px] font-extrabold flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>إضافة منتج</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPreviewStamp(Date.now());
              setPreviewOpen(true);
            }}
            className="h-9.5 sm:h-9 px-3 rounded-xl bg-[#F4F6FF] border border-[#DDE0F5] text-[#3155F5] text-[12px] font-extrabold flex items-center gap-1.5 whitespace-nowrap hover:bg-[#E9EDFF]"
          >
            <Smartphone className="h-3.5 w-3.5 shrink-0" />
            <span>معاينة حية</span>
          </button>

          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('online_orders')}
              className="h-9.5 sm:h-9 px-3 rounded-xl bg-white border border-[#E1E4FC] text-[#211C50] text-[12px] font-bold flex items-center gap-1.5 whitespace-nowrap hover:bg-[#F8F9FF]"
            >
              <Globe className="h-3.5 w-3.5 text-[#159447] shrink-0" />
              <span>طلبات المتجر</span>
            </button>
          )}

          {onOpenShop && (
            <button
              type="button"
              onClick={onOpenShop}
              className="h-9.5 sm:h-9 px-3 rounded-xl bg-[#E9F7EE] border border-[#BDE5CC] text-[#159447] text-[12px] font-extrabold flex items-center gap-1.5 whitespace-nowrap hover:bg-[#DCF4E5]"
            >
              <Store className="h-4 w-4 shrink-0" />
              <span>فتح المتجر</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleRefreshAll()}
            className="h-9.5 sm:h-9 px-3 rounded-xl bg-white border border-[#E1E4FC] text-[#211C50] text-[12px] font-bold flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>

          <button
            type="button"
            onClick={onBackToSales}
            className="h-9.5 sm:h-9 px-3 rounded-xl bg-white border border-[#E1E4FC] text-[#633BFA] text-[12px] font-bold flex items-center gap-1 whitespace-nowrap"
          >
            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            <span>شاشة البيع</span>
          </button>
        </div>
      </div>

      {/* Professional Control Center Navigation Tabs */}
      <div className="bg-white rounded-2xl border border-[#E2E5F8] p-1.5 flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'products', label: 'المنتجات والترتيب', icon: ShoppingBag },
            { id: 'appearance', label: 'المظهر والهوية', icon: Palette },
            { id: 'banners', label: 'البنرات والعروض', icon: Megaphone },
            { id: 'operations', label: 'التوصيل والدفع والأقسام', icon: Sliders },
            { id: 'share', label: 'الرابط والتطبيق والدومين', icon: Share2 },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = panelTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPanelTab(tab.id)}
              className={`h-9.5 px-3 rounded-xl text-[12px] font-extrabold flex items-center gap-1.5 whitespace-nowrap transition-all ${
                active
                  ? 'pos-gradient-primary text-white shadow-xs'
                  : 'text-[#565A85] hover:bg-[#F4F6FF] hover:text-[#17182D]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          className={`rounded-2xl px-3.5 py-2.5 text-[12.5px] font-bold border ${
            feedback.type === 'success'
              ? 'bg-[#E9F7EE] border-[#BDE5CC] text-[#159447]'
              : 'bg-[#FFF5F5] border-[#F7C6C6] text-[#D92D20]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {panelTab !== 'products' ? (
        <ShopSettingsCustomizer
          activeTab={panelTab}
          config={storeConfig}
          categories={availableCategories}
          saving={savingConfig}
          hasUnsavedChanges={hasUnsavedConfigChanges}
          onChange={setStoreConfig}
          onSave={handleSaveStoreConfig}
          onResetDefaults={handleResetStoreConfig}
          onOpenShop={onOpenShop}
          onPreviewLive={() => {
            setPreviewStamp(Date.now());
            setPreviewOpen(true);
          }}
        />
      ) : (
        <>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="bg-white rounded-2xl border border-[#E2E5F8] p-3 pos-card-shadow">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#7C81AC]">
            <span>إجمالي معروضات المتجر</span>
            <ShoppingBag className="h-4 w-4 text-[#633BFA]" />
          </div>
          <div className="mt-1 text-[20px] font-extrabold text-[#17182D] tabular-nums">
            {stats.total}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E5F8] p-3 pos-card-shadow">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#7C81AC]">
            <span>منشور بالموقع حالياً</span>
            <CheckCircle2 className="h-4 w-4 text-[#159447]" />
          </div>
          <div className="mt-1 text-[20px] font-extrabold text-[#159447] tabular-nums">
            {stats.published}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E5F8] p-3 pos-card-shadow">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#7C81AC]">
            <span>مسودات ومخفية</span>
            <FileText className="h-4 w-4 text-[#D97706]" />
          </div>
          <div className="mt-1 text-[20px] font-extrabold text-[#D97706] tabular-nums">
            {stats.draftsOrHidden}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E5F8] p-3 pos-card-shadow">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#7C81AC]">
            <span>نفذت من المخزون</span>
            <Boxes className="h-4 w-4 text-[#D92D20]" />
          </div>
          <div className="mt-1 text-[20px] font-extrabold text-[#D92D20] tabular-nums">
            {stats.outOfStock}
          </div>
        </div>
      </div>

      {/* Filters & Bulk Controls Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px] w-full sm:w-auto">
          <Search className="h-4 w-4 text-[#8589B5] absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={tableSearch}
            onChange={(e) => setTableSearch(e.target.value)}
            placeholder="بحث في منتجات المتجر بالاسم، الباركود، رقم الصنف أو التصنيف..."
            className="w-full h-10 rounded-xl bg-white border border-[#DDE0F5] pr-9 pl-3 text-[12.5px] text-[#17182D] focus:outline-none focus:border-[#633BFA]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | ShopListingStatus)}
          className="h-10 rounded-xl bg-white border border-[#DDE0F5] px-3 text-[12.5px] font-bold text-[#17182D] focus:outline-none focus:border-[#633BFA]"
        >
          <option value="all">كل الحالات ({unifiedListings.length})</option>
          <option value="published">منشور</option>
          <option value="draft">مسودة</option>
          <option value="hidden">مخفي</option>
        </select>

        {stats.draftsOrHidden > 0 && (
          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => void handleBulkAction('publish_drafts')}
            className="h-10 px-3 rounded-xl bg-[#E9F7EE] border border-[#BDE5CC] text-[#159447] text-[12px] font-extrabold whitespace-nowrap disabled:opacity-50"
          >
            نشر المسودات
          </button>
        )}

        {stats.outOfStock > 0 && (
          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => void handleBulkAction('hide_out_of_stock')}
            className="h-10 px-3 rounded-xl bg-[#FFF5E8] border border-[#FDE1B6] text-[#B45309] text-[12px] font-extrabold whitespace-nowrap disabled:opacity-50"
          >
            إخفاء النافد ({stats.outOfStock})
          </button>
        )}

        <button
          type="button"
          disabled={bulkBusy}
          onClick={() => void handlePublishAllMissing()}
          className="h-10 px-3 rounded-xl bg-[#EEF0FF] border border-[#DCE0FA] text-[#3155F5] text-[12px] font-extrabold whitespace-nowrap disabled:opacity-50"
        >
          مزامنة الكل
        </button>
      </div>

      {/* Managed Listings Table (Desktop) + Cards (Mobile) */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-[#E2E5F8] p-8 text-center text-[13px] text-[#7C81AC]">
          جاري تحميل منتجات المتجر...
        </div>
      ) : filteredListings.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E5F8] p-8 text-center flex flex-col items-center gap-2.5">
          <ShoppingBag className="h-9 w-9 text-[#B1B5D8]" />
          <div className="text-[14px] font-extrabold text-[#17182D]">
            لا توجد منتجات مضافة في المتجر الإلكتروني حتى الآن
          </div>
          <p className="text-[12px] text-[#7C81AC] max-w-[420px]">
            اضغط على زر «إضافة منتج» لاختيار صنف من قاعدة بيانات منظومة المبيعات وإضافة وصفه وصوره ونشره على المتجر.
          </p>
          <button
            type="button"
            onClick={() => {
              setPickerQuery('');
              setPickerOpen(true);
            }}
            className="mt-1 h-9 px-4 rounded-xl pos-gradient-primary text-white text-[12px] font-bold flex items-center gap-1.5"
          >
            <Plus className="h-4 w-4" />
            <span>إضافة منتج من المنظومة</span>
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block bg-white rounded-2xl border border-[#E2E5F8] overflow-hidden pos-card-shadow">
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="bg-[#F8F9FF] border-b border-[#E2E5F8] text-[11.5px] font-extrabold text-[#565A85]">
                    <th className="py-3 px-3.5">المنتج</th>
                    <th className="py-3 px-3">الباركود</th>
                    <th className="py-3 px-3">السعر</th>
                    <th className="py-3 px-3">المخزون الحالي</th>
                    <th className="py-3 px-3">حالة النشر</th>
                    <th className="py-3 px-3">تاريخ آخر تعديل</th>
                    <th className="py-3 px-3.5 text-left">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F2FF] text-[12.5px]">
                  {filteredListings.map((item) => {
                    const thumb = item.listing.images[0] || item.posImage || '';
                    const st = LISTING_STATUS_META[item.listing.status];
                    const busy = busyListingId === item.listing.id;
                    const stockVal = item.stock;

                    return (
                      <tr key={item.listing.id} className="hover:bg-[#FAFBFF] transition-colors">
                        <td className="py-2.5 px-3.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="h-11 w-11 rounded-xl bg-[#F4F6FA] border border-[#E2E5F8] overflow-hidden flex items-center justify-center shrink-0">
                              {thumb ? (
                                <img
                                  src={thumb}
                                  alt={item.name || item.listing.productId}
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <Package className="h-5 w-5 text-[#94A3B8]" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="font-extrabold text-[#17182D] truncate max-w-[230px]">
                                {item.productExists
                                  ? item.name
                                  : `صنف غير موجود (${item.listing.productId})`}
                              </div>
                              <div className="text-[11px] text-[#7C81AC] truncate max-w-[230px]">
                                {item.effectiveCategory} ·{' '}
                                <span className="tabular-nums">
                                  {item.sku || item.listing.productId}
                                </span>
                                {item.listing.images.length > 0
                                  ? ` · ${item.listing.images.length} صور`
                                  : ''}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-2.5 px-3 font-mono text-[11.5px] font-bold text-[#334155] tabular-nums">
                          {item.barcode || '—'}
                        </td>

                        <td className="py-2.5 px-3 font-extrabold text-[#17182D] tabular-nums whitespace-nowrap">
                          <div>
                            {item.productExists ? `${formatMoney(item.price)} د.ل` : '—'}
                          </div>
                          {item.listing.compareAtPrice &&
                            item.listing.compareAtPrice > item.price && (
                              <div className="text-[10.5px] font-bold text-[#94A3B8] line-through">
                                {formatMoney(item.listing.compareAtPrice)} د.ل
                              </div>
                            )}
                        </td>

                        <td className="py-2.5 px-3 tabular-nums whitespace-nowrap">
                          <span
                            className={`font-extrabold ${
                              stockVal <= 0
                                ? 'text-[#D92D20]'
                                : stockVal <= 5
                                ? 'text-[#D97706]'
                                : 'text-[#159447]'
                            }`}
                          >
                            {stockVal} قطعة
                          </span>
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 text-[11px] font-extrabold ${st.badgeCls}`}
                            >
                              <span className={`h-1.5 w-1.5 rounded-full ${st.dotCls}`} />
                              {st.label}
                            </span>
                            {item.listing.badgeText && (
                              <span className="rounded-md bg-[#EEF2FF] px-1.5 py-0.5 text-[10px] font-bold text-[#3155F5]">
                                {item.listing.badgeText}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-2.5 px-3 text-[11.5px] text-[#565A85] tabular-nums whitespace-nowrap">
                          {new Date(item.listing.updatedAt).toLocaleString('ar-LY')}
                        </td>

                        <td className="py-2.5 px-3.5 text-left whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={!item.productExists || busy}
                              onClick={() => void handleToggleFeatured(item)}
                              title={item.listing.featured ? 'إزالة التمييز' : 'تمييز في أول القائمة'}
                              aria-label="تمييز المنتج"
                              className={`h-8 w-8 rounded-xl border flex items-center justify-center transition-colors disabled:opacity-50 ${
                                item.listing.featured
                                  ? 'bg-[#FEF3C7] border-[#FCD34D] text-[#D97706]'
                                  : 'bg-white border-[#DDE0F5] text-[#94A3B8] hover:text-[#D97706]'
                              }`}
                            >
                              <Star
                                className={`h-3.5 w-3.5 ${item.listing.featured ? 'fill-[#D97706]' : ''}`}
                              />
                            </button>

                            <button
                              type="button"
                              disabled={bulkBusy}
                              onClick={() => void handleMoveListingOrder(item.listing.id, -1)}
                              title="تقديم للأعلى"
                              aria-label="تقديم للأعلى"
                              className="h-8 w-7 rounded-xl bg-white border border-[#DDE0F5] text-[#475569] flex items-center justify-center hover:bg-[#F8F9FF] disabled:opacity-40"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>

                            <button
                              type="button"
                              disabled={bulkBusy}
                              onClick={() => void handleMoveListingOrder(item.listing.id, 1)}
                              title="تأخير للأسفل"
                              aria-label="تأخير للأسفل"
                              className="h-8 w-7 rounded-xl bg-white border border-[#DDE0F5] text-[#475569] flex items-center justify-center hover:bg-[#F8F9FF] disabled:opacity-40"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>

                            <button
                              type="button"
                              disabled={!item.productExists || busy}
                              onClick={() => openSetupForExistingListing(item)}
                              title="تعديل الوصف والصور"
                              className="h-8 px-2.5 rounded-xl bg-[#F4F6FF] border border-[#DDE0F5] text-[#3155F5] text-[11.5px] font-bold flex items-center gap-1 hover:bg-[#E8ECFF] disabled:opacity-50"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              <span>تعديل</span>
                            </button>

                            <button
                              type="button"
                              disabled={!item.productExists || busy}
                              onClick={() => void handleQuickToggleStatus(item)}
                              title={
                                item.listing.status === 'published'
                                  ? 'إخفاء من المتجر'
                                  : 'نشر في المتجر'
                              }
                              className={`h-8 px-2.5 rounded-xl border text-[11.5px] font-bold flex items-center gap-1 disabled:opacity-50 ${
                                item.listing.status === 'published'
                                  ? 'bg-[#FFF5E8] border-[#FDE1B6] text-[#B45309] hover:bg-[#FEF3C7]'
                                  : 'bg-[#E9F7EE] border-[#BDE5CC] text-[#159447] hover:bg-[#DCF4E5]'
                              }`}
                            >
                              {item.listing.status === 'published' ? (
                                <>
                                  <EyeOff className="h-3.5 w-3.5" />
                                  <span>إخفاء</span>
                                </>
                              ) : (
                                <>
                                  <Eye className="h-3.5 w-3.5" />
                                  <span>نشر</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setConfirmDeleteListing(item)}
                              title="حذف من المتجر فقط"
                              aria-label={`حذف ${item.name || item.listing.productId} من المتجر`}
                              className="h-8 w-8 rounded-xl bg-[#FFF5F5] border border-[#F7C6C6] text-[#D92D20] flex items-center justify-center hover:bg-[#FEECEC] disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Responsive Cards */}
          <div className="grid grid-cols-1 gap-2.5 md:hidden">
            {filteredListings.map((item) => {
              const thumb = item.listing.images[0] || item.posImage || '';
              const st = LISTING_STATUS_META[item.listing.status];
              const busy = busyListingId === item.listing.id;
              const stockVal = item.stock;

              return (
                <div
                  key={item.listing.id}
                  className="bg-white rounded-2xl border border-[#E2E5F8] p-3 pos-card-shadow flex flex-col gap-2.5"
                >
                  <div className="flex items-start gap-2.5">
                    <div className="h-14 w-14 rounded-xl bg-[#F4F6FA] border border-[#E2E5F8] overflow-hidden flex items-center justify-center shrink-0">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={item.name || item.listing.productId}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Package className="h-6 w-6 text-[#94A3B8]" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-extrabold text-[13.5px] text-[#17182D] truncate">
                          {item.productExists ? item.name : item.listing.productId}
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10.5px] font-extrabold shrink-0 ${st.badgeCls}`}
                        >
                          {st.label}
                        </span>
                      </div>

                      <div className="text-[11px] text-[#7C81AC] tabular-nums mt-0.5">
                        باركود: {item.barcode || '—'} · المخزون:{' '}
                        <span
                          className={
                            stockVal <= 0 ? 'text-[#D92D20] font-bold' : 'text-[#159447] font-bold'
                          }
                        >
                          {stockVal}
                        </span>
                      </div>

                      <div className="mt-1 flex items-center justify-between text-[11.5px]">
                        <span className="font-extrabold text-[#17182D] tabular-nums">
                          {item.productExists ? `${formatMoney(item.price)} د.ل` : '—'}
                        </span>
                        <span className="text-[10.5px] text-[#7C81AC] tabular-nums">
                          {new Date(item.listing.updatedAt).toLocaleString('ar-LY')}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#F1F2FF]">
                    <button
                      type="button"
                      disabled={!item.productExists || busy}
                      onClick={() => void handleToggleFeatured(item)}
                      title={item.listing.featured ? 'إزالة التمييز' : 'تمييز في أول القائمة'}
                      aria-label="تمييز المنتج"
                      className={`h-8 w-8 rounded-xl border flex items-center justify-center transition-colors disabled:opacity-50 ${
                        item.listing.featured
                          ? 'bg-[#FEF3C7] border-[#FCD34D] text-[#D97706]'
                          : 'bg-white border-[#DDE0F5] text-[#94A3B8]'
                      }`}
                    >
                      <Star
                        className={`h-3.5 w-3.5 ${item.listing.featured ? 'fill-[#D97706]' : ''}`}
                      />
                    </button>
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => void handleMoveListingOrder(item.listing.id, -1)}
                      aria-label="تقديم للأعلى"
                      className="h-8 w-8 rounded-xl bg-white border border-[#DDE0F5] text-[#475569] flex items-center justify-center disabled:opacity-40"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => void handleMoveListingOrder(item.listing.id, 1)}
                      aria-label="تأخير للأسفل"
                      className="h-8 w-8 rounded-xl bg-white border border-[#DDE0F5] text-[#475569] flex items-center justify-center disabled:opacity-40"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={!item.productExists || busy}
                      onClick={() => openSetupForExistingListing(item)}
                      className="flex-1 min-w-[78px] h-8 rounded-xl bg-[#F4F6FF] border border-[#DDE0F5] text-[#3155F5] text-[11.5px] font-bold flex items-center justify-center gap-1"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>تعديل</span>
                    </button>
                    <button
                      type="button"
                      disabled={!item.productExists || busy}
                      onClick={() => void handleQuickToggleStatus(item)}
                      className="flex-1 min-w-[78px] h-8 rounded-xl bg-[#F8F9FF] border border-[#DDE0F5] text-[#211C50] text-[11.5px] font-bold flex items-center justify-center gap-1"
                    >
                      {item.listing.status === 'published' ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          <span>إخفاء</span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          <span>نشر</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmDeleteListing(item)}
                      aria-label="حذف من المتجر"
                      className="h-8 w-9 rounded-xl bg-[#FFF5F5] border border-[#F7C6C6] text-[#D92D20] flex items-center justify-center"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
        </>
      )}

      {/* ========================================================================
       * Modal 1: Search & Pick POS Product ("إضافة منتج من المنظومة")
       * ======================================================================== */}
      {pickerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#17182D]/55 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setPickerOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[680px] max-h-[88dvh] flex flex-col rounded-t-[26px] sm:rounded-[26px] bg-white border border-[#E2E5F8] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#E2E5F8] flex items-center justify-between gap-2">
              <div>
                <h3 className="text-[15.5px] font-extrabold text-[#17182D] flex items-center gap-2">
                  <Search className="h-4.5 w-4.5 text-[#633BFA]" />
                  <span>اختيار صنف من أصناف منظومة المبيعات</span>
                </h3>
                <p className="text-[11.5px] text-[#7C81AC] mt-0.5">
                  ابحث باسم الصنف أو رقم الباركود أو رقم الصنف (SKU) لاختياره وإعداد صفحته بالمتجر
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                aria-label="إغلاق"
                className="h-8 w-8 rounded-full bg-[#F1F5F9] flex items-center justify-center text-[#334155]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 border-b border-[#F1F2FF] bg-[#F8F9FF]">
              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search className="h-4 w-4 text-[#8589B5] absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    autoFocus
                    value={pickerQuery}
                    onChange={(e) => setPickerQuery(e.target.value)}
                    placeholder="اكتب اسم الصنف أو الباركود أو رقم الصنف..."
                    className="w-full h-10 rounded-xl bg-white border border-[#DDE0F5] pr-9 pl-3 text-[13px] text-[#17182D] focus:outline-none focus:border-[#633BFA]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  className="h-10 px-3 rounded-xl bg-white border border-[#DDE0F5] text-[#633BFA] text-[12px] font-bold flex items-center gap-1.5 shrink-0 hover:bg-[#F4F6FF]"
                >
                  <Camera className="h-4 w-4" />
                  <span className="hidden sm:inline">مسح باركود</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 flex flex-col gap-2 pos-scroll">
              {pickerLoading && pickerResults.length === 0 ? (
                <div className="py-10 text-center text-[13px] text-[#7C81AC]">
                  جاري البحث في أصناف المنظومة...
                </div>
              ) : pickerResults.length === 0 ? (
                <div className="py-10 text-center text-[13px] text-[#7C81AC]">
                  لا توجد أصناف مطابقة في قاعدة بيانات المنظومة
                </div>
              ) : (
                pickerResults.map((prod) => {
                  const existingMeta = prod.listingStatus
                    ? LISTING_STATUS_META[prod.listingStatus]
                    : null;

                  return (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => openSetupForPosProduct(prod)}
                      className="w-full text-right rounded-2xl border border-[#E2E5F8] hover:border-[#633BFA] bg-white hover:bg-[#FAF9FF] p-3 flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="h-11 w-11 rounded-xl bg-[#F4F6FA] border border-[#E2E5F8] overflow-hidden flex items-center justify-center shrink-0">
                          {prod.image ? (
                            <img
                              src={prod.image}
                              alt={prod.name}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <Package className="h-5 w-5 text-[#94A3B8]" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[13.5px] font-extrabold text-[#17182D] truncate">
                              {prod.name}
                            </span>
                            {existingMeta && (
                              <span
                                className={`text-[10.5px] font-bold px-2 py-0.5 rounded-lg border ${existingMeta.badgeCls}`}
                              >
                                مضاف ({existingMeta.label})
                              </span>
                            )}
                          </div>
                          <div className="text-[11.5px] text-[#565A85] flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5 tabular-nums">
                            <span className="flex items-center gap-1">
                              <Barcode className="h-3.5 w-3.5 text-[#8589B5]" />
                              {prod.barcode || 'بدون باركود'}
                            </span>
                            <span>رقم الصنف: {prod.sku || prod.id}</span>
                            <span>{prod.category}</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-left shrink-0">
                        <div className="text-[14px] font-extrabold text-[#17182D] tabular-nums">
                          {formatMoney(prod.price)} د.ل
                        </div>
                        <div
                          className={`text-[11.5px] font-bold tabular-nums ${
                            prod.stock <= 0 ? 'text-[#D92D20]' : 'text-[#159447]'
                          }`}
                        >
                          المتاح: {prod.stock} قطعة
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
       * Modal 2: Product Listing Setup Form ("إعداد صفحة المنتج في المتجر")
       * ======================================================================== */}
      {setupProduct && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#17182D]/55 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => !savingListing && setSetupProduct(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[640px] max-h-[92dvh] flex flex-col rounded-t-[26px] sm:rounded-[26px] bg-white border border-[#E2E5F8] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#E2E5F8] flex items-center justify-between gap-2">
              <div>
                <h3 className="text-[15.5px] font-extrabold text-[#17182D]">
                  {setupListingId ? 'تعديل صفحة المنتج في المتجر' : 'إعداد صفحة المنتج في المتجر'}
                </h3>
                <p className="text-[11.5px] text-[#7C81AC] mt-0.5">
                  مربوط مباشرة بمعرف الصنف <span className="font-mono font-bold">{setupProduct.id}</span>
                </p>
              </div>
              <button
                type="button"
                disabled={savingListing}
                onClick={() => setSetupProduct(null)}
                aria-label="إغلاق"
                className="h-8 w-8 rounded-full bg-[#F1F5F9] flex items-center justify-center text-[#334155]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 flex flex-col gap-4 pos-scroll">
              {setupError && (
                <div className="rounded-xl bg-[#FFF5F5] border border-[#F7C6C6] px-3 py-2 text-[12px] font-bold text-[#D92D20]">
                  {setupError}
                </div>
              )}

              {/* Read-Only Linked POS Product Card */}
              <div className="rounded-2xl bg-[#F8F9FF] border border-[#DDE0F5] p-3.5 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] font-extrabold text-[#633BFA]">
                    بيانات الصنف الأصلية من منظومة المبيعات (تلقائي)
                  </span>
                  <span className="text-[11px] font-bold text-[#159447]">
                    مخزون موحد · بدون تكرار
                  </span>
                </div>

                <div className="text-[14.5px] font-extrabold text-[#17182D]">
                  {setupProduct.name}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11.5px] pt-1">
                  <div className="rounded-xl bg-white border border-[#E2E5F8] px-2.5 py-1.5">
                    <div className="text-[10px] text-[#7C81AC]">الباركود</div>
                    <div className="font-bold font-mono text-[#17182D] tabular-nums truncate">
                      {setupProduct.barcode || '—'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white border border-[#E2E5F8] px-2.5 py-1.5">
                    <div className="text-[10px] text-[#7C81AC]">رقم الصنف (SKU)</div>
                    <div className="font-bold text-[#17182D] tabular-nums truncate">
                      {setupProduct.sku || setupProduct.id}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white border border-[#E2E5F8] px-2.5 py-1.5">
                    <div className="text-[10px] text-[#7C81AC]">السعر الفعلي</div>
                    <div className="font-extrabold text-[#159447] tabular-nums">
                      {formatMoney(setupProduct.price)} د.ل
                    </div>
                  </div>
                  <div className="rounded-xl bg-white border border-[#E2E5F8] px-2.5 py-1.5">
                    <div className="text-[10px] text-[#7C81AC]">المخزون المتاح</div>
                    <div
                      className={`font-extrabold tabular-nums ${
                        setupProduct.stock <= 0 ? 'text-[#D92D20]' : 'text-[#17182D]'
                      }`}
                    >
                      {setupProduct.stock} قطعة
                    </div>
                  </div>
                </div>
              </div>

              {/* Category + Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-bold text-[#211C50] mb-1">
                    التصنيف في المتجر
                  </label>
                  <input
                    type="text"
                    list="shop-listing-categories"
                    value={setupCategory}
                    onChange={(e) => setSetupCategory(e.target.value)}
                    placeholder={setupProduct.category}
                    className="w-full h-10 rounded-xl border border-[#DDE0F5] bg-white px-3 text-[13px] font-semibold text-[#17182D] focus:outline-none focus:border-[#633BFA]"
                  />
                  <datalist id="shop-listing-categories">
                    {availableCategories.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-[12px] font-bold text-[#211C50] mb-1">
                    حالة النشر الحالية
                  </label>
                  <select
                    value={setupStatus}
                    onChange={(e) => setSetupStatus(e.target.value as ShopListingStatus)}
                    className="w-full h-10 rounded-xl border border-[#DDE0F5] bg-white px-3 text-[13px] font-bold text-[#17182D] focus:outline-none focus:border-[#633BFA]"
                  >
                    <option value="published">منشور في المتجر</option>
                    <option value="draft">مسودة (قيد الإعداد)</option>
                    <option value="hidden">مخفي (ملغى النشر)</option>
                  </select>
                </div>
              </div>

              {/* Merchandising Controls: Compare-At Price, Custom Badge & Featured */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-2xl border border-[#E2E5F8] bg-[#FAFBFD] p-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#211C50] mb-1">
                    السعر قبل الخصم (اختياري)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={setupCompareAtPrice}
                    onChange={(e) => setSetupCompareAtPrice(e.target.value)}
                    placeholder="أكبر من السعر الحالي"
                    className="w-full h-9 rounded-xl border border-[#DDE0F5] bg-white px-2.5 text-[12.5px] font-bold tabular-nums focus:outline-none focus:border-[#633BFA]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#211C50] mb-1">
                    شارة ترويجية (مثال: الأكثر مبيعاً)
                  </label>
                  <input
                    type="text"
                    value={setupBadgeText}
                    onChange={(e) => setSetupBadgeText(e.target.value)}
                    placeholder="جديد / الأكثر مبيعاً..."
                    className="w-full h-9 rounded-xl border border-[#DDE0F5] bg-white px-2.5 text-[12.5px] font-semibold focus:outline-none focus:border-[#633BFA]"
                  />
                </div>

                <div className="flex items-end">
                  <label className="w-full h-9 rounded-xl border border-[#DDE0F5] bg-white px-3 flex items-center justify-between cursor-pointer text-[12px] font-extrabold text-[#17182D]">
                    <span className="flex items-center gap-1.5">
                      <Star
                        className={`h-3.5 w-3.5 ${
                          setupFeatured ? 'text-[#D97706] fill-[#D97706]' : 'text-[#94A3B8]'
                        }`}
                      />
                      منتج مميز
                    </span>
                    <input
                      type="checkbox"
                      checked={setupFeatured}
                      onChange={(e) => setSetupFeatured(e.target.checked)}
                      className="h-4 w-4 accent-[#D97706]"
                    />
                  </label>
                </div>
              </div>

              {/* Independent Marketing Description */}
              <div>
                <label className="block text-[12px] font-bold text-[#211C50] mb-1">
                  الوصف التسويقي للمنتج في المتجر (مستقل عن اسم الصنف)
                </label>
                <textarea
                  rows={3}
                  value={setupDescription}
                  onChange={(e) => setSetupDescription(e.target.value)}
                  placeholder="اكتب مميزات المنتج، المواصفات التقنية، الضمان، وما يظهر للزبون داخل صفحة المنتج..."
                  className="w-full rounded-xl border border-[#DDE0F5] bg-white p-3 text-[13px] text-[#17182D] leading-relaxed focus:outline-none focus:border-[#633BFA]"
                />
              </div>

              {/* Multi-Image Upload + Ordering */}
              <div className="flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-[12px] font-bold text-[#211C50] flex items-center gap-1.5">
                    <ImagePlus className="h-4 w-4 text-[#633BFA]" />
                    <span>صور المنتج ({setupImages.length}/10) — تُحفظ في Supabase Storage</span>
                  </label>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    multiple
                    onChange={(e) => void handleUploadImageFiles(e.target.files)}
                    className="hidden"
                  />

                  <button
                    type="button"
                    disabled={uploadingImages || setupImages.length >= 10}
                    onClick={() => fileInputRef.current?.click()}
                    className="h-9 px-3 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] text-[#3155F5] text-[12px] font-extrabold flex items-center gap-1.5 hover:bg-[#E0E7FF] disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>{uploadingImages ? 'جاري رفع الصور...' : 'رفع صور من الجهاز'}</span>
                  </button>
                </div>

                {/* Optional direct URL input */}
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    dir="ltr"
                    value={manualImageUrl}
                    onChange={(e) => setManualImageUrl(e.target.value)}
                    placeholder="https://... (أو أضف رابط صورة مباشر)"
                    className="flex-1 h-9 rounded-xl border border-[#DDE0F5] bg-[#F8F9FF] px-3 text-[12px] text-left focus:outline-none focus:border-[#633BFA]"
                  />
                  <button
                    type="button"
                    onClick={handleAddManualImageUrl}
                    className="h-9 px-3 rounded-xl bg-white border border-[#DDE0F5] text-[#211C50] text-[12px] font-bold shrink-0"
                  >
                    إضافة رابط
                  </button>
                </div>

                {setupImages.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-5 text-center text-[12px] text-[#64748B]">
                    لم يتم رفع صور لهذا المنتج بعد. يمكنك رفع صورة واحدة أو عدة صور وترتيب الصورة الرئيسية.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {setupImages.map((imgUrl, idx) => (
                      <div
                        key={`${imgUrl}-${idx}`}
                        className={`rounded-2xl border p-2 flex flex-col gap-1.5 ${
                          idx === 0
                            ? 'border-[#159447] bg-[#F0FDF4]'
                            : 'border-[#E2E5F8] bg-white'
                        }`}
                      >
                        <div className="relative h-24 rounded-xl bg-white overflow-hidden border border-[#ECEEFF] flex items-center justify-center">
                          <img
                            src={imgUrl}
                            alt={`صورة ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-contain"
                          />
                          {idx === 0 && (
                            <span className="absolute top-1.5 right-1.5 rounded-md bg-[#159447] px-1.5 py-0.5 text-[10px] font-extrabold text-white flex items-center gap-0.5">
                              <Star className="h-2.5 w-2.5 fill-white" />
                              رئيسية
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveSetupImage(idx, -1)}
                              aria-label="تقديم الصورة"
                              className="h-7 w-7 rounded-lg bg-[#F1F5F9] text-[#334155] flex items-center justify-center disabled:opacity-35"
                            >
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === setupImages.length - 1}
                              onClick={() => moveSetupImage(idx, 1)}
                              aria-label="تأخير الصورة"
                              className="h-7 w-7 rounded-lg bg-[#F1F5F9] text-[#334155] flex items-center justify-center disabled:opacity-35"
                            >
                              <ArrowLeft className="h-3.5 w-3.5" />
                            </button>
                            {idx > 0 && (
                              <button
                                type="button"
                                onClick={() => setPrimaryImage(idx)}
                                title="تعيين كصورة رئيسية"
                                className="h-7 px-1.5 rounded-lg bg-[#E9F7EE] text-[#159447] text-[10px] font-bold"
                              >
                                رئيسية
                              </button>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => removeSetupImage(idx)}
                            aria-label="حذف الصورة"
                            className="h-7 w-7 rounded-lg bg-[#FFF5F5] text-[#D92D20] flex items-center justify-center"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Footer Action Buttons: Save Draft / Publish / Unpublish */}
            <div className="px-5 py-3.5 border-t border-[#E2E5F8] bg-[#F8F9FF] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={savingListing || uploadingImages}
                  onClick={() => void handleSaveListing('published')}
                  className="h-10 px-4 rounded-xl bg-[#159447] hover:bg-[#12803C] text-white text-[12.5px] font-extrabold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{savingListing ? 'جاري الحفظ...' : 'نشر'}</span>
                </button>

                <button
                  type="button"
                  disabled={savingListing || uploadingImages}
                  onClick={() => void handleSaveListing('draft')}
                  className="h-10 px-3.5 rounded-xl bg-white border border-[#FDE1B6] text-[#B45309] text-[12.5px] font-bold hover:bg-[#FFF5E8] disabled:opacity-50"
                >
                  حفظ كمسودة
                </button>

                <button
                  type="button"
                  disabled={savingListing || uploadingImages}
                  onClick={() => void handleSaveListing('hidden')}
                  className="h-10 px-3.5 rounded-xl bg-white border border-[#CBD5E1] text-[#475569] text-[12.5px] font-bold hover:bg-[#F1F5F9] disabled:opacity-50"
                >
                  إلغاء النشر
                </button>
              </div>

              <button
                type="button"
                disabled={savingListing}
                onClick={() => setSetupProduct(null)}
                className="h-10 px-3 rounded-xl text-[#64748B] text-[12px] font-bold hover:text-[#17182D]"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
       * Modal 3: Delete Listing Confirmation (Storefront only, keeps POS intact)
       * ======================================================================== */}
      {confirmDeleteListing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#17182D]/55 backdrop-blur-xs p-4"
          onClick={() => setConfirmDeleteListing(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[420px] rounded-2xl bg-white border border-[#E2E5F8] p-5 shadow-2xl flex flex-col gap-3"
          >
            <h4 className="text-[15px] font-extrabold text-[#17182D]">
              حذف المنتج من المتجر الإلكتروني؟
            </h4>
            <p className="text-[12.5px] text-[#475569] leading-relaxed">
              سيتم حذف عرض «
              <span className="font-bold text-[#17182D]">
                {confirmDeleteListing.name || confirmDeleteListing.listing.productId}
              </span>
              » من المتجر الإلكتروني فقط. سيبقى الصنف الأصلي ومخزونه ومبيعاته محفوظة بالكامل داخل منظومة نقاط البيع.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteListing(null)}
                className="h-9 px-3.5 rounded-xl bg-[#F1F5F9] text-[#334155] text-[12px] font-bold"
              >
                تراجع
              </button>
              <button
                type="button"
                disabled={busyListingId === confirmDeleteListing.listing.id}
                onClick={() => void handleConfirmDeleteListing()}
                className="h-9 px-4 rounded-xl bg-[#D92D20] text-white text-[12px] font-extrabold disabled:opacity-50"
              >
                {busyListingId === confirmDeleteListing.listing.id
                  ? 'جاري الحذف...'
                  : 'حذف من المتجر'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Barcode Camera Scanner for Picker Modal */}
      {scannerOpen && (
        <CameraBarcodeModal
          title="البحث بالباركود في أصناف المنظومة"
          subtitle="وجّه الكاميرا نحو باركود الصنف لاختياره وإضافته للمتجر"
          onDetected={(code) => {
            setScannerOpen(false);
            setPickerQuery(code.trim());
          }}
          onClose={() => setScannerOpen(false)}
        />
      )}

      {/* Live Mobile Storefront Preview Modal */}
      {previewOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#17182D]/65 backdrop-blur-xs p-3 sm:p-5"
          onClick={() => setPreviewOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] h-[88dvh] rounded-[32px] bg-[#101820] p-2.5 shadow-2xl border-4 border-[#273142] flex flex-col overflow-hidden"
          >
            <div className="px-3 py-2 flex items-center justify-between text-white">
              <div className="flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-[#D6B66D]" />
                <span className="text-[12.5px] font-extrabold">معاينة حية للمتجر (شاشة الزبون)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreviewStamp(Date.now())}
                  className="h-7 px-2 rounded-lg bg-white/15 text-[11px] font-bold hover:bg-white/25"
                >
                  تحديث
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  aria-label="إغلاق المعاينة"
                  className="h-7 w-7 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <iframe
              key={previewStamp}
              title="معاينة المتجر الإلكتروني"
              src={`/shop?preview=${previewStamp}`}
              className="flex-1 w-full rounded-[22px] bg-white border-0"
            />
          </div>
        </div>
      )}
    </div>
  );
};
