/* ============================================================================
 * Typed Server-Side Client for MyPay Libyan Payment Gateway
 * - Supports Production (https://mypay.ly/pay/api/v1) and Sandbox (/pay/sandbox/api/v1)
 * - Issues a fresh access_token per payment session (never reused across orders)
 * - Verifies HMAC-SHA256 webhook signatures using X-MyPay-Signature
 * - Supports GET /payment/status reconciliation with HTTP Basic Auth
 * ============================================================================ */

import crypto from 'crypto';
import type { MyPayGatewayAlias } from '../types/pos';

export type MyPayEnvironment = 'sandbox' | 'production';

export interface MyPayConfig {
  env: MyPayEnvironment;
  clientId: string;
  clientSecret: string;
  webhookSecret: string;
  baseUrl: string;
}

export const MYPAY_GATEWAY_LABELS: Record<MyPayGatewayAlias, string> = {
  moamalat: 'البطاقة المصرفية (معاملات)',
  sadad: 'سداد (SADAD)',
  edfali: 'ادفع لي (Edfali)',
  mobicash: 'موبي كاش (Mobicash)',
  'masrafi-pay': 'مصرفي باي (الجمهورية)',
  'yasr-pay': 'يسر باي (التجاري الوطني)',
  'sahary-pay': 'صحاري باي (مصرف الصحاري)',
};

export interface CreateMyPayPaymentInput {
  amount: number;
  returnUrl: string;
  cancelUrl: string;
  custom: string;
  fullName?: string;
  email?: string;
  phone?: string;
  paymentGateway?: MyPayGatewayAlias;
}

export type MyPayResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: number; error: string; missingConfig?: boolean };

export interface MyPayCreatePaymentData {
  token: string;
  paymentUrl: string;
  environment: MyPayEnvironment;
}

export interface MyPayPaymentStatusData {
  status: 'created' | 'pending' | 'success' | 'expired' | 'cancelled' | 'failed';
  token: string;
  custom: string;
  amount: string;
  currency: string;
  gateway?: string;
  transaction_id?: string;
  trx_ref?: string;
  environment?: string;
  updated_at?: string;
}

export interface MyPayWebhookPayload {
  event: 'payment.success' | 'payment.cancelled' | 'payment.failed' | 'payment.expired' | string;
  type?: string;
  transaction_id?: string;
  token: string;
  trx_ref?: string;
  status: 'success' | 'cancelled' | 'failed' | 'expired' | string;
  gateway?: string;
  custom: string;
  amount: number | string;
  currency?: string;
  timestamp?: string;
  error_code?: string;
  error_message?: string;
}

export function getMyPayConfig(): MyPayConfig {
  const rawEnv = (process.env.MYPAY_ENV || 'sandbox').trim().toLowerCase();
  const env: MyPayEnvironment = rawEnv === 'production' ? 'production' : 'sandbox';
  const baseUrl =
    env === 'production'
      ? 'https://mypay.ly/pay/api/v1'
      : 'https://mypay.ly/pay/sandbox/api/v1';

  return {
    env,
    baseUrl,
    clientId: (process.env.MYPAY_CLIENT_ID || '').trim(),
    clientSecret: (process.env.MYPAY_CLIENT_SECRET || '').trim(),
    webhookSecret: (process.env.MYPAY_WEBHOOK_SECRET || '').trim(),
  };
}

export function isMyPayConfigured(): boolean {
  const cfg = getMyPayConfig();
  return Boolean(cfg.clientId && cfg.clientSecret);
}

function extractMyPayError(body: unknown, fallbackCode: number): string {
  if (body && typeof body === 'object') {
    const obj = body as { message?: { error?: string[] | string } | string };
    if (obj.message && typeof obj.message === 'object' && obj.message.error) {
      if (Array.isArray(obj.message.error)) {
        return obj.message.error.join(' · ');
      }
      return String(obj.message.error);
    }
    if (typeof obj.message === 'string') return obj.message;
  }
  return `خطأ من بوابة الدفع (${fallbackCode})`;
}

async function obtainMyPayAccessToken(cfg: MyPayConfig): Promise<MyPayResult<string>> {
  if (!cfg.clientId || !cfg.clientSecret) {
    return {
      ok: false,
      code: 503,
      missingConfig: true,
      error: 'بوابة الدفع MyPay غير مفعلة بعد (أضف MYPAY_CLIENT_ID و MYPAY_CLIENT_SECRET في إعدادات البيئة).',
    };
  }

  try {
    const res = await fetch(`${cfg.baseUrl}/authentication/token`, {
      method: 'POST',
      signal: AbortSignal.timeout(15_000),
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        client_id: cfg.clientId,
        secret_id: cfg.clientSecret,
      }),
    });

    const json = (await res.json().catch(() => null)) as {
      type?: string;
      data?: { access_token?: string };
    } | null;

    if (!res.ok || json?.type === 'error' || !json?.data?.access_token) {
      return {
        ok: false,
        code: res.status || 400,
        error: extractMyPayError(json, res.status || 400),
      };
    }

    return { ok: true, data: json.data.access_token };
  } catch (err) {
    return {
      ok: false,
      code: 0,
      error: err instanceof Error ? err.message : 'تعذر الاتصال ببوابة الدفع MyPay',
    };
  }
}

export async function createMyPayPayment(
  input: CreateMyPayPaymentInput
): Promise<MyPayResult<MyPayCreatePaymentData>> {
  const cfg = getMyPayConfig();
  const tokenRes = await obtainMyPayAccessToken(cfg);
  if (!tokenRes.ok) return tokenRes;

  const formattedAmount = input.amount.toFixed(2);
  const payload: Record<string, string> = {
    amount: formattedAmount,
    currency: 'LYD',
    return_url: input.returnUrl,
    cancel_url: input.cancelUrl,
    custom: input.custom,
  };
  if (input.fullName) payload.full_name = input.fullName;
  if (input.email) payload.email = input.email;
  if (input.phone) payload.phone = input.phone;
  if (input.paymentGateway) payload.payment_gateway = input.paymentGateway;

  try {
    const res = await fetch(`${cfg.baseUrl}/payment/create`, {
      method: 'POST',
      signal: AbortSignal.timeout(15_000),
      headers: {
        Authorization: `Bearer ${tokenRes.data}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const json = (await res.json().catch(() => null)) as {
      type?: string;
      data?: { token?: string; payment_url?: string };
    } | null;

    if (!res.ok || json?.type === 'error' || !json?.data?.token || !json?.data?.payment_url) {
      return {
        ok: false,
        code: res.status || 400,
        error: extractMyPayError(json, res.status || 400),
      };
    }

    return {
      ok: true,
      data: {
        token: json.data.token,
        paymentUrl: json.data.payment_url,
        environment: cfg.env,
      },
    };
  } catch (err) {
    return {
      ok: false,
      code: 0,
      error: err instanceof Error ? err.message : 'تعذر إنشاء جلسة الدفع عبر MyPay',
    };
  }
}

export async function getMyPayPaymentStatus(query: {
  token?: string;
  custom?: string;
}): Promise<MyPayResult<MyPayPaymentStatusData>> {
  const cfg = getMyPayConfig();
  if (!cfg.clientId || !cfg.clientSecret) {
    return {
      ok: false,
      code: 503,
      missingConfig: true,
      error: 'بيانات الربط مع MyPay غير مضافة في البيئة.',
    };
  }

  if (!query.token && !query.custom) {
    return { ok: false, code: 400, error: 'token or custom is required' };
  }

  const url = new URL(`${cfg.baseUrl}/payment/status`);
  if (query.token) url.searchParams.set('token', query.token);
  if (query.custom) url.searchParams.set('custom', query.custom);

  const basic = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`, 'utf8').toString('base64');

  try {
    const res = await fetch(url.toString(), {
      method: 'GET',
      signal: AbortSignal.timeout(15_000),
      headers: {
        Authorization: `Basic ${basic}`,
        Accept: 'application/json',
      },
    });

    const json = (await res.json().catch(() => null)) as {
      type?: string;
      data?: MyPayPaymentStatusData;
    } | null;

    if (!res.ok || json?.type === 'error' || !json?.data) {
      return {
        ok: false,
        code: res.status || 400,
        error: extractMyPayError(json, res.status || 400),
      };
    }

    return { ok: true, data: json.data };
  } catch (err) {
    return {
      ok: false,
      code: 0,
      error: err instanceof Error ? err.message : 'تعذر الاستعلام عن حالة الدفع',
    };
  }
}

export function verifyMyPayWebhookSignature(
  rawBody: Buffer | string,
  signatureHeader: string | undefined,
  secretOverride?: string
): boolean {
  const secret = (secretOverride ?? getMyPayConfig().webhookSecret).trim();
  if (!secret || !signatureHeader) return false;

  const received = signatureHeader.trim().toLowerCase();
  const expected = crypto
    .createHmac('sha256', secret)
    .update(rawBody)
    .digest('hex')
    .toLowerCase();

  const receivedBuf = Buffer.from(received, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (receivedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(receivedBuf, expectedBuf);
}
