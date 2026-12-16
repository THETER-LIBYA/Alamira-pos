/* ============================================================================
 * Server-Side Storefront Persistence, OTP Auth, Wallet Ledger & POS Sync
 * - Atomic file persistence (data/shop-db.json)
 * - Cryptographically signed session tokens (HMAC-SHA256)
 * - Constant-time OTP verification with TTL & brute-force attempt caps
 * - Idempotent wallet top-ups & MyPay order settlements
 * - Direct atomic stock deduction & invoice/notification sync into POS DB
 * ============================================================================ */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  CashierSettings,
  Customer,
  Invoice,
  MyPayGatewayAlias,
  NotificationItem,
  Product,
  ShopCustomerProfile,
  ShopOrder,
  ShopOrderFulfillmentStatus,
  ShopOrderItem,
  ShopOrderPaymentMethod,
  ShopProductDTO,
  ShopStoreMeta,
  WalletTransaction,
} from '../types/pos';
import { formatCurrentDate, formatCurrentTime, resolveProductPriceForQty, round2 } from '../utils/posEngine';
import { formatLibyanLocalPhone, normalizeLibyanPhone } from './resalaClient';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');
const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const DATA_DIR = IS_SERVERLESS
  ? path.join('/tmp', 'alamira-data')
  : path.join(ROOT_DIR, 'data');
const SHOP_DB_FILE = path.join(DATA_DIR, 'shop-db.json');

// Ephemeral fallback signing key when no server secrets are configured
const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  const configured = (process.env.SHOP_SESSION_SECRET || '').trim();
  if (configured) return configured;

  const envEntropy = [
    process.env.RESALA_API_KEY,
    process.env.MYPAY_WEBHOOK_SECRET,
    process.env.MYPAY_AUTH_TOKEN,
    process.env.VITE_SUPABASE_ANON_KEY,
  ]
    .map((v) => (v || '').trim())
    .filter(Boolean)
    .join(':');

  if (envEntropy) {
    return crypto.createHash('sha256').update(`alamira-session:${envEntropy}`).digest('hex');
  }
  return EPHEMERAL_SESSION_SECRET;
}

export interface OtpChallengeRecord {
  phone: string; // normalized 2189XXXXXXXX
  salt: string;
  pinHash: string;
  expiresAt: number;
  attempts: number;
  lastSentAt: number;
  resalaPinId?: string;
}

export interface WalletTopupRecord {
  id: string;
  custom: string;
  customerId: string;
  phone: string;
  amount: number;
  gateway: MyPayGatewayAlias;
  mypayToken?: string;
  paymentUrl?: string;
  environment: 'sandbox' | 'production';
  status: 'pending' | 'paid' | 'failed' | 'cancelled' | 'expired';
  trxRef?: string;
  createdAt: number;
  paidAt?: number;
}

export interface ShopDatabaseState {
  customers: ShopCustomerProfile[];
  otpChallenges: Record<string, OtpChallengeRecord>;
  walletTopups: WalletTopupRecord[];
  walletTransactions: WalletTransaction[];
  orders: ShopOrder[];
  nextOrderSeq: number;
  updatedAt: number;
}

export interface PosDatabaseBridge {
  products: Product[];
  customers: Customer[];
  completedInvoices: Invoice[];
  notifications: NotificationItem[];
  settings: CashierSettings;
  nextInvoiceSeq: number;
  updatedAt: number;
}

function createEmptyShopDb(): ShopDatabaseState {
  return {
    customers: [],
    otpChallenges: {},
    walletTopups: [],
    walletTransactions: [],
    orders: [],
    nextOrderSeq: 1001,
    updatedAt: Date.now(),
  };
}

export function readShopDb(): ShopDatabaseState {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(SHOP_DB_FILE)) {
      const raw = fs.readFileSync(SHOP_DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<ShopDatabaseState>;
      const base = createEmptyShopDb();
      return {
        ...base,
        ...parsed,
        customers: Array.isArray(parsed.customers) ? parsed.customers : [],
        otpChallenges:
          parsed.otpChallenges && typeof parsed.otpChallenges === 'object'
            ? parsed.otpChallenges
            : {},
        walletTopups: Array.isArray(parsed.walletTopups) ? parsed.walletTopups : [],
        walletTransactions: Array.isArray(parsed.walletTransactions)
          ? parsed.walletTransactions
          : [],
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        nextOrderSeq:
          typeof parsed.nextOrderSeq === 'number' && parsed.nextOrderSeq >= 1001
            ? parsed.nextOrderSeq
            : 1001,
      };
    }
  } catch (err) {
    console.error('Failed to read shop database, initializing fresh:', err);
  }
  const fresh = createEmptyShopDb();
  writeShopDb(fresh);
  return fresh;
}

export function writeShopDb(state: ShopDatabaseState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${SHOP_DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  const payload: ShopDatabaseState = {
    ...state,
    updatedAt: Date.now(),
  };
  fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), 'utf-8');
  fs.renameSync(tmpFile, SHOP_DB_FILE);
}

export function mergeShopDbFromRemote(remote: {
  customers?: ShopCustomerProfile[];
  walletTransactions?: WalletTransaction[];
  orders?: ShopOrder[];
}): ShopDatabaseState {
  const local = readShopDb();
  const custMap = new Map<string, ShopCustomerProfile>();
  for (const c of remote.customers || []) custMap.set(c.id, c);
  for (const c of local.customers) custMap.set(c.id, c);

  const txMap = new Map<string, WalletTransaction>();
  for (const t of remote.walletTransactions || []) txMap.set(t.id, t);
  for (const t of local.walletTransactions) txMap.set(t.id, t);

  const orderMap = new Map<string, ShopOrder>();
  for (const o of remote.orders || []) orderMap.set(o.id, o);
  for (const o of local.orders) orderMap.set(o.id, o);

  const mergedCustomers = Array.from(custMap.values()).sort((a, b) => b.createdAt - a.createdAt);
  const mergedTx = Array.from(txMap.values()).sort((a, b) => b.createdAt - a.createdAt);
  const mergedOrders = Array.from(orderMap.values()).sort((a, b) => b.createdAt - a.createdAt);

  const nextSeqFromOrders = mergedOrders.reduce((max, o) => {
    const m = /^SHOP-(\d+)$/i.exec(o.orderNumber || '');
    const num = m ? Number(m[1]) : 0;
    return Number.isFinite(num) && num >= max ? num + 1 : max;
  }, local.nextOrderSeq || 1001);

  const next: ShopDatabaseState = {
    ...local,
    customers: mergedCustomers,
    walletTransactions: mergedTx,
    orders: mergedOrders,
    nextOrderSeq: Math.max(local.nextOrderSeq || 1001, nextSeqFromOrders),
    updatedAt: Date.now(),
  };
  writeShopDb(next);
  return next;
}

/* ============================================================================
 * Public Catalog Sanitizer (Never exposes costPrice, wholesalePrice, minPrice)
 * ============================================================================ */

export function buildPublicShopCatalog(posDb: PosDatabaseBridge): {
  store: ShopStoreMeta;
  categories: string[];
  products: ShopProductDTO[];
} {
  const visible = (posDb.products || []).filter((p) => !p.hidden);
  const categories = Array.from(
    new Set(visible.map((p) => (p.category || 'عام').trim()).filter(Boolean))
  );
  const products: ShopProductDTO[] = visible.map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category,
    company: p.company,
    itemType: p.itemType,
    sku: p.sku,
    barcode: p.barcode,
    price: round2(p.price),
    stock: p.stock,
    image: p.image,
    isShortcut: p.isShortcut,
    priceTiers: p.priceTiers,
  }));

  return {
    store: {
      storeName: posDb.settings.storeName || 'الأميرة للهاتف النقال',
      storeSubtitle: posDb.settings.storeSubtitle || 'متجر الأميرة الإلكتروني',
      storePhone: posDb.settings.storePhone || '',
      storeAddress: posDb.settings.storeAddress || '',
      taxEnabled: Boolean(posDb.settings.taxEnabled),
      taxRate: Number(posDb.settings.taxRate ?? 0.15),
    },
    categories,
    products,
  };
}

/* ============================================================================
 * OTP Challenge Management & Cryptographic Session Tokens
 * ============================================================================ */

function hashPinWithSalt(pin: string, salt: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(`${salt}:${pin.trim()}`)
    .digest('hex');
}

export function canRequestOtp(phone218: string): { ok: true } | { ok: false; waitSeconds: number } {
  const shopDb = readShopDb();
  const existing = shopDb.otpChallenges[phone218];
  if (!existing) return { ok: true };
  const elapsedMs = Date.now() - existing.lastSentAt;
  const cooldownMs = 45_000;
  if (elapsedMs < cooldownMs) {
    return { ok: false, waitSeconds: Math.ceil((cooldownMs - elapsedMs) / 1000) };
  }
  return { ok: true };
}

export function saveOtpChallenge(phone218: string, pin: string, resalaPinId?: string): void {
  const shopDb = readShopDb();
  const salt = crypto.randomBytes(16).toString('hex');
  const pinHash = hashPinWithSalt(pin, salt);
  shopDb.otpChallenges[phone218] = {
    phone: phone218,
    salt,
    pinHash,
    expiresAt: Date.now() + 5 * 60 * 1000, // 5 minutes
    attempts: 0,
    lastSentAt: Date.now(),
    resalaPinId,
  };
  writeShopDb(shopDb);
}

export function verifyOtpChallenge(
  phone218: string,
  candidatePin: string
): { ok: true } | { ok: false; error: string } {
  const shopDb = readShopDb();
  const rec = shopDb.otpChallenges[phone218];
  if (!rec) {
    return { ok: false, error: 'لم يتم إرسال رمز تحقق لهذا الرقم، اطلب رمزاً جديداً' };
  }
  if (Date.now() > rec.expiresAt) {
    delete shopDb.otpChallenges[phone218];
    writeShopDb(shopDb);
    return { ok: false, error: 'انتهت صلاحية رمز التحقق، يرجى طلب رمز جديد' };
  }
  if (rec.attempts >= 5) {
    delete shopDb.otpChallenges[phone218];
    writeShopDb(shopDb);
    return { ok: false, error: 'تم استنفاد محاولات التحقق المسموحة، اطلب رمزاً جديداً' };
  }

  const candidateHash = hashPinWithSalt(candidatePin, rec.salt);
  const a = Buffer.from(candidateHash, 'utf8');
  const b = Buffer.from(rec.pinHash, 'utf8');
  const match = a.length === b.length && crypto.timingSafeEqual(a, b);

  if (!match) {
    rec.attempts += 1;
    shopDb.otpChallenges[phone218] = rec;
    writeShopDb(shopDb);
    return { ok: false, error: 'رمز التحقق غير صحيح، تأكد من الرسالة وحاول مرة أخرى' };
  }

  delete shopDb.otpChallenges[phone218];
  writeShopDb(shopDb);
  return { ok: true };
}

export function createSignedOtpChallengeToken(phone218: string, pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const payload = {
    phone: phone218,
    salt,
    pinHash: hashPinWithSalt(pin, salt),
    expiresAt: Date.now() + 5 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`otp:${encoded}`)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySignedOtpChallengeToken(
  token: string | undefined,
  phone218: string,
  candidatePin: string
): { ok: true } | { ok: false; error: string } {
  if (!token) {
    return { ok: false, error: 'لم يتم إرسال رمز تحقق لهذا الرقم، اطلب رمزاً جديداً' };
  }
  const parts = token.split('.');
  if (parts.length !== 2) {
    return { ok: false, error: 'رمز التحقق منتهي أو غير صالح، اطلب رمزاً جديداً' };
  }
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`otp:${encoded}`)
    .digest('base64url');
  const aSig = Buffer.from(sig, 'utf8');
  const bSig = Buffer.from(expectedSig, 'utf8');
  if (aSig.length !== bSig.length || !crypto.timingSafeEqual(aSig, bSig)) {
    return { ok: false, error: 'رمز التحقق منتهي أو غير صالح، اطلب رمزاً جديداً' };
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      phone?: string;
      salt?: string;
      pinHash?: string;
      expiresAt?: number;
    };
    if (!parsed.phone || parsed.phone !== phone218 || !parsed.salt || !parsed.pinHash) {
      return { ok: false, error: 'رقم الهاتف لا يطابق طلب رمز التحقق' };
    }
    if (!parsed.expiresAt || Date.now() > parsed.expiresAt) {
      return { ok: false, error: 'انتهت صلاحية رمز التحقق، يرجى طلب رمز جديد' };
    }
    const candidateHash = hashPinWithSalt(candidatePin, parsed.salt);
    const a = Buffer.from(candidateHash, 'utf8');
    const b = Buffer.from(parsed.pinHash, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { ok: false, error: 'رمز التحقق غير صحيح، تأكد من الرسالة وحاول مرة أخرى' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'تعذر التحقق من الرمز، اطلب رمزاً جديداً' };
  }
}

export function createShopSessionToken(customerId: string): string {
  const payload = {
    cid: customerId,
    exp: Date.now() + 14 * 24 * 60 * 60 * 1000, // 14 days
    nonce: crypto.randomBytes(8).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyShopSessionToken(token: string | undefined): string | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      cid?: string;
      exp?: number;
    };
    if (!parsed.cid || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
    return parsed.cid;
  } catch {
    return null;
  }
}

export function upsertShopCustomerAndLinkPos(
  phoneRaw: string,
  posDb: PosDatabaseBridge,
  options?: { fullName?: string; city?: string; isRegistration?: boolean }
): { ok: true; customer: ShopCustomerProfile; posMutated: boolean; isNew: boolean } | { ok: false; error: string } {
  const phone218 = normalizeLibyanPhone(phoneRaw);
  if (!phone218) {
    return { ok: false, error: 'رقم الهاتف الليبي غير صالح' };
  }
  const localPhone = formatLibyanLocalPhone(phone218);

  const shopDb = readShopDb();
  let existing = shopDb.customers.find((c) => c.phone === phone218);
  let isNew = false;

  if (!existing) {
    const cleanedName = (options?.fullName || '').trim();
    if (options?.isRegistration && cleanedName.length < 2) {
      return { ok: false, error: 'يرجى إدخال الاسم الكامل لإتمام التسجيل' };
    }
    isNew = true;
    existing = {
      id: `scust-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      phone: phone218,
      fullName: cleanedName || `عميل ${localPhone}`,
      city: (options?.city || '').trim() || 'طرابلس',
      walletBalance: 0,
      createdAt: Date.now(),
      lastLoginAt: Date.now(),
    };
    shopDb.customers.unshift(existing);
  } else {
    existing.lastLoginAt = Date.now();
    if (options?.fullName && options.fullName.trim().length >= 2) {
      existing.fullName = options.fullName.trim();
    }
    if (options?.city && options.city.trim()) {
      existing.city = options.city.trim();
    }
  }
  writeShopDb(shopDb);

  // Ensure customer also exists in POS Customers list so POS & Shop stay connected
  let posMutated = false;
  const posCustomer = posDb.customers.find(
    (c) => normalizeLibyanPhone(c.phone) === phone218
  );
  if (!posCustomer) {
    posDb.customers.unshift({
      id: `cust-shop-${existing.id.slice(-8)}`,
      name: existing.fullName,
      phone: localPhone,
      city: existing.city,
      balance: 0,
      totalPurchases: 0,
      createdAt: formatCurrentDate(),
    });
    posMutated = true;
  }

  return { ok: true, customer: existing, posMutated, isNew };
}

/* ============================================================================
 * Wallet Top-up & Idempotent Settlement
 * ============================================================================ */

export function createPendingTopup(
  customer: ShopCustomerProfile,
  amount: number,
  gateway: MyPayGatewayAlias,
  environment: 'sandbox' | 'production'
): WalletTopupRecord {
  const shopDb = readShopDb();
  const id = `top-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const custom = `TOPUP-${id.toUpperCase()}`;
  const rec: WalletTopupRecord = {
    id,
    custom,
    customerId: customer.id,
    phone: customer.phone,
    amount: round2(amount),
    gateway,
    environment,
    status: 'pending',
    createdAt: Date.now(),
  };
  shopDb.walletTopups.unshift(rec);
  writeShopDb(shopDb);
  return rec;
}

export function attachTopupPaymentSession(
  topupId: string,
  mypayToken: string,
  paymentUrl: string
): void {
  const shopDb = readShopDb();
  const rec = shopDb.walletTopups.find((t) => t.id === topupId);
  if (!rec) return;
  rec.mypayToken = mypayToken;
  rec.paymentUrl = paymentUrl;
  writeShopDb(shopDb);
}

export function settleWalletTopupIdempotent(
  lookup: { custom?: string; token?: string },
  outcome: 'success' | 'cancelled' | 'failed' | 'expired',
  meta?: { trxRef?: string; gateway?: string }
): { settled: boolean; newlyCredited: boolean; topup?: WalletTopupRecord; balanceAfter?: number } {
  const shopDb = readShopDb();
  const rec = shopDb.walletTopups.find(
    (t) =>
      (lookup.custom && t.custom === lookup.custom) ||
      (lookup.token && t.mypayToken === lookup.token)
  );
  if (!rec) return { settled: false, newlyCredited: false };

  if (rec.status === 'paid') {
    const cust = shopDb.customers.find((c) => c.id === rec.customerId);
    return {
      settled: true,
      newlyCredited: false,
      topup: rec,
      balanceAfter: cust?.walletBalance ?? 0,
    };
  }

  if (outcome !== 'success') {
    rec.status = outcome;
    writeShopDb(shopDb);
    return { settled: false, newlyCredited: false, topup: rec };
  }

  const cust = shopDb.customers.find((c) => c.id === rec.customerId);
  if (!cust) return { settled: false, newlyCredited: false };

  rec.status = 'paid';
  rec.paidAt = Date.now();
  rec.trxRef = meta?.trxRef || rec.mypayToken;

  cust.walletBalance = round2(cust.walletBalance + rec.amount);

  const tx: WalletTransaction = {
    id: `wtx-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    customerId: cust.id,
    type: 'topup',
    amount: rec.amount,
    balanceAfter: cust.walletBalance,
    reference: rec.custom,
    gateway: (meta?.gateway as MyPayGatewayAlias) || rec.gateway,
    note: `تعبئة المحفظة عبر ${meta?.gateway || rec.gateway}`,
    createdAt: Date.now(),
  };
  shopDb.walletTransactions.unshift(tx);
  writeShopDb(shopDb);

  return {
    settled: true,
    newlyCredited: true,
    topup: rec,
    balanceAfter: cust.walletBalance,
  };
}

/* ============================================================================
 * Order Placement & POS Inventory / Invoice / Notification Synchronization
 * ============================================================================ */

function syncConfirmedOrderIntoPos(
  order: ShopOrder,
  posDb: PosDatabaseBridge,
  options: { deductStock: boolean; createCompletedInvoice: boolean; notifTitle: string; notifMsg: string }
): void {
  if (options.deductStock && !order.stockDeducted) {
    for (const item of order.items) {
      const prod = posDb.products.find((p) => p.id === item.productId);
      if (prod && prod.itemType !== 'service') {
        prod.stock = Math.max(0, prod.stock - item.quantity);
      }
    }
    order.stockDeducted = true;
  }

  const phone218 = normalizeLibyanPhone(order.customerPhone) || order.customerPhone;
  const localPhone = formatLibyanLocalPhone(phone218);
  let posCustomer = posDb.customers.find(
    (c) => normalizeLibyanPhone(c.phone) === phone218
  );
  if (!posCustomer) {
    posCustomer = {
      id: `cust-shop-${order.customerId.slice(-8)}`,
      name: order.customerName,
      phone: localPhone,
      city: order.city,
      balance: 0,
      totalPurchases: 0,
      createdAt: formatCurrentDate(),
    };
    posDb.customers.unshift(posCustomer);
  }

  if (options.createCompletedInvoice && !order.posInvoiceId) {
    const seq = posDb.nextInvoiceSeq || 126;
    posDb.nextInvoiceSeq = seq + 1;
    const invNumber = `#${String(seq).padStart(6, '0')}`;
    const invId = `inv-shop-${order.id}`;

    const invoice: Invoice = {
      id: invId,
      number: invNumber,
      date: formatCurrentDate(),
      time: formatCurrentTime(),
      customerId: posCustomer.id,
      customerName: posCustomer.name,
      items: order.items.map((it, idx) => {
        const prod = posDb.products.find((p) => p.id === it.productId);
        return {
          id: `srow-${idx}-${it.productId}`,
          productId: it.productId,
          name: it.name,
          category: it.category,
          sku: it.sku,
          unitPrice: it.unitPrice,
          costPrice: prod?.costPrice ?? 0,
          quantity: it.quantity,
        };
      }),
      discountType: 'fixed',
      discountValue: 0,
      taxRate: posDb.settings.taxRate ?? 0.15,
      paymentMethod: order.paymentMethod === 'cod' ? 'cash' : 'bank',
      paidAmount: order.grandTotal,
      hasCustomPaid: true,
      status: 'completed',
      notes: `طلب متجر إلكتروني ${order.orderNumber} (${order.shippingAddress})`,
      createdAt: order.createdAt,
      completedAt: Date.now(),
    };

    posDb.completedInvoices.unshift(invoice);
    posCustomer.totalPurchases = round2(posCustomer.totalPurchases + order.grandTotal);
    order.posInvoiceId = invId;
  }

  posDb.notifications.unshift({
    id: `notif-shop-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    title: options.notifTitle,
    message: options.notifMsg,
    time: formatCurrentTime(),
    read: false,
    type: 'sale',
    priority: 'info',
    actionSection: 'online_orders',
    actionLabel: 'إدارة طلبات المتجر',
    createdAt: Date.now(),
  });
}

export function placeShopOrder(
  customerId: string,
  input: {
    items: { productId: string; quantity: number }[];
    paymentMethod: ShopOrderPaymentMethod;
    gateway?: MyPayGatewayAlias;
    city: string;
    shippingAddress: string;
    notes?: string;
  },
  posDb: PosDatabaseBridge
): { ok: true; order: ShopOrder; posMutated: boolean } | { ok: false; status: number; error: string } {
  const shopDb = readShopDb();
  const customer = shopDb.customers.find((c) => c.id === customerId);
  if (!customer) {
    return { ok: false, status: 401, error: 'يجب تسجيل الدخول أولاً لإتمام الطلب' };
  }

  if (!Array.isArray(input.items) || input.items.length === 0) {
    return { ok: false, status: 400, error: 'سلة المشتريات فارغة' };
  }

  const address = (input.shippingAddress || '').trim();
  const city = (input.city || customer.city || '').trim();
  if (address.length < 4 || city.length < 2) {
    return { ok: false, status: 422, error: 'يرجى تحديد المدينة وعنوان التوصيل بدقة' };
  }

  // Merge duplicate productIds and validate against live POS stock & authoritative prices
  const mergedQty = new Map<string, number>();
  for (const row of input.items) {
    const qty = Math.floor(Number(row.quantity));
    if (!row.productId || !Number.isFinite(qty) || qty <= 0) {
      return { ok: false, status: 400, error: 'كمية غير صالحة لأحد الأصناف' };
    }
    mergedQty.set(row.productId, (mergedQty.get(row.productId) ?? 0) + qty);
  }

  const orderItems: ShopOrderItem[] = [];
  let subtotal = 0;

  for (const [productId, qty] of mergedQty.entries()) {
    const prod = posDb.products.find((p) => p.id === productId && !p.hidden);
    if (!prod) {
      return { ok: false, status: 404, error: 'أحد الأصناف المختارة لم يعد متاحاً في المتجر' };
    }
    if (prod.itemType !== 'service' && prod.stock < qty) {
      return {
        ok: false,
        status: 409,
        error: `الكمية المتوفرة من "${prod.name}" هي (${prod.stock}) فقط`,
      };
    }

    const unitPrice = round2(resolveProductPriceForQty(prod, qty));
    const lineTotal = round2(unitPrice * qty);
    subtotal = round2(subtotal + lineTotal);
    orderItems.push({
      productId: prod.id,
      name: prod.name,
      category: prod.category,
      sku: prod.sku,
      quantity: qty,
      unitPrice,
      lineTotal,
      image: prod.image,
    });
  }

  const taxEnabled = Boolean(posDb.settings.taxEnabled);
  const taxRate = Number(posDb.settings.taxRate ?? 0.15);
  const taxAmount = taxEnabled ? round2(subtotal * taxRate) : 0;
  const grandTotal = round2(subtotal + taxAmount);

  if (input.paymentMethod === 'wallet' && customer.walletBalance < grandTotal) {
    return {
      ok: false,
      status: 402,
      error: `رصيد المحفظة الحالي (${customer.walletBalance.toFixed(2)} د.ل) غير كافٍ، المطلوب (${grandTotal.toFixed(2)} د.ل)`,
    };
  }

  const orderId = `sord-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
  const seq = shopDb.nextOrderSeq || 1001;
  shopDb.nextOrderSeq = seq + 1;
  const orderNumber = `SHOP-${seq}`;
  const customRef = `ORD-${orderId.toUpperCase()}`;

  const order: ShopOrder = {
    id: orderId,
    orderNumber,
    customerId: customer.id,
    customerName: customer.fullName,
    customerPhone: customer.phone,
    city,
    shippingAddress: address,
    notes: (input.notes || '').trim(),
    items: orderItems,
    subtotal,
    taxAmount,
    grandTotal,
    paymentMethod: input.paymentMethod,
    paymentStatus:
      input.paymentMethod === 'wallet'
        ? 'paid'
        : input.paymentMethod === 'mypay'
        ? 'awaiting_payment'
        : 'unpaid',
    fulfillmentStatus:
      input.paymentMethod === 'mypay' ? 'awaiting_payment' : 'pending',
    gateway: input.paymentMethod === 'mypay' ? input.gateway || 'moamalat' : undefined,
    mypayCustom: input.paymentMethod === 'mypay' ? customRef : undefined,
    stockDeducted: false,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  let posMutated = false;

  if (input.paymentMethod === 'wallet') {
    customer.walletBalance = round2(customer.walletBalance - grandTotal);
    shopDb.walletTransactions.unshift({
      id: `wtx-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      customerId: customer.id,
      type: 'order_payment',
      amount: -grandTotal,
      balanceAfter: customer.walletBalance,
      reference: orderNumber,
      gateway: 'wallet',
      note: `سداد طلب المتجر ${orderNumber}`,
      createdAt: Date.now(),
    });
    syncConfirmedOrderIntoPos(order, posDb, {
      deductStock: true,
      createCompletedInvoice: true,
      notifTitle: `طلب متجر مدفوع بالمحفظة (${orderNumber})`,
      notifMsg: `${order.customerName} (${formatLibyanLocalPhone(order.customerPhone)}) · ${order.grandTotal.toFixed(2)} د.ل — تم خصم المخزون وتقييد الفاتورة.`,
    });
    posMutated = true;
  } else if (input.paymentMethod === 'cod') {
    syncConfirmedOrderIntoPos(order, posDb, {
      deductStock: true,
      createCompletedInvoice: false,
      notifTitle: `طلب متجر جديد — دفع عند الاستلام (${orderNumber})`,
      notifMsg: `${order.customerName} (${order.city}) · ${order.grandTotal.toFixed(2)} د.ل — تم حجز الأصناف من المخزون.`,
    });
    posMutated = true;
  }

  shopDb.orders.unshift(order);
  writeShopDb(shopDb);

  return { ok: true, order, posMutated };
}

export function attachOrderMyPaySession(
  orderId: string,
  mypayToken: string
): void {
  const shopDb = readShopDb();
  const order = shopDb.orders.find((o) => o.id === orderId);
  if (!order) return;
  order.mypayToken = mypayToken;
  order.updatedAt = Date.now();
  writeShopDb(shopDb);
}

export function settleShopOrderPaymentIdempotent(
  lookup: { custom?: string; token?: string },
  outcome: 'success' | 'cancelled' | 'failed' | 'expired',
  posDb: PosDatabaseBridge
): { settled: boolean; posMutated: boolean; order?: ShopOrder } {
  const shopDb = readShopDb();
  const order = shopDb.orders.find(
    (o) =>
      (lookup.custom && o.mypayCustom === lookup.custom) ||
      (lookup.token && o.mypayToken === lookup.token)
  );
  if (!order) return { settled: false, posMutated: false };

  if (order.paymentStatus === 'paid') {
    return { settled: true, posMutated: false, order };
  }

  if (outcome !== 'success') {
    order.paymentStatus = 'unpaid';
    order.fulfillmentStatus = 'cancelled';
    order.updatedAt = Date.now();
    writeShopDb(shopDb);
    return { settled: false, posMutated: false, order };
  }

  order.paymentStatus = 'paid';
  order.fulfillmentStatus = 'pending';
  order.updatedAt = Date.now();

  syncConfirmedOrderIntoPos(order, posDb, {
    deductStock: true,
    createCompletedInvoice: true,
    notifTitle: `طلب متجر مدفوع عبر MyPay (${order.orderNumber})`,
    notifMsg: `${order.customerName} · ${order.grandTotal.toFixed(2)} د.ل — تم تأكيد السداد وخصم المخزون تلقائياً.`,
  });

  writeShopDb(shopDb);
  return { settled: true, posMutated: true, order };
}

export function updateShopOrderStatusByPos(
  orderId: string,
  nextStatus: ShopOrderFulfillmentStatus,
  posDb: PosDatabaseBridge
): { ok: true; order: ShopOrder; posMutated: boolean } | { ok: false; error: string } {
  const shopDb = readShopDb();
  const order = shopDb.orders.find((o) => o.id === orderId);
  if (!order) {
    return { ok: false, error: 'الطلب غير موجود' };
  }

  let posMutated = false;

  if (nextStatus === 'delivered' && order.paymentMethod === 'cod' && order.paymentStatus === 'unpaid') {
    order.paymentStatus = 'paid';
    syncConfirmedOrderIntoPos(order, posDb, {
      deductStock: !order.stockDeducted,
      createCompletedInvoice: true,
      notifTitle: `تحصيل طلب المتجر ${order.orderNumber}`,
      notifMsg: `تم تسليم الطلب وتحصيل ${order.grandTotal.toFixed(2)} د.ل وإصدار الفاتورة.`,
    });
    posMutated = true;
  }

  if (nextStatus === 'cancelled' && order.fulfillmentStatus !== 'cancelled') {
    if (order.stockDeducted) {
      for (const item of order.items) {
        const prod = posDb.products.find((p) => p.id === item.productId);
        if (prod && prod.itemType !== 'service') {
          prod.stock += item.quantity;
        }
      }
      order.stockDeducted = false;
      posMutated = true;
    }

    if (order.paymentStatus === 'paid' && order.paymentMethod === 'wallet') {
      const cust = shopDb.customers.find((c) => c.id === order.customerId);
      if (cust) {
        cust.walletBalance = round2(cust.walletBalance + order.grandTotal);
        order.paymentStatus = 'refunded';
        shopDb.walletTransactions.unshift({
          id: `wtx-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          customerId: cust.id,
          type: 'order_refund',
          amount: order.grandTotal,
          balanceAfter: cust.walletBalance,
          reference: order.orderNumber,
          gateway: 'wallet',
          note: `استرداد قيمة الطلب الملغى ${order.orderNumber} للمحفظة`,
          createdAt: Date.now(),
        });
      }
    }
  }

  order.fulfillmentStatus = nextStatus;
  order.updatedAt = Date.now();
  writeShopDb(shopDb);

  return { ok: true, order, posMutated };
}
