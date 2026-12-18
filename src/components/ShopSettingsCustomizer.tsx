import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Banknote,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Eye,
  EyeOff,
  Gift,
  Globe,
  ImagePlus,
  LayoutGrid,
  Megaphone,
  MessageCircle,
  Palette,
  Phone,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Sliders,
  Smartphone,
  Sparkles,
  Store,
  Trash2,
  Truck,
  Upload,
  Wallet,
} from 'lucide-react';
import type {
  ShopCatalogSortMode,
  ShopHeroSlideConfig,
  ShopOrderPaymentMethod,
  ShopStorefrontConfig,
  ShopThemePresetId,
} from '../types/pos';
import { posFetch } from '../utils/posAuthClient';
import {
  createDefaultStorefrontConfig,
  DEFAULT_LIBYAN_CITIES,
  SHOP_THEME_PRESETS,
} from '../utils/shopConfigDefaults';
import { uploadBrowserShopImageFallback } from '../utils/shopCloudFallback';

export type ShopCustomizerTab = 'appearance' | 'banners' | 'operations' | 'share';

interface ShopSettingsCustomizerProps {
  activeTab: ShopCustomizerTab;
  config: ShopStorefrontConfig;
  categories: string[];
  saving: boolean;
  hasUnsavedChanges: boolean;
  onChange: (next: ShopStorefrontConfig) => void;
  onSave: (cfgToSave?: ShopStorefrontConfig) => Promise<void>;
  onResetDefaults: () => Promise<void>;
  onOpenShop?: () => void;
  onPreviewLive: () => void;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('تعذر قراءة الصورة'));
    };
    reader.onerror = () => reject(new Error('تعذر قراءة الصورة'));
    reader.readAsDataURL(file);
  });
}

async function uploadStorefrontAsset(file: File, tag: string): Promise<string | null> {
  if (!file.type.startsWith('image/')) return null;
  const dataUrl = await readFileAsDataUrl(file);
  try {
    const res = await posFetch('/api/pos/shop-images', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productId: tag,
        filename: file.name,
        contentType: file.type || 'image/jpeg',
        dataUrl,
      }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      url?: string;
      storage?: 'supabase' | 'local';
    };
    if (res.ok && data.ok && data.url) {
      if (data.storage === 'local') {
        const supa = await uploadBrowserShopImageFallback(file);
        if (supa) return supa;
      }
      return data.url;
    }
  } catch {
    // Fallback below
  }
  const supaFallback = await uploadBrowserShopImageFallback(file);
  if (supaFallback) return supaFallback;
  return dataUrl.length <= 450_000 ? dataUrl : null;
}

export const ShopSettingsCustomizer: React.FC<ShopSettingsCustomizerProps> = ({
  activeTab,
  config,
  categories,
  saving,
  hasUnsavedChanges,
  onChange,
  onSave,
  onResetDefaults,
  onOpenShop,
  onPreviewLive,
}) => {
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [newCityName, setNewCityName] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const logoFileRef = useRef<HTMLInputElement | null>(null);
  const slideFileRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const shopPublicUrl = useMemo(() => {
    if (typeof window === 'undefined') return 'https://yourshop.ly/shop';
    return `${window.location.origin}/shop`;
  }, []);

  const mergedCategoryList = useMemo(() => {
    const base = Array.from(new Set([...config.categoryOrder, ...categories].filter(Boolean)));
    return base;
  }, [config.categoryOrder, categories]);

  const applyThemePreset = (presetId: ShopThemePresetId) => {
    const preset = SHOP_THEME_PRESETS[presetId];
    onChange({
      ...config,
      themePreset: presetId,
      primaryColor: preset.primaryColor,
      deepColor: preset.deepColor,
      accentColor: preset.accentColor,
      goldColor: preset.goldColor,
      backgroundColor: preset.backgroundColor,
    });
  };

  const handleUploadLogo = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setUploadingSlot('logo');
    try {
      const url = await uploadStorefrontAsset(file, 'storefront-logo');
      if (url) onChange({ ...config, logoUrl: url });
    } finally {
      setUploadingSlot(null);
      if (logoFileRef.current) logoFileRef.current.value = '';
    }
  };

  const handleUploadSlideImage = async (slideId: string, files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setUploadingSlot(`slide:${slideId}`);
    try {
      const url = await uploadStorefrontAsset(file, `hero-${slideId}`);
      if (url) {
        onChange({
          ...config,
          heroSlides: config.heroSlides.map((s) => (s.id === slideId ? { ...s, image: url } : s)),
        });
      }
    } finally {
      setUploadingSlot(null);
      const input = slideFileRefs.current[slideId];
      if (input) input.value = '';
    }
  };

  const updateSlide = (slideId: string, patch: Partial<ShopHeroSlideConfig>) => {
    onChange({
      ...config,
      heroSlides: config.heroSlides.map((s) => (s.id === slideId ? { ...s, ...patch } : s)),
    });
  };

  const moveSlide = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= config.heroSlides.length) return;
    const copy = [...config.heroSlides];
    const [picked] = copy.splice(idx, 1);
    copy.splice(target, 0, picked);
    onChange({ ...config, heroSlides: copy });
  };

  const addHeroSlide = () => {
    if (config.heroSlides.length >= 8) return;
    const newSlide: ShopHeroSlideConfig = {
      id: `slide-${Date.now().toString(36)}`,
      badge: 'عرض خاص',
      titleTop: 'عنوان العرض الجديد',
      titleGold: 'وصف مميز بالذهبي',
      ctaLabel: 'تسوق الآن',
      image: '',
      filterKeyword: '',
      enabled: true,
    };
    onChange({ ...config, heroSlides: [...config.heroSlides, newSlide] });
  };

  const removeSlide = (slideId: string) => {
    if (config.heroSlides.length <= 1) return;
    onChange({
      ...config,
      heroSlides: config.heroSlides.filter((s) => s.id !== slideId),
    });
  };

  const toggleCategoryVisibility = (cat: string) => {
    const hidden = new Set(config.hiddenCategories);
    if (hidden.has(cat)) hidden.delete(cat);
    else hidden.add(cat);
    onChange({ ...config, hiddenCategories: Array.from(hidden) });
  };

  const moveCategoryOrder = (cat: string, dir: -1 | 1) => {
    const currentOrder = [...mergedCategoryList];
    const idx = currentOrder.indexOf(cat);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= currentOrder.length) return;
    const [picked] = currentOrder.splice(idx, 1);
    currentOrder.splice(target, 0, picked);
    onChange({ ...config, categoryOrder: currentOrder });
  };

  const togglePaymentMethod = (method: ShopOrderPaymentMethod) => {
    const has = config.enabledPaymentMethods.includes(method);
    if (has && config.enabledPaymentMethods.length === 1) return; // keep at least 1
    const next = has
      ? config.enabledPaymentMethods.filter((m) => m !== method)
      : [...config.enabledPaymentMethods, method];
    onChange({ ...config, enabledPaymentMethods: next });
  };

  const toggleCity = (city: string) => {
    const has = config.enabledCities.includes(city);
    if (has && config.enabledCities.length === 1) return;
    const next = has
      ? config.enabledCities.filter((c) => c !== city)
      : [...config.enabledCities, city];
    onChange({ ...config, enabledCities: next });
  };

  const handleAddCity = () => {
    const trimmed = newCityName.trim();
    if (!trimmed) return;
    if (!config.enabledCities.includes(trimmed)) {
      onChange({ ...config, enabledCities: [...config.enabledCities, trimmed] });
    }
    setNewCityName('');
  };

  const handleCopyShopUrl = async () => {
    try {
      await navigator.clipboard.writeText(shopPublicUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Sticky Top Action Bar */}
      <div className="bg-white rounded-2xl border border-[#DDE0F5] p-3.5 flex flex-wrap items-center justify-between gap-2.5 pos-card-shadow min-w-0">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div
            className="h-9 w-9 rounded-xl flex items-center justify-center text-white shrink-0"
            style={{ backgroundColor: config.primaryColor }}
          >
            <Sparkles className="h-4.5 w-4.5" style={{ color: config.goldColor }} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[13.5px] font-extrabold text-[#17182D] flex flex-wrap items-center gap-2">
              <span>تخصيص واجهة وإعدادات المتجر الإلكتروني</span>
              {hasUnsavedChanges && (
                <span className="text-[10.5px] font-bold text-[#B45309] bg-[#FFF5E8] border border-[#FDE1B6] px-2 py-0.5 rounded-lg">
                  تعديلات غير محفوظة
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#7C81AC] leading-snug mt-0.5">
              أي تعديل تحفظه ينعكس مباشرة على المتجر العام وملف تثبيت التطبيق (PWA) مع المزامنة السحابية
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0 max-w-full">
          <button
            type="button"
            onClick={onPreviewLive}
            className="h-9.5 sm:h-9 px-3 rounded-xl bg-[#F4F6FF] border border-[#DDE0F5] text-[#3155F5] text-[12px] font-extrabold flex items-center gap-1.5 hover:bg-[#E9EDFF] whitespace-nowrap"
          >
            <Smartphone className="h-3.5 w-3.5 shrink-0" />
            <span>معاينة حية</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void onResetDefaults()}
            className="h-9.5 sm:h-9 px-3 rounded-xl bg-white border border-[#DDE0F5] text-[#565A85] text-[12px] font-bold flex items-center gap-1.5 hover:bg-[#F8F9FF] disabled:opacity-50 whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" />
            <span>استعادة الافتراضي</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void onSave(config)}
            className="h-9.5 sm:h-9 px-4 rounded-xl bg-[#159447] hover:bg-[#117A3B] text-white text-[12.5px] font-extrabold flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50 flex-1 sm:flex-initial whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5 shrink-0" />
            <span>{saving ? 'جاري الحفظ...' : 'حفظ ونشر التخصيصات'}</span>
          </button>
        </div>
      </div>

      {/* ====================================================================
       * TAB 1: الهوية البصرية والألوان (Appearance & Branding)
       * ==================================================================== */}
      {activeTab === 'appearance' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* Form Controls (8 cols) */}
          <div className="xl:col-span-8 flex flex-col gap-4">
            {/* Brand Identity Card */}
            <div className="bg-white rounded-2xl border border-[#E2E5F8] p-4 sm:p-5 pos-card-shadow flex flex-col gap-3.5">
              <div className="flex items-center gap-2 border-b border-[#F1F2FF] pb-2.5">
                <Store className="h-4.5 w-4.5 text-[#633BFA]" />
                <h3 className="text-[14px] font-extrabold text-[#17182D]">هوية وشعار المتجر</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11.5px] font-bold text-[#211C50] mb-1">
                    اسم المتجر الظاهر للزبائن
                  </label>
                  <input
                    type="text"
                    value={config.storeNameOverride || ''}
                    onChange={(e) => onChange({ ...config, storeNameOverride: e.target.value })}
                    placeholder="يستخدم اسم المحل من الإعدادات افتراضياً"
                    className="w-full h-10 rounded-xl border border-[#DDE0F5] bg-white px-3 text-[12.5px] font-semibold focus:outline-none focus:border-[#633BFA]"
                  />
                </div>

                <div>
                  <label className="block text-[11.5px] font-bold text-[#211C50] mb-1">
                    السطر الفرعي أسفل الشعار
                  </label>
                  <input
                    type="text"
                    value={config.brandBadgeText}
                    onChange={(e) => onChange({ ...config, brandBadgeText: e.target.value })}
                    placeholder="مثال: للهاتف النقال / للإلكترونيات"
                    className="w-full h-10 rounded-xl border border-[#DDE0F5] bg-white px-3 text-[12.5px] font-semibold focus:outline-none focus:border-[#633BFA]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11.5px] font-bold text-[#211C50] mb-1">
                  وصف تعريفي للمتجر (يظهر في تذييل الموقع وتثبيت التطبيق)
                </label>
                <input
                  type="text"
                  value={config.storeSubtitleOverride || ''}
                  onChange={(e) => onChange({ ...config, storeSubtitleOverride: e.target.value })}
                  placeholder="أحدث الهواتف والإكسسوارات الأصلية · جودة وثقة"
                  className="w-full h-10 rounded-xl border border-[#DDE0F5] bg-white px-3 text-[12.5px] focus:outline-none focus:border-[#633BFA]"
                />
              </div>

              {/* Logo Upload */}
              <div className="rounded-xl bg-[#F8F9FF] border border-[#E2E5F8] p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="h-12 w-12 rounded-xl border border-[#DDE0F5] flex items-center justify-center overflow-hidden shrink-0"
                    style={{ backgroundColor: config.deepColor }}
                  >
                    {config.logoUrl ? (
                      <img
                        src={config.logoUrl}
                        alt="شعار المتجر"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-contain p-1"
                      />
                    ) : (
                      <Store className="h-5 w-5" style={{ color: config.goldColor }} />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-extrabold text-[#17182D]">
                      شعار المتجر المخصص (اختياري)
                    </div>
                    <div className="text-[11px] text-[#7C81AC]">
                      عند تركه فارغاً يظهر شعار التاج الملكي الأنيق الافتراضي
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    ref={logoFileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={(e) => void handleUploadLogo(e.target.files)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingSlot === 'logo'}
                    onClick={() => logoFileRef.current?.click()}
                    className="h-8.5 px-3 rounded-xl bg-white border border-[#C7D2FE] text-[#3155F5] text-[11.5px] font-extrabold flex items-center gap-1.5"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>{uploadingSlot === 'logo' ? 'جاري الرفع...' : 'رفع شعار'}</span>
                  </button>
                  {config.logoUrl && (
                    <button
                      type="button"
                      onClick={() => onChange({ ...config, logoUrl: '' })}
                      className="h-8.5 px-2.5 rounded-xl bg-[#FFF5F5] border border-[#F7C6C6] text-[#D92D20] text-[11.5px] font-bold"
                    >
                      حذف
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Announcement Bar */}
            <div className="bg-white rounded-2xl border border-[#E2E5F8] p-4 sm:p-5 pos-card-shadow flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 border-b border-[#F1F2FF] pb-2.5">
                <div className="flex items-center gap-2">
                  <Megaphone className="h-4.5 w-4.5 text-[#D97706]" />
                  <h3 className="text-[14px] font-extrabold text-[#17182D]">شريط الإعلانات العلوي</h3>
                </div>
                <label className="inline-flex items-center gap-2 cursor-pointer text-[12px] font-bold text-[#17182D]">
                  <input
                    type="checkbox"
                    checked={config.announcementEnabled}
                    onChange={(e) => onChange({ ...config, announcementEnabled: e.target.checked })}
                    className="h-4 w-4 accent-[#159447]"
                  />
                  <span>تفعيل الشريط</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                <div className="sm:col-span-9">
                  <label className="block text-[11px] font-bold text-[#565A85] mb-1">نص التنبيه أو العرض السريع</label>
                  <input
                    type="text"
                    value={config.announcementText}
                    onChange={(e) => onChange({ ...config, announcementText: e.target.value })}
                    placeholder="مثال: توصيل مجاني للطلبات فوق 300 د.ل..."
                    className="w-full h-10 rounded-xl border border-[#DDE0F5] px-3 text-[12.5px] focus:outline-none focus:border-[#633BFA]"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-bold text-[#565A85] mb-1">لون خلفية الشريط</label>
                  <div className="flex items-center gap-2 h-10 rounded-xl border border-[#DDE0F5] px-2.5 bg-white">
                    <input
                      type="color"
                      value={config.announcementBgColor}
                      onChange={(e) => onChange({ ...config, announcementBgColor: e.target.value })}
                      className="h-6 w-8 rounded border-0 bg-transparent cursor-pointer"
                    />
                    <span className="text-[11px] font-mono text-[#475569]" dir="ltr">
                      {config.announcementBgColor}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Theme Presets & Color Palette */}
            <div className="bg-white rounded-2xl border border-[#E2E5F8] p-4 sm:p-5 pos-card-shadow flex flex-col gap-3.5">
              <div className="flex items-center gap-2 border-b border-[#F1F2FF] pb-2.5">
                <Palette className="h-4.5 w-4.5 text-[#159447]" />
                <h3 className="text-[14px] font-extrabold text-[#17182D]">قوالب الألوان والهوية البصرية</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {Object.values(SHOP_THEME_PRESETS).map((preset) => {
                  const selected = config.themePreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyThemePreset(preset.id)}
                      className={`text-right rounded-2xl border p-3 flex items-center justify-between gap-3 transition-all ${
                        selected
                          ? 'border-[#159447] bg-[#F2FBF5] ring-2 ring-[#159447]/20'
                          : 'border-[#E2E5F8] bg-white hover:border-[#C5CAEE]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-extrabold text-[#17182D] flex items-center gap-1.5">
                          <span>{preset.name}</span>
                          {selected && <Check className="h-3.5 w-3.5 text-[#159447]" />}
                        </div>
                        <div className="text-[11px] text-[#7C81AC] truncate mt-0.5">{preset.subtitle}</div>
                      </div>
                      <div className="flex items-center -space-x-1.5 space-x-reverse shrink-0">
                        {[preset.deepColor, preset.primaryColor, preset.accentColor, preset.goldColor].map(
                          (c, i) => (
                            <span
                              key={i}
                              className="h-6 w-6 rounded-full border-2 border-white shadow-xs"
                              style={{ backgroundColor: c }}
                            />
                          )
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1">
                {(
                  [
                    ['primaryColor', 'الأساسي'],
                    ['deepColor', 'الداكن'],
                    ['accentColor', 'الأزرار'],
                    ['goldColor', 'الذهبي/البارز'],
                    ['backgroundColor', 'الخلفية'],
                  ] as const
                ).map(([field, label]) => (
                  <label
                    key={field}
                    className="rounded-xl border border-[#DDE0F5] bg-[#FAFBFD] p-2 flex flex-col gap-1 cursor-pointer"
                  >
                    <span className="text-[10.5px] font-bold text-[#565A85]">{label}</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={config[field]}
                        onChange={(e) => onChange({ ...config, [field]: e.target.value })}
                        className="h-6 w-7 rounded border-0 bg-transparent cursor-pointer shrink-0"
                      />
                      <span className="text-[10.5px] font-mono font-bold text-[#17182D]" dir="ltr">
                        {config[field]}
                      </span>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* Live Compact Mobile Preview (4 cols) */}
          <div className="xl:col-span-4 bg-white rounded-2xl border border-[#E2E5F8] p-4 pos-card-shadow flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-[12.5px] font-extrabold text-[#17182D]">معاينة فورية للألوان والهوية</span>
              <span className="text-[10.5px] font-bold text-[#7C81AC]">شاشة الجوال</span>
            </div>

            <div
              className="rounded-[24px] overflow-hidden border border-[#DDE0F5] shadow-md flex flex-col"
              style={{ backgroundColor: config.backgroundColor }}
            >
              {config.announcementEnabled && config.announcementText && (
                <div
                  className="px-3 py-1.5 text-center text-[10px] font-bold text-white truncate"
                  style={{ backgroundColor: config.announcementBgColor }}
                >
                  {config.announcementText}
                </div>
              )}

              <div
                className="p-3.5 text-white flex flex-col gap-2.5"
                style={{
                  background: `linear-gradient(180deg, ${config.deepColor} 0%, ${config.primaryColor} 100%)`,
                }}
              >
                <div className="flex items-center justify-between">
                  <div className="h-7 w-7 rounded-full bg-white/15" />
                  <div className="flex flex-col items-center">
                    {config.logoUrl ? (
                      <img
                        src={config.logoUrl}
                        alt="logo"
                        className="h-6 w-6 object-contain mb-0.5"
                      />
                    ) : null}
                    <div className="text-[13px] font-extrabold leading-none">
                      {config.storeNameOverride?.trim() || 'اسم المتجر'}
                    </div>
                    <div className="text-[9px] font-bold mt-0.5" style={{ color: config.goldColor }}>
                      {config.brandBadgeText || 'للهاتف النقال'}
                    </div>
                  </div>
                  <div className="h-7 w-7 rounded-full bg-white/15" />
                </div>

                <div className="h-7 rounded-full bg-white/15 border border-white/20 px-3 flex items-center text-[9.5px] text-white/75">
                  ابحث عن منتج أو باركود...
                </div>

                <div
                  className="rounded-2xl p-3 border border-white/15 flex items-center justify-between"
                  style={{
                    background: `linear-gradient(135deg, ${config.deepColor} 0%, ${config.accentColor}55 100%)`,
                  }}
                >
                  <div className="flex flex-col items-start gap-1">
                    <span
                      className="text-[8.5px] font-extrabold px-2 py-0.5 rounded-full text-white"
                      style={{ backgroundColor: config.accentColor }}
                    >
                      {config.heroSlides[0]?.badge || 'عروض حصرية'}
                    </span>
                    <div className="text-[12px] font-extrabold leading-tight">
                      {config.heroSlides[0]?.titleTop || 'أحدث الهواتف'}
                      <span className="block" style={{ color: config.goldColor }}>
                        {config.heroSlides[0]?.titleGold || 'بأفضل الأسعار'}
                      </span>
                    </div>
                  </div>
                  <div className="h-12 w-12 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center">
                    <Smartphone className="h-6 w-6 text-white/80" />
                  </div>
                </div>
              </div>

              <div className="p-3 grid grid-cols-2 gap-2">
                {[1, 2].map((cardIdx) => (
                  <div
                    key={cardIdx}
                    className="rounded-2xl bg-white border border-[#EAEEF0] p-2 flex flex-col gap-1.5"
                  >
                    <div className="h-14 rounded-xl bg-[#F5F7F8]" />
                    <div className="h-2.5 w-4/5 mx-auto rounded bg-[#E5E7EB]" />
                    <div className="text-[10.5px] font-extrabold text-center" style={{ color: config.accentColor }}>
                      195.00 د.ل
                    </div>
                    <div
                      className="h-6 rounded-full text-[9px] font-extrabold text-white flex items-center justify-center"
                      style={{
                        background: `linear-gradient(180deg, ${config.accentColor} 0%, ${config.primaryColor} 100%)`,
                      }}
                    >
                      أضف للسلة
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
       * TAB 2: البنرات والعروض (Hero Slides & Promo Strip)
       * ==================================================================== */}
      {activeTab === 'banners' && (
        <div className="flex flex-col gap-4">
          {/* Hero Slides Builder */}
          <div className="bg-white rounded-2xl border border-[#E2E5F8] p-4 sm:p-5 pos-card-shadow flex flex-col gap-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F2FF] pb-2.5">
              <div>
                <h3 className="text-[14.5px] font-extrabold text-[#17182D]">
                  شرائح العرض الرئيسي (Hero Carousel — {config.heroSlides.length}/8)
                </h3>
                <p className="text-[11px] text-[#7C81AC]">
                  تحكم في صور وعناوين وأزرار العرض الرئيسي الذي يظهر في أعلى واجهة المتجر
                </p>
              </div>
              <button
                type="button"
                disabled={config.heroSlides.length >= 8}
                onClick={addHeroSlide}
                className="h-9 px-3.5 rounded-xl pos-gradient-primary text-white text-[12px] font-extrabold flex items-center gap-1.5 disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
                <span>إضافة شريحة جديدة</span>
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {config.heroSlides.map((slide, idx) => (
                <div
                  key={slide.id}
                  className={`rounded-2xl border p-3.5 flex flex-col gap-3 ${
                    slide.enabled ? 'border-[#DDE0F5] bg-[#FAFBFD]' : 'border-[#E2E8F0] bg-[#F8FAFC] opacity-75'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="h-6 px-2 rounded-lg bg-[#211C50] text-white text-[11px] font-extrabold flex items-center">
                        شريحة #{idx + 1}
                      </span>
                      <label className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[#17182D] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={slide.enabled}
                          onChange={(e) => updateSlide(slide.id, { enabled: e.target.checked })}
                          className="h-4 w-4 accent-[#159447]"
                        />
                        <span>نشطة بالمتجر</span>
                      </label>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveSlide(idx, -1)}
                        className="h-7 w-7 rounded-lg bg-white border border-[#DDE0F5] flex items-center justify-center disabled:opacity-35"
                        aria-label="تحريك لأعلى"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === config.heroSlides.length - 1}
                        onClick={() => moveSlide(idx, 1)}
                        className="h-7 w-7 rounded-lg bg-white border border-[#DDE0F5] flex items-center justify-center disabled:opacity-35"
                        aria-label="تحريك لأسفل"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      {config.heroSlides.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeSlide(slide.id)}
                          className="h-7 w-7 rounded-lg bg-[#FFF5F5] border border-[#F7C6C6] text-[#D92D20] flex items-center justify-center"
                          aria-label="حذف الشريحة"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
                    <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-[#565A85] mb-1">نص الشارة (Badge)</label>
                        <input
                          type="text"
                          value={slide.badge}
                          onChange={(e) => updateSlide(slide.id, { badge: e.target.value })}
                          className="w-full h-9 rounded-xl border border-[#DDE0F5] bg-white px-2.5 text-[12.5px]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#565A85] mb-1">نص الزر (CTA)</label>
                        <input
                          type="text"
                          value={slide.ctaLabel}
                          onChange={(e) => updateSlide(slide.id, { ctaLabel: e.target.value })}
                          className="w-full h-9 rounded-xl border border-[#DDE0F5] bg-white px-2.5 text-[12.5px]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#565A85] mb-1">العنوان الرئيسي (سطر أبيض)</label>
                        <input
                          type="text"
                          value={slide.titleTop}
                          onChange={(e) => updateSlide(slide.id, { titleTop: e.target.value })}
                          className="w-full h-9 rounded-xl border border-[#DDE0F5] bg-white px-2.5 text-[12.5px] font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#565A85] mb-1">العنوان الفرعي (سطر ذهبي)</label>
                        <input
                          type="text"
                          value={slide.titleGold}
                          onChange={(e) => updateSlide(slide.id, { titleGold: e.target.value })}
                          className="w-full h-9 rounded-xl border border-[#DDE0F5] bg-white px-2.5 text-[12.5px] font-bold"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-bold text-[#565A85] mb-1">
                          تصفية القسم عند النقر على الزر (اختياري — مثال: سماعات أو هواتف أو اتركه فارغاً للكل)
                        </label>
                        <input
                          type="text"
                          value={slide.filterKeyword || ''}
                          onChange={(e) => updateSlide(slide.id, { filterKeyword: e.target.value })}
                          placeholder="اسم القسم أو كلمة مفتاحية..."
                          className="w-full h-9 rounded-xl border border-[#DDE0F5] bg-white px-2.5 text-[12.5px]"
                        />
                      </div>
                    </div>

                    {/* Slide Image Upload */}
                    <div className="lg:col-span-4 rounded-xl border border-[#DDE0F5] bg-white p-2.5 flex flex-col gap-2">
                      <div
                        className="h-28 rounded-lg flex items-center justify-center overflow-hidden p-1.5"
                        style={{ backgroundColor: config.deepColor }}
                      >
                        {slide.image ? (
                          <img
                            src={slide.image}
                            alt={slide.titleTop}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <div className="text-center text-[11px] text-white/75 px-2">
                            صورة الشريحة الافتراضية ({idx + 1})
                          </div>
                        )}
                      </div>

                      <input
                        ref={(el) => {
                          slideFileRefs.current[slide.id] = el;
                        }}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => void handleUploadSlideImage(slide.id, e.target.files)}
                        className="hidden"
                      />

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={uploadingSlot === `slide:${slide.id}`}
                          onClick={() => slideFileRefs.current[slide.id]?.click()}
                          className="flex-1 h-8 rounded-lg bg-[#EEF2FF] border border-[#C7D2FE] text-[#3155F5] text-[11px] font-extrabold flex items-center justify-center gap-1"
                        >
                          <ImagePlus className="h-3.5 w-3.5" />
                          <span>
                            {uploadingSlot === `slide:${slide.id}` ? 'جاري الرفع...' : 'تغيير الصورة'}
                          </span>
                        </button>
                        {slide.image && (
                          <button
                            type="button"
                            onClick={() => updateSlide(slide.id, { image: '' })}
                            className="h-8 px-2 rounded-lg bg-[#FFF5F5] text-[#D92D20] text-[11px] font-bold"
                          >
                            افتراضي
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Promo Gift Strip Card */}
          <div className="bg-white rounded-2xl border border-[#E2E5F8] p-4 sm:p-5 pos-card-shadow flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 border-b border-[#F1F2FF] pb-2.5">
              <div className="flex items-center gap-2">
                <Gift className="h-4.5 w-4.5 text-[#D97706]" />
                <h3 className="text-[14px] font-extrabold text-[#17182D]">شريط الخصومات الترويجي (صندوق الهدايا)</h3>
              </div>
              <label className="inline-flex items-center gap-2 text-[12px] font-bold text-[#17182D] cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.promoBannerEnabled}
                  onChange={(e) => onChange({ ...config, promoBannerEnabled: e.target.checked })}
                  className="h-4 w-4 accent-[#159447]"
                />
                <span>إظهار الشريط</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#565A85] mb-1">العنوان</label>
                <input
                  type="text"
                  value={config.promoBannerTitle}
                  onChange={(e) => onChange({ ...config, promoBannerTitle: e.target.value })}
                  className="w-full h-9 rounded-xl border border-[#DDE0F5] px-3 text-[12.5px] font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#565A85] mb-1">الوصف المختصر</label>
                <input
                  type="text"
                  value={config.promoBannerSubtitle}
                  onChange={(e) => onChange({ ...config, promoBannerSubtitle: e.target.value })}
                  className="w-full h-9 rounded-xl border border-[#DDE0F5] px-3 text-[12.5px]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#565A85] mb-1">نص الزر</label>
                <input
                  type="text"
                  value={config.promoBannerCta}
                  onChange={(e) => onChange({ ...config, promoBannerCta: e.target.value })}
                  className="w-full h-9 rounded-xl border border-[#DDE0F5] px-3 text-[12.5px] font-bold"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
       * TAB 3: الأقسام والتوصيل والدفع والضمان (Operations & Rules)
       * ==================================================================== */}
      {activeTab === 'operations' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {/* Column A: Store Status, Catalog Display & Categories */}
          <div className="flex flex-col gap-4">
            {/* Store Open / Maintenance Mode */}
            <div className="bg-white rounded-2xl border border-[#E2E5F8] p-4 pos-card-shadow flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-[#F1F2FF] pb-2">
                <div className="flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-[#633BFA]" />
                  <h3 className="text-[13.5px] font-extrabold text-[#17182D]">حالة استقبال الطلبات</h3>
                </div>
                <button
                  type="button"
                  onClick={() => onChange({ ...config, isStoreOpen: !config.isStoreOpen })}
                  className={`h-8 px-3 rounded-xl text-[11.5px] font-extrabold border ${
                    config.isStoreOpen
                      ? 'bg-[#E9F7EE] border-[#BDE5CC] text-[#159447]'
                      : 'bg-[#FFF5F5] border-[#F7C6C6] text-[#D92D20]'
                  }`}
                >
                  {config.isStoreOpen ? 'المتجر مفتوح ويستقبل الطلبات' : 'المتجر مغلق مؤقتاً (صيانة)'}
                </button>
              </div>

              {!config.isStoreOpen && (
                <div>
                  <label className="block text-[11px] font-bold text-[#D92D20] mb-1">
                    رسالة الإغلاق المؤقت للزبائن
                  </label>
                  <input
                    type="text"
                    value={config.maintenanceMessage}
                    onChange={(e) => onChange({ ...config, maintenanceMessage: e.target.value })}
                    className="w-full h-9 rounded-xl border border-[#F7C6C6] bg-[#FFF5F5] px-3 text-[12px]"
                  />
                </div>
              )}

              {/* Catalog Display Settings */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                <div>
                  <label className="block text-[11px] font-bold text-[#565A85] mb-1">عنوان شبكة المنتجات</label>
                  <input
                    type="text"
                    value={config.catalogSectionTitle}
                    onChange={(e) => onChange({ ...config, catalogSectionTitle: e.target.value })}
                    className="w-full h-9 rounded-xl border border-[#DDE0F5] px-2.5 text-[12px] font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#565A85] mb-1">عدد المنتجات بالصفحة الأولى</label>
                  <select
                    value={config.initialGridCount}
                    onChange={(e) => onChange({ ...config, initialGridCount: Number(e.target.value) })}
                    className="w-full h-9 rounded-xl border border-[#DDE0F5] bg-white px-2.5 text-[12px] font-bold"
                  >
                    {[6, 8, 12, 16, 24, 48].map((n) => (
                      <option key={n} value={n}>
                        {n} منتجات
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#565A85] mb-1">الترتيب الافتراضي</label>
                  <select
                    value={config.defaultSortMode}
                    onChange={(e) =>
                      onChange({ ...config, defaultSortMode: e.target.value as ShopCatalogSortMode })
                    }
                    className="w-full h-9 rounded-xl border border-[#DDE0F5] bg-white px-2.5 text-[12px] font-bold"
                  >
                    <option value="featured">المميز والأحدث</option>
                    <option value="price_asc">الأقل سعراً</option>
                    <option value="price_desc">الأعلى سعراً</option>
                    <option value="in_stock">الأكثر توفراً</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1 text-[12px] font-bold text-[#17182D]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.hideOutOfStock}
                    onChange={(e) => onChange({ ...config, hideOutOfStock: e.target.checked })}
                    className="h-4 w-4 accent-[#159447]"
                  />
                  <span>إخفاء الأصناف النافدة تلقائياً</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.showStockBadge}
                    onChange={(e) => onChange({ ...config, showStockBadge: e.target.checked })}
                    className="h-4 w-4 accent-[#159447]"
                  />
                  <span>إظهار كمية المخزون للزبون</span>
                </label>
              </div>
            </div>

            {/* Quick Services Bar Control */}
            <div className="bg-white rounded-2xl border border-[#E2E5F8] p-4 pos-card-shadow flex flex-col gap-2.5">
              <div className="flex items-center justify-between border-b border-[#F1F2FF] pb-2">
                <div className="flex items-center gap-2">
                  <LayoutGrid className="h-4 w-4 text-[#159447]" />
                  <h3 className="text-[13.5px] font-extrabold text-[#17182D]">أيقونات الخدمات السريعة</h3>
                </div>
                <label className="inline-flex items-center gap-1.5 text-[11.5px] font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.showQuickServices}
                    onChange={(e) => onChange({ ...config, showQuickServices: e.target.checked })}
                    className="h-4 w-4 accent-[#159447]"
                  />
                  <span>إظهار الشريط</span>
                </label>
              </div>

              <div className="flex flex-col gap-2">
                {config.quickServices.map((qs) => (
                  <div key={qs.key} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={qs.enabled}
                      onChange={(e) =>
                        onChange({
                          ...config,
                          quickServices: config.quickServices.map((item) =>
                            item.key === qs.key ? { ...item, enabled: e.target.checked } : item
                          ),
                        })
                      }
                      className="h-4 w-4 accent-[#159447]"
                    />
                    <input
                      type="text"
                      value={qs.label}
                      onChange={(e) =>
                        onChange({
                          ...config,
                          quickServices: config.quickServices.map((item) =>
                            item.key === qs.key ? { ...item, label: e.target.value } : item
                          ),
                        })
                      }
                      className="flex-1 h-8.5 rounded-xl border border-[#DDE0F5] px-2.5 text-[12px] font-bold"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Category Ordering & Visibility */}
            {mergedCategoryList.length > 0 && (
              <div className="bg-white rounded-2xl border border-[#E2E5F8] p-4 pos-card-shadow flex flex-col gap-2.5">
                <h3 className="text-[13.5px] font-extrabold text-[#17182D] border-b border-[#F1F2FF] pb-2">
                  ترتيب وإخفاء أقسام المتجر
                </h3>
                <div className="flex flex-col gap-1.5 max-h-[240px] overflow-y-auto pos-scroll">
                  {mergedCategoryList.map((cat, idx) => {
                    const isHidden = config.hiddenCategories.includes(cat);
                    return (
                      <div
                        key={cat}
                        className="rounded-xl border border-[#E2E5F8] px-3 py-1.5 flex items-center justify-between gap-2 bg-[#FAFBFD]"
                      >
                        <span
                          className={`text-[12.5px] font-bold ${
                            isHidden ? 'line-through text-[#94A3B8]' : 'text-[#17182D]'
                          }`}
                        >
                          {cat}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveCategoryOrder(cat, -1)}
                            className="h-7 w-7 rounded-lg bg-white border border-[#DDE0F5] flex items-center justify-center disabled:opacity-35"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === mergedCategoryList.length - 1}
                            onClick={() => moveCategoryOrder(cat, 1)}
                            className="h-7 w-7 rounded-lg bg-white border border-[#DDE0F5] flex items-center justify-center disabled:opacity-35"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleCategoryVisibility(cat)}
                            className={`h-7 px-2 rounded-lg text-[11px] font-bold border flex items-center gap-1 ${
                              isHidden
                                ? 'bg-[#F1F5F9] border-[#CBD5E1] text-[#475569]'
                                : 'bg-[#E9F7EE] border-[#BDE5CC] text-[#159447]'
                            }`}
                          >
                            {isHidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                            <span>{isHidden ? 'مخفي' : 'ظاهر'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Column B: Delivery, Payments, Support & Warranty */}
          <div className="flex flex-col gap-4">
            {/* Delivery & Checkout Fees */}
            <div className="bg-white rounded-2xl border border-[#E2E5F8] p-4 pos-card-shadow flex flex-col gap-3">
              <div className="flex items-center gap-2 border-b border-[#F1F2FF] pb-2">
                <Truck className="h-4 w-4 text-[#3155F5]" />
                <h3 className="text-[13.5px] font-extrabold text-[#17182D]">التوصيل وطرق الدفع المفعلة</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-[#565A85] mb-1">رسوم التوصيل (د.ل)</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={config.deliveryFee}
                    onChange={(e) =>
                      onChange({ ...config, deliveryFee: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full h-9 rounded-xl border border-[#DDE0F5] px-3 text-[12.5px] font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#565A85] mb-1">
                    شحن مجاني للطلبات فوق (د.ل — 0 لإلغاء)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="10"
                    value={config.freeShippingThreshold}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        freeShippingThreshold: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full h-9 rounded-xl border border-[#DDE0F5] px-3 text-[12.5px] font-bold tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#565A85] mb-1">مدة ووصف التوصيل</label>
                <input
                  type="text"
                  value={config.estimatedDeliveryText}
                  onChange={(e) => onChange({ ...config, estimatedDeliveryText: e.target.value })}
                  className="w-full h-9 rounded-xl border border-[#DDE0F5] px-3 text-[12px]"
                />
              </div>

              <div>
                <div className="text-[11.5px] font-bold text-[#211C50] mb-1.5">طرق الدفع المتاحة عند الطلب</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(
                    [
                      ['wallet', 'محفظة المتجر', Wallet],
                      ['mypay', 'بوابة MyPay', CreditCard],
                      ['cod', 'الدفع عند الاستلام', Banknote],
                    ] as const
                  ).map(([method, label, Icon]) => {
                    const active = config.enabledPaymentMethods.includes(method);
                    return (
                      <button
                        key={method}
                        type="button"
                        onClick={() => togglePaymentMethod(method)}
                        className={`h-9.5 px-2.5 rounded-xl border text-[11.5px] font-extrabold flex items-center justify-center gap-1.5 transition-colors ${
                          active
                            ? 'bg-[#E9F7EE] border-[#159447] text-[#159447]'
                            : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#64748B]'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Delivery Cities */}
              <div>
                <div className="text-[11.5px] font-bold text-[#211C50] mb-1.5">مدن التوصيل المتاحة</div>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {Array.from(new Set([...DEFAULT_LIBYAN_CITIES, ...config.enabledCities])).map((city) => {
                    const active = config.enabledCities.includes(city);
                    return (
                      <button
                        key={city}
                        type="button"
                        onClick={() => toggleCity(city)}
                        className={`h-7 px-2.5 rounded-lg text-[11px] font-bold border ${
                          active
                            ? 'bg-[#211C50] border-[#211C50] text-white'
                            : 'bg-white border-[#DDE0F5] text-[#7C81AC]'
                        }`}
                      >
                        {city}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newCityName}
                    onChange={(e) => setNewCityName(e.target.value)}
                    placeholder="إضافة مدينة أو منطقة أخرى..."
                    className="flex-1 h-8.5 rounded-xl border border-[#DDE0F5] px-2.5 text-[12px]"
                  />
                  <button
                    type="button"
                    onClick={handleAddCity}
                    className="h-8.5 px-3 rounded-xl bg-[#F4F6FF] border border-[#DDE0F5] text-[#3155F5] text-[11.5px] font-bold"
                  >
                    إضافة
                  </button>
                </div>
              </div>
            </div>

            {/* Support & Warranty Editor */}
            <div className="bg-white rounded-2xl border border-[#E2E5F8] p-4 pos-card-shadow flex flex-col gap-3">
              <div className="flex items-center gap-2 border-b border-[#F1F2FF] pb-2">
                <ShieldCheck className="h-4 w-4 text-[#159447]" />
                <h3 className="text-[13.5px] font-extrabold text-[#17182D]">الضمان وخدمة الزبائن</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] font-bold text-[#565A85] flex items-center gap-1 mb-1">
                    <Phone className="h-3 w-3" />
                    هاتف الدعم بالمتجر
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={config.supportPhone || ''}
                    onChange={(e) => onChange({ ...config, supportPhone: e.target.value })}
                    placeholder="091xxxxxxx"
                    className="w-full h-9 rounded-xl border border-[#DDE0F5] px-3 text-[12.5px] text-left"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#565A85] flex items-center gap-1 mb-1">
                    <MessageCircle className="h-3 w-3 text-[#159447]" />
                    رقم واتساب لخدمة العملاء
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={config.supportWhatsapp || ''}
                    onChange={(e) => onChange({ ...config, supportWhatsapp: e.target.value })}
                    placeholder="21891xxxxxxx"
                    className="w-full h-9 rounded-xl border border-[#DDE0F5] px-3 text-[12.5px] text-left"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#565A85] mb-1">ساعات العمل</label>
                <input
                  type="text"
                  value={config.supportHours}
                  onChange={(e) => onChange({ ...config, supportHours: e.target.value })}
                  className="w-full h-9 rounded-xl border border-[#DDE0F5] px-3 text-[12px]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#565A85] mb-1">عنوان نافذة الضمان</label>
                <input
                  type="text"
                  value={config.warrantyTitle}
                  onChange={(e) => onChange({ ...config, warrantyTitle: e.target.value })}
                  className="w-full h-9 rounded-xl border border-[#DDE0F5] px-3 text-[12.5px] font-bold"
                />
              </div>

              <div className="flex flex-col gap-2">
                {config.warrantyItems.map((item, idx) => (
                  <div key={idx} className="rounded-xl border border-[#E2E5F8] bg-[#FAFBFD] p-2.5 flex flex-col gap-1.5">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={item.title}
                        onChange={(e) => {
                          const next = [...config.warrantyItems];
                          next[idx] = { ...item, title: e.target.value };
                          onChange({ ...config, warrantyItems: next });
                        }}
                        placeholder="عنوان البند"
                        className="flex-1 h-8 rounded-lg border border-[#DDE0F5] bg-white px-2 text-[12px] font-bold"
                      />
                      {config.warrantyItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            onChange({
                              ...config,
                              warrantyItems: config.warrantyItems.filter((_, i) => i !== idx),
                            })
                          }
                          className="h-8 w-8 rounded-lg bg-[#FFF5F5] text-[#D92D20] flex items-center justify-center"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={item.body}
                      onChange={(e) => {
                        const next = [...config.warrantyItems];
                        next[idx] = { ...item, body: e.target.value };
                        onChange({ ...config, warrantyItems: next });
                      }}
                      placeholder="تفاصيل الضمان أو الشحن..."
                      className="w-full h-8 rounded-lg border border-[#DDE0F5] bg-white px-2 text-[11.5px]"
                    />
                  </div>
                ))}
                {config.warrantyItems.length < 6 && (
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...config,
                        warrantyItems: [
                          ...config.warrantyItems,
                          { title: 'بند ضمان إضافي', body: 'تفاصيل الضمان والاستبدال...' },
                        ],
                      })
                    }
                    className="h-8.5 rounded-xl border border-dashed border-[#C5CAEE] text-[#3155F5] text-[11.5px] font-bold hover:bg-[#F8F9FF]"
                  >
                    + إضافة بند ضمان جديد
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
       * TAB 4: رابط المتجر، التطبيق المستقل، والدومين المخصص (Share & Domain)
       * ==================================================================== */}
      {activeTab === 'share' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          <div className="bg-white rounded-2xl border border-[#E2E5F8] p-5 pos-card-shadow flex flex-col gap-3.5">
            <div className="flex items-center gap-2 border-b border-[#F1F2FF] pb-2.5">
              <Globe className="h-4.5 w-4.5 text-[#159447]" />
              <h3 className="text-[14px] font-extrabold text-[#17182D]">رابط المتجر العام وتطبيق الزبائن</h3>
            </div>

            <div className="rounded-xl bg-[#F8F9FF] border border-[#DDE0F5] p-3 flex flex-wrap items-center justify-between gap-2 min-w-0">
              <span className="text-[12.5px] font-mono font-bold text-[#211C50] truncate min-w-0 flex-1" dir="ltr">
                {shopPublicUrl}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleCopyShopUrl()}
                  className="h-8 px-3 rounded-lg bg-white border border-[#DDE0F5] text-[#3155F5] text-[11.5px] font-bold flex items-center gap-1"
                >
                  {copiedUrl ? <CheckCircle2 className="h-3.5 w-3.5 text-[#159447]" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedUrl ? 'تم النسخ' : 'نسخ'}</span>
                </button>
                {onOpenShop && (
                  <button
                    type="button"
                    onClick={onOpenShop}
                    className="h-8 px-3 rounded-lg bg-[#159447] text-white text-[11.5px] font-bold flex items-center gap-1"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>فتح</span>
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E5F8] p-3.5 flex flex-col gap-2 text-[12px] text-[#475569] leading-relaxed">
              <div className="font-extrabold text-[#17182D]">تطبيق المتجر المستقل (PWA)</div>
              <p>
                يحصل متجرك على ملف تثبيت مستقل بألوانه وشعاره المحفوظة أعلاه، بحيث يثبّت الزبون المتجر كتطبيق هاتف منفصل تماماً عن منظومة الكاشير ونقاط البيع.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E2E5F8] p-5 pos-card-shadow flex flex-col gap-3">
            <div className="flex items-center gap-2 border-b border-[#F1F2FF] pb-2.5">
              <Store className="h-4.5 w-4.5 text-[#633BFA]" />
              <h3 className="text-[14px] font-extrabold text-[#17182D]">ربط الدومين المستقل لأي محل</h3>
            </div>
            <p className="text-[12px] text-[#475569] leading-relaxed">
              يدعم النظام العمل على أي دومين خاص بدون ربط برمجي بدومين واحد:
            </p>
            <ul className="text-[12px] text-[#334155] flex flex-col gap-2 pr-4 list-disc">
              <li>
                الدومينات الخاصة بالمتجر مثل <span className="font-mono font-bold" dir="ltr">www.yourstore.ly</span> أو{' '}
                <span className="font-mono font-bold" dir="ltr">shop.yourstore.ly</span> تفتح واجهة المتجر وتثبيت تطبيق المتجر مباشرة على المسار الرئيسي.
              </li>
              <li>
                النطاق الفرعي للإدارة مثل <span className="font-mono font-bold" dir="ltr">pos.yourstore.ly</span> يفتح منظومة الكاشير والمبيعات.
              </li>
              <li>
                يمكن ضبط التخصيص الكامل عبر المتغير <span className="font-mono text-[11px] font-bold" dir="ltr">VITE_SHOP_DOMAINS</span> بدون تعديل الكود عند بيع المنظومة لأي عميل جديد.
              </li>
            </ul>
          </div>
        </div>
      )}

      {activeTab !== 'share' && (
        <div className="bg-white rounded-2xl border border-[#DDE0F5] p-3 flex flex-wrap items-center justify-end gap-2 pos-card-shadow">
          <button
            type="button"
            onClick={onPreviewLive}
            className="h-9.5 px-3 rounded-xl bg-[#F4F6FF] border border-[#DDE0F5] text-[#3155F5] text-[12px] font-extrabold flex items-center gap-1.5 hover:bg-[#E9EDFF]"
          >
            <Smartphone className="h-3.5 w-3.5 shrink-0" />
            <span>معاينة حية</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void onSave(config)}
            className="h-9.5 px-4 rounded-xl bg-[#159447] hover:bg-[#117A3B] text-white text-[12.5px] font-extrabold flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50 flex-1 sm:flex-initial"
          >
            <Save className="h-3.5 w-3.5 shrink-0" />
            <span>{saving ? 'جاري الحفظ...' : 'حفظ ونشر التخصيصات'}</span>
          </button>
        </div>
      )}
    </div>
  );
};
