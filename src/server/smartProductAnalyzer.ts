import { GoogleGenAI } from '@google/genai';

export interface SmartAnalyzeInput {
  imageDataUrl: string;
  detectedBarcode?: string;
  existingCategories?: string[];
}

export interface SmartAnalyzedProduct {
  name: string;
  brand: string;
  model: string;
  barcode: string;
  category: string;
  skuHint: string;
  notes?: string;
}

let cachedAi: GoogleGenAI | null = null;
let cachedKey = '';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  if (!cachedAi || cachedKey !== apiKey) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedKey = apiKey;
  }
  return cachedAi;
}

function parseDataUrl(dataUrl: string): { mimeType: string; base64: string } | null {
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(
    dataUrl.trim()
  );
  if (!match) return null;
  const rawMime = match[1].toLowerCase();
  return {
    mimeType: rawMime === 'image/jpg' ? 'image/jpeg' : rawMime,
    base64: match[2],
  };
}

export async function analyzeProductBoxWithGemini(
  input: SmartAnalyzeInput
): Promise<
  | { ok: true; product: SmartAnalyzedProduct }
  | { ok: false; status: number; error: string }
> {
  const parsedImg = parseDataUrl(input.imageDataUrl);
  if (!parsedImg) {
    return { ok: false, status: 422, error: 'صيغة الصورة غير صالحة للتحليل الذكي' };
  }

  // Enforce compact image payload (~2.5MB max base64) to keep token usage & latency tiny
  if (parsedImg.base64.length > 3_500_000) {
    return { ok: false, status: 413, error: 'حجم الصورة كبير جداً، يرجى المحاولة بصورة أصغر' };
  }

  const ai = getGeminiClient();
  if (!ai) {
    return {
      ok: false,
      status: 503,
      error: 'ميزة التحليل الذكي تحتاج ضبط GEMINI_API_KEY في إعدادات الخادم (Secrets)',
    };
  }

  const catsHint = Array.isArray(input.existingCategories)
    ? input.existingCategories.filter(Boolean).slice(0, 15).join('، ')
    : '';
  const localBarcode = (input.detectedBarcode || '').trim();

  const prompt = [
    'أنت مساعد إدخال أصناف ذكي لنظام نقاط بيع متجر إلكترونيات وهواتف وإكسسوارات.',
    'استخرج بيانات الصنف بدقة من صورة العلبة أو المنتج:',
    '- name: اسم صنف تجاري واضح ومختصر بالعربية متضمناً الماركة والموديل (مثال: ماكينة حلاقة كهربائية Kemei KM-5082).',
    '- brand: اسم الشركة/الماركة كما هو مطبوع.',
    '- model: رقم أو رمز الموديل بدقة كما هو مطبوع (أو نص فارغ إن لم يوجد).',
    '- barcode: أرقام الباركود المطبوعة على العلبة بدقة بدون مسافات، أو نص فارغ إن لم يظهر.',
    catsHint
      ? `- category: اختر أنسب تصنيف من القائمة التالية إن طابق الصنف (${catsHint})، وإلا اقترح تصنيفاً عربياً مختصراً.`
      : '- category: اقترح تصنيفاً عربياً مختصراً مناسباً.',
    '- skuHint: رمز مختصر للموديل أو SKU (مثال KM-5082).',
    '- notes: سطر واحد مختصر للمواصفات المطبوعة.',
    localBarcode ? `ملاحظة: الكاميرا قرأت مسبقاً الباركود (${localBarcode}) — تأكد منه أو اعتمده.` : '',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: [
        {
          type: 'image',
          mime_type: parsedImg.mimeType,
          data: parsedImg.base64,
        },
        {
          type: 'text',
          text: prompt,
        },
      ],
      system_instruction:
        'أجب ببيانات دقيقة ومختصرة باللغة العربية دون اختلاق أي أرقام باركود غير مقروءة بوضوح في الصورة.',
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'اسم المنتج التجاري بالعربية مع الماركة والموديل' },
            brand: { type: 'string', description: 'الماركة أو الشركة المصنعة' },
            model: { type: 'string', description: 'رقم الموديل المطبوع على العلبة' },
            barcode: { type: 'string', description: 'أرقام الباركود المقروءة من العلبة بدون مسافات' },
            category: { type: 'string', description: 'تصنيف المنتج بالعربية' },
            skuHint: { type: 'string', description: 'رمز موديل مختصر للنظام' },
            notes: { type: 'string', description: 'مواصفات مختصرة إن وجدت' },
          },
          required: ['name', 'brand', 'model', 'barcode', 'category', 'skuHint'],
        },
      },
      store: false,
    });

    const rawText = (interaction.output_text || '').trim();
    if (!rawText) {
      return { ok: false, status: 502, error: 'لم تُرجع خدمة التحليل بيانات واضحة من الصورة' };
    }

    const parsed = JSON.parse(rawText) as Partial<SmartAnalyzedProduct>;
    const cleanBarcode =
      localBarcode || String(parsed.barcode || '').replace(/[^0-9A-Za-z-]/g, '').trim();
    const cleanBrand = String(parsed.brand || '').trim();
    const cleanModel = String(parsed.model || '').trim();
    const cleanName =
      String(parsed.name || '').trim() ||
      [cleanBrand, cleanModel].filter(Boolean).join(' ').trim();
    const cleanCategory = String(parsed.category || '').trim() || 'إلكترونيات';
    const cleanSku = String(parsed.skuHint || cleanModel || '').trim();

    return {
      ok: true,
      product: {
        name: cleanName,
        brand: cleanBrand,
        model: cleanModel,
        barcode: cleanBarcode,
        category: cleanCategory,
        skuHint: cleanSku,
        notes: String(parsed.notes || '').trim(),
      },
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const lower = msg.toLowerCase();
    if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
      return {
        ok: false,
        status: 429,
        error: 'تم بلوغ الحد الأقصى المؤقت لطلبات الذكاء الاصطناعي، حاول بعد لحظات',
      };
    }
    if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
      return {
        ok: false,
        status: 403,
        error: 'مفتاح GEMINI_API_KEY غير صالح أو غير مفعّل في إعدادات الخادم',
      };
    }
    return {
      ok: false,
      status: 500,
      error: `تعذر تحليل صورة المنتج حالياً: ${msg.slice(0, 120)}`,
    };
  }
}
