import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  Check,
  CheckCircle2,
  CreditCard,
  Heart,
  Home,
  LogIn,
  MapPin,
  Minus,
  PackageCheck,
  Phone,
  Plus,
  ScanBarcode,
  Search,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  User,
  Wallet,
  X,
} from 'lucide-react';
import shopManifestHeroImg from '../assets/images/shop_manifest_hero_1797500138206.jpg';
import shopEditorialAudioImg from '../assets/images/shop_editorial_audio_1797500136215.jpg';
import shopEditorialWearablesImg from '../assets/images/shop_editorial_wearables_1797500137244.jpg';
import { formatMoney } from '../hooks/usePosStore';
import type {
  MyPayGatewayAlias,
  ShopCustomerProfile,
  ShopOrder,
  ShopOrderPaymentMethod,
  ShopProductDTO,
  ShopStoreMeta,
  WalletTransaction,
} from '../types/pos';
import { CameraBarcodeModal } from './CameraBarcodeModal';
import {
  ShopAuthModal,
  ShopGatewayOption,
  ShopOrdersModal,
  ShopProductModal,
  ShopWalletModal,
} from './ShopAuthWalletModals';

interface CartEntry {
  product: ShopProductDTO;
  quantity: number;
}

type CatalogSortMode = 'featured' | 'price_asc' | 'price_desc' | 'in_stock';

const LIBYAN_CITIES = [
  'طرابلس',
  'بنغازي',
  'مصراتة',
  'الزاوية',
  'زليتن',
  'الخمس',
  'سبها',
  'البيضاء',
  'درنة',
  'صبراتة',
  'غريان',
];

const DEFAULT_GATEWAYS: ShopGatewayOption[] = [
  { alias: 'moamalat', label: 'بطاقة معاملات / مصرفية (Moamalat)' },
  { alias: 'sadad', label: 'سداد (Sadad)' },
  { alias: 'edfali', label: 'إدفع لي (Edfali)' },
  { alias: 'mobicash', label: 'موبي كاش (MobiCash)' },
  { alias: 'masrafi-pay', label: 'مصرفي باي (Masrafi Pay)' },
  { alias: 'yasr-pay', label: 'يسر باي (Yusr Pay)' },
  { alias: 'sahary-pay', label: 'صحاري باي (Sahary Pay)' },
];

const WISHLIST_STORAGE_KEY = 'alamira_shop_wishlist_v1';
const CART_STORAGE_KEY = 'alamira_shop_cart_v1';

function resolveShopUnitPrice(product: ShopProductDTO, qty: number): number {
  if (!product.priceTiers || product.priceTiers.length === 0) return product.price;
  const sorted = [...product.priceTiers].sort((a, b) => b.minQty - a.minQty);
  const matched = sorted.find((t) => qty >= t.minQty);
  return matched ? matched.price : product.price;
}

export const ShopStorefront: React.FC = () => {
  const [storeMeta, setStoreMeta] = useState<ShopStoreMeta>({
    storeName: 'الأميرة للهاتف النقال',
    storeSubtitle: 'أحدث الهواتف والإكسسوارات الأصلية',
    storePhone: '091-0000000',
    storeAddress: 'ليبيا',
    taxEnabled: false,
    taxRate: 0.15,
  });
  const [products, setProducts] = useState<ShopProductDTO[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [gateways, setGateways] = useState<ShopGatewayOption[]>(DEFAULT_GATEWAYS);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [brokenImgIds, setBrokenImgIds] = useState<Record<string, boolean>>({});

  // Customer session (HttpOnly server cookie + in-memory React state — never stored in Web Storage)
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const sessionTokenRef = useRef<string | null>(null);
  sessionTokenRef.current = sessionToken;
  const [customer, setCustomer] = useState<ShopCustomerProfile | null>(null);
  const [walletTransactions, setWalletTransactions] = useState<WalletTransaction[]>([]);
  const [orders, setOrders] = useState<ShopOrder[]>([]);

  // Filtering & Sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('الكل');
  const [sortMode, setSortMode] = useState<CatalogSortMode>('featured');
  const [wishlistOnly, setWishlistOnly] = useState(false);
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  // Cart & Checkout
  const [cart, setCart] = useState<{ productId: string; quantity: number }[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as { productId: string; quantity: number }[]) : [];
    } catch {
      return [];
    }
  });
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutCity, setCheckoutCity] = useState('طرابلس');
  const [shippingAddress, setShippingAddress] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<ShopOrderPaymentMethod>('wallet');
  const [selectedGateway, setSelectedGateway] = useState<MyPayGatewayAlias>('moamalat');
  const [placingOrder, setPlacingOrder] = useState(false);

  // Modals & Notifications
  const [authModalOpen, setAuthModalOpen] = useState<'login' | 'register' | null>(null);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [ordersModalOpen, setOrdersModalOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<ShopProductDTO | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(
    null
  );

  const catalogGridRef = useRef<HTMLElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const showBanner = useCallback(
    (text: string, type: 'success' | 'error' | 'info' = 'info') => {
      setBannerMsg({ text, type });
      window.setTimeout(() => {
        setBannerMsg((prev) => (prev?.text === text ? null : prev));
      }, 4500);
    },
    []
  );

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
    } catch {
      // Ignore
    }
  }, [wishlistIds]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore
    }
  }, [cart]);

  const loadCatalogAndConfig = useCallback(async () => {
    try {
      const [catRes, cfgRes] = await Promise.all([
        fetch('/api/shop/catalog'),
        fetch('/api/shop/config'),
      ]);
      if (catRes.ok) {
        const data = (await catRes.json()) as {
          store?: ShopStoreMeta;
          products?: ShopProductDTO[];
          categories?: string[];
        };
        if (data.store) setStoreMeta(data.store);
        if (Array.isArray(data.products)) setProducts(data.products);
        if (Array.isArray(data.categories)) setCategories(data.categories);
      }
      if (cfgRes.ok) {
        const cfg = (await cfgRes.json()) as { gateways?: ShopGatewayOption[] };
        if (Array.isArray(cfg.gateways) && cfg.gateways.length > 0) {
          setGateways(cfg.gateways);
        }
      }
    } catch {
      // Offline graceful state
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  const loadAuthenticatedProfile = useCallback(async (tokenOverride?: string | null) => {
    try {
      const headers: Record<string, string> = {};
      const activeTok = tokenOverride ?? sessionTokenRef.current;
      if (activeTok) headers.Authorization = `Bearer ${activeTok}`;
      const res = await fetch('/api/shop/auth/me', {
        credentials: 'include',
        headers,
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        ok?: boolean;
        customer?: ShopCustomerProfile;
        walletTransactions?: WalletTransaction[];
        orders?: ShopOrder[];
      };
      if (data.ok && data.customer) {
        setCustomer(data.customer);
        setCheckoutCity((prev) => prev || data.customer!.city || 'طرابلس');
        setWalletTransactions(data.walletTransactions ?? []);
        setOrders(data.orders ?? []);
        return data.customer;
      }
    } catch {
      // Unauthenticated
    }
    return null;
  }, []);

  // Refresh live catalog & stock when returning to the storefront tab
  useEffect(() => {
    const handleFocusRefresh = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void loadCatalogAndConfig();
    };
    window.addEventListener('focus', handleFocusRefresh);
    document.addEventListener('visibilitychange', handleFocusRefresh);
    return () => {
      window.removeEventListener('focus', handleFocusRefresh);
      document.removeEventListener('visibilitychange', handleFocusRefresh);
    };
  }, [loadCatalogAndConfig]);

  // Initial load + handle MyPay redirect return (?payment=success|cancel&kind=topup|order&custom=...)
  useEffect(() => {
    let active = true;
    const init = async () => {
      await Promise.all([loadCatalogAndConfig(), loadAuthenticatedProfile()]);
      if (!active || typeof window === 'undefined') return;

      const params = new URLSearchParams(window.location.search);
      const paymentFlag = params.get('payment');
      const kind = params.get('kind');
      const custom = params.get('custom');
      const token = params.get('token');

      if (!paymentFlag) return;

      window.history.replaceState({}, '', '/shop');

      if (paymentFlag === 'cancel') {
        showBanner('تم إلغاء عملية الدفع الإلكتروني عبر MyPay.', 'info');
        return;
      }

      if (paymentFlag === 'success' && (custom || token)) {
        const endpoint =
          kind === 'order' ? '/api/shop/orders/reconcile' : '/api/shop/wallet/reconcile';
        try {
          const reconcileHeaders: Record<string, string> = {
            'Content-Type': 'application/json',
            'X-Requested-With': 'AlamiraShop',
          };
          if (sessionTokenRef.current) {
            reconcileHeaders.Authorization = `Bearer ${sessionTokenRef.current}`;
          }
          const res = await fetch(endpoint, {
            method: 'POST',
            credentials: 'include',
            headers: reconcileHeaders,
            body: JSON.stringify({ custom, token }),
          });
          const result = (await res.json()) as { ok?: boolean; status?: string };
          if (res.ok && result.ok && result.status === 'success') {
            await Promise.all([loadCatalogAndConfig(), loadAuthenticatedProfile()]);
            if (kind === 'order') {
              setCart([]);
              setOrdersModalOpen(true);
              showBanner('تم تأكيد الدفع الإلكتروني واعتماد طلبك بنجاح!', 'success');
            } else {
              setWalletModalOpen(true);
              showBanner('تم شحن رصيد محفظتك بنجاح عبر MyPay!', 'success');
            }
          } else {
            showBanner('بانتظار تأكيد الدفع النهائي من بوابة MyPay.', 'info');
          }
        } catch {
          showBanner('حدث خطأ أثناء التحقق من عملية الدفع، يمكنك التحقق من قائمة طلباتك.', 'error');
        }
      }
    };

    void init();
    return () => {
      active = false;
    };
  }, [loadCatalogAndConfig, loadAuthenticatedProfile, showBanner]);

  const resolvedCart: CartEntry[] = useMemo(() => {
    const map = new Map(products.map((p) => [p.id, p]));
    return cart
      .map((entry) => {
        const prod = map.get(entry.productId);
        if (!prod || prod.stock <= 0) return null;
        return {
          product: prod,
          quantity: Math.min(entry.quantity, prod.stock),
        };
      })
      .filter((x): x is CartEntry => Boolean(x));
  }, [cart, products]);

  const cartQtyById = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of resolvedCart) map.set(item.product.id, item.quantity);
    return map;
  }, [resolvedCart]);

  const cartCount = useMemo(
    () => resolvedCart.reduce((sum, item) => sum + item.quantity, 0),
    [resolvedCart]
  );

  const cartTotals = useMemo(() => {
    const subtotal = resolvedCart.reduce((sum, item) => {
      const unit = resolveShopUnitPrice(item.product, item.quantity);
      return sum + unit * item.quantity;
    }, 0);
    const taxAmount = storeMeta.taxEnabled ? subtotal * storeMeta.taxRate : 0;
    const grandTotal = subtotal + taxAmount;
    return {
      subtotal: Number(subtotal.toFixed(2)),
      taxAmount: Number(taxAmount.toFixed(2)),
      grandTotal: Number(grandTotal.toFixed(2)),
    };
  }, [resolvedCart, storeMeta.taxEnabled, storeMeta.taxRate]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (wishlistOnly && !wishlistIds.includes(p.id)) return false;
      if (selectedCategory !== 'الكل' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.description ?? '').toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        (p.company ?? '').toLowerCase().includes(q)
      );
    });

    if (sortMode === 'price_asc') {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortMode === 'price_desc') {
      return [...list].sort((a, b) => b.price - a.price);
    }
    if (sortMode === 'in_stock') {
      return [...list].sort((a, b) => b.stock - a.stock);
    }
    return list;
  }, [products, wishlistOnly, wishlistIds, selectedCategory, searchQuery, sortMode]);

  const toggleWishlist = (productId: string) => {
    setWishlistIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const addToCart = (product: ShopProductDTO, qtyToAdd = 1) => {
    if (product.stock <= 0) {
      showBanner('عذراً، هذا المنتج غير متوفر بالمخزون حالياً.', 'error');
      return;
    }
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        const nextQty = Math.min(product.stock, existing.quantity + qtyToAdd);
        return prev.map((i) => (i.productId === product.id ? { ...i, quantity: nextQty } : i));
      }
      return [...prev, { productId: product.id, quantity: Math.min(product.stock, qtyToAdd) }];
    });
    setJustAddedId(product.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr));
    }, 1200);
    showBanner(`تمت إضافة "${product.name}" إلى سلة التسوق`, 'success');
  };

  const updateCartQty = (productId: string, delta: number, maxStock: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          const next = Math.min(maxStock, item.quantity + delta);
          return next > 0 ? { ...item, quantity: next } : null;
        })
        .filter((x): x is { productId: string; quantity: number } => Boolean(x))
    );
  };

  const handleBarcodeDetected = (code: string) => {
    setScannerOpen(false);
    const cleaned = code.trim().toLowerCase();
    const matched = products.find(
      (p) => p.barcode.toLowerCase() === cleaned || p.sku.toLowerCase() === cleaned
    );
    if (matched) {
      setQuickViewProduct(matched);
      showBanner(`تم العثور على "${matched.name}"`, 'success');
    } else {
      setSearchQuery(code.trim());
      catalogGridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      showBanner(`لا يوجد منتج مطابق للباركود: ${code}`, 'info');
    }
  };

  const handleLogoutCustomer = async () => {
    try {
      await fetch('/api/shop/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Requested-With': 'AlamiraShop' },
      });
    } catch {
      // Ignore
    }
    setCustomer(null);
    setSessionToken(null);
    setWalletTransactions([]);
    setOrders([]);
    setWalletModalOpen(false);
    showBanner('تم تسجيل الخروج من المتجر بنجاح', 'info');
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resolvedCart.length === 0) return;

    if (!customer) {
      setAuthModalOpen('login');
      showBanner('يرجى تسجيل الدخول برقم هاتفك أولاً لإتمام الطلب', 'info');
      return;
    }

    if (!shippingAddress.trim()) {
      showBanner('يرجى إدخال عنوان التوصيل بالتفصيل', 'error');
      return;
    }

    if (paymentMethod === 'wallet' && customer.walletBalance < cartTotals.grandTotal) {
      showBanner('رصيد المحفظة غير كافٍ — يمكنك شحن المحفظة عبر MyPay أو اختيار طريقة دفع أخرى', 'error');
      setWalletModalOpen(true);
      return;
    }

    setPlacingOrder(true);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'AlamiraShop',
      };
      if (sessionToken) headers.Authorization = `Bearer ${sessionToken}`;

      const res = await fetch('/api/shop/orders', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          items: resolvedCart.map((c) => ({
            productId: c.product.id,
            quantity: c.quantity,
          })),
          paymentMethod,
          gateway: paymentMethod === 'mypay' ? selectedGateway : undefined,
          city: checkoutCity,
          shippingAddress: shippingAddress.trim(),
          notes: orderNotes.trim() || undefined,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        paymentUrl?: string;
        order?: ShopOrder;
        customer?: ShopCustomerProfile;
        walletTransactions?: WalletTransaction[];
      };

      if (!res.ok || !data.ok) {
        showBanner(data.message || 'تعذر تنفيذ الطلب، يرجى التحقق من البيانات.', 'error');
        return;
      }

      if (data.paymentUrl) {
        window.location.assign(data.paymentUrl);
        return;
      }

      if (data.order) {
        setOrders((prev) => [data.order!, ...prev]);
      }
      if (data.customer) {
        setCustomer(data.customer);
      }
      if (data.walletTransactions) {
        setWalletTransactions(data.walletTransactions);
      }

      setCart([]);
      setCartOpen(false);
      setOrderNotes('');
      await loadCatalogAndConfig();
      setOrdersModalOpen(true);
      showBanner(`تم اعتماد طلبك رقم ${data.order?.orderNumber || ''} بنجاح!`, 'success');
    } catch {
      showBanner('حدث خطأ أثناء إرسال الطلب، يرجى المحاولة مرة أخرى.', 'error');
    } finally {
      setPlacingOrder(false);
    }
  };

  const scrollToCatalog = (category?: string) => {
    if (category) {
      setSelectedCategory(category);
      setWishlistOnly(false);
    }
    catalogGridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const focusCatalogSearch = () => {
    catalogGridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => searchInputRef.current?.focus(), 250);
  };

  return (
    <div dir="rtl" className="min-h-[100dvh] bg-[#FAFAFA] text-[#11131A] flex flex-col pb-16 lg:pb-0">
      {/* ========================================================================
       * Zone 1 / Zone 2 / Zone 3 Strict Three-Zone Top Bar (<= 64px)
       * ======================================================================== */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E6E8EC]">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-8 h-14 sm:h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setSelectedCategory('الكل');
              setWishlistOnly(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F7A43] rounded-lg"
          >
            <img
              src="/logo.png"
              alt={storeMeta.storeName}
              referrerPolicy="no-referrer"
              className="h-8 w-8 rounded-full object-contain border border-[#E6E8EC] bg-white shrink-0"
            />
            <span className="font-[Tajawal] text-[16px] sm:text-[17px] font-extrabold tracking-tight text-[#11131A] whitespace-nowrap shrink-0">
              {storeMeta.storeName}
            </span>
          </a>

          {/* Zone 2: Clean Single-Line Text Navigation */}
          <nav
            aria-label="التنقل الرئيسي"
            className="hidden lg:flex items-center gap-7 text-[13.5px] font-semibold text-[#4B5563]"
          >
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('الكل');
                setWishlistOnly(false);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                !wishlistOnly && selectedCategory === 'الكل'
                  ? 'border-[#11131A] text-[#11131A]'
                  : 'border-transparent hover:text-[#11131A]'
              }`}
            >
              المتجر
            </button>
            <button
              type="button"
              onClick={() => scrollToCatalog()}
              className="py-1 border-b-2 border-transparent hover:text-[#11131A] transition-colors whitespace-nowrap shrink-0"
            >
              المجموعات
            </button>
            <button
              type="button"
              onClick={() => {
                setWishlistOnly((v) => !v);
                catalogGridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                wishlistOnly
                  ? 'border-[#11131A] text-[#11131A]'
                  : 'border-transparent hover:text-[#11131A]'
              }`}
            >
              المفضلة {wishlistIds.length > 0 ? `(${wishlistIds.length})` : ''}
            </button>
            <button
              type="button"
              onClick={() => (customer ? setOrdersModalOpen(true) : setAuthModalOpen('login'))}
              className="py-1 border-b-2 border-transparent hover:text-[#11131A] transition-colors whitespace-nowrap shrink-0 tabular-nums"
            >
              طلباتي {orders.length > 0 ? `(${orders.length})` : ''}
            </button>
            <button
              type="button"
              onClick={() => (customer ? setWalletModalOpen(true) : setAuthModalOpen('login'))}
              className="py-1 border-b-2 border-transparent hover:text-[#0F7A43] transition-colors whitespace-nowrap shrink-0 tabular-nums"
            >
              {customer ? `المحفظة · ${formatMoney(customer.walletBalance)} د.ل` : 'حسابي'}
            </button>
          </nav>

          {/* Zone 3: Single Primary Action Cluster */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={focusCatalogSearch}
              aria-label="بحث في المنتجات"
              className="h-10 w-10 rounded-xl border border-[#E6E8EC] bg-white hover:bg-[#F4F5F7] text-[#11131A] flex items-center justify-center transition-colors shrink-0"
            >
              <Search className="h-4 w-4" />
            </button>

            {!customer && (
              <button
                type="button"
                onClick={() => setAuthModalOpen('login')}
                className="hidden sm:inline-flex h-10 px-3.5 rounded-xl border border-[#E6E8EC] bg-white hover:bg-[#F4F5F7] text-[#11131A] text-[12.5px] font-bold items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>دخول</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label="سلة التسوق"
              className="h-10 px-4 rounded-xl bg-[#11131A] hover:bg-[#0F7A43] text-white text-[13px] font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
            >
              <ShoppingCart className="h-4 w-4 shrink-0" />
              <span>السلة</span>
              <span className="tabular-nums text-white/85">({cartCount})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Feedback Banner */}
      {bannerMsg && (
        <div className="fixed top-[72px] left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-[440px]">
          <div
            className={`rounded-2xl px-4 py-2.5 text-center text-[12.5px] font-bold text-white shadow-lg ${
              bannerMsg.type === 'success'
                ? 'bg-[#0F7A43]'
                : bannerMsg.type === 'error'
                ? 'bg-[#DC2626]'
                : 'bg-[#11131A]'
            }`}
          >
            {bannerMsg.text}
          </div>
        </div>
      )}

      {/* ========================================================================
       * Main Storefront Content (4 Intentional Sections: Hero -> Catalog -> Dual Highlights -> Footer)
       * ======================================================================== */}
      <main id="top" className="max-w-[1240px] w-full mx-auto px-4 sm:px-8 pt-6 sm:pt-8 pb-14 flex flex-col gap-12 sm:gap-16">
        {/* Section 1: Editorial Campaign Hero */}
        <section className="overflow-hidden rounded-[24px] bg-[#11131A] text-white border border-[#1E2230]">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-5 p-6 sm:p-10 lg:p-12 flex flex-col justify-between gap-6">
              <div className="flex flex-col items-start gap-4">
                <div className="text-[12.5px] font-semibold text-[#6EE7B7]">
                  {storeMeta.storeName} <span aria-hidden="true">·</span> التوصيل لجميع المدن الليبية
                </div>
                <h1 className="font-[Tajawal] text-[clamp(1.75rem,3vw,2.65rem)] font-extrabold leading-[1.2] text-white">
                  أجهزة أصلية مختارة بعناية لأداء يدوم
                </h1>
                <p className="text-[14px] sm:text-[15px] text-white/75 leading-relaxed max-w-[400px]">
                  تشكيلة مختارة من الهواتف الذكية، الصوتيات والإكسسوارات المعتمدة مع إتاحة الشراء المباشر والدفع بالمحفظة، MyPay أو عند الاستلام.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => scrollToCatalog()}
                  className="h-11 px-6 rounded-xl bg-[#0F7A43] hover:bg-[#0C6537] text-white text-[13.5px] font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
                >
                  <span>تصفح المنتجات</span>
                  <ArrowLeft className="h-4 w-4" />
                </button>
                {!customer ? (
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen('register')}
                    className="h-11 px-5 rounded-xl border border-white/20 hover:bg-white/10 text-white text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors"
                  >
                    حساب جديد بالهاتف
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setWalletModalOpen(true)}
                    className="h-11 px-5 rounded-xl border border-white/20 hover:bg-white/10 text-white text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors tabular-nums"
                  >
                    محفظتي: {formatMoney(customer.walletBalance)} د.ل
                  </button>
                )}
              </div>
            </div>

            <div className="lg:col-span-7 relative min-h-[220px] sm:min-h-[320px] lg:h-full overflow-hidden">
              <img
                src={shopManifestHeroImg}
                alt="تشكيلة الهواتف الذكية والسماعات"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-center"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-l from-transparent via-transparent to-[#11131A]/75"
              />
            </div>
          </div>
        </section>

        {/* Section 2: Curated Collection Showcase Grid */}
        <section ref={catalogGridRef} id="shop-catalog-grid" className="flex flex-col gap-6">
          {/* Header + Search & Sort Controls */}
          <div className="flex flex-col gap-4 border-b border-[#E6E8EC] pb-5">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <h2 className="font-[Tajawal] text-[22px] sm:text-[26px] font-extrabold text-[#11131A]">
                  {wishlistOnly
                    ? 'المنتجات المحفوظة بالمفضلة'
                    : selectedCategory === 'الكل'
                    ? 'المجموعة المختارة'
                    : selectedCategory}
                </h2>
                <div className="mt-1 text-[13px] text-[#6B7280] tabular-nums flex items-center gap-2">
                  <span>{filteredProducts.length} منتج</span>
                  <span aria-hidden="true">·</span>
                  <span>أسعار محدثة وتوفر فوري</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto">
                <div className="relative flex-1 sm:w-[280px]">
                  <Search className="h-4 w-4 text-[#9CA3AF] absolute right-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث بالاسم أو الباركود..."
                    className="w-full h-10 rounded-xl bg-white border border-[#D1D5DB] pr-10 pl-9 text-[13px] text-[#11131A] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#11131A]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="مسح البحث"
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#11131A]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setScannerOpen(true)}
                    title="مسح الباركود بالكاميرا"
                    className="h-10 px-3.5 rounded-xl bg-white border border-[#D1D5DB] hover:border-[#11131A] text-[#11131A] text-[12.5px] font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <ScanBarcode className="h-4 w-4 text-[#0F7A43]" />
                    <span>مسح باركود</span>
                  </button>

                  <select
                    value={sortMode}
                    onChange={(e) => setSortMode(e.target.value as CatalogSortMode)}
                    aria-label="ترتيب المنتجات"
                    className="h-10 rounded-xl bg-white border border-[#D1D5DB] px-3 text-[12.5px] font-semibold text-[#11131A] focus:outline-none focus:border-[#11131A]"
                  >
                    <option value="featured">الترتيب: المختارة</option>
                    <option value="price_asc">السعر: الأقل أولاً</option>
                    <option value="price_desc">السعر: الأعلى أولاً</option>
                    <option value="in_stock">الأكثر توفراً</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Interactive Segmented Category Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5 pos-scroll">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('الكل');
                  setWishlistOnly(false);
                }}
                className={`h-9 px-4 rounded-xl text-[12.5px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategory === 'الكل' && !wishlistOnly
                    ? 'bg-[#11131A] text-white'
                    : 'bg-[#F3F4F6] text-[#4B5563] hover:text-[#11131A]'
                }`}
              >
                الكل
              </button>

              {categories.map((cat) => {
                const active = selectedCategory === cat && !wishlistOnly;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat);
                      setWishlistOnly(false);
                    }}
                    className={`h-9 px-4 rounded-xl text-[12.5px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#11131A] text-white'
                        : 'bg-[#F3F4F6] text-[#4B5563] hover:text-[#11131A]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}

              {(selectedCategory !== 'الكل' || wishlistOnly || searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('الكل');
                    setWishlistOnly(false);
                    setSearchQuery('');
                  }}
                  className="h-9 px-3 text-[12px] font-semibold text-[#0F7A43] hover:underline whitespace-nowrap shrink-0"
                >
                  إعادة ضبط
                </button>
              )}
            </div>
          </div>

          {/* 3-Column Uniform Product Grid */}
          {loadingCatalog ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
              {[1, 2, 3, 4, 5, 6].map((idx) => (
                <div
                  key={idx}
                  className="h-[360px] rounded-2xl bg-white border border-[#E6E8EC]"
                />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-2xl bg-white border border-[#E6E8EC] py-16 px-6 text-center flex flex-col items-center gap-3">
              <ShoppingBag className="h-10 w-10 text-[#9CA3AF]" />
              <div className="text-[16px] font-bold text-[#11131A]">
                لا توجد منتجات مطابقة لخيارات العرض الحالية
              </div>
              <p className="text-[13px] text-[#6B7280] max-w-[360px]">
                يمكنك مسح كلمات البحث أو العودة إلى جميع الأقسام لاستعراض كل المنتجات المتوفرة.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('الكل');
                  setWishlistOnly(false);
                  setSearchQuery('');
                }}
                className="mt-1 h-10 px-5 rounded-xl bg-[#11131A] text-white text-[13px] font-bold"
              >
                عرض جميع المنتجات
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
              {filteredProducts.map((product) => {
                const isWished = wishlistIds.includes(product.id);
                const outOfStock = product.stock <= 0;
                const inCartQty = cartQtyById.get(product.id) ?? 0;
                const wasJustAdded = justAddedId === product.id;
                const hasValidImg = Boolean(product.image) && !brokenImgIds[product.id];

                return (
                  <article
                    key={product.id}
                    className="group bg-white rounded-2xl border border-[#E6E8EC] overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <div>
                      {/* Studio Image Canvas (~68% top visual lead) */}
                      <div
                        onClick={() => setQuickViewProduct(product)}
                        className="relative aspect-[4/3] bg-[#F4F5F7] overflow-hidden cursor-pointer flex items-center justify-center p-5"
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleWishlist(product.id);
                          }}
                          aria-label={isWished ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
                          className="absolute top-3 right-3 z-10 h-9 w-9 rounded-full bg-white/95 border border-[#E6E8EC] flex items-center justify-center text-[#4B5563] hover:text-[#DC2626] transition-colors"
                        >
                          <Heart
                            className={`h-4 w-4 ${
                              isWished ? 'fill-[#DC2626] text-[#DC2626]' : ''
                            }`}
                          />
                        </button>

                        {outOfStock && (
                          <span className="absolute top-3 left-3 z-10 rounded-lg bg-[#11131A]/85 px-2.5 py-1 text-[11px] font-semibold text-white">
                            نفذت الكمية
                          </span>
                        )}

                        {hasValidImg ? (
                          <img
                            src={product.image}
                            alt={product.name}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenImgIds((prev) => ({ ...prev, [product.id]: true }))
                            }
                            className="h-full w-full object-contain group-hover:scale-[1.03] transition-transform duration-200"
                          />
                        ) : (
                          <div className="h-full w-full flex flex-col items-center justify-center gap-2 text-[#6B7280] bg-gradient-to-br from-[#F4F5F7] to-[#EAECEF] rounded-xl px-4 text-center">
                            <ShoppingBag className="h-9 w-9 text-[#9CA3AF]" />
                            <span className="text-[12px] font-semibold text-[#4B5563] line-clamp-2">
                              {product.name}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Clean Unboxed Metadata + Title + Excerpt */}
                      <div className="p-4 sm:p-5 pb-3 flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2 text-[12px] text-[#6B7280] tabular-nums">
                          <span className="truncate">
                            {product.category}{' '}
                            <span aria-hidden="true">·</span>{' '}
                            {outOfStock ? (
                              <span className="text-[#DC2626] font-semibold">غير متوفر</span>
                            ) : (
                              <span className="text-[#0F7A43] font-semibold">
                                متوفر ({product.stock})
                              </span>
                            )}
                          </span>
                          {product.images && product.images.length > 1 && (
                            <span className="shrink-0 text-[11.5px]">
                              {product.images.length} صور
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => setQuickViewProduct(product)}
                          className="text-right text-[16px] font-bold text-[#11131A] line-clamp-2 leading-snug hover:text-[#0F7A43] transition-colors"
                        >
                          {product.name}
                        </button>

                        {product.description && (
                          <p className="text-[12.5px] text-[#6B7280] line-clamp-1 leading-relaxed">
                            {product.description}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Baseline Price + Primary Action */}
                    <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-3 border-t border-[#F0F1F4] flex items-center justify-between gap-3">
                      <div className="text-[17px] font-extrabold text-[#11131A] tabular-nums whitespace-nowrap">
                        {formatMoney(product.price)}{' '}
                        <span className="text-[12px] font-semibold text-[#6B7280]">د.ل</span>
                      </div>

                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => addToCart(product, 1)}
                        aria-label={`أضف ${product.name} للسلة`}
                        className={`h-10 px-4 rounded-xl text-[12.5px] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors disabled:bg-[#E5E7EB] disabled:text-[#9CA3AF] ${
                          wasJustAdded
                            ? 'bg-[#0F7A43] text-white'
                            : 'bg-[#11131A] hover:bg-[#0F7A43] text-white'
                        }`}
                      >
                        {wasJustAdded ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>تمت الإضافة</span>
                          </>
                        ) : (
                          <>
                            <ShoppingCart className="h-3.5 w-3.5" />
                            <span>
                              {inCartQty > 0 ? `أضف (${inCartQty})` : 'أضف للسلة'}
                            </span>
                          </>
                        )}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Section 3: Dual Editorial Collection Highlights */}
        <section aria-label="اختيارات المتجر" className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
          <div className="overflow-hidden rounded-[22px] bg-white border border-[#E6E8EC] grid grid-cols-12 items-stretch">
            <div className="col-span-7 p-5 sm:p-7 flex flex-col justify-between gap-4">
              <div>
                <div className="text-[12px] font-semibold text-[#0F7A43]">صوتيات مختارة</div>
                <h3 className="font-[Tajawal] mt-1.5 text-[18px] sm:text-[20px] font-extrabold text-[#11131A] leading-snug">
                  سماعات وشواحن أصلية بتجربة نقية
                </h3>
                <p className="mt-1.5 text-[12.5px] text-[#6B7280] leading-relaxed">
                  ملحقات أصلية معتمدة تمنحك أداءً ثابتاً طوال اليوم.
                </p>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => {
                    const found = categories.find(
                      (c) => c.includes('إلكترون') || c.includes('سماع') || c.includes('ملحق')
                    );
                    scrollToCatalog(found || 'الكل');
                  }}
                  className="h-10 px-4 rounded-xl bg-[#11131A] hover:bg-[#0F7A43] text-white text-[12.5px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                >
                  <span>استعرض القسم</span>
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <div className="col-span-5 min-h-[160px] bg-[#F4F5F7] overflow-hidden">
              <img
                src={shopEditorialAudioImg}
                alt="سماعات لاسلكية بتصميم استوديو"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          <div className="overflow-hidden rounded-[22px] bg-white border border-[#E6E8EC] grid grid-cols-12 items-stretch">
            <div className="col-span-7 p-5 sm:p-7 flex flex-col justify-between gap-4">
              <div>
                <div className="text-[12px] font-semibold text-[#0F7A43]">تقنيات يومية</div>
                <h3 className="font-[Tajawal] mt-1.5 text-[18px] sm:text-[20px] font-extrabold text-[#11131A] leading-snug">
                  هواتف وساعات ذكية بأعلى معايير الجودة
                </h3>
                <p className="mt-1.5 text-[12.5px] text-[#6B7280] leading-relaxed">
                  شحن موثوق ومتابعة فورية لحالة طلبك خطوة بخطوة.
                </p>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => {
                    const found = categories.find(
                      (c) => c.includes('هاتف') || c.includes('ساع') || c.includes('هواتف')
                    );
                    scrollToCatalog(found || 'الكل');
                  }}
                  className="h-10 px-4 rounded-xl bg-[#11131A] hover:bg-[#0F7A43] text-white text-[12.5px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                >
                  <span>استعرض القسم</span>
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <div className="col-span-5 min-h-[160px] bg-[#F4F5F7] overflow-hidden">
              <img
                src={shopEditorialWearablesImg}
                alt="ساعة ذكية وشاحن سريع"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </section>

        {/* Section 4: Quiet Editorial Store Footer */}
        <footer className="border-t border-[#E6E8EC] pt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[12.5px] text-[#4B5563]">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2 font-bold text-[#11131A]">
              <ShieldCheck className="h-4.5 w-4.5 text-[#0F7A43]" />
              <span>{storeMeta.storeName}</span>
            </div>
            <p className="text-[12px] text-[#6B7280]">
              وسائل الدفع المقبولة: معاملات · سداد · إدفع لي · موبي كاش · الدفع عند الاستلام
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-[12px]">
            {storeMeta.storePhone && (
              <span className="flex items-center gap-1.5 tabular-nums" dir="ltr">
                <Phone className="h-3.5 w-3.5 text-[#0F7A43]" />
                {storeMeta.storePhone}
              </span>
            )}
            {storeMeta.storeAddress && (
              <span className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#0F7A43]" />
                {storeMeta.storeAddress}
              </span>
            )}
          </div>
        </footer>
      </main>

      {/* ========================================================================
       * Mobile Bottom Navigation (52px slim bar — keeps total sticky height <= 15% of viewport)
       * ======================================================================== */}
      <nav
        aria-label="تنقل المتجر على الجوال"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-[52px] bg-white/95 backdrop-blur-md border-t border-[#E6E8EC] px-2 grid grid-cols-5 items-center text-[10.5px] font-semibold"
      >
        <button
          type="button"
          onClick={() => {
            setWishlistOnly(false);
            setSelectedCategory('الكل');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`flex flex-col items-center justify-center gap-0.5 h-full ${
            !wishlistOnly ? 'text-[#0F7A43]' : 'text-[#6B7280]'
          }`}
        >
          <Home className="h-4 w-4" />
          <span>المتجر</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setWishlistOnly((v) => !v);
            catalogGridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
          className={`flex flex-col items-center justify-center gap-0.5 h-full ${
            wishlistOnly ? 'text-[#DC2626]' : 'text-[#6B7280]'
          }`}
        >
          <Heart className="h-4 w-4" />
          <span>المفضلة</span>
        </button>

        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 h-full text-[#11131A] font-bold"
        >
          <ShoppingCart className="h-4 w-4 text-[#0F7A43]" />
          <span className="tabular-nums">السلة ({cartCount})</span>
        </button>

        <button
          type="button"
          onClick={() => (customer ? setOrdersModalOpen(true) : setAuthModalOpen('login'))}
          className="flex flex-col items-center justify-center gap-0.5 h-full text-[#6B7280]"
        >
          <PackageCheck className="h-4 w-4" />
          <span>طلباتي</span>
        </button>

        <button
          type="button"
          onClick={() => (customer ? setWalletModalOpen(true) : setAuthModalOpen('login'))}
          className="flex flex-col items-center justify-center gap-0.5 h-full text-[#6B7280]"
        >
          <User className="h-4 w-4" />
          <span>{customer ? 'محفظتي' : 'حسابي'}</span>
        </button>
      </nav>

      {/* ========================================================================
       * Slide-Over Cart & Checkout Drawer
       * ======================================================================== */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#11131A]/55 backdrop-blur-xs"
          onClick={() => setCartOpen(false)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] h-full bg-white shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#E6E8EC] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5 text-[#0F7A43]" />
                <h3 className="text-[16px] font-extrabold text-[#11131A]">
                  سلة المشتريات <span className="tabular-nums">({cartCount})</span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="إغلاق السلة"
                className="h-8 w-8 rounded-full bg-[#F3F4F6] flex items-center justify-center text-[#11131A] hover:bg-[#E5E7EB]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 flex flex-col gap-3.5 pos-scroll">
              {resolvedCart.length === 0 ? (
                <div className="py-20 text-center flex flex-col items-center gap-2.5 text-[#6B7280]">
                  <ShoppingBag className="h-10 w-10 text-[#D1D5DB]" />
                  <div className="text-[15px] font-bold text-[#11131A]">سلة التسوق فارغة</div>
                  <p className="text-[12.5px]">أضف المنتجات التي ترغب بها من المتجر لإتمام طلبك.</p>
                </div>
              ) : (
                <>
                  {resolvedCart.map(({ product, quantity }) => {
                    const unitPrice = resolveShopUnitPrice(product, quantity);
                    return (
                      <div
                        key={product.id}
                        className="rounded-2xl border border-[#E6E8EC] p-3 flex items-center gap-3"
                      >
                        <div className="h-14 w-14 rounded-xl bg-[#F4F5F7] flex items-center justify-center shrink-0 overflow-hidden">
                          {product.image && !brokenImgIds[product.id] ? (
                            <img
                              src={product.image}
                              alt={product.name}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <ShoppingBag className="h-6 w-6 text-[#9CA3AF]" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="text-[13px] font-bold text-[#11131A] truncate">
                            {product.name}
                          </div>
                          <div className="text-[12px] font-semibold text-[#0F7A43] tabular-nums mt-0.5">
                            {formatMoney(unitPrice)} د.ل
                          </div>
                          <div className="mt-1.5 flex items-center gap-2">
                            <div className="flex items-center rounded-lg border border-[#D1D5DB] h-7">
                              <button
                                type="button"
                                onClick={() => updateCartQty(product.id, -1, product.stock)}
                                className="w-7 h-full flex items-center justify-center text-[#11131A]"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="w-7 text-center text-[12px] font-extrabold tabular-nums">
                                {quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateCartQty(product.id, 1, product.stock)}
                                className="w-7 h-full flex items-center justify-center text-[#11131A]"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => updateCartQty(product.id, -quantity, product.stock)}
                              aria-label="حذف"
                              className="text-[#DC2626] p-1 hover:bg-[#FEF2F2] rounded-lg"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="text-[13.5px] font-extrabold text-[#11131A] tabular-nums shrink-0">
                          {formatMoney(unitPrice * quantity)} د.ل
                        </div>
                      </div>
                    );
                  })}

                  <form id="shop-checkout-form" onSubmit={handlePlaceOrder} className="mt-1 flex flex-col gap-3">
                    <div className="rounded-2xl bg-[#F8F9FB] border border-[#E6E8EC] p-3.5 flex flex-col gap-2.5">
                      <div className="text-[13px] font-extrabold text-[#11131A]">بيانات التوصيل</div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[11px] font-bold text-[#4B5563] block mb-1">
                            المدينة
                          </label>
                          <select
                            value={checkoutCity}
                            onChange={(e) => setCheckoutCity(e.target.value)}
                            className="w-full h-9 rounded-xl border border-[#D1D5DB] bg-white px-2.5 text-[12.5px] font-semibold"
                          >
                            {LIBYAN_CITIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="text-[11px] font-bold text-[#4B5563] block mb-1">
                            حساب الزبون
                          </label>
                          {customer ? (
                            <div className="h-9 rounded-xl bg-white border border-[#D1D5DB] px-2.5 flex items-center text-[11.5px] font-bold text-[#0F7A43] truncate">
                              {customer.fullName}
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setAuthModalOpen('login')}
                              className="w-full h-9 rounded-xl bg-[#11131A] hover:bg-[#0F7A43] text-white text-[11.5px] font-bold transition-colors"
                            >
                              سجّل بالهاتف الآن
                            </button>
                          )}
                        </div>
                      </div>

                      <div>
                        <label className="text-[11px] font-bold text-[#4B5563] block mb-1">
                          العنوان بالتفصيل
                        </label>
                        <input
                          type="text"
                          required
                          value={shippingAddress}
                          onChange={(e) => setShippingAddress(e.target.value)}
                          placeholder="الشارع / أقرب نقطة دالة..."
                          className="w-full h-9 rounded-xl border border-[#D1D5DB] bg-white px-3 text-[12.5px]"
                        />
                      </div>

                      <div>
                        <input
                          type="text"
                          value={orderNotes}
                          onChange={(e) => setOrderNotes(e.target.value)}
                          placeholder="ملاحظات إضافية للمندوب (اختياري)"
                          className="w-full h-9 rounded-xl border border-[#D1D5DB] bg-white px-3 text-[12px]"
                        />
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[#F8F9FB] border border-[#E6E8EC] p-3.5 flex flex-col gap-2">
                      <div className="text-[13px] font-extrabold text-[#11131A]">طريقة الدفع</div>

                      <label
                        className={`rounded-xl border p-2.5 flex items-center justify-between cursor-pointer ${
                          paymentMethod === 'wallet'
                            ? 'bg-white border-[#0F7A43]'
                            : 'bg-white/60 border-[#E6E8EC]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="shopPaymentMethod"
                            checked={paymentMethod === 'wallet'}
                            onChange={() => setPaymentMethod('wallet')}
                            className="accent-[#0F7A43]"
                          />
                          <div>
                            <div className="text-[12.5px] font-bold text-[#11131A] flex items-center gap-1.5">
                              <Wallet className="h-3.5 w-3.5 text-[#0F7A43]" />
                              <span>الدفع من محفظة المتجر</span>
                            </div>
                            <div className="text-[11px] text-[#6B7280] tabular-nums">
                              {customer
                                ? `رصيدك المتاح: ${formatMoney(customer.walletBalance)} د.ل`
                                : 'سجّل الدخول لعرض رصيدك أو شحنه'}
                            </div>
                          </div>
                        </div>
                        {customer && customer.walletBalance < cartTotals.grandTotal && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              setWalletModalOpen(true);
                            }}
                            className="text-[11px] font-extrabold text-[#0F7A43] underline"
                          >
                            شحن المحفظة
                          </button>
                        )}
                      </label>

                      <label
                        className={`rounded-xl border p-2.5 flex flex-col gap-2 cursor-pointer ${
                          paymentMethod === 'mypay'
                            ? 'bg-white border-[#0F7A43]'
                            : 'bg-white/60 border-[#E6E8EC]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="shopPaymentMethod"
                            checked={paymentMethod === 'mypay'}
                            onChange={() => setPaymentMethod('mypay')}
                            className="accent-[#0F7A43]"
                          />
                          <div className="text-[12.5px] font-bold text-[#11131A] flex items-center gap-1.5">
                            <CreditCard className="h-3.5 w-3.5 text-[#11131A]" />
                            <span>دفع إلكتروني مباشر (MyPay)</span>
                          </div>
                        </div>
                        {paymentMethod === 'mypay' && (
                          <select
                            value={selectedGateway}
                            onChange={(e) => setSelectedGateway(e.target.value as MyPayGatewayAlias)}
                            className="w-full h-9 rounded-lg border border-[#D1D5DB] bg-white px-2.5 text-[12px] font-bold"
                          >
                            {gateways.map((g) => (
                              <option key={g.alias} value={g.alias}>
                                {g.label}
                              </option>
                            ))}
                          </select>
                        )}
                      </label>

                      <label
                        className={`rounded-xl border p-2.5 flex items-center gap-2 cursor-pointer ${
                          paymentMethod === 'cod'
                            ? 'bg-white border-[#0F7A43]'
                            : 'bg-white/60 border-[#E6E8EC]'
                        }`}
                      >
                        <input
                          type="radio"
                          name="shopPaymentMethod"
                          checked={paymentMethod === 'cod'}
                          onChange={() => setPaymentMethod('cod')}
                          className="accent-[#0F7A43]"
                        />
                        <div className="text-[12.5px] font-bold text-[#11131A] flex items-center gap-1.5">
                          <Banknote className="h-3.5 w-3.5 text-[#B45309]" />
                          <span>الدفع نقداً عند الاستلام</span>
                        </div>
                      </label>
                    </div>
                  </form>
                </>
              )}
            </div>

            {resolvedCart.length > 0 && (
              <div className="border-t border-[#E6E8EC] bg-white p-4 sm:p-5 flex flex-col gap-3">
                <div className="text-[12.5px] flex flex-col gap-1">
                  <div className="flex justify-between text-[#6B7280]">
                    <span>المجموع الفرعي</span>
                    <span className="font-bold tabular-nums">{formatMoney(cartTotals.subtotal)} د.ل</span>
                  </div>
                  {storeMeta.taxEnabled && (
                    <div className="flex justify-between text-[#6B7280]">
                      <span>الضريبة ({Math.round(storeMeta.taxRate * 100)}%)</span>
                      <span className="font-bold tabular-nums">{formatMoney(cartTotals.taxAmount)} د.ل</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[16px] font-extrabold text-[#11131A] pt-1.5 border-t border-[#F0F1F4]">
                    <span>الإجمالي النهائي</span>
                    <span className="text-[#0F7A43] tabular-nums">
                      {formatMoney(cartTotals.grandTotal)} د.ل
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  form="shop-checkout-form"
                  disabled={placingOrder}
                  className="h-11 rounded-xl bg-[#0F7A43] hover:bg-[#0C6537] text-white text-[13.5px] font-bold flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
                >
                  <CheckCircle2 className="h-4.5 w-4.5" />
                  <span>
                    {placingOrder
                      ? 'جاري تأكيد الطلب...'
                      : paymentMethod === 'mypay'
                      ? 'المتابعة للدفع عبر MyPay'
                      : 'تأكيد وإرسال الطلب'}
                  </span>
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Modals */}
      {authModalOpen && (
        <ShopAuthModal
          initialMode={authModalOpen}
          onAuthenticated={({ sessionToken: tok, customer: c, walletTransactions: tx, orders: ord, isNew }) => {
            setSessionToken(tok);
            setCustomer(c);
            setWalletTransactions(tx);
            setOrders(ord);
            setCheckoutCity((prev) => prev || c.city || 'طرابلس');
            setAuthModalOpen(null);
            showBanner(
              isNew ? `أهلاً بك يا ${c.fullName}! تم إنشاء حسابك في المتجر.` : `مرحباً بعودتك يا ${c.fullName}!`,
              'success'
            );
          }}
          onClose={() => setAuthModalOpen(null)}
        />
      )}

      {walletModalOpen && customer && (
        <ShopWalletModal
          customer={customer}
          transactions={walletTransactions}
          gateways={gateways}
          sessionToken={sessionToken}
          onLogout={handleLogoutCustomer}
          onClose={() => setWalletModalOpen(false)}
        />
      )}

      {ordersModalOpen && (
        <ShopOrdersModal
          orders={orders}
          sessionToken={sessionToken}
          onRefreshOrder={(updated) => {
            setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
            void loadCatalogAndConfig();
          }}
          onClose={() => setOrdersModalOpen(false)}
        />
      )}

      {quickViewProduct && (
        <ShopProductModal
          product={quickViewProduct}
          isWished={wishlistIds.includes(quickViewProduct.id)}
          onToggleWishlist={toggleWishlist}
          onAddToCart={addToCart}
          onClose={() => setQuickViewProduct(null)}
        />
      )}

      {scannerOpen && (
        <CameraBarcodeModal
          title="البحث في المتجر عبر الباركود"
          subtitle="وجّه الكاميرا نحو باركود المنتج لعرض سعره وتوافره"
          onDetected={handleBarcodeDetected}
          onClose={() => setScannerOpen(false)}
        />
      )}
    </div>
  );
};
