import type {
  ShopCatalogSortMode,
  ShopHeroSlideConfig,
  ShopOrderPaymentMethod,
  ShopQuickServiceToggle,
  ShopStorefrontConfig,
  ShopThemePresetId,
} from '../types/pos';

export interface ShopThemePresetMeta {
  id: ShopThemePresetId;
  name: string;
  subtitle: string;
  primaryColor: string;
  deepColor: string;
  accentColor: string;
  goldColor: string;
  backgroundColor: string;
}

export const SHOP_THEME_PRESETS: Record<ShopThemePresetId, ShopThemePresetMeta> = {
  emerald_gold: {
    id: 'emerald_gold',
    name: 'الزمرد الملكي والذهبي',
    subtitle: 'الهوية الأصلية الفاخرة (الأميرة)',
    primaryColor: '#003D26',
    deepColor: '#002A1B',
    accentColor: '#087A43',
    goldColor: '#D6B66D',
    backgroundColor: '#F5F7F8',
  },
  obsidian_gold: {
    id: 'obsidian_gold',
    name: 'الأوبسيديان الأسود والذهب',
    subtitle: 'طابع داكن فاخر للأجهزة والماركات',
    primaryColor: '#14171F',
    deepColor: '#0B0D12',
    accentColor: '#C59B38',
    goldColor: '#E5C675',
    backgroundColor: '#F4F4F6',
  },
  sapphire_silver: {
    id: 'sapphire_silver',
    name: 'الياقوت الأزرق الكلاسيكي',
    subtitle: 'مظهر تقني حديث وأنيق',
    primaryColor: '#0B2E59',
    deepColor: '#071D3A',
    accentColor: '#1665C1',
    goldColor: '#E2C06D',
    backgroundColor: '#F4F7FB',
  },
  pearl_emerald: {
    id: 'pearl_emerald',
    name: 'اللؤلؤي الأخضر الهادئ',
    subtitle: 'تباين دافئ وخفيف للعين',
    primaryColor: '#0E4B3B',
    deepColor: '#073227',
    accentColor: '#15805D',
    goldColor: '#CFA85D',
    backgroundColor: '#F8F8F5',
  },
};

export const DEFAULT_LIBYAN_CITIES: string[] = [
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

export const DEFAULT_QUICK_SERVICES: ShopQuickServiceToggle[] = [
  { key: 'categories', label: 'جميع الأقسام', enabled: true },
  { key: 'wallet', label: 'محفظتي', enabled: true },
  { key: 'deals', label: 'عروض وخدمات', enabled: true },
  { key: 'warranty', label: 'ضمان المنتجات', enabled: true },
  { key: 'support', label: 'خدمات الزبائن', enabled: true },
];

export const DEFAULT_HERO_SLIDES: ShopHeroSlideConfig[] = [
  {
    id: 'slide-1',
    badge: 'عروض حصرية',
    titleTop: 'أحدث الهواتف',
    titleGold: 'بأفضل الأسعار',
    ctaLabel: 'تسوق الآن',
    image: '',
    filterKeyword: '',
    enabled: true,
  },
  {
    id: 'slide-2',
    badge: 'تشكيلة مميزة',
    titleTop: 'سماعات أصلية',
    titleGold: 'بصوت نقي وعزل فائق',
    ctaLabel: 'تسوق الآن',
    image: '',
    filterKeyword: 'سماع',
    enabled: true,
  },
  {
    id: 'slide-3',
    badge: 'جودة مضمونة',
    titleTop: 'ساعات وإكسسوارات',
    titleGold: 'تواكب يومك بثقة',
    ctaLabel: 'تسوق الآن',
    image: '',
    filterKeyword: 'إلكترون',
    enabled: true,
  },
];

export function createDefaultStorefrontConfig(): ShopStorefrontConfig {
  const preset = SHOP_THEME_PRESETS.emerald_gold;
  return {
    storeNameOverride: '',
    brandBadgeText: 'للهاتف النقال',
    storeSubtitleOverride: '',
    logoUrl: '',
    announcementEnabled: false,
    announcementText: 'توصيل سريع لجميع المدن الليبية مع إمكانية المعاينة عند الاستلام',
    announcementBgColor: '#002A1B',

    themePreset: 'emerald_gold',
    primaryColor: preset.primaryColor,
    deepColor: preset.deepColor,
    accentColor: preset.accentColor,
    goldColor: preset.goldColor,
    backgroundColor: preset.backgroundColor,

    heroSlides: DEFAULT_HERO_SLIDES.map((s) => ({ ...s })),
    promoBannerEnabled: true,
    promoBannerTitle: 'خصومات مميزة',
    promoBannerSubtitle: 'على مجموعة مختارة من المنتجات',
    promoBannerCta: 'استعرض العروض',

    showQuickServices: true,
    quickServices: DEFAULT_QUICK_SERVICES.map((q) => ({ ...q })),
    catalogSectionTitle: 'أحدث المنتجات',
    initialGridCount: 8,
    defaultSortMode: 'featured',
    hideOutOfStock: false,
    showStockBadge: false,
    categoryOrder: [],
    hiddenCategories: [],

    warrantyTitle: 'ضمان المنتجات والجودة',
    warrantyItems: [
      {
        title: 'فحص وضمان الجودة الأصلية',
        body: 'جميع الهواتف والإكسسوارات أصلية ومفحوصة قبل التسليم مع إمكانية المعاينة عند الاستلام.',
      },
      {
        title: 'توصيل آمن لجميع المدن الليبية',
        body: 'تغليف محكم وشحن سريع مع ربط مباشر لفواتير المتجر وحالة الطلب.',
      },
    ],
    supportPhone: '',
    supportWhatsapp: '',
    supportHours: 'يومياً من 10:00 صباحاً حتى 10:00 مساءً',
    deliveryFee: 0,
    freeShippingThreshold: 0,
    estimatedDeliveryText: 'التوصيل خلال 24 - 48 ساعة داخل المدن الرئيسية',
    enabledCities: [...DEFAULT_LIBYAN_CITIES],
    enabledPaymentMethods: ['wallet', 'mypay', 'cod'],
    isStoreOpen: true,
    maintenanceMessage: 'المتجر مغلق مؤقتاً للتحديث والجرد، نعود للعمل قريباً.',
    updatedAt: 0,
  };
}

export function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) return trimmed.toUpperCase();
  return fallback;
}

export function sanitizeStorefrontMediaUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (
    /^https?:\/\//i.test(trimmed) ||
    trimmed.startsWith('/api/shop/media/') ||
    trimmed.startsWith('/') ||
    /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)
  ) {
    return trimmed.slice(0, 600_000);
  }
  return '';
}

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen);
}

export function sanitizeStorefrontConfig(
  raw: Partial<ShopStorefrontConfig> | null | undefined,
  prev?: ShopStorefrontConfig
): ShopStorefrontConfig {
  const base = prev ? { ...createDefaultStorefrontConfig(), ...prev } : createDefaultStorefrontConfig();
  if (!raw || typeof raw !== 'object') return base;

  const presetId: ShopThemePresetId =
    raw.themePreset && raw.themePreset in SHOP_THEME_PRESETS
      ? raw.themePreset
      : base.themePreset;

  const validSort: ShopCatalogSortMode =
    raw.defaultSortMode === 'price_asc' ||
    raw.defaultSortMode === 'price_desc' ||
    raw.defaultSortMode === 'in_stock' ||
    raw.defaultSortMode === 'featured'
      ? raw.defaultSortMode
      : base.defaultSortMode;

  const heroSlides: ShopHeroSlideConfig[] = Array.isArray(raw.heroSlides)
    ? raw.heroSlides
        .slice(0, 8)
        .map((s, idx) => ({
          id: clampString(s?.id, 40, `slide-${idx + 1}`),
          badge: clampString(s?.badge, 40, 'عرض خاص'),
          titleTop: clampString(s?.titleTop, 80, 'عروض المتجر'),
          titleGold: clampString(s?.titleGold, 80, ''),
          ctaLabel: clampString(s?.ctaLabel, 32, 'تسوق الآن'),
          image: sanitizeStorefrontMediaUrl(s?.image),
          filterKeyword: clampString(s?.filterKeyword, 60, ''),
          enabled: s?.enabled !== false,
        }))
        .filter((s) => s.titleTop.length > 0 || s.titleGold.length > 0)
    : base.heroSlides;

  const rawQuickMap = new Map<ShopQuickServiceToggle['key'], ShopQuickServiceToggle>();
  for (const item of base.quickServices) rawQuickMap.set(item.key, { ...item });
  if (Array.isArray(raw.quickServices)) {
    for (const q of raw.quickServices) {
      if (q && rawQuickMap.has(q.key)) {
        rawQuickMap.set(q.key, {
          key: q.key,
          label: clampString(q.label, 30, rawQuickMap.get(q.key)!.label) || rawQuickMap.get(q.key)!.label,
          enabled: q.enabled !== false,
        });
      }
    }
  }

  const warrantyItems = Array.isArray(raw.warrantyItems)
    ? raw.warrantyItems
        .slice(0, 6)
        .map((w) => ({
          title: clampString(w?.title, 80),
          body: clampString(w?.body, 280),
        }))
        .filter((w) => w.title.length > 0 || w.body.length > 0)
    : base.warrantyItems;

  const enabledCities = Array.isArray(raw.enabledCities)
    ? Array.from(
        new Set(
          raw.enabledCities
            .map((c) => clampString(c, 40))
            .filter(Boolean)
        )
      ).slice(0, 30)
    : base.enabledCities;

  const rawMethods = Array.isArray(raw.enabledPaymentMethods)
    ? raw.enabledPaymentMethods.filter(
        (m): m is ShopOrderPaymentMethod => m === 'wallet' || m === 'mypay' || m === 'cod'
      )
    : base.enabledPaymentMethods;
  const enabledPaymentMethods: ShopOrderPaymentMethod[] =
    rawMethods.length > 0 ? Array.from(new Set(rawMethods)) : ['wallet', 'mypay', 'cod'];

  const deliveryFeeRaw = Number(raw.deliveryFee ?? base.deliveryFee);
  const freeThresholdRaw = Number(raw.freeShippingThreshold ?? base.freeShippingThreshold);
  const initialCountRaw = Number(raw.initialGridCount ?? base.initialGridCount);

  return {
    storeNameOverride: clampString(raw.storeNameOverride ?? base.storeNameOverride, 80),
    brandBadgeText: clampString(raw.brandBadgeText ?? base.brandBadgeText, 40) || 'للهاتف النقال',
    storeSubtitleOverride: clampString(raw.storeSubtitleOverride ?? base.storeSubtitleOverride, 120),
    logoUrl:
      raw.logoUrl !== undefined
        ? sanitizeStorefrontMediaUrl(raw.logoUrl)
        : base.logoUrl,
    announcementEnabled:
      raw.announcementEnabled !== undefined
        ? Boolean(raw.announcementEnabled)
        : base.announcementEnabled,
    announcementText: clampString(raw.announcementText ?? base.announcementText, 180),
    announcementBgColor: sanitizeHexColor(raw.announcementBgColor, base.announcementBgColor),

    themePreset: presetId,
    primaryColor: sanitizeHexColor(raw.primaryColor, base.primaryColor),
    deepColor: sanitizeHexColor(raw.deepColor, base.deepColor),
    accentColor: sanitizeHexColor(raw.accentColor, base.accentColor),
    goldColor: sanitizeHexColor(raw.goldColor, base.goldColor),
    backgroundColor: sanitizeHexColor(raw.backgroundColor, base.backgroundColor),

    heroSlides: heroSlides.length > 0 ? heroSlides : base.heroSlides,
    promoBannerEnabled:
      raw.promoBannerEnabled !== undefined
        ? Boolean(raw.promoBannerEnabled)
        : base.promoBannerEnabled,
    promoBannerTitle: clampString(raw.promoBannerTitle ?? base.promoBannerTitle, 60) || 'خصومات مميزة',
    promoBannerSubtitle: clampString(raw.promoBannerSubtitle ?? base.promoBannerSubtitle, 120),
    promoBannerCta: clampString(raw.promoBannerCta ?? base.promoBannerCta, 32) || 'استعرض العروض',

    showQuickServices:
      raw.showQuickServices !== undefined ? Boolean(raw.showQuickServices) : base.showQuickServices,
    quickServices: Array.from(rawQuickMap.values()),
    catalogSectionTitle:
      clampString(raw.catalogSectionTitle ?? base.catalogSectionTitle, 50) || 'أحدث المنتجات',
    initialGridCount:
      Number.isFinite(initialCountRaw) && initialCountRaw >= 4 && initialCountRaw <= 100
        ? Math.round(initialCountRaw)
        : base.initialGridCount,
    defaultSortMode: validSort,
    hideOutOfStock:
      raw.hideOutOfStock !== undefined ? Boolean(raw.hideOutOfStock) : base.hideOutOfStock,
    showStockBadge:
      raw.showStockBadge !== undefined ? Boolean(raw.showStockBadge) : base.showStockBadge,
    categoryOrder: Array.isArray(raw.categoryOrder)
      ? Array.from(new Set(raw.categoryOrder.map((c) => clampString(c, 50)).filter(Boolean))).slice(0, 40)
      : base.categoryOrder,
    hiddenCategories: Array.isArray(raw.hiddenCategories)
      ? Array.from(new Set(raw.hiddenCategories.map((c) => clampString(c, 50)).filter(Boolean))).slice(0, 40)
      : base.hiddenCategories,

    warrantyTitle:
      clampString(raw.warrantyTitle ?? base.warrantyTitle, 60) || 'ضمان المنتجات والجودة',
    warrantyItems: warrantyItems.length > 0 ? warrantyItems : base.warrantyItems,
    supportPhone: clampString(raw.supportPhone ?? base.supportPhone, 24),
    supportWhatsapp: clampString(raw.supportWhatsapp ?? base.supportWhatsapp, 24),
    supportHours: clampString(raw.supportHours ?? base.supportHours, 80),
    deliveryFee:
      Number.isFinite(deliveryFeeRaw) && deliveryFeeRaw >= 0 && deliveryFeeRaw <= 5000
        ? Math.round(deliveryFeeRaw * 100) / 100
        : base.deliveryFee,
    freeShippingThreshold:
      Number.isFinite(freeThresholdRaw) && freeThresholdRaw >= 0 && freeThresholdRaw <= 100000
        ? Math.round(freeThresholdRaw * 100) / 100
        : base.freeShippingThreshold,
    estimatedDeliveryText: clampString(raw.estimatedDeliveryText ?? base.estimatedDeliveryText, 120),
    enabledCities: enabledCities.length > 0 ? enabledCities : [...DEFAULT_LIBYAN_CITIES],
    enabledPaymentMethods,
    isStoreOpen: raw.isStoreOpen !== undefined ? Boolean(raw.isStoreOpen) : base.isStoreOpen,
    maintenanceMessage:
      clampString(raw.maintenanceMessage ?? base.maintenanceMessage, 200) ||
      base.maintenanceMessage,
    updatedAt:
      typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
        ? raw.updatedAt
        : Date.now(),
  };
}
