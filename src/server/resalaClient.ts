/* ============================================================================
 * Typed Server-Side Client for Resala SMS/OTP API (https://dev.resala.ly/api/v1)
 * - Authenticates via Authorization: Bearer <RESALA_API_KEY> from process.env
 * - Branches strictly on response "type" field, never on localized "message"
 * - Validates Libyan mobile numbers (091/092/093/094 + 7 digits)
 * - Never retries failed sends automatically
 * ============================================================================ */

const RESALA_BASE_URL = 'https://dev.resala.ly/api/v1';

export type ResalaErrorType =
  | 'AccountExpired'
  | 'InsufficientCredit'
  | 'BadRequest'
  | 'Unauthorized'
  | 'TokenExpired'
  | 'Forbidden'
  | 'NotFound'
  | 'InputValidation'
  | 'RateLimited'
  | 'MissingApiKey'
  | 'NetworkError'
  | 'Unknown';

export interface ResalaApiErrorPayload {
  status: number;
  type: ResalaErrorType;
  message: string;
  request_id?: string;
  errors?: Record<string, string[]>;
}

export type ResalaResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; error: ResalaApiErrorPayload };

export interface SendResalaPinParams {
  phone: string;
  service_name?: string;
  test?: boolean;
  len?: 4 | 5 | 6;
  autofill?: string;
  sender?: string;
}

export interface ResalaPinResponse {
  id: string;
  pin: string;
  code: string;
  region: string;
  number: string;
  content: string;
  hit_count: number;
  created_at: string;
  updated_at: string;
  sender_name: string;
}

export interface ResalaTemplateRecord {
  phone: string;
  scheduled_at?: string;
  [variableKey: string]: string | undefined;
}

export interface SendResalaTemplateParams {
  sms_template_id: string;
  records: ResalaTemplateRecord[];
  test?: boolean;
  sender?: string;
  scheduled_at?: string;
}

export interface ResalaSendTemplateResponse {
  is_prod: boolean;
  total_messages: number;
  total_free_messages: number;
  total_sent_free_messages: number;
  total_cost: number;
  succeeded: number;
  failed: number;
  failed_numbers: string[];
  invalid_numbers: string[];
  sender_names: {
    libyana?: string;
    almadar?: string;
    international?: string;
    [carrier: string]: string | undefined;
  };
  sms_template_version: {
    id: string;
    version_number: number;
    body: string;
    status: string;
  };
  batch_id?: string;
  queued?: boolean;
  scheduled_at?: string;
}

export interface GetResalaSentViewParams {
  filters?: string;
  q?: string;
  sorts?: string;
  page?: number;
  paginate?: number;
}

export interface ResalaSentViewRow {
  id: string;
  code: string;
  region: string;
  number: string;
  content: string;
  source: 'message' | 'pin' | string;
  status: 'accepted' | 'sent' | 'delivered' | 'undelivered' | 'pending' | 'failed' | string;
  pages: number;
  env: string;
  created_at: string;
  updated_at: string;
}

export interface ResalaSentViewResponse {
  data: ResalaSentRecordCompat[];
  meta: {
    total: number;
    per_page: number;
    current_page: number;
    last_page: number;
  };
}

type ResalaSentRecordCompat = ResalaSentViewRow;

/**
 * Validates and normalizes Libyan mobile numbers:
 * Accepts 091/092/093/094 + 7 digits, or with 218 / +218 / 00218 prefix.
 * Returns normalized 12-digit international format "2189XXXXXXXX" or null.
 */
export function normalizeLibyanPhone(raw: string): string | null {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  let local9 = '';

  if (digits.startsWith('00218') && digits.length === 14) {
    local9 = digits.slice(5);
  } else if (digits.startsWith('218') && digits.length === 12) {
    local9 = digits.slice(3);
  } else if (digits.startsWith('0') && digits.length === 10) {
    local9 = digits.slice(1);
  } else if (digits.length === 9 && digits.startsWith('9')) {
    local9 = digits;
  } else {
    return null;
  }

  if (!/^9[1-4]\d{7}$/.test(local9)) {
    return null;
  }
  return `218${local9}`;
}

export function formatLibyanLocalPhone(normalized218: string): string {
  const clean = normalizeLibyanPhone(normalized218);
  if (!clean) return normalized218;
  return `0${clean.slice(3)}`;
}

function getResalaConfig() {
  const apiKey = (process.env.RESALA_API_KEY || '').trim();
  const defaultSender = (process.env.RESALA_SENDER_NAME || '').trim();
  const defaultService = (process.env.RESALA_SERVICE_NAME || 'الأميرة').trim();
  const defaultTestMode = (process.env.RESALA_TEST_MODE || '').trim().toLowerCase() === 'true';
  return { apiKey, defaultSender, defaultService, defaultTestMode };
}

export function isResalaConfigured(): boolean {
  return Boolean((process.env.RESALA_API_KEY || '').trim());
}

function mapResalaErrorType(status: number, rawType: unknown): ResalaErrorType {
  if (typeof rawType === 'string') {
    const known: ResalaErrorType[] = [
      'AccountExpired',
      'InsufficientCredit',
      'BadRequest',
      'Unauthorized',
      'TokenExpired',
      'Forbidden',
      'NotFound',
      'InputValidation',
    ];
    if (known.includes(rawType as ResalaErrorType)) {
      return rawType as ResalaErrorType;
    }
  }
  if (status === 429) return 'RateLimited';
  if (status === 422) return 'InputValidation';
  if (status === 401) return 'Unauthorized';
  if (status === 403) return 'Forbidden';
  if (status === 404) return 'NotFound';
  if (status === 400) return 'BadRequest';
  return 'Unknown';
}

export function mapResalaErrorToArabic(err: ResalaApiErrorPayload): string {
  switch (err.type) {
    case 'MissingApiKey':
      return 'خدمة الرسائل غير مفعلة بعد: يرجى إضافة مفتاح RESALA_API_KEY في إعدادات الخادم.';
    case 'AccountExpired':
      return 'انتهت صلاحية حساب رسالة، يرجى تجديد الاشتراك للمتابعة.';
    case 'InsufficientCredit':
      return 'رصيد حساب رسالة غير كافٍ لإرسال الرسالة النصية.';
    case 'Unauthorized':
    case 'TokenExpired':
      return 'مفتاح الربط مع خدمة رسالة غير صالح أو منتهي الصلاحية.';
    case 'Forbidden':
      return 'لا توجد صلاحية لتنفيذ هذا الطلب عبر خدمة رسالة.';
    case 'NotFound':
      return 'المورد أو القالب المطلوب غير موجود في خدمة رسالة.';
    case 'InputValidation': {
      const firstFieldErr = err.errors
        ? Object.values(err.errors).flat().find(Boolean)
        : undefined;
      return firstFieldErr || 'البيانات المدخلة غير صالحة (تأكد من رقم الهاتف الليبي 091/092/093/094).';
    }
    case 'RateLimited':
      return 'تم تجاوز الحد المسموح لطلبات الإرسال، يرجى المحاولة لاحقاً.';
    case 'NetworkError':
      return 'تعذر الاتصال بخادم الرسائل، تحقق من الاتصال وحاول مجدداً.';
    case 'BadRequest':
    default:
      return err.message || 'تعذرت معالجة طلب إرسال الرسالة.';
  }
}

async function parseResalaResponse<T>(res: Response): Promise<ResalaResult<T>> {
  let body: Record<string, unknown> | null = null;
  try {
    body = (await res.json()) as Record<string, unknown>;
  } catch {
    body = null;
  }

  if (res.ok && body) {
    return { ok: true, status: res.status, data: body as unknown as T };
  }

  const errorType = mapResalaErrorType(res.status, body?.type);
  const errorsMap =
    body && typeof body.errors === 'object' && body.errors !== null
      ? (body.errors as Record<string, string[]>)
      : undefined;

  return {
    ok: false,
    error: {
      status: typeof body?.status === 'number' ? body.status : res.status,
      type: errorType,
      message: typeof body?.message === 'string' ? body.message : `HTTP ${res.status}`,
      request_id: typeof body?.request_id === 'string' ? body.request_id : undefined,
      errors: errorsMap,
    },
  };
}

/**
 * 1. POST https://dev.resala.ly/api/v1/pins
 * Generates & dispatches an OTP PIN SMS to a Libyan mobile number.
 * Never automatically retried on failure.
 */
export async function sendResalaPin(
  params: SendResalaPinParams
): Promise<ResalaResult<ResalaPinResponse>> {
  const { apiKey, defaultSender, defaultService, defaultTestMode } = getResalaConfig();
  if (!apiKey) {
    return {
      ok: false,
      error: {
        status: 503,
        type: 'MissingApiKey',
        message: 'RESALA_API_KEY is not configured',
      },
    };
  }

  const normalizedPhone = normalizeLibyanPhone(params.phone);
  if (!normalizedPhone) {
    return {
      ok: false,
      error: {
        status: 422,
        type: 'InputValidation',
        message: 'Invalid Libyan mobile number',
        errors: {
          phone: ['يجب إدخال رقم ليبي صحيح يبدأ بـ 091 أو 092 أو 093 أو 094 متبوعاً بـ 7 أرقام.'],
        },
      },
    };
  }

  const url = new URL(`${RESALA_BASE_URL}/pins`);
  const serviceName = (params.service_name ?? defaultService).trim();
  if (serviceName) url.searchParams.set('service_name', serviceName);

  const isTest = params.test ?? defaultTestMode;
  if (isTest) url.searchParams.set('test', 'true');

  if (params.len) url.searchParams.set('len', String(params.len));
  if (params.autofill) url.searchParams.set('autofill', params.autofill);

  const senderName = (params.sender ?? defaultSender).trim();
  if (senderName) url.searchParams.set('sender', senderName);

  try {
    const res = await fetch(url.toString(), {
      method: 'POST',
      signal: AbortSignal.timeout(15_000),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ phone: normalizedPhone }),
    });
    return await parseResalaResponse<ResalaPinResponse>(res);
  } catch (err) {
    return {
      ok: false,
      error: {
        status: 0,
        type: 'NetworkError',
        message: err instanceof Error ? err.message : 'Network error calling Resala /pins',
      },
    };
  }
}

/**
 * 2. POST https://dev.resala.ly/api/v1/messages/send-template
 * Sends an approved template message to one or more recipients.
 * Never automatically retried on failure.
 */
export async function sendResalaTemplate(
  params: SendResalaTemplateParams
): Promise<ResalaResult<ResalaSendTemplateResponse>> {
  const { apiKey, defaultSender, defaultTestMode } = getResalaConfig();
  if (!apiKey) {
    return {
      ok: false,
      error: {
        status: 503,
        type: 'MissingApiKey',
        message: 'RESALA_API_KEY is not configured',
      },
    };
  }

  if (!params.sms_template_id.trim()) {
    return {
      ok: false,
      error: {
        status: 422,
        type: 'InputValidation',
        message: 'sms_template_id is required',
        errors: { sms_template_id: ['معرّف قالب الرسالة مطلوب.'] },
      },
    };
  }

  const normalizedRecords = params.records.map((rec) => {
    const norm = normalizeLibyanPhone(rec.phone);
    return {
      ...rec,
      phone: norm ?? rec.phone,
    };
  });

  const url = new URL(`${RESALA_BASE_URL}/messages/send-template`);
  url.searchParams.set('sms_template_id', params.sms_template_id.trim());

  const isTest = params.test ?? defaultTestMode;
  if (isTest) url.searchParams.set('test', 'true');

  const senderName = (params.sender ?? defaultSender).trim();
  if (senderName) url.searchParams.set('sender', senderName);

  if (params.scheduled_at && !isTest) {
    url.searchParams.set('scheduled_at', params.scheduled_at);
  }

  try {
    const res = await fetch(url.toString(), {
      method: 'POST',
      signal: AbortSignal.timeout(15_000),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ records: normalizedRecords }),
    });
    return await parseResalaResponse<ResalaSendTemplateResponse>(res);
  } catch (err) {
    return {
      ok: false,
      error: {
        status: 0,
        type: 'NetworkError',
        message: err instanceof Error ? err.message : 'Network error calling Resala /messages/send-template',
      },
    };
  }
}

/**
 * 3. GET https://dev.resala.ly/api/v1/sent-view
 * Retrieves sent OTP pins and template messages with delivery statuses.
 */
export async function getResalaSentView(
  params: GetResalaSentViewParams = {}
): Promise<ResalaResult<ResalaSentViewResponse>> {
  const { apiKey } = getResalaConfig();
  if (!apiKey) {
    return {
      ok: false,
      error: {
        status: 503,
        type: 'MissingApiKey',
        message: 'RESALA_API_KEY is not configured',
      },
    };
  }

  const url = new URL(`${RESALA_BASE_URL}/sent-view`);
  if (params.filters) url.searchParams.set('filters', params.filters);
  if (params.q) url.searchParams.set('q', params.q);
  if (params.sorts) url.searchParams.set('sorts', params.sorts);
  if (params.page) url.searchParams.set('page', String(params.page));
  if (params.paginate) url.searchParams.set('paginate', String(params.paginate));

  try {
    const res = await fetch(url.toString(), {
      method: 'GET',
      signal: AbortSignal.timeout(15_000),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
      },
    });
    return await parseResalaResponse<ResalaSentViewResponse>(res);
  } catch (err) {
    return {
      ok: false,
      error: {
        status: 0,
        type: 'NetworkError',
        message: err instanceof Error ? err.message : 'Network error calling Resala /sent-view',
      },
    };
  }
}
