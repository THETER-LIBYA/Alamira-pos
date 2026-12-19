import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Banknote,
  Bell,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Flame,
  Gift,
  Headphones,
  Heart,
  Home,
  LayoutGrid,
  MapPin,
  MessageCircle,
  Minus,
  PackageCheck,
  Phone,
  Plus,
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
import { getShopBasePath } from '../utils/domainRouting';
import {
  fetchPublicCatalogFromBrowserFallback,
  sanitizePublicStoreSubtitle,
} from '../utils/shopCloudFallback';
import {
  createDefaultStorefrontConfig,
  DEFAULT_LIBYAN_CITIES,
  sanitizeStorefrontConfig,
} from '../utils/shopConfigDefaults';
import { isSupabaseConfigured } from '../utils/supabaseClient';
import { CameraBarcodeModal } from './CameraBarcodeModal';
import { PWAInstallButton } from './PWAInstallBanner';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import {
  ShopAuthModal,
  ShopGatewayOption,
  ShopOrdersModal,
  ShopProductModal,
  ShopWalletModal,
} from './ShopAuthWalletModals';
import {
  AmiraCrownSvg,
  BarcodeBracketIcon,
  HeaderScannerFrameIcon,
  PromoGiftBoxArtwork,
} from './ShopVisualAssets';

interface CartEntry {
  product: ShopProductDTO;
  quantity: number;
}

type CatalogSortMode = 'featured' | 'price_asc' | 'price_desc' | 'in_stock';
type BottomNavTab = 'wishlist' | 'categories' | 'home' | 'cart' | 'account';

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
const FALLBACK_HERO_IMAGES = [
  shopHeroSmartphonesImg,
  shopEditorialAudioImg,
  shopEditorialWearablesImg,
];

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function buildWhatsappUrl(phoneOrWa: string): string {
  const digits = phoneOrWa.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('09') && digits.length === 10) return `https://wa.me/218${digits.slice(1)}`;
  if (digits.startsWith('218')) return `https://wa.me/${digits}`;
  return `https://wa.me/${digits}`;
}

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
  const isShopOnline = useOnlineStatus();

  // Customer session (HttpOnly server cookie + in-memory React state)
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const sessionTokenRef = useRef<string | null>(null);
  sessionTokenRef.current = sessionToken;
  const [customer, setCustomer] = useState<ShopCustomerProfile | null>(null);
  const [walletTransactions, setWalletTransactions] = useState<WalletTransaction[]>([]);
  const [orders, setOrders] = useState<ShopOrder[]>([]);

  // Filtering, Search & Navigation
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('الكل');
  const [sortMode, setSortMode] = useState<CatalogSortMode>('featured');
  const [wishlistOnly, setWishlistOnly] = useState(false);
  const [dealsOnly, setDealsOnly] = useState(false);
  const [showAllProducts, setShowAllProducts] = useState(false);
  const [showCategoriesBar, setShowCategoriesBar] = useState(false);
  const [activeBottomTab, setActiveBottomTab] = useState<BottomNavTab>('home');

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
  const [infoSheet, setInfoSheet] = useState<'warranty' | 'support' | null>(null);
  const [bannerMsg, setBannerMsg] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const catalogGridRef = useRef<HTMLElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const userChangedSortRef = useRef(false);
  const userPickedCityRef = useRef(false);

  const cfg = useMemo(
    () => sanitizeStorefrontConfig(storeMeta.storefrontConfig),
    [storeMeta.storefrontConfig]
  );

  const resolvedHeroSlides = useMemo(() => {
    const enabled = cfg.heroSlides.filter((s) => s.enabled !== false);
    const list = enabled.length > 0 ? enabled : createDefaultStorefrontConfig().heroSlides;
    return list.map((s, idx) => ({
      ...s,
      image: s.image || FALLBACK_HERO_IMAGES[idx % FALLBACK_HERO_IMAGES.length],
    }));
  }, [cfg.heroSlides]);

  const citiesList = useMemo(
    () => (cfg.enabledCities.length > 0 ? cfg.enabledCities : DEFAULT_LIBYAN_CITIES),
    [cfg.enabledCities]
  );

  const enabledPaymentMethods = useMemo(
    () =>
      cfg.enabledPaymentMethods.length > 0
        ? cfg.enabledPaymentMethods
        : (['wallet', 'mypay', 'cod'] as ShopOrderPaymentMethod[]),
    [cfg.enabledPaymentMethods]
  );

  const isCustomTheme = useMemo(
    () =>
      cfg.themePreset !== 'emerald_gold' ||
      cfg.primaryColor !== '#003D26' ||
      cfg.deepColor !== '#002A1B' ||
      cfg.accentColor !== '#087A43' ||
      cfg.goldColor !== '#D6B66D' ||
      cfg.backgroundColor !== '#F5F7F8',
    [cfg]
  );

  const themeStyles = useMemo(() => {
    if (!isCustomTheme) return null;
    return {
      atmos: {
        background: `radial-gradient(ellipse 85% 65% at 85% 5%, ${hexToRgba(cfg.accentColor, 0.42)} 0%, transparent 60%), radial-gradient(ellipse 70% 55% at 15% 18%, ${hexToRgba(cfg.goldColor, 0.18)} 0%, transparent 58%), linear-gradient(180deg, ${cfg.deepColor} 0%, ${cfg.primaryColor} 78%, ${cfg.backgroundColor} 100%)`,
      },
      hero: {
        background: `radial-gradient(circle at 26% 52%, ${hexToRgba(cfg.goldColor, 0.34)} 0%, ${hexToRgba(cfg.accentColor, 0.25)} 36%, transparent 64%), radial-gradient(ellipse 90% 80% at 80% 25%, ${hexToRgba(cfg.accentColor, 0.45)} 0%, transparent 60%), linear-gradient(135deg, ${cfg.deepColor} 0%, ${cfg.primaryColor} 58%, ${cfg.deepColor} 100%)`,
      },
      promo: {
        background: `radial-gradient(circle at 22% 50%, ${hexToRgba(cfg.goldColor, 0.28)} 0%, transparent 55%), radial-gradient(ellipse 75% 90% at 78% 15%, ${hexToRgba(cfg.accentColor, 0.48)} 0%, transparent 62%), linear-gradient(118deg, ${cfg.deepColor} 0%, ${cfg.primaryColor} 55%, ${cfg.accentColor} 100%)`,
      },
      dock: {
        background: `linear-gradient(180deg, ${cfg.primaryColor} 0%, ${cfg.deepColor} 100%)`,
        boxShadow: `0 14px 36px -6px ${hexToRgba(cfg.deepColor, 0.45)}, inset 0 1px 0 rgba(255, 255, 255, 0.18)`,
      },
      orb: {
        background: `radial-gradient(circle at 35% 25%, ${cfg.accentColor} 0%, ${cfg.primaryColor} 65%, ${cfg.deepColor} 100%)`,
        boxShadow: `0 0 22px ${hexToRgba(cfg.accentColor, 0.52)}, 0 6px 16px ${hexToRgba(cfg.deepColor, 0.45)}`,
      },
      primaryBtn: {
        background: `linear-gradient(180deg, ${cfg.accentColor} 0%, ${cfg.primaryColor} 100%)`,
      },
      goldPill: {
        background: `linear-gradient(180deg, ${hexToRgba(cfg.goldColor, 0.85)} 0%, ${cfg.goldColor} 100%)`,
      },
    };
  }, [cfg, isCustomTheme]);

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
    if (typeof document !== 'undefined' && storeMeta.storeName) {
      document.title = storeMeta.storeName;
    }
  }, [storeMeta.storeName]);

  useEffect(() => {
    if (!userChangedSortRef.current) {
      setSortMode(cfg.defaultSortMode);
    }
  }, [cfg.defaultSortMode]);

  useEffect(() => {
    if (!enabledPaymentMethods.includes(paymentMethod)) {
      setPaymentMethod(enabledPaymentMethods[0]);
    }
  }, [enabledPaymentMethods, paymentMethod]);

  useEffect(() => {
    if (!citiesList.includes(checkoutCity)) {
      setCheckoutCity(citiesList[0] || 'طرابلس');
    }
  }, [citiesList, checkoutCity]);

  useEffect(() => {
    if (heroSlideIdx >= resolvedHeroSlides.length) {
      setHeroSlideIdx(0);
    }
  }, [heroSlideIdx, resolvedHeroSlides.length]);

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
    if (resolvedHeroSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      setHeroSlideIdx((prev) => (prev + 1) % resolvedHeroSlides.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [resolvedHeroSlides.length]);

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
        if (!userPickedCityRef.current && data.customer.city) {
          setCheckoutCity(data.customer.city);
        }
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

      const cleanBasePath = getShopBasePath(window.location.hostname);
      window.history.replaceState({}, '', cleanBasePath);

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
          const result = (await res.json().catch(() => ({}))) as {
            ok?: boolean;
            status?: string;
            message?: string;
          };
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
          } else if (!res.ok) {
            await Promise.all([loadCatalogAndConfig(), loadAuthenticatedProfile()]);
            showBanner(
              result.message || 'تعذر تأكيد الدفع الإلكتروني حالياً، يرجى مراجعة قائمة طلباتك.',
              'error'
            );
          } else {
            showBanner(
              result.message || 'بانتظار تأكيد الدفع النهائي من بوابة MyPay.',
              'info'
            );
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
    const qualifiesFreeShipping =
      cfg.freeShippingThreshold > 0 && subtotal >= cfg.freeShippingThreshold;
    const deliveryFee =
      resolvedCart.length > 0 && cfg.deliveryFee > 0 && !qualifiesFreeShipping
        ? cfg.deliveryFee
        : 0;
    const grandTotal = subtotal + taxAmount + deliveryFee;
    const remainingForFreeShipping =
      cfg.freeShippingThreshold > 0 && subtotal < cfg.freeShippingThreshold
        ? Number((cfg.freeShippingThreshold - subtotal).toFixed(2))
        : 0;
    return {
      subtotal: Number(subtotal.toFixed(2)),
      taxAmount: Number(taxAmount.toFixed(2)),
      deliveryFee: Number(deliveryFee.toFixed(2)),
      qualifiesFreeShipping,
      remainingForFreeShipping,
      grandTotal: Number(grandTotal.toFixed(2)),
    };
  }, [resolvedCart, storeMeta.taxEnabled, storeMeta.taxRate, cfg.deliveryFee, cfg.freeShippingThreshold]);

  const hasActiveFilter = Boolean(
    wishlistOnly ||
      dealsOnly ||
      selectedCategory !== 'الكل' ||
      searchQuery.trim() ||
      sortMode !== cfg.defaultSortMode
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (wishlistOnly && !wishlistIds.includes(p.id)) return false;
      if (dealsOnly) {
        const hasDiscountTier = Boolean(
          p.priceTiers && p.priceTiers.some((t) => t.price < p.price)
        );
        const hasCompareDeal = Boolean(p.compareAtPrice && p.compareAtPrice > p.price);
        if (!hasDiscountTier && !hasCompareDeal && !p.isShortcut && !p.badgeText) return false;
      }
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
  }, [products, wishlistOnly, dealsOnly, wishlistIds, selectedCategory, searchQuery, sortMode]);

  const displayedProducts = useMemo(() => {
    if (hasActiveFilter || showAllProducts) return filteredProducts;
    return filteredProducts.slice(0, cfg.initialGridCount || 8);
  }, [filteredProducts, hasActiveFilter, showAllProducts, cfg.initialGridCount]);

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
    }, 950);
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
      showBanner(`نتائج البحث عن الباركود: ${code}`, 'info');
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

  const scrollToCatalog = (category?: string, opts?: { showCategories?: boolean; deals?: boolean }) => {
    if (category !== undefined) {
      setSelectedCategory(category);
      setWishlistOnly(false);
    }
    if (opts?.deals !== undefined) {
      setDealsOnly(opts.deals);
    }
    if (opts?.showCategories !== undefined) {
      setShowCategoriesBar(opts.showCategories);
    }
    window.setTimeout(() => {
      catalogGridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const clearAllFilters = () => {
    setSelectedCategory('الكل');
    setWishlistOnly(false);
    setDealsOnly(false);
    setSearchQuery('');
    userChangedSortRef.current = false;
    setSortMode(cfg.defaultSortMode);
    setActiveBottomTab('home');
  };

  const activeSlide = resolvedHeroSlides[heroSlideIdx] || resolvedHeroSlides[0];

  // Extract main store word & subtitle word cleanly (e.g., "الأميرة" + "للهاتف النقال")
  const brandParts = useMemo(() => {
    const trimmed = storeMeta.storeName.trim() || 'الأميرة للهاتف النقال';
    if (cfg.brandBadgeText && cfg.brandBadgeText !== 'للهاتف النقال') {
      return {
        main: trimmed,
        sub: cfg.brandBadgeText,
      };
    }
    const words = trimmed.split(/\s+/);
    if (words.length <= 1) {
      return { main: trimmed, sub: cfg.brandBadgeText || 'للهاتف النقال' };
    }
    return {
      main: words[0],
      sub: words.slice(1).join(' '),
    };
  }, [storeMeta.storeName, cfg.brandBadgeText]);

  const activeOrdersCount = useMemo(
    () => orders.filter((o) => o.fulfillmentStatus !== 'delivered' && o.fulfillmentStatus !== 'cancelled').length,
    [orders]
  );

  const renderProductCard = (product: ShopProductDTO, index: number) => {
    const isWished = wishlistIds.includes(product.id);
    const outOfStock = product.stock <= 0;
    const inCartQty = cartQtyById.get(product.id) ?? 0;
    const wasJustAdded = justAddedId === product.id;
    const hasValidImg = Boolean(product.image) && !brokenImgIds[product.id];
    const secondaryImg =
      product.images && product.images.length > 1 ? product.images[1] : undefined;

    const lowerTiers = (product.priceTiers ?? [])
      .filter((t) => t.price < product.price && t.price > 0)
      .sort((a, b) => a.price - b.price);
    const bestDealTier = lowerTiers[0] ?? null;
    const displayPrice = product.price;
    const strikePrice =
      product.compareAtPrice && product.compareAtPrice > displayPrice
        ? product.compareAtPrice
        : null;
    const discountPct =
      strikePrice && strikePrice > displayPrice
        ? Math.round(((strikePrice - displayPrice) / strikePrice) * 100)
        : 0;

    return (
      <motion.article
        key={product.id}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, delay: Math.min(index * 0.035, 0.22) }}
        className="group relative bg-white rounded-[20px] border border-[#EAEEF0] shop-card-elevation overflow-hidden flex flex-col justify-between p-2.5 sm:p-3 transition-shadow duration-200 hover:shadow-[0_14px_30px_-8px_rgba(0,61,38,0.14)]"
      >
        {/* Subtle signature accent corner curve */}
        <span
          aria-hidden="true"
          style={isCustomTheme ? { borderColor: hexToRgba(cfg.accentColor, 0.8) } : undefined}
          className="pointer-events-none absolute bottom-1.5 right-1.5 h-4 w-4 rounded-br-xl border-b-[2.5px] border-r-[2.5px] border-[#087A43]/80"
        />

        <div>
          {/* Centered White Studio Image Canvas */}
          <div
            onClick={() => setQuickViewProduct(product)}
            className="relative aspect-[4/3.6] rounded-[16px] bg-white overflow-hidden cursor-pointer flex items-center justify-center p-2.5"
          >
            {/* Favorite Heart Button (Top-Right in RTL, matching reference) */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.82 }}
              onClick={(e) => {
                e.stopPropagation();
                toggleWishlist(product.id);
              }}
              aria-label={isWished ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
              className="absolute top-1.5 right-1.5 z-10 h-8 w-8 rounded-full bg-white border border-[#E6ECE9] shadow-xs flex items-center justify-center text-[#101820] hover:border-[#087A43] transition-colors"
            >
              <Heart
                className={`h-4 w-4 transition-transform duration-200 ${
                  isWished ? 'fill-[#E11D48] text-[#E11D48] scale-110' : 'text-[#101820]'
                }`}
              />
            </motion.button>

            {/* Top-Left Badge: Out of Stock OR Discount -XX% OR Custom Badge OR Best Seller */}
            {outOfStock ? (
              <span className="absolute top-1.5 left-1.5 z-10 rounded-full bg-[#101820] px-2.5 py-0.5 text-[10px] font-bold text-white">
                نفذت الكمية
              </span>
            ) : discountPct > 0 ? (
              <span className="absolute top-1.5 left-1.5 z-10 rounded-full bg-[#EF2B2D] px-2.5 py-0.5 text-[10.5px] font-extrabold text-white tabular-nums shadow-xs">
                -{discountPct}%
              </span>
            ) : product.badgeText ? (
              <span
                style={
                  isCustomTheme
                    ? { backgroundColor: cfg.primaryColor, color: cfg.goldColor }
                    : undefined
                }
                className="absolute top-1.5 left-1.5 z-10 rounded-full bg-[#003D26] px-2.5 py-0.5 text-[10px] font-extrabold text-[#E4C57A] inline-flex items-center gap-1 shadow-xs"
              >
                <span>{product.badgeText}</span>
              </span>
            ) : product.isShortcut ? (
              <span
                style={isCustomTheme ? { backgroundColor: cfg.primaryColor } : undefined}
                className="absolute top-1.5 left-1.5 z-10 rounded-full bg-[#003D26] px-2.5 py-0.5 text-[10px] font-extrabold text-white inline-flex items-center gap-1 shadow-xs"
              >
                <Flame className="h-3 w-3 text-[#F59E0B] fill-[#F59E0B]" />
                <span>الأكثر مبيعاً</span>
              </span>
            ) : null}

            {cfg.showStockBadge && !outOfStock && (
              <span className="absolute bottom-1.5 left-1.5 z-10 rounded-full bg-[#F5F7F8]/95 border border-[#E2E8F0] px-2 py-0.5 text-[9.5px] font-bold text-[#475569] tabular-nums">
                متوفر {product.stock}
              </span>
            )}

            {hasValidImg ? (
              <>
                <img
                  src={product.image}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setBrokenImgIds((prev) => ({ ...prev, [product.id]: true }))
                  }
                  className={`h-full w-full object-contain transition-transform duration-300 ${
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
                    className="absolute inset-0 p-2.5 h-full w-full object-contain opacity-0 group-hover:opacity-100 group-hover:scale-[1.03] transition-all duration-300"
                  />
                )}
              </>
            ) : (
              <div className="h-full w-full flex flex-col items-center justify-center gap-1.5 text-[#858B91] bg-[#F5F7F8] rounded-xl px-3 text-center">
                <ShoppingBag className="h-8 w-8 text-[#9CA3AF]" />
                <span className="text-[11px] font-bold text-[#4B5563] line-clamp-2">
                  {product.name}
                </span>
              </div>
            )}
          </div>

          {/* Centered Product Title & Price Row matching reference */}
          <div className="pt-2 pb-2 px-1 flex flex-col items-center text-center gap-1">
            <button
              type="button"
              onClick={() => setQuickViewProduct(product)}
              className="w-full text-center text-[13px] sm:text-[14px] font-extrabold text-[#101820] leading-snug line-clamp-2 min-h-[2.55em] hover:text-[#087A43] transition-colors"
            >
              {product.name}
            </button>

            <div className="flex flex-wrap items-baseline justify-center gap-2 tabular-nums">
              <span
                style={isCustomTheme ? { color: cfg.accentColor } : undefined}
                className="text-[15.5px] sm:text-[16.5px] font-extrabold text-[#087A43]"
              >
                {formatMoney(displayPrice)}{' '}
                <span className="text-[11.5px] font-bold">د.ل</span>
              </span>
              {strikePrice && (
                <span className="text-[11.5px] font-medium text-[#858B91] line-through">
                  {formatMoney(strikePrice)} د.ل
                </span>
              )}
            </div>
            {bestDealTier && (
              <div className="text-[10.5px] font-bold text-[#9A7421] bg-[#FAF5E8] border border-[#E8D5A7]/70 rounded-full px-2 py-0.5 tabular-nums">
                جملة {bestDealTier.minQty}+: {formatMoney(bestDealTier.price)} د.ل
              </div>
            )}
          </div>
        </div>

        {/* Primary Pill CTA Button (or direct stepper if already in cart) */}
        {inCartQty > 0 && !outOfStock ? (
          <div className="mt-1 h-9 rounded-full border border-[#087A43] bg-[#EFF7F2] flex items-center justify-between px-1">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => updateCartQty(product.id, 1, product.stock)}
              disabled={inCartQty >= product.stock}
              aria-label={`زيادة كمية ${product.name}`}
              style={isCustomTheme ? { backgroundColor: cfg.primaryColor } : undefined}
              className="h-7 w-7 rounded-full bg-[#003D26] hover:bg-[#087A43] text-white flex items-center justify-center disabled:opacity-40 transition-colors shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
            </motion.button>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              style={isCustomTheme ? { color: cfg.primaryColor } : undefined}
              className="flex-1 text-center text-[11.5px] font-extrabold text-[#003D26] tabular-nums whitespace-nowrap px-1"
            >
              في السلة ({inCartQty})
            </button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => updateCartQty(product.id, -1, product.stock)}
              aria-label={`تقليل كمية ${product.name}`}
              className="h-7 w-7 rounded-full bg-white border border-[#CDE6D6] hover:bg-[#FEECEC] hover:text-[#DC2626] text-[#003D26] flex items-center justify-center transition-colors shrink-0"
            >
              {inCartQty === 1 ? (
                <Trash2 className="h-3.5 w-3.5" />
              ) : (
                <Minus className="h-3.5 w-3.5" />
              )}
            </motion.button>
          </div>
        ) : (
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            disabled={outOfStock}
            onClick={() => addToCart(product, 1)}
            aria-label={`أضف ${product.name} للسلة`}
            style={
              !outOfStock && !wasJustAdded && themeStyles
                ? themeStyles.primaryBtn
                : undefined
            }
            className={`mt-1 w-full h-9 rounded-full text-[12px] font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap transition-all disabled:bg-[#EAEEF0] disabled:text-[#858B91] ${
              wasJustAdded
                ? 'bg-[#087A43] text-white shadow-sm'
                : 'bg-gradient-to-b from-[#075D3A] to-[#003D26] hover:from-[#087A43] hover:to-[#004A2E] text-white shadow-[0_6px_14px_-3px_rgba(0,61,38,0.34)]'
            }`}
          >
            {wasJustAdded ? (
              <>
                <Check className="h-3.5 w-3.5 shrink-0" />
                <span>تمت الإضافة</span>
              </>
            ) : (
              <>
                <ShoppingCart className="h-3.5 w-3.5 shrink-0" />
                <span>{outOfStock ? 'نفذت الكمية' : 'أضف للسلة'}</span>
              </>
            )}
          </motion.button>
        )}
      </motion.article>
    );
  };

  return (
    <div
      dir="rtl"
      style={isCustomTheme ? { backgroundColor: cfg.backgroundColor } : undefined}
      className="min-h-[100dvh] bg-[#F5F7F8] text-[#101820] flex flex-col overflow-x-clip pb-[96px] lg:pb-10"
    >
      {/* OPTIONAL TOP ANNOUNCEMENT STRIP */}
      {cfg.announcementEnabled && cfg.announcementText.trim() && (
        <div
          style={{ backgroundColor: cfg.announcementBgColor || cfg.deepColor }}
          className="px-3 py-1.5 text-center text-[11.5px] font-bold text-white border-b border-white/15"
        >
          <div className="max-w-[1180px] mx-auto flex items-center justify-center gap-2">
            <Truck className="h-3.5 w-3.5 text-[#D6B66D] shrink-0" />
            <span className="truncate">{cfg.announcementText}</span>
          </div>
        </div>
      )}

      {/* ========================================================================
       * TOP ATMOSPHERIC BRAND ZONE (Header + Search + Hero Backdrop)
       * ======================================================================== */}
      <div
        style={themeStyles?.atmos}
        className="shop-emerald-atmos relative pb-4"
      >
        <div className="max-w-[1180px] mx-auto px-3.5 sm:px-6 pt-[max(env(safe-area-inset-top),12px)] flex flex-col gap-3">
          {/* 1. LUXURY CENTERED BRAND HEADER */}
          <header className="relative flex items-center justify-between gap-2 min-h-[54px]">
            {/* Right Group (RTL Start): Profile + Desktop Nav */}
            <div className="flex items-center gap-2 z-10">
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => (customer ? setWalletModalOpen(true) : setAuthModalOpen('login'))}
                aria-label={customer ? 'حسابي والمحفظة' : 'تسجيل الدخول'}
                className="relative h-10 w-10 sm:w-auto sm:px-3 rounded-full bg-white/10 backdrop-blur-md border border-white/25 hover:bg-white/16 text-white flex items-center justify-center gap-2 transition-colors"
              >
                <User className="h-4.5 w-4.5 text-white shrink-0" />
                {customer && (
                  <>
                    <span className="hidden sm:inline text-[12px] font-bold truncate max-w-[85px]">
                      {customer.fullName.split(' ')[0]}
                    </span>
                    <span className="hidden md:inline text-[11px] font-extrabold text-[#D6B66D] tabular-nums">
                      {formatMoney(customer.walletBalance)} د.ل
                    </span>
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-[#22C55E] ring-2 ring-[#002A1B]"
                    />
                  </>
                )}
              </motion.button>

              <PWAInstallButton variant="shopHeader" />

              {/* Compact Desktop Links */}
              <nav
                aria-label="روابط المتجر"
                className="hidden lg:flex items-center gap-5 mr-2 text-[13px] font-bold text-white/85"
              >
                <button
                  type="button"
                  onClick={() => {
                    clearAllFilters();
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="hover:text-[#D6B66D] transition-colors"
                >
                  الرئيسية
                </button>
                <button
                  type="button"
                  onClick={() => scrollToCatalog(selectedCategory, { showCategories: true })}
                  className="hover:text-[#D6B66D] transition-colors"
                >
                  الأقسام
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWishlistOnly((v) => !v);
                    scrollToCatalog();
                  }}
                  className="hover:text-[#D6B66D] transition-colors"
                >
                  المفضلة ({wishlistIds.length})
                </button>
              </nav>
            </div>

            {/* Center Brand Wordmark with Gold Crown / Custom Store Logo */}
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                clearAllFilters();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="flex flex-col items-center justify-center text-center select-none focus-visible:outline-none"
            >
              {cfg.logoUrl ? (
                <div className="h-9 w-9 rounded-full bg-white/95 border border-[#D6B66D]/60 p-0.5 mb-0.5 shadow-sm overflow-hidden">
                  <img
                    src={cfg.logoUrl}
                    alt={storeMeta.storeName}
                    referrerPolicy="no-referrer"
                    className="h-full w-full rounded-full object-contain"
                  />
                </div>
              ) : (
                <AmiraCrownSvg className="w-7 h-4.5 sm:w-8 sm:h-5 -mb-0.5 drop-shadow-[0_2px_6px_rgba(214,182,109,0.45)]" />
              )}
              <span className="font-[Tajawal] text-[20px] sm:text-[24px] font-extrabold leading-[1.08] text-white tracking-tight max-w-[190px] sm:max-w-none truncate">
                {brandParts.main}
              </span>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="h-[1.5px] w-7 sm:w-10 bg-gradient-to-l from-[#D6B66D] to-transparent rounded-full" />
                <span
                  style={isCustomTheme ? { color: cfg.goldColor } : undefined}
                  className="text-[10px] sm:text-[11px] font-bold text-[#E6CB88] whitespace-nowrap"
                >
                  {brandParts.sub}
                </span>
                <span className="h-[1.5px] w-7 sm:w-10 bg-gradient-to-r from-[#D6B66D] to-transparent rounded-full" />
              </div>
            </a>

            {/* Left Group (RTL End): Barcode Scanner + Notifications/Orders Bell + Desktop Cart */}
            <div className="flex items-center gap-2 z-10">
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => setScannerOpen(true)}
                aria-label="مسح الباركود بالكاميرا"
                title="مسح الباركود بالكاميرا"
                className="h-10 w-10 rounded-[14px] bg-white/10 backdrop-blur-md border border-white/25 hover:bg-white/18 text-white flex items-center justify-center transition-colors"
              >
                <HeaderScannerFrameIcon className="w-5 h-5" />
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => (customer ? setOrdersModalOpen(true) : setAuthModalOpen('login'))}
                aria-label="متابعة الطلبات والإشعارات"
                title="متابعة الطلبات"
                className="relative h-10 w-10 rounded-full bg-white/8 hover:bg-white/16 text-white flex items-center justify-center transition-colors"
              >
                <Bell className="h-5 w-5" />
                {(activeOrdersCount > 0 || orders.length > 0) && (
                  <span className="absolute top-0.5 right-0.5 h-4.5 min-w-4.5 px-1 rounded-full bg-[#EF2B2D] text-white text-[10px] font-extrabold flex items-center justify-center tabular-nums shadow-xs">
                    {activeOrdersCount > 0 ? activeOrdersCount : orders.length}
                  </span>
                )}
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => setCartOpen(true)}
                style={themeStyles?.goldPill}
                className="hidden lg:flex h-10 px-4 rounded-full shop-gold-pill text-[#052316] text-[12.5px] font-extrabold items-center gap-2"
              >
                <ShoppingCart className="h-4 w-4" />
                <span>السلة</span>
                <span className="tabular-nums">({cartCount})</span>
              </motion.button>
            </div>
          </header>

          {/* 2. GLASSMORPHIC INTEGRATED SEARCH + BARCODE INPUT */}
          <motion.div
            animate={{ scale: searchFocused ? 1.008 : 1 }}
            transition={{ duration: 0.16 }}
            className={`h-[46px] rounded-full bg-white/14 backdrop-blur-md border px-3.5 flex items-center gap-2.5 transition-all shadow-[inset_0_1px_1px_rgba(255,255,255,0.2)] ${
              searchFocused
                ? 'border-[#D6B66D]/80 bg-white/20 shadow-[0_0_0_3px_rgba(214,182,109,0.16)]'
                : 'border-white/25'
            }`}
          >
            <Search className="h-4.5 w-4.5 text-white/90 shrink-0" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث عن منتج، ماركة أو رقم باركود..."
              className="flex-1 min-w-0 h-full bg-transparent text-[13px] sm:text-[13.5px] font-semibold text-white placeholder:text-white/75 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="مسح البحث"
                className="h-7 w-7 rounded-full bg-white/20 text-white flex items-center justify-center shrink-0 hover:bg-white/30"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              aria-label="البحث عبر مسح الباركود"
              title="مسح باركود بالكاميرا"
              className="h-8 w-8 rounded-full hover:bg-white/15 text-white flex items-center justify-center shrink-0 transition-colors"
            >
              <BarcodeBracketIcon className="w-5 h-5" />
            </button>
          </motion.div>

          {/* 3. CINEMATIC HERO BANNER CAROUSEL */}
          <section
            aria-label="العروض الرئيسية"
            style={themeStyles?.hero}
            className="relative overflow-hidden rounded-[24px] shop-hero-surface border border-white/15 shadow-[0_18px_40px_rgba(0,30,18,0.28)] min-h-[214px] sm:min-h-[260px] lg:min-h-[310px]"
          >
            {/* Subtle Gold Halo & Podium Reflection on Left Side (RTL) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-8 top-1/2 -translate-y-1/2 h-[220px] w-[220px] sm:h-[290px] sm:w-[290px] rounded-full border-2 border-[#D6B66D]/35 bg-gradient-to-br from-[#D6B66D]/15 via-transparent to-transparent shadow-[0_0_50px_rgba(214,182,109,0.22)]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-2 sm:left-8 bottom-3 h-7 w-[44%] max-w-[260px] rounded-full bg-gradient-to-r from-[#0F7A48]/80 via-[#D6B66D]/35 to-[#063A23]/80 blur-[1px] border-t border-[#D6B66D]/45"
            />

            <div className="relative z-10 grid grid-cols-12 items-center min-h-[214px] sm:min-h-[260px] lg:min-h-[310px]">
              {/* Right Editorial Copy Column (RTL Start) */}
              <div className="col-span-7 sm:col-span-6 p-4 pb-9 sm:p-8 lg:p-10 flex flex-col items-start justify-center gap-2.5 sm:gap-3.5">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${activeSlide.id}-${heroSlideIdx}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.28 }}
                    className="flex flex-col items-start gap-2"
                  >
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#096E3E]/75 border border-[#4ADE80]/30 px-2.5 py-0.5 text-[10.5px] sm:text-[11.5px] font-extrabold text-[#ECFDF5]">
                      <Zap className="h-3 w-3 text-[#F6C84C] fill-[#F6C84C] shrink-0" />
                      <span>{activeSlide.badge}</span>
                    </span>

                    <h1 className="font-[Tajawal] text-[22px] sm:text-[32px] lg:text-[38px] font-extrabold leading-[1.16] text-white [text-wrap:balance]">
                      {activeSlide.titleTop}
                      {activeSlide.titleGold && (
                        <span
                          style={isCustomTheme ? { color: cfg.goldColor } : undefined}
                          className="block text-[#E4C57A] mt-0.5"
                        >
                          {activeSlide.titleGold}
                        </span>
                      )}
                    </h1>
                  </motion.div>
                </AnimatePresence>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    if (activeSlide.filterKeyword) {
                      const kw = activeSlide.filterKeyword.trim();
                      const matchedCat = categories.find((c) => c.includes(kw));
                      if (matchedCat) {
                        setSearchQuery('');
                        scrollToCatalog(matchedCat);
                      } else {
                        setSearchQuery(kw);
                        scrollToCatalog('الكل');
                      }
                    } else {
                      setSearchQuery('');
                      scrollToCatalog('الكل');
                    }
                  }}
                  className="mt-1 h-9 sm:h-10 px-4 sm:px-5 rounded-full bg-[#002D1C]/85 hover:bg-[#054A30] border border-[#D6B66D]/60 text-white text-[12px] sm:text-[13px] font-extrabold inline-flex items-center gap-1.5 shadow-md transition-colors"
                >
                  <span>{activeSlide.ctaLabel}</span>
                  <ChevronLeft className="h-3.5 w-3.5 text-[#D6B66D]" />
                </motion.button>
              </div>

              {/* Left Product Photography Column */}
              <div className="col-span-5 sm:col-span-6 relative h-[196px] sm:h-[250px] lg:h-[296px] flex items-center justify-center pl-2 sm:pl-6">
                <AnimatePresence mode="wait">
                  <motion.img
                    key={activeSlide.image}
                    src={activeSlide.image}
                    alt={activeSlide.titleTop}
                    referrerPolicy="no-referrer"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.35 }}
                    className="max-h-[86%] max-w-[95%] w-auto h-auto object-contain rounded-2xl drop-shadow-[0_14px_26px_rgba(0,0,0,0.45)]"
                  />
                </AnimatePresence>
              </div>
            </div>

            {/* Bottom Carousel Arrows & Pagination Dots */}
            {resolvedHeroSlides.length > 1 && (
              <div className="absolute inset-x-3 bottom-2.5 z-20 flex items-center justify-between pointer-events-none">
                <button
                  type="button"
                  aria-label="الشريحة السابقة"
                  onClick={() =>
                    setHeroSlideIdx(
                      (idx) => (idx - 1 + resolvedHeroSlides.length) % resolvedHeroSlides.length
                    )
                  }
                  className="pointer-events-auto h-7 w-7 rounded-full bg-black/35 hover:bg-black/55 border border-white/25 text-white flex items-center justify-center transition-colors"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>

                <div className="pointer-events-auto flex items-center gap-1.5">
                  {resolvedHeroSlides.map((sl, idx) => (
                    <button
                      key={sl.id || idx}
                      type="button"
                      aria-label={`الشريحة ${idx + 1}`}
                      onClick={() => setHeroSlideIdx(idx)}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === heroSlideIdx ? 'w-3.5 bg-white' : 'w-1.5 bg-white/40 hover:bg-white/70'
                      }`}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  aria-label="الشريحة التالية"
                  onClick={() =>
                    setHeroSlideIdx((idx) => (idx + 1) % resolvedHeroSlides.length)
                  }
                  className="pointer-events-auto h-7 w-7 rounded-full bg-black/35 hover:bg-black/55 border border-white/25 text-white flex items-center justify-center transition-colors"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </section>
        </div>
      </div>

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
              className={`rounded-2xl px-4 py-2.5 text-center text-[12.5px] font-bold text-white shadow-xl border border-white/15 ${
                bannerMsg.type === 'success'
                  ? 'bg-[#003D26]'
                  : bannerMsg.type === 'error'
                  ? 'bg-[#DC2626]'
                  : 'bg-[#101820]'
              }`}
            >
              {bannerMsg.text}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ========================================================================
       * MAIN STOREFRONT CONTENT CANVAS
       * ======================================================================== */}
      <main
        id="top"
        className="max-w-[1180px] w-full mx-auto px-3.5 sm:px-6 -mt-1 flex flex-col gap-4 sm:gap-5"
      >
        {/* STORE MAINTENANCE / PAUSED BANNER */}
        {!cfg.isStoreOpen && (
          <div className="rounded-[20px] border border-[#FECACA] bg-[#FEF2F2] p-3.5 flex items-center gap-3 text-[#991B1B] shadow-xs">
            <AlertTriangle className="h-5 w-5 text-[#DC2626] shrink-0" />
            <div className="text-[12.5px] font-bold leading-relaxed">
              {cfg.maintenanceMessage}
            </div>
          </div>
        )}

        {/* 4. QUICK ACCESS SERVICES GLASS CARD */}
        {cfg.showQuickServices &&
          cfg.quickServices.some((q) => q.enabled !== false) && (() => {
            const enabledServices = cfg.quickServices.filter((q) => q.enabled !== false);
            const gridColsClass =
              enabledServices.length === 1
                ? 'grid-cols-1'
                : enabledServices.length === 2
                ? 'grid-cols-2'
                : enabledServices.length === 3
                ? 'grid-cols-3'
                : enabledServices.length === 4
                ? 'grid-cols-4'
                : 'grid-cols-5';
            return (
              <section
                aria-label="الخدمات السريعة"
                className={`bg-white/95 backdrop-blur-md rounded-[22px] border border-white shadow-[0_10px_28px_rgba(0,42,27,0.08)] py-2.5 sm:py-3 px-1 grid ${gridColsClass} divide-x divide-x-reverse divide-[#E9ECEE]`}
              >
                {enabledServices.map((svc) => {
                  const iconStyle =
                    svc.key === 'deals' && dealsOnly
                      ? isCustomTheme
                        ? { backgroundColor: cfg.primaryColor, borderColor: cfg.primaryColor, color: cfg.goldColor }
                        : undefined
                      : isCustomTheme
                      ? { color: cfg.accentColor }
                      : undefined;
                  const iconNode =
                    svc.key === 'categories' ? (
                      <LayoutGrid className="h-4.5 w-4.5" />
                    ) : svc.key === 'wallet' ? (
                      <Wallet className="h-4.5 w-4.5" />
                    ) : svc.key === 'deals' ? (
                      <Gift className="h-4.5 w-4.5" />
                    ) : svc.key === 'warranty' ? (
                      <ShieldCheck className="h-4.5 w-4.5" />
                    ) : (
                      <Headphones className="h-4.5 w-4.5" />
                    );
                  const handleSvcClick = () => {
                    if (svc.key === 'categories') {
                      setActiveBottomTab('categories');
                      setShowCategoriesBar((v) => {
                        const next = !v;
                        if (next) {
                          scrollToCatalog(selectedCategory, { showCategories: true });
                        }
                        return next;
                      });
                    } else if (svc.key === 'wallet') {
                      if (customer) setWalletModalOpen(true);
                      else setAuthModalOpen('login');
                    } else if (svc.key === 'deals') {
                      setDealsOnly((prev) => !prev);
                      setWishlistOnly(false);
                      scrollToCatalog('الكل', { deals: !dealsOnly });
                    } else if (svc.key === 'warranty') {
                      setInfoSheet('warranty');
                    } else {
                      setInfoSheet('support');
                    }
                  };
                  return (
                    <motion.button
                      key={svc.key}
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={handleSvcClick}
                      className="flex flex-col items-center justify-start gap-1.5 px-1 text-center focus-visible:outline-none"
                    >
                      <div
                        style={iconStyle}
                        className={`h-10 w-10 rounded-full border flex items-center justify-center shadow-2xs transition-colors ${
                          svc.key === 'deals' && dealsOnly
                            ? 'bg-[#003D26] border-[#003D26] text-[#D6B66D]'
                            : 'bg-[#EDF5F1] border-[#DCEBE3] text-[#087A43]'
                        }`}
                      >
                        {iconNode}
                      </div>
                      <span className="text-[10.5px] sm:text-[11.5px] font-extrabold text-[#101820] leading-tight">
                        {svc.label}
                      </span>
                    </motion.button>
                  );
                })}
              </section>
            );
          })()}

        {/* 5. PROMOTIONAL GIFT BANNER */}
        {cfg.promoBannerEnabled && (
          <section
            aria-label={cfg.promoBannerTitle}
            style={themeStyles?.promo}
            className="relative overflow-hidden rounded-[22px] shop-promo-surface border border-[#D6B66D]/30 shadow-[0_12px_28px_rgba(0,42,27,0.16)] min-h-[118px] sm:min-h-[136px] grid grid-cols-12 items-center"
          >
            {/* Right Side Copy & Gold CTA (RTL Start) */}
            <div className="col-span-7 sm:col-span-7 p-4 sm:px-7 flex flex-col items-start justify-center gap-1.5 z-10">
              <h2 className="font-[Tajawal] text-[19px] sm:text-[24px] font-extrabold text-white leading-tight">
                {cfg.promoBannerTitle}
              </h2>
              {cfg.promoBannerSubtitle && (
                <p className="text-[11px] sm:text-[12.5px] font-medium text-[#D5E6DD]">
                  {cfg.promoBannerSubtitle}
                </p>
              )}
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                style={themeStyles?.goldPill}
                onClick={() => {
                  setDealsOnly(true);
                  setWishlistOnly(false);
                  scrollToCatalog('الكل', { deals: true });
                }}
                className="mt-1 h-8.5 sm:h-9 px-4 rounded-full shop-gold-pill text-[#052316] text-[12px] font-extrabold inline-flex items-center gap-1"
              >
                <span>{cfg.promoBannerCta}</span>
                <ChevronLeft className="h-3.5 w-3.5" />
              </motion.button>
            </div>

            {/* Left Side Gift Box & % Artwork */}
            <div className="col-span-5 sm:col-span-5 h-[118px] sm:h-[136px] flex items-center justify-center pl-1 sm:pl-4">
              <PromoGiftBoxArtwork className="w-full max-w-[205px] h-full" />
            </div>
          </section>
        )}

        {/* 6. INTERACTIVE CATEGORY & FILTER STRIP (Revealed when browsing categories or filtering) */}
        <AnimatePresence>
          {(showCategoriesBar || hasActiveFilter) && categories.length > 0 && (
            <motion.section
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="flex items-center gap-2 overflow-x-auto pb-1 pos-scroll">
                {['الكل', ...categories].map((cat) => {
                  const active = selectedCategory === cat && !wishlistOnly;
                  return (
                    <button
                      key={cat}
                      type="button"
                      style={active && isCustomTheme ? { backgroundColor: cfg.primaryColor } : undefined}
                      onClick={() => {
                        setSelectedCategory(cat);
                        setWishlistOnly(false);
                      }}
                      className={`h-8.5 px-3.5 rounded-full text-[12px] font-extrabold whitespace-nowrap shrink-0 transition-all ${
                        active
                          ? 'bg-[#003D26] text-white shadow-xs'
                          : 'bg-white text-[#101820] border border-[#E2E6EA] hover:border-[#087A43]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
                <div className="mr-auto flex items-center gap-1.5 shrink-0">
                  <div className="relative flex items-center">
                    <SlidersHorizontal className="h-3 w-3 text-[#858B91] pointer-events-none absolute right-2.5" />
                    <select
                      value={sortMode}
                      onChange={(e) => {
                        userChangedSortRef.current = true;
                        setSortMode(e.target.value as CatalogSortMode);
                      }}
                      aria-label="ترتيب المنتجات"
                      className="h-8.5 rounded-full bg-white border border-[#E2E6EA] pr-7 pl-3 text-[11.5px] font-bold text-[#101820] focus:outline-none focus:border-[#087A43]"
                    >
                      <option value="featured">الأحدث</option>
                      <option value="price_asc">الأقل سعراً</option>
                      <option value="price_desc">الأعلى سعراً</option>
                      <option value="in_stock">الأكثر توفراً</option>
                    </select>
                  </div>
                  {hasActiveFilter && (
                    <button
                      type="button"
                      onClick={clearAllFilters}
                      className="h-8.5 px-3 rounded-full bg-[#E3EFE8] text-[#003D26] text-[11.5px] font-extrabold whitespace-nowrap"
                    >
                      مسح الفلتر
                    </button>
                  )}
                </div>
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        {/* 7. PRODUCT GRID SECTION */}
        <section ref={catalogGridRef} id="shop-catalog-grid" className="flex flex-col gap-3">
          {/* Exact Section Header: Vertical Accent Bar + Title on Right, Light Pill on Left */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                aria-hidden="true"
                style={isCustomTheme ? { backgroundColor: cfg.accentColor } : undefined}
                className="h-5 w-1 rounded-full bg-[#087A43] shrink-0"
              />
              <h2 className="font-[Tajawal] text-[18px] sm:text-[21px] font-extrabold text-[#101820] truncate">
                {wishlistOnly
                  ? `المفضلة (${filteredProducts.length})`
                  : dealsOnly
                  ? `العروض والخصومات (${filteredProducts.length})`
                  : selectedCategory !== 'الكل'
                  ? `${selectedCategory} (${filteredProducts.length})`
                  : searchQuery.trim()
                  ? `نتائج البحث (${filteredProducts.length})`
                  : cfg.catalogSectionTitle || 'أحدث المنتجات'}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => {
                if (hasActiveFilter) {
                  clearAllFilters();
                  setShowAllProducts(true);
                } else {
                  setShowAllProducts((v) => !v);
                  setShowCategoriesBar(true);
                }
              }}
              className="h-8 px-3.5 rounded-full bg-[#E1ECE5] hover:bg-[#D2E4D9] text-[#003D26] text-[12px] font-extrabold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
            >
              <span>{showAllProducts && !hasActiveFilter ? 'عرض أقل' : 'عرض الكل'}</span>
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
          </div>

          {loadingCatalog ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {[1, 2, 3, 4, 5, 6].map((idx) => (
                <div
                  key={idx}
                  className="h-[268px] sm:h-[300px] rounded-[20px] bg-white border border-[#EAEEF0] p-3 flex flex-col justify-between animate-pulse"
                >
                  <div className="aspect-[4/3.6] rounded-[16px] bg-[#EEF2F1]" />
                  <div className="h-4 w-3/4 mx-auto rounded-full bg-[#EEF2F1]" />
                  <div className="h-4 w-1/2 mx-auto rounded-full bg-[#EEF2F1]" />
                  <div className="h-9 w-full rounded-full bg-[#E2ECE7]" />
                </div>
              ))}
            </div>
          ) : displayedProducts.length === 0 ? (
            <div className="rounded-[22px] bg-white border border-[#EAEEF0] py-12 px-5 text-center flex flex-col items-center gap-2.5 shop-card-elevation">
              <ShoppingBag className="h-10 w-10 text-[#858B91]" />
              <div className="text-[15px] font-extrabold text-[#101820]">
                لا توجد منتجات مطابقة لخيارات العرض الحالية
              </div>
              <p className="text-[12.5px] text-[#858B91] max-w-[340px]">
                يمكنك مسح الفلاتر أو العودة إلى أحدث المنتجات لاستعراض كافة الأصناف المتوفرة.
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-1 h-9.5 px-5 rounded-full bg-[#003D26] text-white text-[12.5px] font-extrabold"
              >
                عرض جميع المنتجات
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {displayedProducts.map((product, idx) => renderProductCard(product, idx))}
            </div>
          )}
        </section>

        {!isShopOnline && (
          <div className="rounded-2xl border border-[#FCD39D] bg-[#FFF8EB] px-3.5 py-2 text-[12px] font-bold text-[#9A5B13] text-center">
            أنت تتصفح المتجر الآن دون اتصال — المنتجات المحفوظة متاحة للاستعراض
          </div>
        )}

        <PWAInstallButton variant="shopCard" />

        {/* Quiet Store Footer */}
        <footer className="mt-2 rounded-[20px] bg-white border border-[#EAEEF0] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[11.5px] text-[#858B91]">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-1.5 font-extrabold text-[13px] text-[#101820]">
              <ShieldCheck
                style={isCustomTheme ? { color: cfg.accentColor } : undefined}
                className="h-4 w-4 text-[#087A43]"
              />
              <span>{storeMeta.storeName}</span>
            </div>
            <span>
              {[
                enabledPaymentMethods.includes('wallet') ? 'محفظة المتجر' : null,
                enabledPaymentMethods.includes('mypay') ? 'معاملات · سداد · إدفع لي · موبي كاش' : null,
                enabledPaymentMethods.includes('cod') ? 'الدفع عند الاستلام' : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-bold text-[#101820]">
            {(cfg.supportPhone || storeMeta.storePhone) && (
              <span className="flex items-center gap-1 tabular-nums" dir="ltr">
                <Phone
                  style={isCustomTheme ? { color: cfg.accentColor } : undefined}
                  className="h-3.5 w-3.5 text-[#087A43]"
                />
                {cfg.supportPhone || storeMeta.storePhone}
              </span>
            )}
            {cfg.supportWhatsapp && (
              <a
                href={buildWhatsappUrl(cfg.supportWhatsapp)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#087A43] hover:underline"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>واتساب الدعم</span>
              </a>
            )}
            {storeMeta.storeAddress && (
              <span className="flex items-center gap-1">
                <MapPin
                  style={isCustomTheme ? { color: cfg.accentColor } : undefined}
                  className="h-3.5 w-3.5 text-[#087A43]"
                />
                {storeMeta.storeAddress}
              </span>
            )}
          </div>
        </footer>
      </main>

      {/* ========================================================================
       * FLOATING BOTTOM NAVIGATION BAR (With Elevated Center Orb)
       * ======================================================================== */}
      <nav
        aria-label="تنقل المتجر"
        style={themeStyles?.dock}
        className="lg:hidden fixed bottom-[max(env(safe-area-inset-bottom),10px)] inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-[440px] z-30 h-[62px] rounded-[28px] shop-dock-surface border border-[#246A4B]/55 px-1.5 grid grid-cols-5 items-center text-[10.5px] font-bold text-white/85"
      >
        {/* 1. المفضلة (Rightmost in RTL) */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={() => {
            setActiveBottomTab('wishlist');
            setWishlistOnly((v) => !v);
            setDealsOnly(false);
            catalogGridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
          className={`relative flex flex-col items-center justify-center gap-1 h-full ${
            wishlistOnly || activeBottomTab === 'wishlist' ? 'text-[#D6B66D]' : 'text-white/85'
          }`}
        >
          <div className="relative">
            <Heart className={`h-4.5 w-4.5 ${wishlistOnly ? 'fill-[#D6B66D]' : ''}`} />
            {wishlistIds.length > 0 && (
              <span className="absolute -top-1.5 -left-2 h-3.5 min-w-3.5 px-1 rounded-full bg-[#D6B66D] text-[#002A1B] text-[9px] font-extrabold flex items-center justify-center tabular-nums">
                {wishlistIds.length}
              </span>
            )}
          </div>
          <span>المفضلة</span>
        </motion.button>

        {/* 2. الأقسام */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={() => {
            setActiveBottomTab('categories');
            setShowCategoriesBar(true);
            catalogGridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
          className={`flex flex-col items-center justify-center gap-1 h-full ${
            activeBottomTab === 'categories' ? 'text-[#D6B66D]' : 'text-white/85'
          }`}
        >
          <LayoutGrid className="h-4.5 w-4.5" />
          <span>الأقسام</span>
        </motion.button>

        {/* 3. الرئيسية (CENTER ELEVATED GLOWING ORB) */}
        <div className="flex items-center justify-center h-full">
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={() => {
              clearAllFilters();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            style={
              activeBottomTab === 'home' && !wishlistOnly ? themeStyles?.orb : undefined
            }
            className={`relative flex flex-col items-center justify-center transition-all ${
              activeBottomTab === 'home' && !wishlistOnly
                ? 'shop-dock-orb -mt-5 h-[58px] w-[58px] rounded-full border-2 border-[#A7F3D0]/55 text-white'
                : 'h-12 w-12 rounded-full bg-white/10 text-white/90 hover:bg-white/15'
            }`}
          >
            <Home className="h-5 w-5" />
            <span className="text-[9.5px] font-extrabold leading-none mt-0.5">الرئيسية</span>
          </motion.button>
        </div>

        {/* 4. السلة */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={() => {
            setActiveBottomTab('cart');
            setCartOpen(true);
          }}
          className={`relative flex flex-col items-center justify-center gap-1 h-full ${
            cartOpen || activeBottomTab === 'cart' ? 'text-[#D6B66D]' : 'text-white/85'
          }`}
        >
          <div className="relative">
            <ShoppingCart className="h-4.5 w-4.5" />
            {cartCount > 0 && (
              <motion.span
                key={cartCount}
                initial={{ scale: 0.7 }}
                animate={{ scale: 1 }}
                className="absolute -top-2 -left-2.5 h-4 min-w-4 px-1 rounded-full bg-[#EF2B2D] text-white text-[9.5px] font-extrabold flex items-center justify-center tabular-nums shadow-xs"
              >
                {cartCount}
              </motion.span>
            )}
          </div>
          <span>السلة</span>
        </motion.button>

        {/* 5. حسابي (Leftmost in RTL) */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={() => {
            setActiveBottomTab('account');
            if (customer) {
              setWalletModalOpen(true);
            } else {
              setAuthModalOpen('login');
            }
          }}
          className={`flex flex-col items-center justify-center gap-1 h-full ${
            activeBottomTab === 'account' ? 'text-[#D6B66D]' : 'text-white/85'
          }`}
        >
          <User className="h-4.5 w-4.5" />
          <span>حسابي</span>
        </motion.button>
      </nav>

      {/* ========================================================================
       * WARRANTY & CUSTOMER SERVICE QUICK SHEETS
       * ======================================================================== */}
      <AnimatePresence>
        {infoSheet && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#001D12]/60 backdrop-blur-xs p-0 sm:p-4"
            onClick={() => setInfoSheet(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[440px] rounded-t-[24px] sm:rounded-[24px] bg-white border border-[#E6ECE9] shadow-2xl overflow-hidden"
            >
              <div
                style={
                  isCustomTheme
                    ? { background: `linear-gradient(to left, ${cfg.deepColor}, ${cfg.primaryColor})` }
                    : undefined
                }
                className="bg-gradient-to-l from-[#002A1B] to-[#003D26] px-5 py-4 text-white flex items-center justify-between"
              >
                <div className="flex items-center gap-2.5">
                  {infoSheet === 'warranty' ? (
                    <ShieldCheck className="h-5 w-5 text-[#D6B66D]" />
                  ) : (
                    <Headphones className="h-5 w-5 text-[#D6B66D]" />
                  )}
                  <h3 className="text-[15px] font-extrabold">
                    {infoSheet === 'warranty'
                      ? cfg.warrantyTitle || 'ضمان المنتجات والجودة'
                      : 'خدمات الزبائن والدعم المباشر'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setInfoSheet(null)}
                  className="h-8 w-8 rounded-full bg-white/15 flex items-center justify-center"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="p-5 pb-[max(env(safe-area-inset-bottom),20px)] flex flex-col gap-3 text-[13px] text-[#101820]">
                {infoSheet === 'warranty' ? (
                  <>
                    {cfg.warrantyItems.map((item, idx) => (
                      <div
                        key={idx}
                        className="rounded-2xl bg-[#F5F7F8] border border-[#E6ECE9] p-3.5 flex items-start gap-2.5"
                      >
                        {idx === 0 ? (
                          <CheckCircle2 className="h-5 w-5 text-[#087A43] shrink-0 mt-0.5" />
                        ) : (
                          <Truck className="h-5 w-5 text-[#087A43] shrink-0 mt-0.5" />
                        )}
                        <div>
                          <div className="font-extrabold">{item.title}</div>
                          <p className="text-[12px] text-[#858B91] mt-0.5 leading-relaxed">
                            {item.body}
                          </p>
                        </div>
                      </div>
                    ))}
                  </>
                ) : (
                  <>
                    <div className="rounded-2xl bg-[#F5F7F8] border border-[#E6ECE9] p-3.5 flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[#858B91] font-bold">هاتف خدمة الزبائن</span>
                        <span className="font-extrabold text-[#003D26] tabular-nums" dir="ltr">
                          {cfg.supportPhone || storeMeta.storePhone || '091-0000000'}
                        </span>
                      </div>
                      {cfg.supportHours && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#858B91] font-bold flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" />
                            <span>ساعات العمل</span>
                          </span>
                          <span className="font-extrabold text-[12px] text-left">
                            {cfg.supportHours}
                          </span>
                        </div>
                      )}
                      {cfg.estimatedDeliveryText && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#858B91] font-bold flex items-center gap-1">
                            <Truck className="h-3.5 w-3.5" />
                            <span>التوصيل</span>
                          </span>
                          <span className="font-extrabold text-[12px] text-left">
                            {cfg.estimatedDeliveryText}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between">
                        <span className="text-[#858B91] font-bold">العنوان</span>
                        <span className="font-extrabold">{storeMeta.storeAddress || 'ليبيا'}</span>
                      </div>
                    </div>
                    {cfg.supportWhatsapp && (
                      <a
                        href={buildWhatsappUrl(cfg.supportWhatsapp)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-10.5 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-[13px] font-extrabold flex items-center justify-center gap-2 transition-colors"
                      >
                        <MessageCircle className="h-4 w-4" />
                        <span>تواصل مباشرة عبر واتساب</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setInfoSheet(null);
                        if (customer) {
                          setOrdersModalOpen(true);
                        } else {
                          setAuthModalOpen('login');
                        }
                      }}
                      style={themeStyles?.primaryBtn}
                      className="h-10.5 rounded-full bg-[#003D26] hover:bg-[#087A43] text-white text-[13px] font-extrabold flex items-center justify-center gap-2 transition-colors"
                    >
                      <PackageCheck className="h-4 w-4" />
                      <span>متابعة طلباتي السابقة</span>
                    </button>
                  </>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ========================================================================
       * SLIDE-OVER CART & CHECKOUT DRAWER
       * ======================================================================== */}
      <AnimatePresence>
        {cartOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 flex justify-end bg-[#001D12]/60 backdrop-blur-xs"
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
              <div
                style={
                  isCustomTheme
                    ? {
                        background: `linear-gradient(to left, ${cfg.deepColor}, ${cfg.primaryColor})`,
                      }
                    : undefined
                }
                className="px-5 py-4 bg-gradient-to-l from-[#002A1B] to-[#003D26] text-white flex items-center justify-between"
              >
                <div className="flex items-center gap-2">
                  <ShoppingCart
                    style={isCustomTheme ? { color: cfg.goldColor } : undefined}
                    className="h-5 w-5 text-[#D6B66D]"
                  />
                  <h3 className="text-[16px] font-extrabold">
                    سلة المشتريات <span className="tabular-nums">({cartCount})</span>
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  {resolvedCart.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCart([])}
                      className="text-[11.5px] font-bold text-[#FCA5A5] hover:underline px-1.5"
                    >
                      تفريغ السلة
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setCartOpen(false)}
                    aria-label="إغلاق السلة"
                    className="h-8 w-8 rounded-full bg-white/15 flex items-center justify-center text-white hover:bg-white/25"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-5 flex flex-col gap-3.5 pos-scroll">
                {resolvedCart.length === 0 ? (
                  <div className="py-20 text-center flex flex-col items-center gap-2.5 text-[#858B91]">
                    <ShoppingBag className="h-10 w-10 text-[#CBD5E1]" />
                    <div className="text-[15px] font-bold text-[#101820]">سلة التسوق فارغة</div>
                    <p className="text-[12.5px]">أضف المنتجات التي ترغب بها من المتجر لإتمام طلبك.</p>
                  </div>
                ) : (
                  <>
                    {resolvedCart.map(({ product, quantity }) => {
                      const unitPrice = resolveShopUnitPrice(product, quantity);
                      return (
                        <div
                          key={product.id}
                          className="rounded-2xl border border-[#EAEEF0] p-3 flex items-center gap-3"
                        >
                          <div className="h-14 w-14 rounded-xl bg-[#F5F7F8] flex items-center justify-center shrink-0 overflow-hidden p-1">
                            {product.image && !brokenImgIds[product.id] ? (
                              <img
                                src={product.image}
                                alt={product.name}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-contain"
                              />
                            ) : (
                              <ShoppingBag className="h-6 w-6 text-[#858B91]" />
                            )}
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="text-[13px] font-bold text-[#101820] truncate">
                              {product.name}
                            </div>
                            <div className="text-[12px] font-semibold text-[#087A43] tabular-nums mt-0.5">
                              {formatMoney(unitPrice)} د.ل
                            </div>
                            <div className="mt-1.5 flex items-center gap-2">
                              <div className="flex items-center rounded-full border border-[#D1D5DB] h-7">
                                <button
                                  type="button"
                                  onClick={() => updateCartQty(product.id, -1, product.stock)}
                                  className="w-7 h-full flex items-center justify-center text-[#101820]"
                                >
                                  <Minus className="h-3 w-3" />
                                </button>
                                <span className="w-7 text-center text-[12px] font-extrabold tabular-nums">
                                  {quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateCartQty(product.id, 1, product.stock)}
                                  className="w-7 h-full flex items-center justify-center text-[#101820]"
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

                          <div className="text-[13.5px] font-extrabold text-[#101820] tabular-nums shrink-0">
                            {formatMoney(unitPrice * quantity)} د.ل
                          </div>
                        </div>
                      );
                    })}

                    <form id="shop-checkout-form" onSubmit={handlePlaceOrder} className="mt-1 flex flex-col gap-3">
                      <div className="rounded-2xl bg-[#F5F7F8] border border-[#E6ECE9] p-3.5 flex flex-col gap-2.5">
                        <div className="text-[13px] font-extrabold text-[#101820]">بيانات التوصيل</div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[11px] font-bold text-[#4B5563] block mb-1">
                              المدينة
                            </label>
                            <select
                              value={checkoutCity}
                              onChange={(e) => {
                                userPickedCityRef.current = true;
                                setCheckoutCity(e.target.value);
                              }}
                              className="w-full h-9 rounded-xl border border-[#D1D5DB] bg-white px-2.5 text-[12.5px] font-semibold"
                            >
                              {citiesList.map((c) => (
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
                              <div className="h-9 rounded-xl bg-white border border-[#D1D5DB] px-2.5 flex items-center text-[11.5px] font-bold text-[#003D26] truncate">
                                {customer.fullName}
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setAuthModalOpen('login')}
                                className="w-full h-9 rounded-xl bg-[#003D26] hover:bg-[#087A43] text-white text-[11.5px] font-bold transition-colors"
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

                        {cfg.estimatedDeliveryText && (
                          <div className="text-[11px] font-semibold text-[#003D26] flex items-center gap-1.5 pt-0.5">
                            <Truck className="h-3.5 w-3.5 text-[#087A43] shrink-0" />
                            <span>{cfg.estimatedDeliveryText}</span>
                          </div>
                        )}
                      </div>

                      <div className="rounded-2xl bg-[#F5F7F8] border border-[#E6ECE9] p-3.5 flex flex-col gap-2">
                        <div className="text-[13px] font-extrabold text-[#101820]">طريقة الدفع</div>

                        {enabledPaymentMethods.includes('wallet') && (
                          <label
                            className={`rounded-xl border p-2.5 flex items-center justify-between cursor-pointer ${
                              paymentMethod === 'wallet'
                                ? 'bg-white border-[#087A43]'
                                : 'bg-white/60 border-[#E5E7EB]'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <input
                                type="radio"
                                name="shopPaymentMethod"
                                checked={paymentMethod === 'wallet'}
                                onChange={() => setPaymentMethod('wallet')}
                                className="accent-[#003D26]"
                              />
                              <div>
                                <div className="text-[12.5px] font-bold text-[#101820] flex items-center gap-1.5">
                                  <Wallet className="h-3.5 w-3.5 text-[#087A43]" />
                                  <span>الدفع من محفظة المتجر</span>
                                </div>
                                <div className="text-[11px] text-[#858B91] tabular-nums">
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
                                className="text-[11px] font-extrabold text-[#087A43] underline"
                              >
                                شحن المحفظة
                              </button>
                            )}
                          </label>
                        )}

                        {enabledPaymentMethods.includes('mypay') && (
                          <label
                            className={`rounded-xl border p-2.5 flex flex-col gap-2 cursor-pointer ${
                              paymentMethod === 'mypay'
                                ? 'bg-white border-[#087A43]'
                                : 'bg-white/60 border-[#E5E7EB]'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <input
                                type="radio"
                                name="shopPaymentMethod"
                                checked={paymentMethod === 'mypay'}
                                onChange={() => setPaymentMethod('mypay')}
                                className="accent-[#003D26]"
                              />
                              <div className="text-[12.5px] font-bold text-[#101820] flex items-center gap-1.5">
                                <CreditCard className="h-3.5 w-3.5 text-[#101820]" />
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
                        )}

                        {enabledPaymentMethods.includes('cod') && (
                          <label
                            className={`rounded-xl border p-2.5 flex items-center gap-2 cursor-pointer ${
                              paymentMethod === 'cod'
                                ? 'bg-white border-[#087A43]'
                                : 'bg-white/60 border-[#E5E7EB]'
                            }`}
                          >
                            <input
                              type="radio"
                              name="shopPaymentMethod"
                              checked={paymentMethod === 'cod'}
                              onChange={() => setPaymentMethod('cod')}
                              className="accent-[#003D26]"
                            />
                            <div className="text-[12.5px] font-bold text-[#101820] flex items-center gap-1.5">
                              <Banknote className="h-3.5 w-3.5 text-[#B45309]" />
                              <span>الدفع نقداً عند الاستلام</span>
                            </div>
                          </label>
                        )}
                      </div>
                    </form>
                  </>
                )}
              </div>

              {resolvedCart.length > 0 && (
                <div className="border-t border-[#EAEEF0] bg-white p-4 sm:p-5 pb-[max(env(safe-area-inset-bottom),16px)] flex flex-col gap-3">
                  {cfg.deliveryFee > 0 && cartTotals.remainingForFreeShipping > 0 && (
                    <div className="rounded-xl bg-[#EDF5F1] border border-[#DCEBE3] px-3 py-1.5 text-[11px] font-bold text-[#003D26] text-center tabular-nums">
                      أضف منتجات بقيمة {formatMoney(cartTotals.remainingForFreeShipping)} د.ل للحصول على توصيل مجاني!
                    </div>
                  )}

                  <div className="text-[12.5px] flex flex-col gap-1">
                    <div className="flex justify-between text-[#858B91]">
                      <span>المجموع الفرعي</span>
                      <span className="font-bold tabular-nums">{formatMoney(cartTotals.subtotal)} د.ل</span>
                    </div>
                    {storeMeta.taxEnabled && (
                      <div className="flex justify-between text-[#858B91]">
                        <span>الضريبة ({Math.round(storeMeta.taxRate * 100)}%)</span>
                        <span className="font-bold tabular-nums">{formatMoney(cartTotals.taxAmount)} د.ل</span>
                      </div>
                    )}
                    {cfg.deliveryFee > 0 && (
                      <div className="flex justify-between text-[#858B91]">
                        <span>رسوم التوصيل</span>
                        <span className="font-bold tabular-nums text-[#087A43]">
                          {cartTotals.deliveryFee === 0 ? 'مجاني' : `${formatMoney(cartTotals.deliveryFee)} د.ل`}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-[16px] font-extrabold text-[#101820] pt-1.5 border-t border-[#F3F4F6]">
                      <span>الإجمالي النهائي</span>
                      <span
                        style={isCustomTheme ? { color: cfg.accentColor } : undefined}
                        className="text-[#087A43] tabular-nums"
                      >
                        {formatMoney(cartTotals.grandTotal)} د.ل
                      </span>
                    </div>
                  </div>

                  {!cfg.isStoreOpen && (
                    <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-[11.5px] font-bold text-[#DC2626] text-center">
                      {cfg.maintenanceMessage}
                    </div>
                  )}

                  <button
                    type="submit"
                    form="shop-checkout-form"
                    disabled={placingOrder || !cfg.isStoreOpen}
                    style={themeStyles?.primaryBtn}
                    className="h-11 rounded-full bg-gradient-to-b from-[#075D3A] to-[#003D26] hover:from-[#087A43] hover:to-[#004A2E] text-white text-[13.5px] font-extrabold flex items-center justify-center gap-2 disabled:opacity-60 transition-all shadow-md"
                  >
                    <CheckCircle2 className="h-4.5 w-4.5" />
                    <span>
                      {!cfg.isStoreOpen
                        ? 'استقبال الطلبات متوقف مؤقتاً'
                        : placingOrder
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
          cities={citiesList}
          storeName={storeMeta.storeName}
          logoUrl={cfg.logoUrl || undefined}
          primaryColor={isCustomTheme ? cfg.primaryColor : undefined}
          deepColor={isCustomTheme ? cfg.deepColor : undefined}
          goldColor={isCustomTheme ? cfg.goldColor : undefined}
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
            if (!userPickedCityRef.current && c.city) {
              setCheckoutCity(c.city);
            }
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
          primaryColor={isCustomTheme ? cfg.primaryColor : undefined}
          deepColor={isCustomTheme ? cfg.deepColor : undefined}
          goldColor={isCustomTheme ? cfg.goldColor : undefined}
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
