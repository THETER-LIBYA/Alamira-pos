import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Banknote,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Headphones,
  Heart,
  Home,
  LayoutGrid,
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
  SlidersHorizontal,
  Trash2,
  Truck,
  User,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import shopHeroSmartphonesImg from '../assets/images/shop_hero_smartphones_1797434244972.jpg';
import shopManifestHeroImg from '../assets/images/shop_manifest_hero_1797500138206.jpg';
import shopEditorialAudioImg from '../assets/images/shop_editorial_audio_1797500136215.jpg';
import shopEditorialWearablesImg from '../assets/images/shop_editorial_wearables_1797500137244.jpg';
import shopPromoEarbudsImg from '../assets/images/shop_promo_earbuds_1797434242597.jpg';
import shopPromoSmartwatchImg from '../assets/images/shop_promo_smartwatch_1797434245444.jpg';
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
import {
  fetchPublicCatalogFromBrowserFallback,
  sanitizePublicStoreSubtitle,
} from '../utils/shopCloudFallback';
import { isSupabaseConfigured } from '../utils/supabaseClient';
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

interface HeroSlideItem {
  eyebrow: string;
  titleTop: string;
  titleHighlight: string;
  subtitle: string;
  ctaLabel: string;
  image: string;
  filterKeyword?: string;
}

const HERO_SLIDES: HeroSlideItem[] = [
  {
    eyebrow: 'التشكيلة الجديدة · ضمان المحل الأصلي',
    titleTop: 'أحدث الهواتف الذكية',
    titleHighlight: 'والإكسسوارات الأصلية',
    subtitle:
      'اختيارات منتقاة بعناية بأعلى جودة تشغيلية وأسعار منافسة، مع توصيل سريع لجميع المدن الليبية.',
    ctaLabel: 'تسوق التشكيلة',
    image: shopHeroSmartphonesImg,
  },
  {
    eyebrow: 'صوتيات نقية · عزل متطور',
    titleTop: 'سماعات لاسلكية',
    titleHighlight: 'بأداء احترافي يدوم',
    subtitle: 'تجربة استماع واضحة وبطارية تدوم طوال اليوم مع فحص وضمان فوري قبل الشحن.',
    ctaLabel: 'استعرض الصوتيات',
    image: shopEditorialAudioImg,
    filterKeyword: 'سماع',
  },
  {
    eyebrow: 'ملحقات ذكية · شحن سريع آمن',
    titleTop: 'ساعات وشواحن أصلية',
    titleHighlight: 'تواكب يومك بثقة',
    subtitle: 'حماية ذكية لبطارية هاتفك وأجهزة قابلة للارتداء بتقنيات متطورة.',
    ctaLabel: 'اكتشف الملحقات',
    image: shopEditorialWearablesImg,
    filterKeyword: 'إلكترون',
  },
];

function resolveShopUnitPrice(product: ShopProductDTO, qty: number): number {
  if (!product.priceTiers || product.priceTiers.length === 0) return product.price;
  const sorted = [...product.priceTiers].sort((a, b) => b.minQty - a.minQty);
  const matched = sorted.find((t) => qty >= t.minQty);
  return matched ? matched.price : product.price;
}

export const ShopStorefront: React.FC = () => {
  const [storeMeta, setStoreMeta] = useState<ShopStoreMeta>({
    storeName: 'الأميرة للهاتف النقال',
    storeSubtitle: 'أحدث الهواتف والإكسسوارات الأصلية · جودة وثقة',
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
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);

  // Customer session (HttpOnly server cookie + in-memory React state)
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
  const [bannerMsg, setBannerMsg] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const categoriesRef = useRef<HTMLElement | null>(null);
  const catalogGridRef = useRef<HTMLElement | null>(null);
  const dealsGridRef = useRef<HTMLElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const showBanner = useCallback(
    (text: string, type: 'success' | 'error' | 'info' = 'info') => {
      setBannerMsg({ text, type });
      window.setTimeout(() => {
        setBannerMsg((prev) => (prev?.text === text ? null : prev));
      }, 4200);
    },
    []
  );

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
    } catch {
      // Ignore storage failures
    }
  }, [wishlistIds]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage failures
    }
  }, [cart]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setHeroSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, []);

  const loadCatalogAndConfig = useCallback(async () => {
    try {
      const [catRes, cfgRes] = await Promise.all([
        fetch('/api/shop/catalog', { cache: 'no-store' }),
        fetch('/api/shop/config', { cache: 'no-store' }),
      ]);
      let serverCatalogProducts: ShopProductDTO[] = [];
      let serverSupaConfigured = false;
      if (catRes.ok) {
        const data = (await catRes.json()) as {
          store?: ShopStoreMeta;
          products?: ShopProductDTO[];
          categories?: string[];
          supabaseConfigured?: boolean;
        };
        serverSupaConfigured = Boolean(data.supabaseConfigured);
        if (data.store) {
          setStoreMeta({
            ...data.store,
            storeSubtitle: sanitizePublicStoreSubtitle(data.store.storeSubtitle),
          });
        }
        if (Array.isArray(data.products)) {
          serverCatalogProducts = data.products;
          setProducts(data.products);
        }
        if (Array.isArray(data.categories)) setCategories(data.categories);
      }

      if (
        (!catRes.ok || !serverSupaConfigured || serverCatalogProducts.length === 0) &&
        isSupabaseConfigured
      ) {
        const fallback = await fetchPublicCatalogFromBrowserFallback();
        if (fallback) {
          if (fallback.store) setStoreMeta(fallback.store);
          if (fallback.products.length > 0 || serverCatalogProducts.length === 0) {
            setProducts(fallback.products);
            setCategories(fallback.categories);
          }
        }
      }

      if (cfgRes.ok) {
        const cfg = (await cfgRes.json()) as { gateways?: ShopGatewayOption[] };
        if (Array.isArray(cfg.gateways) && cfg.gateways.length > 0) {
          setGateways(cfg.gateways);
        }
      }
    } catch {
      if (isSupabaseConfigured) {
        const fallback = await fetchPublicCatalogFromBrowserFallback();
        if (fallback) {
          if (fallback.store) setStoreMeta(fallback.store);
          setProducts(fallback.products);
          setCategories(fallback.categories);
        }
      }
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

  const categoryTiles = useMemo(() => {
    const tiles: { name: string; image: string; count: number }[] = [
      {
        name: 'الكل',
        image: products[0]?.image || shopManifestHeroImg,
        count: products.length,
      },
    ];
    for (const cat of categories) {
      const catProds = products.filter((p) => p.category === cat);
      const repImg =
        catProds.find((p) => p.image && !brokenImgIds[p.id])?.image ||
        shopEditorialWearablesImg;
      tiles.push({
        name: cat,
        image: repImg,
        count: catProds.length,
      });
    }
    return tiles;
  }, [categories, products, brokenImgIds]);

  const hasActiveFilter = Boolean(
    wishlistOnly || selectedCategory !== 'الكل' || searchQuery.trim() || sortMode !== 'featured'
  );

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

    if (sortMode === 'price_asc') return [...list].sort((a, b) => a.price - b.price);
    if (sortMode === 'price_desc') return [...list].sort((a, b) => b.price - a.price);
    if (sortMode === 'in_stock') return [...list].sort((a, b) => b.stock - a.stock);
    return list;
  }, [products, wishlistOnly, wishlistIds, selectedCategory, searchQuery, sortMode]);

  const featuredProducts = useMemo(() => {
    if (hasActiveFilter) return filteredProducts;
    return filteredProducts.slice(0, 8);
  }, [filteredProducts, hasActiveFilter]);

  const secondaryDealsProducts = useMemo(() => {
    if (hasActiveFilter) return [];
    const remaining = filteredProducts.slice(8);
    if (remaining.length > 0) return remaining;
    return [];
  }, [filteredProducts, hasActiveFilter]);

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
    }, 1000);
    showBanner(`تمت إضافة "${product.name}" إلى السلة`, 'success');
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
      // Ignore logout request errors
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

  const clearAllFilters = () => {
    setSelectedCategory('الكل');
    setWishlistOnly(false);
    setSearchQuery('');
    setSortMode('featured');
  };

  const activeSlide = HERO_SLIDES[heroSlideIdx] || HERO_SLIDES[0];
  const shortStoreBrand = storeMeta.storeName.split(' ')[0] || 'الأميرة';
  const customerInitial = customer?.fullName?.trim()?.slice(0, 1) || '';

  const renderProductCard = (product: ShopProductDTO) => {
    const isWished = wishlistIds.includes(product.id);
    const outOfStock = product.stock <= 0;
    const inCartQty = cartQtyById.get(product.id) ?? 0;
    const wasJustAdded = justAddedId === product.id;
    const hasValidImg = Boolean(product.image) && !brokenImgIds[product.id];
    const secondaryImg =
      product.images && product.images.length > 1 ? product.images[1] : undefined;
    const hasTierDeal = Boolean(product.priceTiers && product.priceTiers.length > 0);
    const firstTier = hasTierDeal ? product.priceTiers![0] : null;
    const discountPct =
      firstTier && product.price > firstTier.price
        ? Math.round(((product.price - firstTier.price) / product.price) * 100)
        : 0;

    return (
      <article
        key={product.id}
        className="group bg-white rounded-2xl border border-[#E6E9EF] overflow-hidden flex flex-col justify-between p-2.5 sm:p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#B6E4C9] hover:shadow-[0_12px_28px_rgba(13,92,46,0.08)]"
      >
        <div>
          {/* Studio Product Canvas (70% card real estate focus) */}
          <div
            onClick={() => setQuickViewProduct(product)}
            className="relative aspect-[4/3] sm:aspect-square rounded-xl bg-[#F5F6F8] overflow-hidden cursor-pointer flex items-center justify-center p-3"
          >
            {/* Wishlist Action Button (top-left in RTL, 40px accessible touch target) */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleWishlist(product.id);
              }}
              aria-label={isWished ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
              className="absolute top-2 left-2 z-10 h-9 w-9 rounded-full bg-white/95 shadow-xs border border-[#ECEEF2] flex items-center justify-center text-[#374151] hover:text-[#DC2626] transition-colors"
            >
              <Heart
                className={`h-4 w-4 ${isWished ? 'fill-[#DC2626] text-[#DC2626]' : ''}`}
              />
            </button>

            {/* At most 1 quiet rectangular corner marker (never noisy multi-badge stacks) */}
            {outOfStock ? (
              <span className="absolute top-2 right-2 z-10 rounded-md bg-[#111827] px-2 py-0.5 text-[10.5px] font-bold text-white">
                نفذت الكمية
              </span>
            ) : discountPct > 0 ? (
              <span className="absolute top-2 right-2 z-10 rounded-md bg-[#E8F8EE] border border-[#BDE5CC] px-2 py-0.5 text-[10.5px] font-extrabold text-[#0D5C2E] tabular-nums">
                جملة -{discountPct}%
              </span>
            ) : null}

            {hasValidImg ? (
              <>
                <img
                  src={product.image}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setBrokenImgIds((prev) => ({ ...prev, [product.id]: true }))
                  }
                  className={`h-full w-full object-contain transition-all duration-300 ${
                    secondaryImg
                      ? 'group-hover:opacity-0 group-hover:scale-105'
                      : 'group-hover:scale-[1.04]'
                  }`}
                />
                {secondaryImg && (
                  <img
                    src={secondaryImg}
                    alt={`${product.name} صورة إضافية`}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 p-3 h-full w-full object-contain opacity-0 group-hover:opacity-100 group-hover:scale-[1.03] transition-all duration-300"
                  />
                )}
              </>
            ) : (
              <div className="h-full w-full flex flex-col items-center justify-center gap-1.5 text-[#6B7280] bg-[#EEF1F5] rounded-xl px-3 text-center">
                <ShoppingBag className="h-8 w-8 text-[#9CA3AF]" />
                <span className="text-[11px] font-bold text-[#4B5563] line-clamp-2">
                  {product.name}
                </span>
              </div>
            )}
          </div>

          {/* Unboxed Metadata + Clean Typography Hierarchy */}
          <div className="pt-3 pb-2 px-1 flex flex-col gap-1">
            <div className="text-[11px] font-semibold text-[#6B7280] tabular-nums truncate">
              {product.category}{' '}
              <span aria-hidden="true">·</span>{' '}
              {outOfStock ? (
                <span className="text-[#DC2626]">غير متوفر</span>
              ) : (
                <span className="text-[#0D5C2E]">متوفر {product.stock}</span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setQuickViewProduct(product)}
              className="w-full text-right text-[14px] sm:text-[15px] font-extrabold text-[#111827] leading-snug line-clamp-2 min-h-[2.6em] hover:text-[#0D5C2E] transition-colors"
            >
              {product.name}
            </button>

            <div className="pt-0.5 flex items-baseline justify-between gap-2 tabular-nums">
              <div className="text-[16px] sm:text-[17.5px] font-extrabold text-[#0D5C2E]">
                {formatMoney(product.price)}{' '}
                <span className="text-[12px] font-bold text-[#4B5563]">د.ل</span>
              </div>
              {firstTier && (
                <span className="text-[10.5px] font-bold text-[#6B7280] truncate">
                  من {formatMoney(firstTier.price)} للجملة
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Cart Footer: Direct Stepper when in cart, solid emerald CTA otherwise */}
        {inCartQty > 0 && !outOfStock ? (
          <div className="mt-1.5 h-10 rounded-xl border border-[#0D5C2E] bg-[#F2FBF5] flex items-center justify-between px-1.5">
            <button
              type="button"
              onClick={() => updateCartQty(product.id, 1, product.stock)}
              disabled={inCartQty >= product.stock}
              aria-label={`زيادة كمية ${product.name}`}
              className="h-8 w-8 rounded-lg bg-[#0D5C2E] hover:bg-[#0A4824] text-white flex items-center justify-center disabled:opacity-40 transition-colors shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="flex-1 text-center text-[12px] font-extrabold text-[#0D5C2E] tabular-nums whitespace-nowrap px-1"
            >
              في السلة ({inCartQty})
            </button>
            <button
              type="button"
              onClick={() => updateCartQty(product.id, -1, product.stock)}
              aria-label={`تقليل كمية ${product.name}`}
              className="h-8 w-8 rounded-lg bg-white border border-[#CDE6D6] hover:bg-[#FEECEC] hover:text-[#DC2626] text-[#0D5C2E] flex items-center justify-center transition-colors shrink-0"
            >
              {inCartQty === 1 ? (
                <Trash2 className="h-3.5 w-3.5" />
              ) : (
                <Minus className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={outOfStock}
            onClick={() => addToCart(product, 1)}
            aria-label={`أضف ${product.name} للسلة`}
            className={`mt-1.5 w-full h-10 rounded-xl text-[12.5px] font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors disabled:bg-[#F3F4F6] disabled:text-[#9CA3AF] ${
              wasJustAdded
                ? 'bg-[#16A34A] text-white'
                : 'bg-[#0D5C2E] hover:bg-[#0A4824] text-white'
            }`}
          >
            {wasJustAdded ? (
              <>
                <Check className="h-4 w-4 shrink-0" />
                <span>تمت الإضافة</span>
              </>
            ) : (
              <>
                <ShoppingCart className="h-3.5 w-3.5 shrink-0" />
                <span>{outOfStock ? 'نفذت الكمية' : 'أضف إلى السلة'}</span>
              </>
            )}
          </button>
        )}
      </article>
    );
  };

  return (
    <div
      dir="rtl"
      className="min-h-[100dvh] bg-[#F6F7F9] text-[#111827] flex flex-col pb-[72px] lg:pb-0"
    >
      {/* ========================================================================
       * Clean Single-Row 3-Zone Sticky Header (<= 60px height)
       * ======================================================================== */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E8EBEF]">
        <div className="max-w-[1280px] mx-auto px-3.5 sm:px-6 h-14 sm:h-[60px] flex items-center justify-between gap-3">
          {/* Zone 1 (Right / Start): Brand Mark & Single-Line Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              clearAllFilters();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 shrink-0 focus-visible:outline-none"
          >
            <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-[#072B15] p-1 border border-[#0D5C2E] flex items-center justify-center shrink-0">
              <img
                src="/logo.png"
                alt={storeMeta.storeName}
                referrerPolicy="no-referrer"
                className="h-full w-full rounded-lg object-contain bg-white"
              />
            </div>
            <span className="font-[Tajawal] text-[16px] sm:text-[18px] font-extrabold tracking-tight text-[#111827] whitespace-nowrap">
              {shortStoreBrand}{' '}
              <span className="text-[#0D5C2E]">Store</span>
            </span>
          </a>

          {/* Zone 2 (Center, Desktop): 4 Single-Line Navigation Links */}
          <nav
            aria-label="التنقل الرئيسي للمتجر"
            className="hidden lg:flex items-center gap-7 text-[13.5px] font-bold text-[#374151]"
          >
            <button
              type="button"
              onClick={() => {
                clearAllFilters();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#0D5C2E] ${
                !hasActiveFilter ? 'text-[#0D5C2E] font-extrabold' : ''
              }`}
            >
              الرئيسية
            </button>
            <button
              type="button"
              onClick={() =>
                categoriesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#0D5C2E]"
            >
              الأقسام
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('الكل');
                setWishlistOnly(false);
                catalogGridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#0D5C2E]"
            >
              المنتجات
            </button>
            <button
              type="button"
              onClick={() => (customer ? setOrdersModalOpen(true) : setAuthModalOpen('login'))}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#0D5C2E] flex items-center gap-1.5"
            >
              <span>طلباتي</span>
              {orders.length > 0 && (
                <span className="text-[11px] font-extrabold text-[#0D5C2E] tabular-nums">
                  ({orders.length})
                </span>
              )}
            </button>
          </nav>

          {/* Zone 3 (Left / End): Wishlist, Account/Wallet, Primary Cart CTA */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setWishlistOnly((v) => !v);
                catalogGridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              aria-label="المفضلة"
              className={`relative h-9 w-9 sm:h-10 sm:w-10 rounded-xl flex items-center justify-center transition-colors shrink-0 ${
                wishlistOnly
                  ? 'bg-[#FEF2F2] text-[#DC2626]'
                  : 'text-[#374151] hover:bg-[#F3F4F6]'
              }`}
            >
              <Heart className={`h-4.5 w-4.5 ${wishlistOnly ? 'fill-[#DC2626]' : ''}`} />
              {wishlistIds.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-[#DC2626] text-white text-[9.5px] font-extrabold flex items-center justify-center tabular-nums">
                  {wishlistIds.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => (customer ? setWalletModalOpen(true) : setAuthModalOpen('login'))}
              className="h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-[#111827] text-[12px] sm:text-[12.5px] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              {customer ? (
                <>
                  <span className="h-6 w-6 rounded-lg bg-[#EAF8EE] text-[#0D5C2E] text-[11.5px] font-extrabold flex items-center justify-center shrink-0">
                    {customerInitial || 'ع'}
                  </span>
                  <span className="hidden sm:inline truncate max-w-[90px]">
                    {customer.fullName}
                  </span>
                  <span className="text-[#0D5C2E] font-extrabold tabular-nums">
                    {formatMoney(customer.walletBalance)} د.ل
                  </span>
                </>
              ) : (
                <>
                  <User className="h-4 w-4 text-[#0D5C2E] shrink-0" />
                  <span className="hidden sm:inline">حسابي / المحفظة</span>
                  <span className="sm:hidden">دخول</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label="سلة التسوق"
              className="hidden lg:flex h-10 px-4 rounded-xl bg-[#0D5C2E] hover:bg-[#0A4824] text-white text-[13px] font-extrabold items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
            >
              <ShoppingCart className="h-4 w-4 shrink-0" />
              <span>السلة</span>
              <span className="tabular-nums text-[#BBF7D0]">({cartCount})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Floating Toast Notification */}
      <AnimatePresence>
        {bannerMsg && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.18 }}
            className="fixed top-[68px] left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-[440px]"
          >
            <div
              className={`rounded-xl px-4 py-2.5 text-center text-[12.5px] font-bold text-white shadow-lg ${
                bannerMsg.type === 'success'
                  ? 'bg-[#0D5C2E]'
                  : bannerMsg.type === 'error'
                  ? 'bg-[#DC2626]'
                  : 'bg-[#111827]'
              }`}
            >
              {bannerMsg.text}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ========================================================================
       * Main Storefront Content Canvas
       * ======================================================================== */}
      <main
        id="top"
        className="max-w-[1280px] w-full mx-auto px-3.5 sm:px-6 pt-4 sm:pt-6 pb-12 flex flex-col gap-6 sm:gap-8"
      >
        {/* 1. Unified Search & Camera Barcode Utility Bar */}
        <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-[0_2px_8px_rgba(17,24,39,0.03)] h-12 px-3.5 flex items-center gap-2.5 focus-within:border-[#0D5C2E] transition-colors">
          <Search className="h-4.5 w-4.5 text-[#6B7280] shrink-0" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث عن هاتف، ملحق، ماركة، أو رقم باركود..."
            className="flex-1 min-w-0 h-full bg-transparent text-[13px] sm:text-[13.5px] font-medium text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="مسح البحث"
              className="h-7 w-7 rounded-lg bg-[#F3F4F6] text-[#4B5563] flex items-center justify-center shrink-0 hover:bg-[#E5E7EB]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            title="مسح الباركود بالكاميرا"
            aria-label="مسح الباركود بالكاميرا"
            className="h-8.5 px-2.5 rounded-xl bg-[#EAF8EE] hover:bg-[#D8F3E0] text-[#0D5C2E] text-[11.5px] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <ScanBarcode className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">مسح باركود</span>
          </button>
        </div>

        {/* 2. Asymmetric Split Emerald Editorial Hero (Above-the-Fold Anchor) */}
        <section
          aria-label="العرض الرئيسي للمتجر"
          className="relative overflow-hidden rounded-[24px] bg-[#062413] text-white shadow-[0_16px_36px_rgba(6,36,19,0.16)]"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-[240px] sm:min-h-[320px] lg:min-h-[380px]">
            {/* Editorial Copy Column */}
            <div className="lg:col-span-7 relative z-10 p-6 sm:p-9 lg:p-12 flex flex-col justify-between gap-5">
              <AnimatePresence mode="wait">
                <motion.div
                  key={heroSlideIdx}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.25 }}
                  className="flex flex-col items-start gap-3"
                >
                  <span className="text-[11px] sm:text-[12px] font-extrabold tracking-wide text-[#84E840]">
                    {activeSlide.eyebrow}
                  </span>

                  <h1 className="font-[Tajawal] text-[24px] sm:text-[34px] lg:text-[42px] font-extrabold leading-[1.18] text-white [text-wrap:balance]">
                    {activeSlide.titleTop}{' '}
                    <span className="text-[#84E840] block">{activeSlide.titleHighlight}</span>
                  </h1>

                  <p className="text-[12.5px] sm:text-[14.5px] text-white/80 leading-relaxed max-w-[500px]">
                    {activeSlide.subtitle}
                  </p>
                </motion.div>
              </AnimatePresence>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (activeSlide.filterKeyword) {
                        const matchedCat = categories.find((c) =>
                          c.includes(activeSlide.filterKeyword!)
                        );
                        scrollToCatalog(matchedCat || 'الكل');
                      } else {
                        scrollToCatalog('الكل');
                      }
                    }}
                    className="h-11 px-6 rounded-xl bg-[#72DF28] hover:bg-[#62C91E] text-[#052E16] text-[13.5px] font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors shadow-md"
                  >
                    <span>{activeSlide.ctaLabel}</span>
                    <ChevronLeft className="h-4 w-4 shrink-0" />
                  </button>

                  {products.length > 0 && (
                    <span className="text-[12px] font-bold text-white/75 tabular-nums whitespace-nowrap">
                      {products.length} منتج جاهز للشحن
                    </span>
                  )}
                </div>

                {/* Slide Controls */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="الشريحة السابقة"
                    onClick={() =>
                      setHeroSlideIdx((idx) => (idx - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)
                    }
                    className="h-8 w-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <div className="flex items-center gap-1.5 px-1">
                    {HERO_SLIDES.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        aria-label={`الشريحة ${idx + 1}`}
                        onClick={() => setHeroSlideIdx(idx)}
                        className={`h-1.5 rounded-full transition-all ${
                          idx === heroSlideIdx
                            ? 'w-5 bg-[#72DF28]'
                            : 'w-1.5 bg-white/35 hover:bg-white/65'
                        }`}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    aria-label="الشريحة التالية"
                    onClick={() => setHeroSlideIdx((idx) => (idx + 1) % HERO_SLIDES.length)}
                    className="h-8 w-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Hardware Studio Photo Frame */}
            <div className="lg:col-span-5 relative min-h-[180px] sm:min-h-[240px] lg:min-h-full overflow-hidden">
              <img
                src={activeSlide.image}
                alt={activeSlide.titleTop}
                referrerPolicy="no-referrer"
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-700"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-l from-[#062413] via-[#062413]/30 to-transparent"
              />
            </div>
          </div>
        </section>

        {/* 3. Hairline Store Assurance Strip */}
        <section
          aria-label="ضمانات المتجر"
          className="bg-white rounded-2xl border border-[#E6E9EF] grid grid-cols-2 lg:grid-cols-4 divide-x divide-x-reverse divide-y lg:divide-y-0 divide-[#F0F2F5]"
        >
          <div className="p-3.5 sm:px-5 flex items-center gap-3">
            <ShieldCheck className="h-5 w-5 text-[#0D5C2E] shrink-0" />
            <div>
              <div className="text-[12.5px] font-extrabold text-[#111827]">منتجات أصلية 100%</div>
              <div className="text-[11px] text-[#6B7280]">فحص وضمان المحل المباشر</div>
            </div>
          </div>

          <div className="p-3.5 sm:px-5 flex items-center gap-3">
            <Zap className="h-5 w-5 text-[#0D5C2E] shrink-0" />
            <div>
              <div className="text-[12.5px] font-extrabold text-[#111827]">دفع فوري وآمن</div>
              <div className="text-[11px] text-[#6B7280]">MyPay، المحفظة، أو عند الاستلام</div>
            </div>
          </div>

          <div className="p-3.5 sm:px-5 flex items-center gap-3">
            <Truck className="h-5 w-5 text-[#0D5C2E] shrink-0" />
            <div>
              <div className="text-[12.5px] font-extrabold text-[#111827]">توصيل لكل ليبيا</div>
              <div className="text-[11px] text-[#6B7280]">شحن سريع لجميع المدن</div>
            </div>
          </div>

          <div className="p-3.5 sm:px-5 flex items-center gap-3">
            <Headphones className="h-5 w-5 text-[#0D5C2E] shrink-0" />
            <div>
              <div className="text-[12.5px] font-extrabold text-[#111827]">خدمة ودعم مباشر</div>
              <div className="text-[11px] text-[#6B7280]">متابعة فورية لحالة طلبك</div>
            </div>
          </div>
        </section>

        {/* 4. Visual Categories Strip («الأقسام») */}
        <section ref={categoriesRef} id="shop-categories" className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h2 className="font-[Tajawal] text-[18px] sm:text-[21px] font-extrabold text-[#111827]">
                تصفح حسب القسم
              </h2>
              <p className="text-[11.5px] text-[#6B7280] mt-0.5">
                اختر القسم المناسب للوصول السريع للمنتجات المتوفرة
              </p>
            </div>

            <button
              type="button"
              onClick={() => scrollToCatalog('الكل')}
              className="text-[12px] font-extrabold text-[#0D5C2E] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>عرض الكل</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-stretch gap-3 overflow-x-auto pb-1.5 pos-scroll">
            {categoryTiles.map((tile) => {
              const isSelected = selectedCategory === tile.name && !wishlistOnly;
              return (
                <button
                  key={tile.name}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(tile.name);
                    setWishlistOnly(false);
                  }}
                  className="w-[88px] sm:w-[108px] shrink-0 flex flex-col items-center gap-1.5 group focus-visible:outline-none"
                >
                  <div
                    className={`w-[88px] h-[88px] sm:w-[108px] sm:h-[108px] rounded-2xl bg-white p-2 overflow-hidden flex items-center justify-center border transition-all ${
                      isSelected
                        ? 'border-[#0D5C2E] ring-2 ring-[#0D5C2E]/15 shadow-xs'
                        : 'border-[#E6E9EF] group-hover:border-[#A7DFC0]'
                    }`}
                  >
                    <img
                      src={tile.image}
                      alt={tile.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain rounded-xl group-hover:scale-105 transition-transform duration-200"
                    />
                  </div>
                  <div className="text-center leading-tight">
                    <span
                      className={`text-[12px] font-extrabold block line-clamp-1 ${
                        isSelected ? 'text-[#0D5C2E]' : 'text-[#1F2937]'
                      }`}
                    >
                      {tile.name}
                    </span>
                    <span className="text-[10.5px] text-[#6B7280] tabular-nums">
                      {tile.count} صنف
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 5. Main Product Catalog Grid */}
        <section ref={catalogGridRef} id="shop-catalog-grid" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-[Tajawal] text-[18px] sm:text-[22px] font-extrabold text-[#111827]">
                {wishlistOnly
                  ? `المنتجات المحفوظة بالمفضلة (${filteredProducts.length})`
                  : selectedCategory === 'الكل'
                  ? searchQuery.trim()
                    ? `نتائج البحث (${filteredProducts.length})`
                    : 'المنتجات المختارة'
                  : `${selectedCategory} (${filteredProducts.length})`}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex items-center">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#6B7280] pointer-events-none absolute right-3" />
                <select
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as CatalogSortMode)}
                  aria-label="ترتيب المنتجات"
                  className="h-9 rounded-xl bg-white border border-[#E5E7EB] pr-8 pl-3 text-[12px] font-bold text-[#1F2937] focus:outline-none focus:border-[#0D5C2E]"
                >
                  <option value="featured">الترتيب: المختارة</option>
                  <option value="price_asc">الأقل سعراً</option>
                  <option value="price_desc">الأعلى سعراً</option>
                  <option value="in_stock">الأكثر توفراً</option>
                </select>
              </div>

              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="h-9 px-3.5 rounded-xl bg-[#EAF8EE] hover:bg-[#D8F3E0] text-[#0D5C2E] text-[12px] font-extrabold whitespace-nowrap"
                >
                  إعادة ضبط
                </button>
              )}
            </div>
          </div>

          {loadingCatalog ? (
            <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-5">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((idx) => (
                <div
                  key={idx}
                  className="h-[300px] sm:h-[340px] rounded-2xl bg-white border border-[#E6E9EF] animate-pulse"
                />
              ))}
            </div>
          ) : featuredProducts.length === 0 ? (
            <div className="rounded-2xl bg-white border border-[#E6E9EF] py-14 px-6 text-center flex flex-col items-center gap-2.5">
              <ShoppingBag className="h-10 w-10 text-[#9CA3AF]" />
              <div className="text-[15px] font-extrabold text-[#111827]">
                لا توجد منتجات مطابقة لخيارات العرض الحالية
              </div>
              <p className="text-[12.5px] text-[#6B7280] max-w-[360px]">
                يمكنك مسح كلمات البحث أو العودة إلى جميع الأقسام لاستعراض كافة المنتجات المتوفرة.
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-1 h-10 px-5 rounded-xl bg-[#0D5C2E] text-white text-[12.5px] font-bold"
              >
                عرض جميع المنتجات
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-5">
              {featuredProducts.map((product) => renderProductCard(product))}
            </div>
          )}
        </section>

        {/* 6. Dual Feature Editorial Showcase */}
        {!hasActiveFilter && products.length > 0 && (
          <section aria-label="عروض مميزة" className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="relative overflow-hidden rounded-2xl bg-[#062413] text-white min-h-[168px] flex items-center p-6 sm:p-7">
              <img
                src={shopPromoEarbudsImg}
                alt="سماعات لاسلكية وصوتيات"
                referrerPolicy="no-referrer"
                className="absolute inset-0 h-full w-full object-cover opacity-70"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-l from-[#062413] via-[#062413]/85 to-[#062413]/25"
              />
              <div className="relative z-10 flex flex-col items-start gap-2.5 max-w-[320px]">
                <span className="text-[11px] font-bold text-[#84E840]">صوتيات أصلية</span>
                <h3 className="font-[Tajawal] text-[19px] sm:text-[22px] font-extrabold leading-snug">
                  سماعات بلوتوث بتقنية عزل الضوضاء
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    const found = categories.find(
                      (c) => c.includes('سماع') || c.includes('إلكترون') || c.includes('صوت')
                    );
                    scrollToCatalog(found || 'الكل');
                  }}
                  className="mt-1 h-9 px-4 rounded-xl bg-white hover:bg-[#F3F4F6] text-[#0D5C2E] text-[12px] font-extrabold inline-flex items-center gap-1 transition-colors"
                >
                  <span>تصفح الآن</span>
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="relative overflow-hidden rounded-2xl bg-[#062413] text-white min-h-[168px] flex items-center p-6 sm:p-7">
              <img
                src={shopPromoSmartwatchImg}
                alt="ساعات ذكية وشواحن"
                referrerPolicy="no-referrer"
                className="absolute inset-0 h-full w-full object-cover opacity-70"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-l from-[#062413] via-[#062413]/85 to-[#062413]/25"
              />
              <div className="relative z-10 flex flex-col items-start gap-2.5 max-w-[320px]">
                <span className="text-[11px] font-bold text-[#84E840]">تقنيات وإكسسوارات</span>
                <h3 className="font-[Tajawal] text-[19px] sm:text-[22px] font-extrabold leading-snug">
                  ساعات ذكية وشواحن فائقة السرعة
                </h3>
                <button
                  type="button"
                  onClick={() => scrollToCatalog('الكل')}
                  className="mt-1 h-9 px-4 rounded-xl bg-[#72DF28] hover:bg-[#62C91E] text-[#052E16] text-[12px] font-extrabold inline-flex items-center gap-1 transition-colors"
                >
                  <span>استكشف التشكيلة</span>
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* 7. Remaining Catalog Items (when catalog has > 8 products) */}
        {secondaryDealsProducts.length > 0 && (
          <section ref={dealsGridRef} className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-[Tajawal] text-[18px] sm:text-[21px] font-extrabold text-[#111827]">
                المزيد من التشكيلة
              </h2>
              <button
                type="button"
                onClick={() => {
                  setSortMode('in_stock');
                  catalogGridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="text-[12px] font-extrabold text-[#0D5C2E] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>الأكثر توفراً</span>
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-5">
              {secondaryDealsProducts.map((product) => renderProductCard(product))}
            </div>
          </section>
        )}

        {/* 8. Clean Storefront Footer */}
        <footer className="mt-2 rounded-2xl bg-white border border-[#E6E9EF] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[12px] text-[#4B5563]">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2 font-extrabold text-[14px] text-[#111827]">
              <ShieldCheck className="h-4.5 w-4.5 text-[#0D5C2E]" />
              <span>{storeMeta.storeName}</span>
            </div>
            <p className="text-[11.5px] text-[#6B7280]">
              وسائل الدفع المقبولة: محفظة المتجر · معاملات · سداد · إدفع لي · موبي كاش · الدفع عند الاستلام
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-[12px]">
            {storeMeta.storePhone && (
              <span className="flex items-center gap-1.5 font-semibold tabular-nums" dir="ltr">
                <Phone className="h-3.5 w-3.5 text-[#0D5C2E]" />
                {storeMeta.storePhone}
              </span>
            )}
            {storeMeta.storeAddress && (
              <span className="flex items-center gap-1.5 font-semibold">
                <MapPin className="h-3.5 w-3.5 text-[#0D5C2E]" />
                {storeMeta.storeAddress}
              </span>
            )}
          </div>
        </footer>
      </main>

      {/* ========================================================================
       * Compact 5-Tab Mobile Bottom Navigation (56px fixed height)
       * ======================================================================== */}
      <nav
        aria-label="تنقل المتجر على الجوال"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-[56px] bg-white/95 backdrop-blur-md border-t border-[#E5E7EB] px-1 grid grid-cols-5 items-center text-[10.5px] font-bold"
      >
        <button
          type="button"
          onClick={() => {
            clearAllFilters();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`flex flex-col items-center justify-center gap-0.5 h-full ${
            !wishlistOnly && selectedCategory === 'الكل' ? 'text-[#0D5C2E]' : 'text-[#6B7280]'
          }`}
        >
          <Home className="h-4.5 w-4.5" />
          <span>الرئيسية</span>
        </button>

        <button
          type="button"
          onClick={() =>
            categoriesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }
          className="flex flex-col items-center justify-center gap-0.5 h-full text-[#6B7280]"
        >
          <LayoutGrid className="h-4.5 w-4.5" />
          <span>الأقسام</span>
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
          <Heart className={`h-4.5 w-4.5 ${wishlistOnly ? 'fill-[#DC2626]' : ''}`} />
          <span>المفضلة</span>
        </button>

        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="relative flex flex-col items-center justify-center gap-0.5 h-full text-[#111827]"
        >
          <div className="relative">
            <ShoppingCart className="h-4.5 w-4.5 text-[#0D5C2E]" />
            {cartCount > 0 && (
              <span className="absolute -top-2 -left-2.5 h-4 min-w-4 px-1 rounded-full bg-[#DC2626] text-white text-[9.5px] font-extrabold flex items-center justify-center tabular-nums">
                {cartCount}
              </span>
            )}
          </div>
          <span>السلة</span>
        </button>

        <button
          type="button"
          onClick={() => (customer ? setWalletModalOpen(true) : setAuthModalOpen('login'))}
          className="flex flex-col items-center justify-center gap-0.5 h-full text-[#6B7280]"
        >
          <User className="h-4.5 w-4.5" />
          <span>حسابي</span>
        </button>
      </nav>

      {/* ========================================================================
       * Slide-Over Cart & Checkout Drawer
       * ======================================================================== */}
      <AnimatePresence>
        {cartOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 flex justify-end bg-[#111827]/55 backdrop-blur-xs"
            onClick={() => setCartOpen(false)}
          >
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[440px] h-full bg-white shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShoppingCart className="h-5 w-5 text-[#0D5C2E]" />
                  <h3 className="text-[16px] font-extrabold text-[#111827]">
                    سلة المشتريات <span className="tabular-nums">({cartCount})</span>
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  {resolvedCart.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCart([])}
                      className="text-[11.5px] font-bold text-[#DC2626] hover:underline px-1.5"
                    >
                      تفريغ السلة
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setCartOpen(false)}
                    aria-label="إغلاق السلة"
                    className="h-8 w-8 rounded-full bg-[#F3F4F6] flex items-center justify-center text-[#111827] hover:bg-[#E5E7EB]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-5 flex flex-col gap-3.5 pos-scroll">
                {resolvedCart.length === 0 ? (
                  <div className="py-20 text-center flex flex-col items-center gap-2.5 text-[#6B7280]">
                    <ShoppingBag className="h-10 w-10 text-[#D1D5DB]" />
                    <div className="text-[15px] font-bold text-[#111827]">سلة التسوق فارغة</div>
                    <p className="text-[12.5px]">أضف المنتجات التي ترغب بها من المتجر لإتمام طلبك.</p>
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
                          <div className="h-14 w-14 rounded-xl bg-[#F5F6F8] flex items-center justify-center shrink-0 overflow-hidden p-1">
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
                            <div className="text-[13px] font-bold text-[#111827] truncate">
                              {product.name}
                            </div>
                            <div className="text-[12px] font-semibold text-[#0D5C2E] tabular-nums mt-0.5">
                              {formatMoney(unitPrice)} د.ل
                            </div>
                            <div className="mt-1.5 flex items-center gap-2">
                              <div className="flex items-center rounded-lg border border-[#D1D5DB] h-7">
                                <button
                                  type="button"
                                  onClick={() => updateCartQty(product.id, -1, product.stock)}
                                  className="w-7 h-full flex items-center justify-center text-[#111827]"
                                >
                                  <Minus className="h-3 w-3" />
                                </button>
                                <span className="w-7 text-center text-[12px] font-extrabold tabular-nums">
                                  {quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateCartQty(product.id, 1, product.stock)}
                                  className="w-7 h-full flex items-center justify-center text-[#111827]"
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

                          <div className="text-[13.5px] font-extrabold text-[#111827] tabular-nums shrink-0">
                            {formatMoney(unitPrice * quantity)} د.ل
                          </div>
                        </div>
                      );
                    })}

                    <form id="shop-checkout-form" onSubmit={handlePlaceOrder} className="mt-1 flex flex-col gap-3">
                      <div className="rounded-2xl bg-[#F8F9FB] border border-[#E5E7EB] p-3.5 flex flex-col gap-2.5">
                        <div className="text-[13px] font-extrabold text-[#111827]">بيانات التوصيل</div>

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
                              <div className="h-9 rounded-xl bg-white border border-[#D1D5DB] px-2.5 flex items-center text-[11.5px] font-bold text-[#0D5C2E] truncate">
                                {customer.fullName}
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setAuthModalOpen('login')}
                                className="w-full h-9 rounded-xl bg-[#0D5C2E] hover:bg-[#0A4824] text-white text-[11.5px] font-bold transition-colors"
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

                      <div className="rounded-2xl bg-[#F8F9FB] border border-[#E5E7EB] p-3.5 flex flex-col gap-2">
                        <div className="text-[13px] font-extrabold text-[#111827]">طريقة الدفع</div>

                        <label
                          className={`rounded-xl border p-2.5 flex items-center justify-between cursor-pointer ${
                            paymentMethod === 'wallet'
                              ? 'bg-white border-[#0D5C2E]'
                              : 'bg-white/60 border-[#E5E7EB]'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="radio"
                              name="shopPaymentMethod"
                              checked={paymentMethod === 'wallet'}
                              onChange={() => setPaymentMethod('wallet')}
                              className="accent-[#0D5C2E]"
                            />
                            <div>
                              <div className="text-[12.5px] font-bold text-[#111827] flex items-center gap-1.5">
                                <Wallet className="h-3.5 w-3.5 text-[#0D5C2E]" />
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
                              className="text-[11px] font-extrabold text-[#0D5C2E] underline"
                            >
                              شحن المحفظة
                            </button>
                          )}
                        </label>

                        <label
                          className={`rounded-xl border p-2.5 flex flex-col gap-2 cursor-pointer ${
                            paymentMethod === 'mypay'
                              ? 'bg-white border-[#0D5C2E]'
                              : 'bg-white/60 border-[#E5E7EB]'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="radio"
                              name="shopPaymentMethod"
                              checked={paymentMethod === 'mypay'}
                              onChange={() => setPaymentMethod('mypay')}
                              className="accent-[#0D5C2E]"
                            />
                            <div className="text-[12.5px] font-bold text-[#111827] flex items-center gap-1.5">
                              <CreditCard className="h-3.5 w-3.5 text-[#111827]" />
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
                              ? 'bg-white border-[#0D5C2E]'
                              : 'bg-white/60 border-[#E5E7EB]'
                          }`}
                        >
                          <input
                            type="radio"
                            name="shopPaymentMethod"
                            checked={paymentMethod === 'cod'}
                            onChange={() => setPaymentMethod('cod')}
                            className="accent-[#0D5C2E]"
                          />
                          <div className="text-[12.5px] font-bold text-[#111827] flex items-center gap-1.5">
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
                <div className="border-t border-[#E5E7EB] bg-white p-4 sm:p-5 flex flex-col gap-3">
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
                    <div className="flex justify-between text-[16px] font-extrabold text-[#111827] pt-1.5 border-t border-[#F3F4F6]">
                      <span>الإجمالي النهائي</span>
                      <span className="text-[#0D5C2E] tabular-nums">
                        {formatMoney(cartTotals.grandTotal)} د.ل
                      </span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    form="shop-checkout-form"
                    disabled={placingOrder}
                    className="h-11 rounded-xl bg-[#0D5C2E] hover:bg-[#0A4824] text-white text-[13.5px] font-extrabold flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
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
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modals */}
      {authModalOpen && (
        <ShopAuthModal
          initialMode={authModalOpen}
          onAuthenticated={({
            sessionToken: tok,
            customer: c,
            walletTransactions: tx,
            orders: ord,
            isNew,
          }) => {
            setSessionToken(tok);
            setCustomer(c);
            setWalletTransactions(tx);
            setOrders(ord);
            setCheckoutCity((prev) => prev || c.city || 'طرابلس');
            setAuthModalOpen(null);
            showBanner(
              isNew
                ? `أهلاً بك يا ${c.fullName}! تم إنشاء حسابك في المتجر.`
                : `مرحباً بعودتك يا ${c.fullName}!`,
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
