import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Headphones,
  Heart,
  Home,
  LayoutGrid,
  LogIn,
  MapPin,
  Minus,
  Package,
  PackageCheck,
  Phone,
  Plus,
  ScanBarcode,
  Search,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Store,
  Trash2,
  User,
  Wallet,
  Watch,
  X,
} from 'lucide-react';
import shopHeroImg from '../assets/images/shop_hero_smartphones_1797434244972.jpg';
import shopPromoEarbudsImg from '../assets/images/shop_promo_earbuds_1797434242597.jpg';
import shopPromoWatchImg from '../assets/images/shop_promo_smartwatch_1797434245444.jpg';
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

interface ShopStorefrontProps {
  onNavigatePos: () => void;
}

interface CartEntry {
  product: ShopProductDTO;
  quantity: number;
}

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

function getCategoryIcon(category: string) {
  const lower = category.toLowerCase();
  if (lower.includes('هاتف') || lower.includes('موبايل')) return Smartphone;
  if (lower.includes('ساع')) return Watch;
  if (lower.includes('سماع') || lower.includes('إلكترون')) return Headphones;
  return Package;
}

export const ShopStorefront: React.FC<ShopStorefrontProps> = ({ onNavigatePos }) => {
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

  // Customer session (HttpOnly server cookie + in-memory React state — never stored in Web Storage)
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const sessionTokenRef = useRef<string | null>(null);
  sessionTokenRef.current = sessionToken;
  const [customer, setCustomer] = useState<ShopCustomerProfile | null>(null);
  const [walletTransactions, setWalletTransactions] = useState<WalletTransaction[]>([]);
  const [orders, setOrders] = useState<ShopOrder[]>([]);

  // Filtering & Navigation
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('الكل');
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

  const catalogGridRef = useRef<HTMLDivElement | null>(null);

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

  // Refresh live catalog & POS stock when returning to the storefront tab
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

      // Clean URL immediately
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
    return products.filter((p) => {
      if (wishlistOnly && !wishlistIds.includes(p.id)) return false;
      if (selectedCategory !== 'الكل' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        (p.company ?? '').toLowerCase().includes(q)
      );
    });
  }, [products, wishlistOnly, wishlistIds, selectedCategory, searchQuery]);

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

  return (
    <div dir="rtl" className="min-h-[100dvh] bg-[#F7F8FA] text-[#17182D] flex flex-col pb-20 lg:pb-8">
      {/* 1. Storefront Top Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E5E7EB]">
        <div className="max-w-[1280px] mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2.5">
          {/* Right: Brand Wordmark + Logo */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-10 w-10 rounded-full bg-white ring-2 ring-[#159447]/30 shadow-xs overflow-hidden shrink-0">
              <img
                src="/logo.png"
                alt={storeMeta.storeName}
                referrerPolicy="no-referrer"
                className="h-full w-full rounded-full object-contain scale-[1.08]"
              />
            </div>
            <div className="min-w-0">
              <h1 className="text-[14.5px] sm:text-[16px] font-extrabold text-[#17182D] whitespace-nowrap truncate">
                {storeMeta.storeName}
              </h1>
              <p className="text-[10.5px] text-[#159447] font-bold truncate hidden sm:block">
                متجر إلكتروني مرتبط مباشرة بالمخزون الفعلي
              </p>
            </div>
          </div>

          {/* Center Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-5 text-[13px] font-bold text-[#475569]">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('الكل');
                setWishlistOnly(false);
              }}
              className={`hover:text-[#159447] whitespace-nowrap ${
                !wishlistOnly && selectedCategory === 'الكل' ? 'text-[#159447]' : ''
              }`}
            >
              الرئيسية
            </button>
            <button
              type="button"
              onClick={() => setWishlistOnly((v) => !v)}
              className={`hover:text-[#159447] whitespace-nowrap flex items-center gap-1 ${
                wishlistOnly ? 'text-[#DC2626]' : ''
              }`}
            >
              <Heart className="h-3.5 w-3.5" />
              <span>المفضلة ({wishlistIds.length})</span>
            </button>
            <button
              type="button"
              onClick={() => (customer ? setOrdersModalOpen(true) : setAuthModalOpen('login'))}
              className="hover:text-[#159447] whitespace-nowrap"
            >
              طلباتي {orders.length > 0 ? `(${orders.length})` : ''}
            </button>
            <button
              type="button"
              onClick={() => (customer ? setWalletModalOpen(true) : setAuthModalOpen('login'))}
              className="hover:text-[#159447] whitespace-nowrap"
            >
              محفظتي
            </button>
            <button
              type="button"
              onClick={onNavigatePos}
              className="text-[#633BFA] hover:underline whitespace-nowrap flex items-center gap-1"
            >
              <Store className="h-3.5 w-3.5" />
              <span>لوحة المنظومة POS</span>
            </button>
          </nav>

          {/* Left: Account / Wallet + Cart + POS Switch */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onNavigatePos}
              title="العودة إلى لوحة الكاشير والمنظومة"
              className="flex lg:hidden h-9 px-2.5 rounded-xl bg-[#F3EFFF] text-[#633BFA] text-[11px] font-extrabold items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Store className="h-3.5 w-3.5" />
              <span>POS</span>
            </button>

            {customer ? (
              <button
                type="button"
                onClick={() => setWalletModalOpen(true)}
                className="h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl bg-[#E9F7EE] border border-[#BDE5CC] text-[#159447] text-[11.5px] sm:text-[12px] font-extrabold flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Wallet className="h-4 w-4 shrink-0" />
                <span className="tabular-nums">{formatMoney(customer.walletBalance)} د.ل</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen('login')}
                className="h-9 sm:h-10 px-3 rounded-xl bg-[#159447] hover:bg-[#12803C] text-white text-[12px] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <LogIn className="h-3.5 w-3.5 shrink-0" />
                <span>دخول / تسجيل</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label="سلة التسوق"
              className="relative h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] flex items-center justify-center text-[#17182D] shrink-0"
            >
              <ShoppingCart className="h-4.5 w-4.5" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -left-1 h-[18px] min-w-[18px] rounded-full bg-[#DC2626] px-1 text-[10px] font-extrabold text-white flex items-center justify-center tabular-nums shadow">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Search & Barcode Bar */}
        <div className="max-w-[1280px] mx-auto px-3 sm:px-6 pb-3 pt-0.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="h-4 w-4 text-[#94A3B8] absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث عن منتج، ماركة، أو رقم باركود..."
                className="w-full h-10 sm:h-11 rounded-2xl bg-[#F4F6FA] border border-[#E2E8F0] pr-10 pl-10 text-[13px] text-[#17182D] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none focus:border-[#159447]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="مسح البحث"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#17182D]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              title="مسح باركود المنتج بالكاميرا"
              className="h-10 sm:h-11 px-3 sm:px-4 rounded-2xl bg-[#F4F6FA] border border-[#E2E8F0] hover:border-[#159447] text-[#17182D] flex items-center gap-1.5 text-[12px] font-bold whitespace-nowrap shrink-0"
            >
              <ScanBarcode className="h-4.5 w-4.5 text-[#159447]" />
              <span className="hidden sm:inline">مسح باركود</span>
            </button>
          </div>
        </div>
      </header>

      {/* Feedback Banner */}
      {bannerMsg && (
        <div className="fixed top-[120px] left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-[440px]">
          <div
            className={`rounded-2xl px-4 py-2.5 text-center text-[12.5px] font-bold text-white shadow-lg ${
              bannerMsg.type === 'success'
                ? 'bg-[#159447]'
                : bannerMsg.type === 'error'
                ? 'bg-[#DC2626]'
                : 'bg-[#1D1B4B]'
            }`}
          >
            {bannerMsg.text}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="max-w-[1280px] w-full mx-auto px-3 sm:px-6 pt-4 flex flex-col gap-5">
        {/* 2. Hero Showcase */}
        <section className="relative overflow-hidden rounded-[24px] bg-[#14172B] text-white shadow-md">
          <div className="grid grid-cols-1 md:grid-cols-12 items-center">
            <div className="md:col-span-6 p-5 sm:p-8 flex flex-col items-start gap-3 z-10">
              <div className="text-[12px] font-extrabold text-[#4ADE80] tracking-wide">
                {storeMeta.storeName} · التوصيل لجميع المدن الليبية
              </div>
              <h2 className="text-[22px] sm:text-[30px] font-extrabold leading-snug">
                أحدث الهواتف والإكسسوارات الأصلية بأفضل الأسعار
              </h2>
              <p className="text-[12.5px] sm:text-[13.5px] text-white/80 leading-relaxed max-w-[460px]">
                جودة · أداء · موثوقية — اطلب مباشرة من مخزون المحل وادفع بالمحفظة أو بوابات الدفع الليبية أو عند الاستلام.
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    catalogGridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                  className="h-10 px-5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[13px] font-extrabold flex items-center gap-2 shadow-sm transition-colors"
                >
                  <span>تسوق الآن</span>
                  <ShoppingBag className="h-4 w-4" />
                </button>
                {!customer && (
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen('register')}
                    className="h-10 px-4 rounded-xl bg-white/12 hover:bg-white/20 text-white text-[12.5px] font-bold border border-white/20"
                  >
                    تسجيل حساب بالهاتف
                  </button>
                )}
              </div>
            </div>

            <div className="md:col-span-6 relative h-48 sm:h-64 md:h-72 overflow-hidden">
              <img
                src={shopHeroImg}
                alt="أحدث الهواتف الذكية"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-center"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t md:bg-gradient-to-l from-transparent via-[#14172B]/20 to-[#14172B]"
              />
            </div>
          </div>
        </section>

        {/* 3. Category Strip */}
        <section aria-label="أقسام المتجر">
          <div className="flex items-center gap-2.5 overflow-x-auto pb-1 pos-scroll">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('الكل');
                setWishlistOnly(false);
              }}
              className={`shrink-0 w-[96px] sm:w-[112px] rounded-2xl p-3 border text-center flex flex-col items-center gap-2 transition-all ${
                selectedCategory === 'الكل' && !wishlistOnly
                  ? 'bg-white border-[#159447] shadow-sm'
                  : 'bg-white border-[#E5E7EB] hover:border-[#CBD5E1]'
              }`}
            >
              <div className="h-10 w-10 rounded-xl bg-[#159447] text-white flex items-center justify-center">
                <LayoutGrid className="h-5 w-5" />
              </div>
              <span className="text-[11.5px] font-extrabold text-[#17182D] truncate w-full">
                كل الأقسام
              </span>
            </button>

            {categories.map((cat) => {
              const Icon = getCategoryIcon(cat);
              const active = selectedCategory === cat && !wishlistOnly;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat);
                    setWishlistOnly(false);
                  }}
                  className={`shrink-0 w-[106px] sm:w-[122px] rounded-2xl p-3 border text-center flex flex-col items-center gap-2 transition-all ${
                    active
                      ? 'bg-white border-[#159447] shadow-sm'
                      : 'bg-white border-[#E5E7EB] hover:border-[#CBD5E1]'
                  }`}
                >
                  <div
                    className={`h-10 w-10 rounded-xl flex items-center justify-center ${
                      active
                        ? 'bg-[#E9F7EE] text-[#159447]'
                        : 'bg-[#F4F6FA] text-[#334155]'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="text-[11.5px] font-bold text-[#17182D] truncate w-full">
                    {cat}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 4. 2-Card Spotlight Strip */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div className="relative overflow-hidden rounded-[22px] bg-white border border-[#E5E7EB] grid grid-cols-12 items-center shadow-xs">
            <div className="col-span-7 p-4 sm:p-5 flex flex-col items-start gap-2">
              <span className="text-[11px] font-extrabold text-[#159447]">وصل حديثاً</span>
              <h3 className="text-[16px] sm:text-[18px] font-extrabold text-[#17182D] leading-snug">
                سماعات وشواحن أصلية بضمان
              </h3>
              <button
                type="button"
                onClick={() => {
                  const found = categories.find((c) => c.includes('إلكترون')) || 'الكل';
                  setSelectedCategory(found);
                  setWishlistOnly(false);
                  catalogGridRef.current?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="mt-1 h-9 px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[12px] font-bold"
              >
                تسوق الآن
              </button>
            </div>
            <div className="col-span-5 h-36 sm:h-44 overflow-hidden">
              <img
                src={shopPromoEarbudsImg}
                alt="سماعات وإكسسوارات"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[22px] bg-white border border-[#E5E7EB] grid grid-cols-12 items-center shadow-xs">
            <div className="col-span-7 p-4 sm:p-5 flex flex-col items-start gap-2">
              <span className="text-[11px] font-extrabold text-[#DC2626]">أفضل العروض</span>
              <h3 className="text-[16px] sm:text-[18px] font-extrabold text-[#17182D] leading-snug">
                ساعات ذكية وهواتف بمواصفات عالية
              </h3>
              <button
                type="button"
                onClick={() => {
                  const found = categories.find((c) => c.includes('هواتف')) || 'الكل';
                  setSelectedCategory(found);
                  setWishlistOnly(false);
                  catalogGridRef.current?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="mt-1 h-9 px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[12px] font-bold"
              >
                تسوق الآن
              </button>
            </div>
            <div className="col-span-5 h-36 sm:h-44 overflow-hidden">
              <img
                src={shopPromoWatchImg}
                alt="ساعات ذكية"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </section>

        {/* 5. Live POS Catalog Grid */}
        <section ref={catalogGridRef} id="shop-catalog-grid" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[16px] sm:text-[18px] font-extrabold text-[#17182D] flex items-center gap-2">
              <span>
                {wishlistOnly
                  ? 'قائمة المفضلة'
                  : selectedCategory === 'الكل'
                  ? 'المنتجات المميزة'
                  : selectedCategory}
              </span>
              <span className="text-[12px] font-bold text-[#64748B] tabular-nums">
                ({filteredProducts.length})
              </span>
            </h3>

            {(selectedCategory !== 'الكل' || wishlistOnly || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('الكل');
                  setWishlistOnly(false);
                  setSearchQuery('');
                }}
                className="text-[12px] font-bold text-[#159447] hover:underline"
              >
                عرض الكل
              </button>
            )}
          </div>

          {loadingCatalog ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {[1, 2, 3, 4].map((idx) => (
                <div
                  key={idx}
                  className="h-64 rounded-2xl bg-white border border-[#E5E7EB] animate-pulse"
                />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-2xl bg-white border border-[#E5E7EB] p-10 text-center flex flex-col items-center gap-2">
              <ShoppingBag className="h-9 w-9 text-[#94A3B8]" />
              <div className="text-[14px] font-bold text-[#17182D]">
                لا توجد منتجات مطابقة لبحثك حالياً
              </div>
              <p className="text-[12px] text-[#64748B]">
                جرّب تغيير كلمات البحث أو عرض كل الأقسام.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {filteredProducts.map((product) => {
                const isWished = wishlistIds.includes(product.id);
                const outOfStock = product.stock <= 0;
                return (
                  <div
                    key={product.id}
                    className="group bg-white rounded-2xl border border-[#E5E7EB] hover:border-[#159447]/60 overflow-hidden flex flex-col justify-between transition-all shadow-2xs hover:shadow-md"
                  >
                    <div>
                      <div
                        onClick={() => setQuickViewProduct(product)}
                        className="relative aspect-[4/3] bg-[#F8FAFC] overflow-hidden cursor-pointer flex items-center justify-center p-2.5"
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleWishlist(product.id);
                          }}
                          aria-label="إضافة للمفضلة"
                          className="absolute top-2.5 right-2.5 z-10 h-8 w-8 rounded-full bg-white/90 shadow-xs flex items-center justify-center text-[#475569] hover:text-[#DC2626]"
                        >
                          <Heart
                            className={`h-4 w-4 ${
                              isWished ? 'fill-[#DC2626] text-[#DC2626]' : ''
                            }`}
                          />
                        </button>

                        {outOfStock && (
                          <div className="absolute top-2.5 left-2.5 z-10 rounded-lg bg-[#DC2626] px-2 py-0.5 text-[10px] font-extrabold text-white">
                            نفذت الكمية
                          </div>
                        )}

                        {product.image ? (
                          <img
                            src={product.image}
                            alt={product.name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-contain group-hover:scale-105 transition-transform duration-200"
                          />
                        ) : (
                          <ShoppingBag className="h-11 w-11 text-[#CBD5E1]" />
                        )}
                      </div>

                      <div className="p-3 flex flex-col gap-1">
                        <div className="text-[10.5px] font-semibold text-[#64748B] truncate">
                          {product.category} · {product.sku}
                        </div>
                        <button
                          type="button"
                          onClick={() => setQuickViewProduct(product)}
                          className="text-right text-[13px] sm:text-[13.5px] font-extrabold text-[#17182D] line-clamp-2 leading-snug hover:text-[#159447]"
                        >
                          {product.name}
                        </button>
                        <div className="text-[10.5px] text-[#64748B] tabular-nums flex items-center justify-between gap-2">
                          {outOfStock ? (
                            <span className="text-[#DC2626] font-bold">غير متوفر حالياً</span>
                          ) : (
                            <span className="text-[#159447] font-bold">
                              متوفر ({product.stock})
                            </span>
                          )}
                          {product.images && product.images.length > 1 && (
                            <span className="text-[#64748B] font-semibold">
                              {product.images.length} صور
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="px-3 pb-3 pt-1 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[15px] sm:text-[16px] font-extrabold text-[#DC2626] tabular-nums">
                          {formatMoney(product.price)}{' '}
                          <span className="text-[11px] font-bold">د.ل</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => addToCart(product, 1)}
                        aria-label={`أضف ${product.name} للسلة`}
                        className="h-9 px-3 rounded-xl bg-[#159447] hover:bg-[#12803C] text-white text-[11.5px] font-extrabold flex items-center gap-1.5 shrink-0 disabled:bg-[#CBD5E1] disabled:text-[#64748B] transition-colors"
                      >
                        <ShoppingCart className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">أضف</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Store Footer Trust Strip */}
        <footer className="mt-2 rounded-2xl bg-white border border-[#E5E7EB] p-4 flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#475569]">
          <div className="flex items-center gap-2 font-bold text-[#17182D]">
            <ShieldCheck className="h-4.5 w-4.5 text-[#159447]" />
            <span>{storeMeta.storeName} · منتجات أصلية وأسعار محدثة من المنظومة</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[11.5px]">
            {storeMeta.storePhone && (
              <span className="flex items-center gap-1 tabular-nums" dir="ltr">
                <Phone className="h-3.5 w-3.5 text-[#159447]" />
                {storeMeta.storePhone}
              </span>
            )}
            {storeMeta.storeAddress && (
              <span className="flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-[#159447]" />
                {storeMeta.storeAddress}
              </span>
            )}
          </div>
        </footer>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="تنقل المتجر"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E5E7EB] px-2 pt-1.5 pb-[max(env(safe-area-inset-bottom),8px)] grid grid-cols-5 items-center text-[10.5px] font-bold"
      >
        <button
          type="button"
          onClick={() => {
            setWishlistOnly(false);
            setSelectedCategory('الكل');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`flex flex-col items-center gap-0.5 py-1 ${
            !wishlistOnly ? 'text-[#159447]' : 'text-[#64748B]'
          }`}
        >
          <Home className="h-4.5 w-4.5" />
          <span>الرئيسية</span>
        </button>

        <button
          type="button"
          onClick={() => setWishlistOnly((v) => !v)}
          className={`flex flex-col items-center gap-0.5 py-1 ${
            wishlistOnly ? 'text-[#DC2626]' : 'text-[#64748B]'
          }`}
        >
          <Heart className="h-4.5 w-4.5" />
          <span>المفضلة</span>
        </button>

        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="relative flex flex-col items-center gap-0.5 py-1 text-[#159447]"
        >
          <div className="h-9 w-9 -mt-3 rounded-full bg-[#159447] text-white flex items-center justify-center shadow-md">
            <ShoppingCart className="h-4.5 w-4.5" />
          </div>
          <span>السلة ({cartCount})</span>
        </button>

        <button
          type="button"
          onClick={() => (customer ? setOrdersModalOpen(true) : setAuthModalOpen('login'))}
          className="flex flex-col items-center gap-0.5 py-1 text-[#64748B]"
        >
          <PackageCheck className="h-4.5 w-4.5" />
          <span>طلباتي</span>
        </button>

        <button
          type="button"
          onClick={() => (customer ? setWalletModalOpen(true) : setAuthModalOpen('login'))}
          className="flex flex-col items-center gap-0.5 py-1 text-[#64748B]"
        >
          <User className="h-4.5 w-4.5" />
          <span>{customer ? 'محفظتي' : 'حسابي'}</span>
        </button>
      </nav>

      {/* Slide-Over Cart & Checkout Drawer */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#17182D]/50 backdrop-blur-xs"
          onClick={() => setCartOpen(false)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] h-full bg-white shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-4 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5 text-[#159447]" />
                <h3 className="text-[15.5px] font-extrabold text-[#17182D]">
                  سلة المشتريات ({cartCount})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="إغلاق السلة"
                className="h-8 w-8 rounded-full bg-[#F1F5F9] flex items-center justify-center text-[#334155]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3 pos-scroll">
              {resolvedCart.length === 0 ? (
                <div className="py-16 text-center flex flex-col items-center gap-2 text-[#64748B]">
                  <ShoppingBag className="h-10 w-10 text-[#CBD5E1]" />
                  <div className="text-[14px] font-bold text-[#17182D]">سلة التسوق فارغة</div>
                  <p className="text-[12px]">أضف المنتجات التي ترغب بها من القائمة.</p>
                </div>
              ) : (
                <>
                  {resolvedCart.map(({ product, quantity }) => {
                    const unitPrice = resolveShopUnitPrice(product, quantity);
                    return (
                      <div
                        key={product.id}
                        className="rounded-2xl border border-[#E5E7EB] p-3 flex items-center gap-3"
                      >
                        <div className="h-14 w-14 rounded-xl bg-[#F8FAFC] flex items-center justify-center shrink-0 overflow-hidden">
                          {product.image ? (
                            <img
                              src={product.image}
                              alt={product.name}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <ShoppingBag className="h-6 w-6 text-[#94A3B8]" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="text-[13px] font-extrabold text-[#17182D] truncate">
                            {product.name}
                          </div>
                          <div className="text-[12px] font-bold text-[#159447] tabular-nums mt-0.5">
                            {formatMoney(unitPrice)} د.ل
                          </div>
                          <div className="mt-1.5 flex items-center gap-2">
                            <div className="flex items-center rounded-lg border border-[#CBD5E1] h-7">
                              <button
                                type="button"
                                onClick={() => updateCartQty(product.id, -1, product.stock)}
                                className="w-7 h-full flex items-center justify-center text-[#334155]"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="w-7 text-center text-[12px] font-extrabold tabular-nums">
                                {quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateCartQty(product.id, 1, product.stock)}
                                className="w-7 h-full flex items-center justify-center text-[#334155]"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => updateCartQty(product.id, -quantity, product.stock)}
                              aria-label="حذف"
                              className="text-[#DC2626] p-1 hover:bg-[#FFF5F5] rounded-lg"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="text-[13.5px] font-extrabold text-[#17182D] tabular-nums shrink-0">
                          {formatMoney(unitPrice * quantity)} د.ل
                        </div>
                      </div>
                    );
                  })}

                  <form id="shop-checkout-form" onSubmit={handlePlaceOrder} className="mt-2 flex flex-col gap-3">
                    <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 flex flex-col gap-2.5">
                      <div className="text-[13px] font-extrabold text-[#17182D]">بيانات التوصيل</div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[11px] font-bold text-[#475569] block mb-1">
                            المدينة
                          </label>
                          <select
                            value={checkoutCity}
                            onChange={(e) => setCheckoutCity(e.target.value)}
                            className="w-full h-9 rounded-xl border border-[#CBD5E1] bg-white px-2.5 text-[12.5px] font-semibold"
                          >
                            {LIBYAN_CITIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="text-[11px] font-bold text-[#475569] block mb-1">
                            حساب الزبون
                          </label>
                          {customer ? (
                            <div className="h-9 rounded-xl bg-white border border-[#CBD5E1] px-2.5 flex items-center text-[11.5px] font-bold text-[#159447] truncate">
                              {customer.fullName}
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setAuthModalOpen('login')}
                              className="w-full h-9 rounded-xl bg-[#159447] text-white text-[11.5px] font-bold"
                            >
                              سجّل بالهاتف الآن
                            </button>
                          )}
                        </div>
                      </div>

                      <div>
                        <label className="text-[11px] font-bold text-[#475569] block mb-1">
                          العنوان بالتفصيل
                        </label>
                        <input
                          type="text"
                          required
                          value={shippingAddress}
                          onChange={(e) => setShippingAddress(e.target.value)}
                          placeholder="الشارع / أقرب نقطة دالة..."
                          className="w-full h-9 rounded-xl border border-[#CBD5E1] bg-white px-3 text-[12.5px]"
                        />
                      </div>

                      <div>
                        <input
                          type="text"
                          value={orderNotes}
                          onChange={(e) => setOrderNotes(e.target.value)}
                          placeholder="ملاحظات إضافية للمندوب (اختياري)"
                          className="w-full h-9 rounded-xl border border-[#CBD5E1] bg-white px-3 text-[12px]"
                        />
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 flex flex-col gap-2">
                      <div className="text-[13px] font-extrabold text-[#17182D]">طريقة الدفع</div>

                      <label
                        className={`rounded-xl border p-2.5 flex items-center justify-between cursor-pointer ${
                          paymentMethod === 'wallet'
                            ? 'bg-white border-[#159447]'
                            : 'bg-white/60 border-[#E2E8F0]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="shopPaymentMethod"
                            checked={paymentMethod === 'wallet'}
                            onChange={() => setPaymentMethod('wallet')}
                            className="accent-[#159447]"
                          />
                          <div>
                            <div className="text-[12.5px] font-bold text-[#17182D] flex items-center gap-1.5">
                              <Wallet className="h-3.5 w-3.5 text-[#159447]" />
                              <span>الدفع من محفظة المتجر</span>
                            </div>
                            <div className="text-[11px] text-[#64748B] tabular-nums">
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
                            className="text-[11px] font-extrabold text-[#159447] underline"
                          >
                            شحن المحفظة
                          </button>
                        )}
                      </label>

                      <label
                        className={`rounded-xl border p-2.5 flex flex-col gap-2 cursor-pointer ${
                          paymentMethod === 'mypay'
                            ? 'bg-white border-[#159447]'
                            : 'bg-white/60 border-[#E2E8F0]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="shopPaymentMethod"
                            checked={paymentMethod === 'mypay'}
                            onChange={() => setPaymentMethod('mypay')}
                            className="accent-[#159447]"
                          />
                          <div className="text-[12.5px] font-bold text-[#17182D] flex items-center gap-1.5">
                            <CreditCard className="h-3.5 w-3.5 text-[#3155F5]" />
                            <span>دفع إلكتروني مباشر (MyPay)</span>
                          </div>
                        </div>
                        {paymentMethod === 'mypay' && (
                          <select
                            value={selectedGateway}
                            onChange={(e) => setSelectedGateway(e.target.value as MyPayGatewayAlias)}
                            className="w-full h-9 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12px] font-bold"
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
                            ? 'bg-white border-[#159447]'
                            : 'bg-white/60 border-[#E2E8F0]'
                        }`}
                      >
                        <input
                          type="radio"
                          name="shopPaymentMethod"
                          checked={paymentMethod === 'cod'}
                          onChange={() => setPaymentMethod('cod')}
                          className="accent-[#159447]"
                        />
                        <div className="text-[12.5px] font-bold text-[#17182D] flex items-center gap-1.5">
                          <Banknote className="h-3.5 w-3.5 text-[#D97706]" />
                          <span>الدفع نقداً عند الاستلام</span>
                        </div>
                      </label>
                    </div>
                  </form>
                </>
              )}
            </div>

            {resolvedCart.length > 0 && (
              <div className="border-t border-[#E5E7EB] bg-white p-4 flex flex-col gap-2.5">
                <div className="text-[12px] flex flex-col gap-1">
                  <div className="flex justify-between text-[#64748B]">
                    <span>المجموع الفرعي</span>
                    <span className="font-bold tabular-nums">{formatMoney(cartTotals.subtotal)} د.ل</span>
                  </div>
                  {storeMeta.taxEnabled && (
                    <div className="flex justify-between text-[#64748B]">
                      <span>الضريبة ({Math.round(storeMeta.taxRate * 100)}%)</span>
                      <span className="font-bold tabular-nums">{formatMoney(cartTotals.taxAmount)} د.ل</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[15px] font-extrabold text-[#17182D] pt-1 border-t border-[#F1F5F9]">
                    <span>الإجمالي النهائي</span>
                    <span className="text-[#159447] tabular-nums">
                      {formatMoney(cartTotals.grandTotal)} د.ل
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  form="shop-checkout-form"
                  disabled={placingOrder}
                  className="h-11 rounded-xl bg-[#159447] hover:bg-[#12803C] text-white text-[13.5px] font-extrabold flex items-center justify-center gap-2 disabled:opacity-60"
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
