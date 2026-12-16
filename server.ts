import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  INITIAL_ACTIVE_INVOICE,
  INITIAL_COMPLETED_INVOICES,
  INITIAL_CUSTOMERS,
  INITIAL_DAMAGED,
  INITIAL_EOD_CLOSINGS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PRODUCTS,
  INITIAL_PURCHASES,
  INITIAL_RETURNS,
  INITIAL_SETTINGS,
  INITIAL_SUPPLIERS,
  INITIAL_USERS,
  INITIAL_VOUCHERS,
} from './src/data/seedData';
import type {
  AccountVoucher,
  CashierSettings,
  Customer,
  DamagedRecord,
  EodClosingRecord,
  Invoice,
  MyPayGatewayAlias,
  NotificationItem,
  Product,
  PurchaseRecord,
  ReturnRecord,
  ShopCustomerProfile,
  ShopOrder,
  ShopOrderFulfillmentStatus,
  ShopOrderPaymentMethod,
  StoreUser,
  Supplier,
  WalletTransaction,
} from './src/types/pos';
import {
  calculateFinancialSummary,
  normalizeUserPermissions,
  syncSettingsWithActiveUser,
} from './src/utils/posEngine';
import { getStoreId, getSupabaseClient, isSupabaseConfigured } from './src/utils/supabaseClient';
import { hydrateFromSupabase, syncStateDiffToSupabase } from './src/utils/supabaseSync';
import {
  getResalaSentView,
  isResalaConfigured,
  mapResalaErrorToArabic,
  normalizeLibyanPhone,
  sendResalaPin,
  sendResalaTemplate,
} from './src/server/resalaClient';
import {
  createMyPayPayment,
  getMyPayConfig,
  getMyPayPaymentStatus,
  isMyPayConfigured,
  MYPAY_GATEWAY_LABELS,
  MyPayWebhookPayload,
  verifyMyPayWebhookSignature,
} from './src/server/mypayClient';
import {
  attachOrderMyPaySession,
  attachTopupPaymentSession,
  buildPublicShopCatalog,
  canRequestOtp,
  createPendingTopup,
  createShopSessionToken,
  createSignedOtpChallengeToken,
  mergeShopDbFromRemote,
  placeShopOrder,
  readShopDb,
  saveOtpChallenge,
  settleShopOrderPaymentIdempotent,
  settleWalletTopupIdempotent,
  updateShopOrderStatusByPos,
  upsertShopCustomerAndLinkPos,
  verifyOtpChallenge,
  verifyShopSessionToken,
  verifySignedOtpChallengeToken,
} from './src/server/shopStore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

export interface PosDatabaseState {
  products: Product[];
  customers: Customer[];
  suppliers: Supplier[];
  activeInvoice: Invoice;
  savedDrafts: Invoice[];
  completedInvoices: Invoice[];
  returns: ReturnRecord[];
  purchases: PurchaseRecord[];
  damagedRecords: DamagedRecord[];
  vouchers: AccountVoucher[];
  eodClosings: EodClosingRecord[];
  users: StoreUser[];
  notifications: NotificationItem[];
  settings: CashierSettings;
  nextInvoiceSeq: number;
  updatedAt: number;
}

const DATA_DIR = IS_SERVERLESS
  ? path.join('/tmp', 'alamira-data')
  : path.resolve(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'pos-db.json');

function createSeedDatabase(): PosDatabaseState {
  return {
    products: structuredClone(INITIAL_PRODUCTS),
    customers: structuredClone(INITIAL_CUSTOMERS),
    suppliers: structuredClone(INITIAL_SUPPLIERS),
    activeInvoice: structuredClone(INITIAL_ACTIVE_INVOICE),
    savedDrafts: [],
    completedInvoices: structuredClone(INITIAL_COMPLETED_INVOICES),
    returns: structuredClone(INITIAL_RETURNS),
    purchases: structuredClone(INITIAL_PURCHASES),
    damagedRecords: structuredClone(INITIAL_DAMAGED),
    vouchers: structuredClone(INITIAL_VOUCHERS),
    eodClosings: structuredClone(INITIAL_EOD_CLOSINGS),
    users: structuredClone(INITIAL_USERS),
    notifications: structuredClone(INITIAL_NOTIFICATIONS),
    settings: structuredClone(INITIAL_SETTINGS),
    nextInvoiceSeq: 126,
    updatedAt: Date.now(),
  };
}

function readDatabase(): PosDatabaseState {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as PosDatabaseState;
      if (parsed && Array.isArray(parsed.products) && parsed.activeInvoice) {
        const seed = createSeedDatabase();
        const normalizedUsers = Array.isArray(parsed.users)
          ? parsed.users.map((u) => normalizeUserPermissions(u))
          : seed.users;
        const activeUser = normalizedUsers.find((u) => u.active) ?? normalizedUsers[0];
        const mergedSettings = {
          ...seed.settings,
          ...(parsed.settings ?? {}),
        };
        return {
          ...seed,
          ...parsed,
          users: normalizedUsers,
          settings: activeUser
            ? syncSettingsWithActiveUser(mergedSettings, activeUser)
            : mergedSettings,
          eodClosings: Array.isArray(parsed.eodClosings) ? parsed.eodClosings : [],
          suppliers: Array.isArray(parsed.suppliers)
            ? parsed.suppliers
            : structuredClone(INITIAL_SUPPLIERS),
        };
      }
    }
  } catch (err) {
    console.error('Failed to read POS database, using seed:', err);
  }
  const seed = createSeedDatabase();
  writeDatabase(seed);
  return seed;
}

function writeDatabase(state: PosDatabaseState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  const payload: PosDatabaseState = {
    ...state,
    updatedAt: Date.now(),
  };
  fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

let lastShopSupabasePullAt = 0;

async function pullPosDbWithSupabase(localDb: PosDatabaseState): Promise<PosDatabaseState> {
  if (!isSupabaseConfigured) return localDb;
  try {
    const { state } = await hydrateFromSupabase(localDb);
    const merged: PosDatabaseState = {
      ...localDb,
      ...state,
      updatedAt: Date.now(),
    };
    writeDatabase(merged);
    return merged;
  } catch {
    return localDb;
  }
}

async function pullShopDbWithSupabase(force = false): Promise<ReturnType<typeof readShopDb>> {
  const local = readShopDb();
  if (!isSupabaseConfigured) return local;
  const now = Date.now();
  if (!force && local.customers.length > 0 && now - lastShopSupabasePullAt < 5_000) {
    return local;
  }
  try {
    const client = getSupabaseClient();
    if (!client) return local;
    const storeId = getStoreId();

    const [custRes, txRes, ordRes] = await Promise.all([
      client.from('shop_customers').select('*').eq('store_id', storeId),
      client
        .from('shop_wallet_transactions')
        .select('*')
        .eq('store_id', storeId)
        .order('created_at', { ascending: false })
        .limit(200),
      client
        .from('shop_orders')
        .select('*')
        .eq('store_id', storeId)
        .order('created_at', { ascending: false })
        .limit(200),
    ]);

    const customers: ShopCustomerProfile[] = Array.isArray(custRes.data)
      ? custRes.data.map((r: Record<string, unknown>) => ({
          id: String(r.id),
          phone: String(r.phone),
          fullName: String(r.full_name || ''),
          city: String(r.city || 'طرابلس'),
          walletBalance: Number(r.wallet_balance || 0),
          createdAt: Number(r.created_at || Date.now()),
          lastLoginAt: Number(r.last_login_at || Date.now()),
        }))
      : [];

    const walletTransactions: WalletTransaction[] = Array.isArray(txRes.data)
      ? txRes.data.map((r: Record<string, unknown>) => ({
          id: String(r.id),
          customerId: String(r.customer_id),
          type: String(r.type) as WalletTransaction['type'],
          amount: Number(r.amount || 0),
          balanceAfter: Number(r.balance_after || 0),
          reference: String(r.reference || ''),
          gateway: (r.gateway ? String(r.gateway) : undefined) as WalletTransaction['gateway'],
          note: String(r.note || ''),
          createdAt: Number(r.created_at || Date.now()),
        }))
      : [];

    const orders: ShopOrder[] = Array.isArray(ordRes.data)
      ? ordRes.data.map((r: Record<string, unknown>) => ({
          id: String(r.id),
          orderNumber: String(r.order_number || ''),
          customerId: String(r.customer_id || ''),
          customerName: String(r.customer_name || ''),
          customerPhone: String(r.customer_phone || ''),
          city: String(r.city || ''),
          shippingAddress: String(r.shipping_address || ''),
          notes: r.notes ? String(r.notes) : undefined,
          items: Array.isArray(r.items) ? (r.items as ShopOrder['items']) : [],
          subtotal: Number(r.subtotal || 0),
          taxAmount: Number(r.tax_amount || 0),
          grandTotal: Number(r.grand_total || 0),
          paymentMethod: String(r.payment_method || 'cod') as ShopOrderPaymentMethod,
          paymentStatus: String(r.payment_status || 'unpaid') as ShopOrder['paymentStatus'],
          fulfillmentStatus: String(r.fulfillment_status || 'pending') as ShopOrderFulfillmentStatus,
          gateway: (r.gateway ? String(r.gateway) : undefined) as ShopOrder['gateway'],
          mypayToken: r.mypay_token ? String(r.mypay_token) : undefined,
          mypayCustom: r.mypay_custom ? String(r.mypay_custom) : undefined,
          posInvoiceId: r.pos_invoice_id ? String(r.pos_invoice_id) : undefined,
          stockDeducted: Boolean(r.stock_deducted),
          createdAt: Number(r.created_at || Date.now()),
          updatedAt: Number(r.updated_at || Date.now()),
        }))
      : [];

    lastShopSupabasePullAt = now;
    if (customers.length > 0 || walletTransactions.length > 0 || orders.length > 0) {
      return mergeShopDbFromRemote({ customers, walletTransactions, orders });
    }
  } catch {
    // Optional shop tables may not exist in Supabase yet; fallback to local
  }
  return local;
}

async function mirrorPosAndShopToSupabase(
  prevDb: PosDatabaseState,
  nextDb: PosDatabaseState
): Promise<void> {
  if (!isSupabaseConfigured) return;
  try {
    await syncStateDiffToSupabase(prevDb, nextDb);
  } catch (err) {
    console.warn('Supabase POS mirror skipped:', err instanceof Error ? err.message : err);
  }

  try {
    const client = getSupabaseClient();
    if (!client) return;
    const storeId = getStoreId();
    const shopDb = readShopDb();

    if (shopDb.customers.length > 0) {
      await client.from('shop_customers').upsert(
        shopDb.customers.map((c) => ({
          store_id: storeId,
          id: c.id,
          phone: c.phone,
          full_name: c.fullName,
          city: c.city,
          wallet_balance: c.walletBalance,
          created_at: c.createdAt,
          last_login_at: c.lastLoginAt,
        })),
        { onConflict: 'store_id,id' }
      );
    }

    if (shopDb.walletTransactions.length > 0) {
      await client.from('shop_wallet_transactions').upsert(
        shopDb.walletTransactions.slice(0, 100).map((t) => ({
          store_id: storeId,
          id: t.id,
          customer_id: t.customerId,
          type: t.type,
          amount: t.amount,
          balance_after: t.balanceAfter,
          reference: t.reference,
          gateway: t.gateway ?? null,
          note: t.note,
          created_at: t.createdAt,
        })),
        { onConflict: 'store_id,id' }
      );
    }

    if (shopDb.orders.length > 0) {
      await client.from('shop_orders').upsert(
        shopDb.orders.slice(0, 100).map((o) => ({
          store_id: storeId,
          id: o.id,
          order_number: o.orderNumber,
          customer_id: o.customerId,
          customer_name: o.customerName,
          customer_phone: o.customerPhone,
          city: o.city,
          shipping_address: o.shippingAddress,
          notes: o.notes ?? null,
          items: o.items,
          subtotal: o.subtotal,
          tax_amount: o.taxAmount,
          grand_total: o.grandTotal,
          payment_method: o.paymentMethod,
          payment_status: o.paymentStatus,
          fulfillment_status: o.fulfillmentStatus,
          gateway: o.gateway ?? null,
          mypay_token: o.mypayToken ?? null,
          mypay_custom: o.mypayCustom ?? null,
          pos_invoice_id: o.posInvoiceId ?? null,
          stock_deducted: o.stockDeducted,
          created_at: o.createdAt,
          updated_at: o.updatedAt,
        })),
        { onConflict: 'store_id,id' }
      );
    }
  } catch {
    // Optional shop tables may not exist in Supabase yet; silently ignore
  }
}

async function flushMirrorToSupabase(
  prevDb: PosDatabaseState,
  nextDb: PosDatabaseState
): Promise<void> {
  if (!isSupabaseConfigured) return;
  if (IS_SERVERLESS) {
    await mirrorPosAndShopToSupabase(prevDb, nextDb);
  } else {
    void mirrorPosAndShopToSupabase(prevDb, nextDb);
  }
}

const SHOP_COOKIE_NAME = 'alamira_shop_session';
const SHOP_OTP_COOKIE_NAME = 'alamira_shop_otp';

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

function getRequestOrigin(req: Request): string {
  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured;
  }
  const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

function appendCookie(
  req: Request,
  res: Response,
  name: string,
  value: string,
  maxAgeSec: number
): void {
  const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol;
  const isHttps = proto === 'https' || req.secure;
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSec}`,
  ];
  if (isHttps) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.append('Set-Cookie', parts.join('; '));
}

function setShopSessionCookie(req: Request, res: Response, token: string): void {
  appendCookie(req, res, SHOP_COOKIE_NAME, token, 14 * 24 * 60 * 60);
}

function clearShopSessionCookie(req: Request, res: Response): void {
  appendCookie(req, res, SHOP_COOKIE_NAME, '', 0);
}

function setShopOtpCookie(req: Request, res: Response, token: string): void {
  appendCookie(req, res, SHOP_OTP_COOKIE_NAME, token, 5 * 60);
}

function clearShopOtpCookie(req: Request, res: Response): void {
  appendCookie(req, res, SHOP_OTP_COOKIE_NAME, '', 0);
}

function resolveAuthenticatedCustomerId(req: Request): string | null {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    const cid = verifyShopSessionToken(auth.slice(7).trim());
    if (cid) return cid;
  }
  const cookies = parseCookies(req.headers.cookie);
  return verifyShopSessionToken(cookies[SHOP_COOKIE_NAME]);
}

function verifyCsrfForCookieMutation(req: Request): boolean {
  if (req.headers.authorization?.startsWith('Bearer ')) {
    return true;
  }
  if (req.headers['x-requested-with'] === 'AlamiraShop') {
    return true;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host');
  if (origin && host) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  return false;
}

const VALID_GATEWAYS = new Set<MyPayGatewayAlias>([
  'moamalat',
  'masrafi-pay',
  'yasr-pay',
  'sahary-pay',
  'edfali',
  'sadad',
  'mobicash',
]);

export function createPosExpressApp(): express.Express {
  const app = express();

  app.set('trust proxy', 1);
  app.use(
    express.json({
      limit: '5mb',
      verify: (req, _res, buf) => {
        (req as Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );

  let db = readDatabase();

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, updatedAt: db.updatedAt });
  });

  // Get full POS state
  app.get('/api/pos/state', async (_req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    res.json(db);
  });

  // Full state synchronization endpoint (atomic write with basic validation)
  app.put('/api/pos/state', (req, res) => {
    const incoming = req.body as Partial<PosDatabaseState>;
    if (!incoming || !Array.isArray(incoming.products) || !incoming.activeInvoice) {
      res.status(400).json({ error: 'Invalid POS state payload' });
      return;
    }

    db = {
      ...db,
      ...incoming,
      updatedAt: Date.now(),
    };
    writeDatabase(db);
    res.json({ ok: true, updatedAt: db.updatedAt });
  });

  // Reset to clean seed state
  app.post('/api/pos/reset', (_req, res) => {
    db = createSeedDatabase();
    writeDatabase(db);
    res.json(db);
  });

  // Server-computed accounting summary endpoint
  app.get('/api/pos/summary', (_req, res) => {
    db = readDatabase();
    res.json(calculateFinancialSummary(db));
  });

  // Dedicated REST endpoints for direct integrations / verification
  app.get('/api/pos/products', (_req, res) => {
    res.json(db.products);
  });

  app.post('/api/pos/products', (req, res) => {
    const body = req.body as Partial<Product>;
    if (!body.name || typeof body.price !== 'number') {
      res.status(400).json({ error: 'Product name and numeric price are required' });
      return;
    }
    const product: Product = {
      id: body.id || `prod-${Date.now()}`,
      name: String(body.name).trim(),
      category: String(body.category || 'إلكترونيات').trim(),
      sku: String(body.sku || `SKU-${Date.now().toString().slice(-4)}`).trim(),
      barcode: String(body.barcode || `628${Date.now().toString().slice(-10)}`).trim(),
      price: Math.max(0, Number(body.price)),
      costPrice: Math.max(0, Number(body.costPrice ?? body.price * 0.65)),
      stock: Number(body.stock ?? 0),
      image: body.image,
      isShortcut: Boolean(body.isShortcut),
    };
    db.products = [product, ...db.products];
    writeDatabase(db);
    res.status(201).json(product);
  });

  app.patch('/api/pos/products/:id', (req, res) => {
    const { id } = req.params;
    const idx = db.products.findIndex((p) => p.id === id);
    if (idx < 0) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    db.products[idx] = { ...db.products[idx], ...req.body, id };
    writeDatabase(db);
    res.json(db.products[idx]);
  });

  app.delete('/api/pos/products/:id', (req, res) => {
    const { id } = req.params;
    db.products = db.products.filter((p) => p.id !== id);
    writeDatabase(db);
    res.json({ ok: true });
  });

  /* ==========================================================================
   * Online Storefront (/shop), Resala SMS/OTP & MyPay Wallet Integration
   * ========================================================================== */

  app.get('/api/shop/config', (_req, res) => {
    const mypayCfg = getMyPayConfig();
    res.json({
      resalaConfigured: isResalaConfigured(),
      mypayConfigured: isMyPayConfigured(),
      mypayEnv: mypayCfg.env,
      gateways: Object.entries(MYPAY_GATEWAY_LABELS).map(([alias, label]) => ({
        alias,
        label,
      })),
    });
  });

  app.get('/api/shop/catalog', async (_req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    res.json(buildPublicShopCatalog(db));
  });

  // 1. Send OTP via Resala SMS/OTP API
  app.post('/api/shop/auth/send-otp', async (req, res) => {
    const { phone } = (req.body || {}) as { phone?: string };
    const normalized = normalizeLibyanPhone(String(phone || ''));
    if (!normalized) {
      res.status(422).json({
        ok: false,
        type: 'InputValidation',
        message: 'يرجى إدخال رقم هاتف ليبي صحيح (091 أو 092 أو 093 أو 094 متبوعاً بـ 7 أرقام).',
      });
      return;
    }

    const cooldown = canRequestOtp(normalized);
    if (!cooldown.ok) {
      res.status(429).json({
        ok: false,
        type: 'RateLimited',
        message: `يرجى الانتظار ${cooldown.waitSeconds} ثانية قبل طلب رمز تحقق جديد.`,
      });
      return;
    }

    const resalaRes = await sendResalaPin({
      phone: normalized,
      service_name: process.env.RESALA_SERVICE_NAME || 'الأميرة',
      len: 6,
    });

    if (!resalaRes.ok) {
      const status = resalaRes.error.status >= 400 ? resalaRes.error.status : 502;
      res.status(status).json({
        ok: false,
        type: resalaRes.error.type,
        message: mapResalaErrorToArabic(resalaRes.error),
        errors: resalaRes.error.errors,
        request_id: resalaRes.error.request_id,
      });
      return;
    }

    saveOtpChallenge(normalized, resalaRes.data.pin, resalaRes.data.id);
    const otpCookieToken = createSignedOtpChallengeToken(normalized, resalaRes.data.pin);
    setShopOtpCookie(req, res, otpCookieToken);

    const shopDb = await pullShopDbWithSupabase();
    const existingCustomer = shopDb.customers.find((c) => c.phone === normalized);

    res.json({
      ok: true,
      phone: normalized,
      isExistingCustomer: Boolean(existingCustomer),
      senderName: resalaRes.data.sender_name,
    });
  });

  // 2. Verify OTP and Sign In / Register Store Customer
  app.post('/api/shop/auth/verify-otp', async (req, res) => {
    const { phone, code, fullName, city, isRegistration } = (req.body || {}) as {
      phone?: string;
      code?: string;
      fullName?: string;
      city?: string;
      isRegistration?: boolean;
    };

    const normalized = normalizeLibyanPhone(String(phone || ''));
    if (!normalized) {
      res.status(422).json({ ok: false, message: 'رقم الهاتف غير صالح' });
      return;
    }

    const pinCode = String(code || '').trim();
    if (!/^\d{4,6}$/.test(pinCode)) {
      res.status(422).json({ ok: false, message: 'يرجى إدخال رمز التحقق المكون من أرقام' });
      return;
    }

    let verified = verifyOtpChallenge(normalized, pinCode);
    if (!verified.ok) {
      const cookies = parseCookies(req.headers.cookie);
      const otpCookie = cookies[SHOP_OTP_COOKIE_NAME];
      if (otpCookie) {
        verified = verifySignedOtpChallengeToken(otpCookie, normalized, pinCode);
      }
    }
    if (!verified.ok) {
      res.status(401).json({ ok: false, message: verified.error });
      return;
    }

    clearShopOtpCookie(req, res);
    await pullShopDbWithSupabase(true);
    db = await pullPosDbWithSupabase(readDatabase());
    const prevDbSnapshot = structuredClone(db);
    const upserted = upsertShopCustomerAndLinkPos(normalized, db, {
      fullName,
      city,
      isRegistration,
    });
    if (!upserted.ok) {
      res.status(422).json({ ok: false, message: upserted.error });
      return;
    }
    if (upserted.posMutated) {
      writeDatabase(db);
    }
    await flushMirrorToSupabase(prevDbSnapshot, db);

    const sessionToken = createShopSessionToken(upserted.customer.id);
    setShopSessionCookie(req, res, sessionToken);

    const shopDb = readShopDb();
    const walletTransactions = shopDb.walletTransactions.filter(
      (t) => t.customerId === upserted.customer.id
    );
    const orders = shopDb.orders.filter((o) => o.customerId === upserted.customer.id);

    res.json({
      ok: true,
      sessionToken,
      isNew: upserted.isNew,
      customer: upserted.customer,
      walletTransactions,
      orders,
    });
  });

  app.get('/api/shop/auth/me', async (req, res) => {
    const customerId = resolveAuthenticatedCustomerId(req);
    if (!customerId) {
      res.status(401).json({ ok: false, error: 'Unauthenticated' });
      return;
    }
    const shopDb = await pullShopDbWithSupabase();
    const customer = shopDb.customers.find((c) => c.id === customerId);
    if (!customer) {
      clearShopSessionCookie(req, res);
      res.status(401).json({ ok: false, error: 'Customer session expired' });
      return;
    }

    const walletTransactions = shopDb.walletTransactions.filter(
      (t) => t.customerId === customer.id
    );
    const orders = shopDb.orders.filter((o) => o.customerId === customer.id);
    res.json({ ok: true, customer, walletTransactions, orders });
  });

  app.post('/api/shop/auth/logout', (req, res) => {
    clearShopSessionCookie(req, res);
    res.json({ ok: true });
  });

  // 3. Store Wallet Top-up via MyPay
  app.post('/api/shop/wallet/topup', async (req, res) => {
    if (!verifyCsrfForCookieMutation(req)) {
      res.status(403).json({ ok: false, message: 'طلب غير مصرح به' });
      return;
    }
    const customerId = resolveAuthenticatedCustomerId(req);
    if (!customerId) {
      res.status(401).json({ ok: false, message: 'يرجى تسجيل الدخول أولاً لشحن المحفظة' });
      return;
    }

    const shopDb = await pullShopDbWithSupabase();
    const customer = shopDb.customers.find((c) => c.id === customerId);
    if (!customer) {
      res.status(401).json({ ok: false, message: 'الجلسة غير صالحة' });
      return;
    }

    const { amount, gateway } = (req.body || {}) as {
      amount?: number;
      gateway?: MyPayGatewayAlias;
    };
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount < 5 || numAmount > 50000) {
      res.status(422).json({
        ok: false,
        message: 'يرجى إدخال قيمة تعبئة صالحة بين 5 و 50,000 د.ل',
      });
      return;
    }

    const chosenGateway: MyPayGatewayAlias =
      gateway && VALID_GATEWAYS.has(gateway) ? gateway : 'moamalat';

    const cfg = getMyPayConfig();
    const pending = createPendingTopup(customer, numAmount, chosenGateway, cfg.env);
    const origin = getRequestOrigin(req);

    const paymentRes = await createMyPayPayment({
      amount: pending.amount,
      custom: pending.custom,
      returnUrl: `${origin}/shop?payment=success&kind=topup&custom=${encodeURIComponent(pending.custom)}`,
      cancelUrl: `${origin}/shop?payment=cancel&kind=topup&custom=${encodeURIComponent(pending.custom)}`,
      fullName: customer.fullName,
      phone: `0${customer.phone.slice(3)}`,
      paymentGateway: chosenGateway,
    });

    if (!paymentRes.ok) {
      res.status(paymentRes.code >= 400 ? paymentRes.code : 502).json({
        ok: false,
        missingConfig: paymentRes.missingConfig,
        message: paymentRes.error,
      });
      return;
    }

    attachTopupPaymentSession(pending.id, paymentRes.data.token, paymentRes.data.paymentUrl);

    res.json({
      ok: true,
      custom: pending.custom,
      token: paymentRes.data.token,
      paymentUrl: paymentRes.data.paymentUrl,
      environment: paymentRes.data.environment,
    });
  });

  // 4. Reconcile Wallet Top-up using MyPay GET /payment/status
  app.post('/api/shop/wallet/reconcile', async (req, res) => {
    if (!verifyCsrfForCookieMutation(req)) {
      res.status(403).json({ ok: false, message: 'طلب غير مصرح به' });
      return;
    }
    const customerId = resolveAuthenticatedCustomerId(req);
    if (!customerId) {
      res.status(401).json({ ok: false, message: 'يرجى تسجيل الدخول أولاً' });
      return;
    }

    const { custom, token } = (req.body || {}) as { custom?: string; token?: string };
    if (!custom && !token) {
      res.status(400).json({ ok: false, message: 'معرّف العملية مطلوب' });
      return;
    }

    const statusRes = await getMyPayPaymentStatus({ custom, token });
    if (!statusRes.ok) {
      res.status(statusRes.code >= 400 ? statusRes.code : 502).json({
        ok: false,
        message: statusRes.error,
      });
      return;
    }

    const st = statusRes.data.status;
    if (st === 'success') {
      await pullShopDbWithSupabase();
      const settled = settleWalletTopupIdempotent(
        { custom: statusRes.data.custom || custom, token: statusRes.data.token || token },
        'success',
        { trxRef: statusRes.data.trx_ref, gateway: statusRes.data.gateway }
      );
      await flushMirrorToSupabase(db, db);
      res.json({
        ok: true,
        status: 'success',
        newlyCredited: settled.newlyCredited,
        balanceAfter: settled.balanceAfter,
      });
      return;
    }

    if (st === 'cancelled' || st === 'failed' || st === 'expired') {
      settleWalletTopupIdempotent(
        { custom: statusRes.data.custom || custom, token: statusRes.data.token || token },
        st
      );
    }

    res.json({ ok: true, status: st });
  });

  // 5. Place Online Order (Wallet / MyPay Direct / Cash on Delivery) -> Syncs to POS
  app.post('/api/shop/orders', async (req, res) => {
    if (!verifyCsrfForCookieMutation(req)) {
      res.status(403).json({ ok: false, message: 'طلب غير مصرح به' });
      return;
    }
    const customerId = resolveAuthenticatedCustomerId(req);
    if (!customerId) {
      res.status(401).json({ ok: false, message: 'يرجى تسجيل الدخول برقم هاتفك أولاً لإتمام الطلب' });
      return;
    }

    const body = (req.body || {}) as {
      items?: { productId: string; quantity: number }[];
      paymentMethod?: ShopOrderPaymentMethod;
      gateway?: MyPayGatewayAlias;
      city?: string;
      shippingAddress?: string;
      notes?: string;
    };

    const paymentMethod: ShopOrderPaymentMethod =
      body.paymentMethod === 'wallet' || body.paymentMethod === 'mypay' || body.paymentMethod === 'cod'
        ? body.paymentMethod
        : 'cod';

    await pullShopDbWithSupabase(true);
    db = await pullPosDbWithSupabase(readDatabase());
    const prevDbSnapshot = structuredClone(db);
    const placed = placeShopOrder(
      customerId,
      {
        items: body.items ?? [],
        paymentMethod,
        gateway:
          body.gateway && VALID_GATEWAYS.has(body.gateway) ? body.gateway : 'moamalat',
        city: body.city ?? '',
        shippingAddress: body.shippingAddress ?? '',
        notes: body.notes,
      },
      db
    );

    if (!placed.ok) {
      res.status(placed.status).json({ ok: false, message: placed.error });
      return;
    }

    if (placed.posMutated) {
      writeDatabase(db);
    }

    if (paymentMethod === 'mypay') {
      const origin = getRequestOrigin(req);
      const mypayRes = await createMyPayPayment({
        amount: placed.order.grandTotal,
        custom: placed.order.mypayCustom || placed.order.id,
        returnUrl: `${origin}/shop?payment=success&kind=order&custom=${encodeURIComponent(
          placed.order.mypayCustom || placed.order.id
        )}`,
        cancelUrl: `${origin}/shop?payment=cancel&kind=order&custom=${encodeURIComponent(
          placed.order.mypayCustom || placed.order.id
        )}`,
        fullName: placed.order.customerName,
        phone: `0${placed.order.customerPhone.slice(3)}`,
        paymentGateway: placed.order.gateway || 'moamalat',
      });

      if (!mypayRes.ok) {
        await flushMirrorToSupabase(prevDbSnapshot, db);
        res.status(mypayRes.code >= 400 ? mypayRes.code : 502).json({
          ok: false,
          missingConfig: mypayRes.missingConfig,
          message: mypayRes.error,
        });
        return;
      }

      attachOrderMyPaySession(placed.order.id, mypayRes.data.token);
      await flushMirrorToSupabase(prevDbSnapshot, db);
      res.status(201).json({
        ok: true,
        order: placed.order,
        paymentUrl: mypayRes.data.paymentUrl,
        token: mypayRes.data.token,
      });
      return;
    }

    await flushMirrorToSupabase(prevDbSnapshot, db);

    // Optional Resala SMS order confirmation template when RESALA_TEMPLATE_ORDER_ID is configured
    const orderTemplateId = (process.env.RESALA_TEMPLATE_ORDER_ID || '').trim();
    if (orderTemplateId && isResalaConfigured()) {
      void sendResalaTemplate({
        sms_template_id: orderTemplateId,
        records: [
          {
            phone: placed.order.customerPhone,
            $1: placed.order.orderNumber,
            $2: placed.order.customerName,
            $3: placed.order.grandTotal.toFixed(2),
          },
        ],
      });
    }

    const shopDb = readShopDb();
    const updatedCustomer = shopDb.customers.find((c) => c.id === customerId);

    res.status(201).json({
      ok: true,
      order: placed.order,
      customer: updatedCustomer,
      walletTransactions: shopDb.walletTransactions.filter((t) => t.customerId === customerId),
    });
  });

  app.post('/api/shop/orders/reconcile', async (req, res) => {
    if (!verifyCsrfForCookieMutation(req)) {
      res.status(403).json({ ok: false, message: 'طلب غير مصرح به' });
      return;
    }
    const customerId = resolveAuthenticatedCustomerId(req);
    if (!customerId) {
      res.status(401).json({ ok: false, message: 'يرجى تسجيل الدخول أولاً' });
      return;
    }
    const { custom, token } = (req.body || {}) as { custom?: string; token?: string };
    const statusRes = await getMyPayPaymentStatus({ custom, token });
    if (!statusRes.ok) {
      res.status(statusRes.code >= 400 ? statusRes.code : 502).json({
        ok: false,
        message: statusRes.error,
      });
      return;
    }

    const st = statusRes.data.status;
    if (st === 'success' || st === 'cancelled' || st === 'failed' || st === 'expired') {
      await pullShopDbWithSupabase(true);
      db = await pullPosDbWithSupabase(readDatabase());
      const prevDbSnapshot = structuredClone(db);
      const settled = settleShopOrderPaymentIdempotent(
        { custom: statusRes.data.custom || custom, token: statusRes.data.token || token },
        st,
        db
      );
      if (settled.posMutated) {
        writeDatabase(db);
      }
      await flushMirrorToSupabase(prevDbSnapshot, db);
      res.json({ ok: true, status: st, order: settled.order });
      return;
    }

    res.json({ ok: true, status: st });
  });

  app.get('/api/shop/orders', async (req, res) => {
    const customerId = resolveAuthenticatedCustomerId(req);
    if (!customerId) {
      res.status(401).json({ ok: false, message: 'يرجى تسجيل الدخول' });
      return;
    }
    const shopDb = await pullShopDbWithSupabase();
    res.json({
      ok: true,
      orders: shopDb.orders.filter((o) => o.customerId === customerId),
    });
  });

  // 6. MyPay Signed Webhook (Primary authoritative payment signal)
  app.post('/api/mypay/webhook', async (req, res) => {
    const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;
    const signature = req.headers['x-mypay-signature'] as string | undefined;
    const cfg = getMyPayConfig();

    if (!cfg.webhookSecret) {
      res.status(503).json({ error: 'MYPAY_WEBHOOK_SECRET not configured' });
      return;
    }

    if (!rawBody || !verifyMyPayWebhookSignature(rawBody, signature, cfg.webhookSecret)) {
      res.status(401).json({ error: 'Invalid X-MyPay-Signature' });
      return;
    }

    const payload = (req.body || {}) as MyPayWebhookPayload;
    const custom = String(payload.custom || '');
    const token = String(payload.token || '');
    const outcome: 'success' | 'cancelled' | 'failed' | 'expired' =
      payload.status === 'success' || payload.event === 'payment.success'
        ? 'success'
        : payload.status === 'cancelled' || payload.event === 'payment.cancelled'
        ? 'cancelled'
        : payload.status === 'expired' || payload.event === 'payment.expired'
        ? 'expired'
        : 'failed';

    await pullShopDbWithSupabase(true);
    if (custom.startsWith('TOPUP-')) {
      settleWalletTopupIdempotent(
        { custom, token },
        outcome,
        { trxRef: payload.trx_ref, gateway: payload.gateway }
      );
      await flushMirrorToSupabase(db, db);
    } else if (custom.startsWith('ORD-')) {
      db = await pullPosDbWithSupabase(readDatabase());
      const prevDbSnapshot = structuredClone(db);
      const settled = settleShopOrderPaymentIdempotent({ custom, token }, outcome, db);
      if (settled.posMutated) {
        writeDatabase(db);
      }
      await flushMirrorToSupabase(prevDbSnapshot, db);
    }

    res.status(200).json({ received: true });
  });

  // 7. POS Admin Management Endpoints for Online Orders & Resala SMS
  app.get('/api/pos/shop-orders', async (_req, res) => {
    const shopDb = await pullShopDbWithSupabase(true);
    res.json({
      orders: shopDb.orders,
      customersCount: shopDb.customers.length,
      totalWalletLiability: shopDb.customers.reduce((sum, c) => sum + c.walletBalance, 0),
    });
  });

  app.patch('/api/pos/shop-orders/:id/status', async (req, res) => {
    const { id } = req.params;
    const { status } = (req.body || {}) as { status?: ShopOrderFulfillmentStatus };
    const allowed: ShopOrderFulfillmentStatus[] = [
      'pending',
      'preparing',
      'shipped',
      'delivered',
      'cancelled',
    ];
    if (!status || !allowed.includes(status)) {
      res.status(400).json({ ok: false, message: 'حالة الطلب غير صالحة' });
      return;
    }

    await pullShopDbWithSupabase(true);
    db = await pullPosDbWithSupabase(readDatabase());
    const prevDbSnapshot = structuredClone(db);
    const result = updateShopOrderStatusByPos(id, status, db);
    if (!result.ok) {
      res.status(404).json({ ok: false, message: result.error });
      return;
    }
    if (result.posMutated) {
      writeDatabase(db);
    }
    await flushMirrorToSupabase(prevDbSnapshot, db);
    res.json({ ok: true, order: result.order });
  });

  app.get('/api/pos/resala/sent-view', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const filters = typeof req.query.filters === 'string' ? req.query.filters : 'source:message|pin';
    const page = req.query.page ? Number(req.query.page) : 1;
    const paginate = req.query.paginate ? Number(req.query.paginate) : 20;

    const r = await getResalaSentView({ filters, q, page, paginate });
    if (!r.ok) {
      res.status(r.error.status >= 400 ? r.error.status : 502).json({
        ok: false,
        type: r.error.type,
        message: mapResalaErrorToArabic(r.error),
      });
      return;
    }
    res.json({ ok: true, ...r.data });
  });

  app.post('/api/pos/resala/send-template', async (req, res) => {
    const { sms_template_id, records, test, sender, scheduled_at } = (req.body || {}) as {
      sms_template_id?: string;
      records?: { phone: string; [key: string]: string | undefined }[];
      test?: boolean;
      sender?: string;
      scheduled_at?: string;
    };

    if (!sms_template_id || !Array.isArray(records) || records.length === 0) {
      res.status(422).json({ ok: false, message: 'معرّف القالب وسجلات المستلمين مطلوبة' });
      return;
    }

    const r = await sendResalaTemplate({
      sms_template_id,
      records,
      test,
      sender,
      scheduled_at,
    });
    if (!r.ok) {
      res.status(r.error.status >= 400 ? r.error.status : 502).json({
        ok: false,
        type: r.error.type,
        message: mapResalaErrorToArabic(r.error),
        errors: r.error.errors,
      });
      return;
    }
    res.status(201).json({ ok: true, result: r.data });
  });

  return app;
}

async function startServer() {
  const app = createPosExpressApp();
  const PORT = Number(process.env.PORT) || 3000;
  const httpServer = http.createServer(app);

  // Vite middleware in development, static files in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: {
          server: httpServer,
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Retail POS server listening on http://0.0.0.0:${PORT}`);
  });
}

if (!IS_SERVERLESS) {
  startServer().catch((err) => {
    console.error('Fatal server startup error:', err);
    process.exit(1);
  });
}
