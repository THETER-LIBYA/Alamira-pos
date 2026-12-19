/* ============================================================================
 * Server-Side Storefront Persistence, OTP Auth, Wallet Ledger, Listings & POS Sync
 * - Atomic file persistence (data/shop-db.json)
 * - Separate ShopProductListing collection linked strictly via productId (unified POS stock)
 * - Cryptographically signed session tokens (HMAC-SHA256)
 * - Constant-time OTP verification with TTL & brute-force attempt caps
 * - Idempotent wallet top-ups & MyPay order settlements
 * - Direct atomic stock deduction, accounting invoice + return sync into POS DB
 * ============================================================================ */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  CashierSettings,
  Customer,
  Invoice,
  MyPayGatewayAlias,
  NotificationItem,
  Product,
  ReturnRecord,
  ShopAdminListingView,
  ShopCustomerProfile,
  ShopListingStatus,
  ShopOrder,
  ShopOrderFulfillmentStatus,
  ShopOrderItem,
  ShopOrderPaymentMethod,
  ShopProductDTO,
  ShopProductListing,
  ShopStorefrontConfig,
  ShopStoreMeta,
  WalletTransaction,
} from '../types/pos';
import {
  createDefaultStorefrontConfig,
  sanitizeStorefrontConfig,
} from '../utils/shopConfigDefaults';
import {
  calculateInvoiceTotals,
  formatCurrentDate,
  formatCurrentTime,
  resolveProductPriceForQty,
  round2,
} from '../utils/posEngine';
import { formatLibyanLocalPhone, normalizeLibyanPhone } from './resalaClient';

const ROOT_DIR = process.cwd();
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
    process.env.MYPAY_CLIENT_SECRET,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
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

export interface OtpStatelessFailureRecord {
  count: number;
  lockedUntil: number;
  updatedAt: number;
}

export interface ShopDatabaseState {
  customers: ShopCustomerProfile[];
  otpChallenges: Record<string, OtpChallengeRecord>;
  usedOtpJtis?: Record<string, number>;
  otpStatelessFailures?: Record<string, OtpStatelessFailureRecord>;
  walletTopups: WalletTopupRecord[];
  walletTransactions: WalletTransaction[];
  orders: ShopOrder[];
  listings: ShopProductListing[];
  excludedProductIds: string[];
  listingsInitialized: boolean;
  nextOrderSeq: number;
  storefrontConfig: ShopStorefrontConfig;
  updatedAt: number;
}

export interface PosDatabaseBridge {
  products: Product[];
  customers: Customer[];
  completedInvoices: Invoice[];
  returns: ReturnRecord[];
  notifications: NotificationItem[];
  settings: CashierSettings;
  nextInvoiceSeq: number;
  updatedAt: number;
}

const STARTER_LISTING_DEFAULTS: Record<string, { description: string; sortOrder: number }> = {
  'prod-1': {
    description:
      'سماعات بلوتوث لاسلكية بجودة صوت نقية وعزل ممتاز للضوضاء مع علبة شحن تدوم طوال اليوم.',
    sortOrder: 1,
  },
  'prod-2': {
    description:
      'شاحن جداري سريع بتقنية الحماية الذكية من ارتفاع الجهد، متوافق مع أغلب الهواتف الحديثة.',
    sortOrder: 2,
  },
  'prod-3': {
    description:
      'كابل شحن ونقل بيانات Type-C مقوى بضفيرة متينة ضد القطع والانثناء.',
    sortOrder: 3,
  },
  'prod-4': {
    description:
      'ساعة ذكية برو بشاشة عالية الدقة تدعم الإشعارات والاتصال ومراقبة النشاط اليومي.',
    sortOrder: 4,
  },
};

function createEmptyShopDb(): ShopDatabaseState {
  return {
    customers: [],
    otpChallenges: {},
    usedOtpJtis: {},
    otpStatelessFailures: {},
    walletTopups: [],
    walletTransactions: [],
    orders: [],
    listings: [],
    excludedProductIds: [],
    listingsInitialized: false,
    nextOrderSeq: 1001,
    storefrontConfig: createDefaultStorefrontConfig(),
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
        usedOtpJtis:
          parsed.usedOtpJtis && typeof parsed.usedOtpJtis === 'object'
            ? parsed.usedOtpJtis
            : {},
        otpStatelessFailures:
          parsed.otpStatelessFailures && typeof parsed.otpStatelessFailures === 'object'
            ? parsed.otpStatelessFailures
            : {},
        walletTopups: Array.isArray(parsed.walletTopups) ? parsed.walletTopups : [],
        walletTransactions: Array.isArray(parsed.walletTransactions)
          ? parsed.walletTransactions
          : [],
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        listings: Array.isArray(parsed.listings) ? parsed.listings : [],
        excludedProductIds: Array.isArray(parsed.excludedProductIds)
          ? Array.from(
              new Set(
                parsed.excludedProductIds.filter((id): id is string => typeof id === 'string' && id.length > 0)
              )
            )
          : [],
        listingsInitialized: Boolean(parsed.listingsInitialized),
        nextOrderSeq:
          typeof parsed.nextOrderSeq === 'number' && parsed.nextOrderSeq >= 1001
            ? parsed.nextOrderSeq
            : 1001,
        storefrontConfig: sanitizeStorefrontConfig(parsed.storefrontConfig, base.storefrontConfig),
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

export function ensureStarterListings(posDb: PosDatabaseBridge): ShopDatabaseState {
  const shopDb = readShopDb();
  if (shopDb.listingsInitialized) return shopDb;

  const excludedSet = new Set(shopDb.excludedProductIds || []);
  if (shopDb.listings.length === 0) {
    const now = Date.now();
    const starterListings: ShopProductListing[] = [];
    for (const prod of posDb.products || []) {
      const starterMeta = STARTER_LISTING_DEFAULTS[prod.id];
      if (!starterMeta || prod.hidden || excludedSet.has(prod.id)) continue;
      starterListings.push({
        id: `lst-${prod.id}`,
        productId: prod.id,
        description: starterMeta.description,
        categoryOverride: undefined,
        images: prod.image ? [prod.image] : [],
        status: 'published',
        sortOrder: starterMeta.sortOrder,
        createdAt: now,
        updatedAt: now,
      });
    }
    shopDb.listings = starterListings;
  }

  shopDb.listingsInitialized = true;
  writeShopDb(shopDb);
  return shopDb;
}

export function mergeShopDbFromRemote(remote: {
  customers?: ShopCustomerProfile[];
  walletTransactions?: WalletTransaction[];
  walletTopups?: WalletTopupRecord[];
  otpChallenges?: Record<string, OtpChallengeRecord>;
  orders?: ShopOrder[];
  listings?: ShopProductListing[];
  excludedProductIds?: string[];
  hasRemoteListings?: boolean;
  storefrontConfig?: ShopStorefrontConfig;
}): ShopDatabaseState {
  const local = readShopDb();

  const localLatestTxByCustomer = new Map<string, number>();
  for (const t of local.walletTransactions) {
    const cur = localLatestTxByCustomer.get(t.customerId) || 0;
    if (t.createdAt > cur) localLatestTxByCustomer.set(t.customerId, t.createdAt);
  }
  const remoteLatestTxByCustomer = new Map<string, number>();
  for (const t of remote.walletTransactions || []) {
    const cur = remoteLatestTxByCustomer.get(t.customerId) || 0;
    if (t.createdAt > cur) remoteLatestTxByCustomer.set(t.customerId, t.createdAt);
  }

  const custMap = new Map<string, ShopCustomerProfile>();
  for (const c of remote.customers || []) custMap.set(c.id, c);
  for (const c of local.customers) {
    const prev = custMap.get(c.id);
    if (!prev) {
      custMap.set(c.id, c);
      continue;
    }
    const localTs = Math.max(c.lastLoginAt || 0, localLatestTxByCustomer.get(c.id) || 0);
    const remoteTs = Math.max(prev.lastLoginAt || 0, remoteLatestTxByCustomer.get(c.id) || 0);
    if (localTs >= remoteTs) {
      custMap.set(c.id, c);
    }
  }

  const txMap = new Map<string, WalletTransaction>();
  for (const t of remote.walletTransactions || []) txMap.set(t.id, t);
  for (const t of local.walletTransactions) txMap.set(t.id, t);

  const topupMap = new Map<string, WalletTopupRecord>();
  for (const tp of remote.walletTopups || []) topupMap.set(tp.id, tp);
  for (const tp of local.walletTopups) {
    const existing = topupMap.get(tp.id);
    if (!existing || existing.status === 'pending') {
      topupMap.set(tp.id, tp);
    }
  }

  const orderMap = new Map<string, ShopOrder>();
  for (const o of remote.orders || []) orderMap.set(o.id, o);
  for (const o of local.orders) {
    const existing = orderMap.get(o.id);
    if (!existing || o.updatedAt >= existing.updatedAt) {
      orderMap.set(o.id, o);
    }
  }

  const mergedByProductId = new Map<string, ShopProductListing>();
  for (const l of remote.listings || []) {
    const prev = mergedByProductId.get(l.productId);
    if (!prev || l.updatedAt >= prev.updatedAt) {
      mergedByProductId.set(l.productId, l);
    }
  }
  for (const l of local.listings) {
    const existing = mergedByProductId.get(l.productId);
    if (!existing || l.updatedAt >= existing.updatedAt) {
      mergedByProductId.set(l.productId, l);
    }
  }

  const mergedListingsMap = new Map<string, ShopProductListing>();
  for (const l of mergedByProductId.values()) {
    mergedListingsMap.set(l.id, l);
  }

  const mergedOtpChallenges: Record<string, OtpChallengeRecord> = {
    ...(remote.otpChallenges || {}),
    ...local.otpChallenges,
  };

  const mergedCustomers = Array.from(custMap.values()).sort((a, b) => b.createdAt - a.createdAt);
  const mergedTx = Array.from(txMap.values()).sort((a, b) => b.createdAt - a.createdAt);
  const mergedTopups = Array.from(topupMap.values()).sort((a, b) => b.createdAt - a.createdAt);
  const mergedOrders = Array.from(orderMap.values()).sort((a, b) => b.createdAt - a.createdAt);
  const mergedListings = Array.from(mergedListingsMap.values()).sort(
    (a, b) => a.sortOrder - b.sortOrder || b.updatedAt - a.updatedAt
  );

  const nextSeqFromOrders = mergedOrders.reduce((max, o) => {
    const m = /^SHOP-(\d+)$/i.exec(o.orderNumber || '');
    const num = m ? Number(m[1]) : 0;
    return Number.isFinite(num) && num >= max ? num + 1 : max;
  }, local.nextOrderSeq || 1001);

  const activeListedProductIds = new Set(mergedListings.map((l) => l.productId));
  const mergedExcludedProductIds = Array.from(
    new Set([...(remote.excludedProductIds || []), ...(local.excludedProductIds || [])])
  ).filter((pid) => typeof pid === 'string' && pid.length > 0 && !activeListedProductIds.has(pid));

  const remoteConfig = remote.storefrontConfig
    ? sanitizeStorefrontConfig(remote.storefrontConfig)
    : undefined;
  const localConfig = sanitizeStorefrontConfig(local.storefrontConfig);
  const mergedConfig =
    remoteConfig && remoteConfig.updatedAt >= localConfig.updatedAt ? remoteConfig : localConfig;

  const next: ShopDatabaseState = {
    ...local,
    customers: mergedCustomers,
    otpChallenges: mergedOtpChallenges,
    walletTopups: mergedTopups,
    walletTransactions: mergedTx,
    orders: mergedOrders,
    listings: mergedListings,
    excludedProductIds: mergedExcludedProductIds,
    listingsInitialized:
      local.listingsInitialized ||
      Boolean(remote.hasRemoteListings) ||
      mergedListings.length > 0 ||
      mergedExcludedProductIds.length > 0,
    nextOrderSeq: Math.max(local.nextOrderSeq || 1001, nextSeqFromOrders),
    storefrontConfig: mergedConfig,
    updatedAt: Date.now(),
  };
  writeShopDb(next);
  return next;
}

/* ============================================================================
 * Curated Storefront Listings Management (Linked 1:1 to pos_products via productId)
 * ============================================================================ */

function toAdminListingView(
  listing: ShopProductListing,
  posProducts: Product[]
): ShopAdminListingView {
  const posProd = posProducts.find((p) => p.id === listing.productId);
  const effectiveCategory = (listing.categoryOverride || posProd?.category || 'عام').trim() || 'عام';
  return {
    listing,
    productExists: Boolean(posProd),
    posHidden: Boolean(posProd?.hidden),
    name: posProd?.name || 'صنف محذوف من المنظومة',
    sku: posProd?.sku || '',
    barcode: posProd?.barcode || '',
    posCategory: posProd?.category || 'عام',
    effectiveCategory,
    price: posProd ? round2(posProd.price) : 0,
    stock: posProd ? posProd.stock : 0,
    costPrice: posProd ? round2(posProd.costPrice) : 0,
    posImage: posProd?.image,
  };
}

export function getAdminShopListings(posDb: PosDatabaseBridge): ShopAdminListingView[] {
  const shopDb = ensureStarterListings(posDb);
  return shopDb.listings
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder || b.updatedAt - a.updatedAt)
    .map((listing) => toAdminListingView(listing, posDb.products || []));
}

export function publishAllMissingPosListings(posDb: PosDatabaseBridge): {
  createdCount: number;
  listings: ShopAdminListingView[];
} {
  const shopDb = ensureStarterListings(posDb);
  const byProductId = new Map(shopDb.listings.map((l) => [l.productId, l]));
  const excludedSet = new Set(shopDb.excludedProductIds || []);
  const now = Date.now();
  let maxOrder = shopDb.listings.reduce((m, l) => Math.max(m, l.sortOrder || 0), 0);
  let createdCount = 0;

  for (const prod of posDb.products || []) {
    if (prod.hidden) continue;
    if (excludedSet.has(prod.id)) continue;
    if (byProductId.has(prod.id)) continue;

    maxOrder += 1;
    const starterMeta = STARTER_LISTING_DEFAULTS[prod.id];
    const created: ShopProductListing = {
      id: `lst-${prod.id}`,
      productId: prod.id,
      description: starterMeta?.description || '',
      categoryOverride: undefined,
      images: prod.image ? [prod.image] : [],
      status: 'published',
      sortOrder: maxOrder,
      createdAt: now,
      updatedAt: now,
    };
    shopDb.listings.push(created);
    byProductId.set(prod.id, created);
    createdCount += 1;
  }

  shopDb.listingsInitialized = true;
  if (createdCount > 0) {
    writeShopDb(shopDb);
  }

  return {
    createdCount,
    listings: shopDb.listings
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder || b.updatedAt - a.updatedAt)
      .map((listing) => toAdminListingView(listing, posDb.products || [])),
  };
}

export function searchPosProductsForShop(
  posDb: PosDatabaseBridge,
  query = ''
): {
  id: string;
  name: string;
  sku: string;
  barcode: string;
  category: string;
  price: number;
  stock: number;
  image?: string;
  listingId?: string;
  listingStatus?: ShopListingStatus;
}[] {
  const shopDb = ensureStarterListings(posDb);
  const listingByProductId = new Map(shopDb.listings.map((l) => [l.productId, l]));
  const q = query.trim().toLowerCase();

  return (posDb.products || [])
    .filter((p) => !p.hidden)
    .filter((p) => {
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.extraBarcodes ?? []).some((eb) => eb.toLowerCase().includes(q)) ||
        p.id.toLowerCase().includes(q)
      );
    })
    .map((p) => {
      const existing = listingByProductId.get(p.id);
      return {
        id: p.id,
        name: p.name,
        sku: p.sku,
        barcode: p.barcode,
        category: p.category,
        price: round2(p.price),
        stock: p.stock,
        image: p.image,
        listingId: existing?.id,
        listingStatus: existing?.status,
      };
    });
}

const SAFE_RASTER_DATA_URI_RE =
  /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

function sanitizeImageList(images: unknown): string[] {
  if (!Array.isArray(images)) return [];
  const cleaned: string[] = [];
  for (const item of images) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    if (
      trimmed.startsWith('https://') ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('/') ||
      SAFE_RASTER_DATA_URI_RE.test(trimmed)
    ) {
      if (!cleaned.includes(trimmed)) {
        cleaned.push(trimmed);
      }
    }
    if (cleaned.length >= 10) break;
  }
  return cleaned;
}

export function upsertShopListing(
  posDb: PosDatabaseBridge,
  input: {
    id?: string;
    productId: string;
    description?: string;
    categoryOverride?: string;
    images?: string[];
    status?: ShopListingStatus;
    sortOrder?: number;
    featured?: boolean;
    badgeText?: string;
    compareAtPrice?: number | null;
  }
):
  | { ok: true; view: ShopAdminListingView; isNew: boolean }
  | { ok: false; status: number; error: string } {
  const posProd = (posDb.products || []).find((p) => p.id === input.productId && !p.hidden);
  if (!posProd) {
    return { ok: false, status: 404, error: 'الصنف المحدد غير موجود في منظومة نقاط البيع' };
  }

  const shopDb = ensureStarterListings(posDb);
  const now = Date.now();
  const validStatus: ShopListingStatus =
    input.status === 'published' || input.status === 'hidden' || input.status === 'draft'
      ? input.status
      : 'draft';

  const existing =
    (input.id ? shopDb.listings.find((l) => l.id === input.id) : undefined) ||
    shopDb.listings.find((l) => l.productId === input.productId);

  const images =
    input.images !== undefined
      ? sanitizeImageList(input.images)
      : existing?.images ?? (posProd.image ? [posProd.image] : []);

  const sanitizedCompareAt =
    input.compareAtPrice === null
      ? undefined
      : typeof input.compareAtPrice === 'number' &&
        Number.isFinite(input.compareAtPrice) &&
        input.compareAtPrice > 0
      ? round2(input.compareAtPrice)
      : existing?.compareAtPrice;

  const sanitizedBadgeText =
    input.badgeText !== undefined
      ? String(input.badgeText).trim().slice(0, 28) || undefined
      : existing?.badgeText;

  // Explicitly adding/saving a listing clears any prior storefront exclusion for this productId
  shopDb.excludedProductIds = (shopDb.excludedProductIds || []).filter((id) => id !== posProd.id);

  if (existing) {
    existing.description =
      input.description !== undefined ? String(input.description).trim() : existing.description;
    existing.categoryOverride =
      input.categoryOverride !== undefined
        ? String(input.categoryOverride).trim() || undefined
        : existing.categoryOverride;
    existing.images = images;
    existing.status = validStatus;
    if (typeof input.sortOrder === 'number' && Number.isFinite(input.sortOrder)) {
      existing.sortOrder = Math.trunc(input.sortOrder);
    }
    if (input.featured !== undefined) {
      existing.featured = Boolean(input.featured);
    }
    if (input.badgeText !== undefined) {
      existing.badgeText = sanitizedBadgeText;
    }
    if (input.compareAtPrice !== undefined) {
      existing.compareAtPrice = sanitizedCompareAt;
    }
    existing.updatedAt = now;
    shopDb.listingsInitialized = true;
    writeShopDb(shopDb);
    return { ok: true, view: toAdminListingView(existing, posDb.products), isNew: false };
  }

  const maxOrder = shopDb.listings.reduce((m, l) => Math.max(m, l.sortOrder || 0), 0);
  const created: ShopProductListing = {
    id: `lst-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    productId: posProd.id,
    description: String(input.description || '').trim(),
    categoryOverride: input.categoryOverride?.trim() || undefined,
    images,
    status: validStatus,
    sortOrder:
      typeof input.sortOrder === 'number' && Number.isFinite(input.sortOrder)
        ? Math.trunc(input.sortOrder)
        : maxOrder + 1,
    featured: Boolean(input.featured),
    badgeText: sanitizedBadgeText,
    compareAtPrice: sanitizedCompareAt,
    createdAt: now,
    updatedAt: now,
  };

  shopDb.listings.unshift(created);
  shopDb.listingsInitialized = true;
  writeShopDb(shopDb);
  return { ok: true, view: toAdminListingView(created, posDb.products), isNew: true };
}

export function updateShopListingById(
  posDb: PosDatabaseBridge,
  listingId: string,
  patch: {
    description?: string;
    categoryOverride?: string;
    images?: string[];
    status?: ShopListingStatus;
    sortOrder?: number;
    featured?: boolean;
    badgeText?: string;
    compareAtPrice?: number | null;
  }
): { ok: true; view: ShopAdminListingView } | { ok: false; status: number; error: string } {
  const shopDb = ensureStarterListings(posDb);
  const listing = shopDb.listings.find((l) => l.id === listingId);
  if (!listing) {
    return { ok: false, status: 404, error: 'عرض المنتج في المتجر غير موجود' };
  }

  if (patch.description !== undefined) {
    listing.description = String(patch.description).trim();
  }
  if (patch.categoryOverride !== undefined) {
    listing.categoryOverride = String(patch.categoryOverride).trim() || undefined;
  }
  if (patch.images !== undefined) {
    listing.images = sanitizeImageList(patch.images);
  }
  if (
    patch.status === 'draft' ||
    patch.status === 'published' ||
    patch.status === 'hidden'
  ) {
    listing.status = patch.status;
  }
  if (typeof patch.sortOrder === 'number' && Number.isFinite(patch.sortOrder)) {
    listing.sortOrder = Math.trunc(patch.sortOrder);
  }
  if (patch.featured !== undefined) {
    listing.featured = Boolean(patch.featured);
  }
  if (patch.badgeText !== undefined) {
    listing.badgeText = String(patch.badgeText).trim().slice(0, 28) || undefined;
  }
  if (patch.compareAtPrice !== undefined) {
    listing.compareAtPrice =
      patch.compareAtPrice !== null &&
      typeof patch.compareAtPrice === 'number' &&
      Number.isFinite(patch.compareAtPrice) &&
      patch.compareAtPrice > 0
        ? round2(patch.compareAtPrice)
        : undefined;
  }
  listing.updatedAt = Date.now();
  writeShopDb(shopDb);
  return { ok: true, view: toAdminListingView(listing, posDb.products || []) };
}

export function getStorefrontConfig(): ShopStorefrontConfig {
  const shopDb = readShopDb();
  return sanitizeStorefrontConfig(shopDb.storefrontConfig);
}

export function updateStorefrontConfig(
  patch: Partial<ShopStorefrontConfig>
): ShopStorefrontConfig {
  const shopDb = readShopDb();
  const next = sanitizeStorefrontConfig(
    { ...patch, updatedAt: Date.now() },
    shopDb.storefrontConfig
  );
  shopDb.storefrontConfig = next;
  writeShopDb(shopDb);
  return next;
}

export function bulkUpdateShopListings(
  posDb: PosDatabaseBridge,
  action: 'publish_drafts' | 'hide_out_of_stock' | 'reorder',
  orderedIds?: string[]
): { affectedCount: number; listings: ShopAdminListingView[] } {
  const shopDb = ensureStarterListings(posDb);
  const posMap = new Map((posDb.products || []).map((p) => [p.id, p]));
  const now = Date.now();
  let affectedCount = 0;

  if (action === 'publish_drafts') {
    for (const l of shopDb.listings) {
      if (l.status === 'draft') {
        l.status = 'published';
        l.updatedAt = now;
        affectedCount += 1;
      }
    }
  } else if (action === 'hide_out_of_stock') {
    for (const l of shopDb.listings) {
      const prod = posMap.get(l.productId);
      if (l.status === 'published' && (!prod || (prod.itemType !== 'service' && prod.stock <= 0))) {
        l.status = 'hidden';
        l.updatedAt = now;
        affectedCount += 1;
      }
    }
  } else if (action === 'reorder' && Array.isArray(orderedIds)) {
    const orderIdx = new Map<string, number>();
    orderedIds.forEach((id, i) => orderIdx.set(id, i + 1));
    let tail = orderedIds.length + 1;
    for (const l of shopDb.listings) {
      const targetOrder = orderIdx.get(l.id);
      if (targetOrder !== undefined) {
        if (l.sortOrder !== targetOrder) {
          l.sortOrder = targetOrder;
          l.updatedAt = now;
          affectedCount += 1;
        }
      } else {
        l.sortOrder = tail++;
      }
    }
  }

  if (affectedCount > 0) {
    writeShopDb(shopDb);
  }

  return {
    affectedCount,
    listings: shopDb.listings
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder || b.updatedAt - a.updatedAt)
      .map((listing) => toAdminListingView(listing, posDb.products || [])),
  };
}

export function deleteShopListingById(
  listingId: string
): { ok: true; deletedId: string; productId: string } | { ok: false; status: number; error: string } {
  const shopDb = readShopDb();
  const target = shopDb.listings.find((l) => l.id === listingId);
  if (!target) {
    return { ok: false, status: 404, error: 'عرض المنتج غير موجود' };
  }
  shopDb.listings = shopDb.listings.filter((l) => l.id !== listingId);
  shopDb.excludedProductIds = Array.from(
    new Set([...(shopDb.excludedProductIds || []), target.productId])
  );
  shopDb.listingsInitialized = true;
  writeShopDb(shopDb);
  return { ok: true, deletedId: listingId, productId: target.productId };
}

export function removeShopListingForDeletedProduct(productId: string): string | null {
  const shopDb = readShopDb();
  const target = shopDb.listings.find((l) => l.productId === productId);
  const hadExcluded = (shopDb.excludedProductIds || []).includes(productId);
  if (!target && !hadExcluded) return null;
  shopDb.listings = shopDb.listings.filter((l) => l.productId !== productId);
  shopDb.excludedProductIds = (shopDb.excludedProductIds || []).filter((id) => id !== productId);
  writeShopDb(shopDb);
  return target ? target.id : null;
}

/* ============================================================================
 * Public Catalog Sanitizer (Exposes ONLY published listings joined live with POS stock & prices)
 * Never exposes costPrice, wholesalePrice, minPrice
 * ============================================================================ */

export function buildPublicShopCatalog(posDb: PosDatabaseBridge): {
  store: ShopStoreMeta;
  categories: string[];
  products: ShopProductDTO[];
} {
  const shopDb = ensureStarterListings(posDb);
  const config = sanitizeStorefrontConfig(shopDb.storefrontConfig);
  const hiddenCategorySet = new Set(config.hiddenCategories.map((c) => c.trim()));
  const posMap = new Map<string, Product>();
  for (const p of posDb.products || []) {
    if (!p.hidden) posMap.set(p.id, p);
  }

  const publishedRows: ShopProductDTO[] = [];
  const orderedListings = shopDb.listings
    .filter((l) => l.status === 'published')
    .sort((a, b) => {
      if (Boolean(a.featured) !== Boolean(b.featured)) {
        return a.featured ? -1 : 1;
      }
      return a.sortOrder - b.sortOrder || b.updatedAt - a.updatedAt;
    });

  for (const listing of orderedListings) {
    const p = posMap.get(listing.productId);
    if (!p) continue;
    if (config.hideOutOfStock && p.itemType !== 'service' && p.stock <= 0) continue;
    const effectiveCategory = (listing.categoryOverride || p.category || 'عام').trim() || 'عام';
    if (hiddenCategorySet.has(effectiveCategory)) continue;
    const gallery = listing.images.length > 0 ? listing.images : p.image ? [p.image] : [];
    const unitPrice = round2(p.price);
    const compareAtPrice =
      typeof listing.compareAtPrice === 'number' && listing.compareAtPrice > unitPrice
        ? round2(listing.compareAtPrice)
        : undefined;
    publishedRows.push({
      id: p.id,
      listingId: listing.id,
      name: p.name,
      description: listing.description || undefined,
      category: effectiveCategory,
      company: p.company,
      itemType: p.itemType,
      sku: p.sku,
      barcode: p.barcode,
      price: unitPrice,
      compareAtPrice,
      stock: p.stock,
      image: gallery[0],
      images: gallery,
      isShortcut: p.isShortcut,
      featured: Boolean(listing.featured),
      badgeText: listing.badgeText || undefined,
      priceTiers: p.priceTiers,
    });
  }

  const rawCategories = Array.from(
    new Set(publishedRows.map((p) => (p.category || 'عام').trim()).filter(Boolean))
  );
  const orderIdx = new Map(config.categoryOrder.map((c, idx) => [c.trim(), idx]));
  const categories = rawCategories.sort((a, b) => {
    const ia = orderIdx.get(a);
    const ib = orderIdx.get(b);
    if (ia !== undefined && ib !== undefined) return ia - ib;
    if (ia !== undefined) return -1;
    if (ib !== undefined) return 1;
    return 0;
  });

  const rawSubtitle = (config.storeSubtitleOverride || posDb.settings.storeSubtitle || '').trim();
  const publicSubtitle =
    !rawSubtitle || /نقاط\s*(?:ال)?بيع|إدارة\s*الأعمال|POS/i.test(rawSubtitle)
      ? 'أحدث الهواتف والإكسسوارات الأصلية · جودة وثقة'
      : rawSubtitle;

  return {
    store: {
      storeName: config.storeNameOverride || posDb.settings.storeName || 'الأميرة للهاتف النقال',
      storeSubtitle: publicSubtitle,
      storePhone: config.supportPhone || posDb.settings.storePhone || '',
      storeAddress: posDb.settings.storeAddress || '',
      taxEnabled: Boolean(posDb.settings.taxEnabled),
      taxRate: Number(posDb.settings.taxRate ?? 0.15),
      storefrontConfig: config,
    },
    categories,
    products: publishedRows,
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

export function saveOtpChallenge(phone218: string, pin: string, resalaPinId?: string): OtpChallengeRecord {
  const shopDb = readShopDb();
  const salt = crypto.randomBytes(16).toString('hex');
  const pinHash = hashPinWithSalt(pin, salt);
  const record: OtpChallengeRecord = {
    phone: phone218,
    salt,
    pinHash,
    expiresAt: Date.now() + 5 * 60 * 1000, // 5 minutes
    attempts: 0,
    lastSentAt: Date.now(),
    resalaPinId,
  };
  shopDb.otpChallenges[phone218] = record;
  writeShopDb(shopDb);
  return record;
}

export type OtpVerifyFailureReason = 'not_found' | 'expired' | 'max_attempts' | 'wrong_code';

export function verifyOtpChallenge(
  phone218: string,
  candidatePin: string
): { ok: true } | { ok: false; reason: OtpVerifyFailureReason; error: string } {
  const shopDb = readShopDb();
  const rec = shopDb.otpChallenges[phone218];
  if (!rec) {
    return {
      ok: false,
      reason: 'not_found',
      error: 'لم يتم إرسال رمز تحقق لهذا الرقم، اطلب رمزاً جديداً',
    };
  }
  if (Date.now() > rec.expiresAt) {
    delete shopDb.otpChallenges[phone218];
    writeShopDb(shopDb);
    return {
      ok: false,
      reason: 'expired',
      error: 'انتهت صلاحية رمز التحقق، يرجى طلب رمز جديد',
    };
  }
  if (rec.attempts >= 5) {
    delete shopDb.otpChallenges[phone218];
    writeShopDb(shopDb);
    return {
      ok: false,
      reason: 'max_attempts',
      error: 'تم استنفاد محاولات التحقق المسموحة، اطلب رمزاً جديداً',
    };
  }

  const candidateHash = hashPinWithSalt(candidatePin, rec.salt);
  const a = Buffer.from(candidateHash, 'utf8');
  const b = Buffer.from(rec.pinHash, 'utf8');
  const match = a.length === b.length && crypto.timingSafeEqual(a, b);

  if (!match) {
    rec.attempts += 1;
    shopDb.otpChallenges[phone218] = rec;
    writeShopDb(shopDb);
    return {
      ok: false,
      reason: 'wrong_code',
      error: 'رمز التحقق غير صحيح، تأكد من الرسالة وحاول مرة أخرى',
    };
  }

  delete shopDb.otpChallenges[phone218];
  if (shopDb.otpStatelessFailures?.[phone218]) {
    delete shopDb.otpStatelessFailures[phone218];
  }
  writeShopDb(shopDb);
  return { ok: true };
}

export function createSignedOtpChallengeToken(phone218: string, pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const payload = {
    jti: crypto.randomBytes(12).toString('hex'),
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
      jti?: string;
      phone?: string;
      salt?: string;
      pinHash?: string;
      expiresAt?: number;
    };
    if (!parsed.phone || parsed.phone !== phone218 || !parsed.salt || !parsed.pinHash) {
      return { ok: false, error: 'رقم الهاتف لا يطابق طلب رمز التحقق' };
    }
    const now = Date.now();
    if (!parsed.expiresAt || now > parsed.expiresAt) {
      return { ok: false, error: 'انتهت صلاحية رمز التحقق، يرجى طلب رمز جديد' };
    }

    const shopDb = readShopDb();
    const usedJtis = shopDb.usedOtpJtis || {};
    const failures = shopDb.otpStatelessFailures || {};

    // Prune expired JTIs and stale failure records
    for (const [k, exp] of Object.entries(usedJtis)) {
      if (typeof exp !== 'number' || exp < now) {
        delete usedJtis[k];
      }
    }
    for (const [k, rec] of Object.entries(failures)) {
      if (!rec || (now - rec.updatedAt > 10 * 60 * 1000 && now > rec.lockedUntil)) {
        delete failures[k];
      }
    }

    if (parsed.jti && usedJtis[parsed.jti]) {
      return { ok: false, error: 'تم استخدام رمز التحقق مسبقاً، يرجى طلب رمز جديد' };
    }

    const failRec = failures[phone218];
    if (failRec && now < failRec.lockedUntil) {
      return { ok: false, error: 'تم استنفاد محاولات التحقق المسموحة، اطلب رمزاً جديداً' };
    }

    const candidateHash = hashPinWithSalt(candidatePin, parsed.salt);
    const a = Buffer.from(candidateHash, 'utf8');
    const b = Buffer.from(parsed.pinHash, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      const prevCount =
        failRec && now - failRec.updatedAt <= 5 * 60 * 1000 ? failRec.count : 0;
      const nextCount = prevCount + 1;
      failures[phone218] = {
        count: nextCount,
        lockedUntil: nextCount >= 5 ? now + 5 * 60 * 1000 : 0,
        updatedAt: now,
      };
      shopDb.usedOtpJtis = usedJtis;
      shopDb.otpStatelessFailures = failures;
      writeShopDb(shopDb);
      if (nextCount >= 5) {
        return { ok: false, error: 'تم استنفاد محاولات التحقق المسموحة، اطلب رمزاً جديداً' };
      }
      return { ok: false, error: 'رمز التحقق غير صحيح، تأكد من الرسالة وحاول مرة أخرى' };
    }

    if (parsed.jti) {
      usedJtis[parsed.jti] = parsed.expiresAt;
    }
    delete failures[phone218];
    shopDb.usedOtpJtis = usedJtis;
    shopDb.otpStatelessFailures = failures;
    writeShopDb(shopDb);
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

export function createPosSessionToken(userId: string): string {
  const payload = {
    uid: userId,
    scope: 'pos',
    exp: Date.now() + 24 * 60 * 60 * 1000, // 24 hours
    nonce: crypto.randomBytes(8).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`pos:${encoded}`)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyPosSessionToken(token: string | undefined): string | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`pos:${encoded}`)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      uid?: string;
      scope?: string;
      exp?: number;
    };
    if (
      parsed.scope !== 'pos' ||
      !parsed.uid ||
      typeof parsed.exp !== 'number' ||
      Date.now() > parsed.exp
    ) {
      return null;
    }
    return parsed.uid;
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

export function findWalletTopupRecord(lookup: { custom?: string; token?: string }): WalletTopupRecord | undefined {
  const shopDb = readShopDb();
  return shopDb.walletTopups.find(
    (t) =>
      (lookup.custom && t.custom === lookup.custom) ||
      (lookup.token && t.mypayToken === lookup.token)
  );
}

export function settleWalletTopupIdempotent(
  lookup: { custom?: string; token?: string },
  outcome: 'success' | 'cancelled' | 'failed' | 'expired',
  meta?: { trxRef?: string; gateway?: string; verifiedAmount?: number }
): { settled: boolean; newlyCredited: boolean; topup?: WalletTopupRecord; balanceAfter?: number; error?: string } {
  const shopDb = readShopDb();
  const rec = shopDb.walletTopups.find(
    (t) =>
      (lookup.custom && t.custom === lookup.custom) ||
      (lookup.token && t.mypayToken === lookup.token)
  );
  if (!rec) return { settled: false, newlyCredited: false, error: 'عملية الشحن غير موجودة' };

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

  if (
    typeof meta?.verifiedAmount === 'number' &&
    Number.isFinite(meta.verifiedAmount) &&
    Math.abs(round2(meta.verifiedAmount) - round2(rec.amount)) > 0.05
  ) {
    return {
      settled: false,
      newlyCredited: false,
      topup: rec,
      error: 'قيمة الدفع المستلمة لا تطابق قيمة الشحن المطلوبة',
    };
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
 * Order Placement & POS Inventory / Invoice / Returns / Notification Synchronization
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
      taxRate: posDb.settings.taxEnabled ? posDb.settings.taxRate ?? 0.15 : 0,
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
  const shopDb = ensureStarterListings(posDb);
  const config = sanitizeStorefrontConfig(shopDb.storefrontConfig);
  if (!config.isStoreOpen) {
    return {
      ok: false,
      status: 403,
      error: config.maintenanceMessage || 'المتجر مغلق مؤقتاً لاستقبال الطلبات الجديدة',
    };
  }
  if (!config.enabledPaymentMethods.includes(input.paymentMethod)) {
    return {
      ok: false,
      status: 422,
      error: 'طريقة الدفع المختارة غير مفعلة حالياً في إعدادات المتجر',
    };
  }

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

  // Merge duplicate productIds and validate against published listings + live POS stock & prices
  const mergedQty = new Map<string, number>();
  for (const row of input.items) {
    const qty = Math.floor(Number(row.quantity));
    if (!row.productId || !Number.isFinite(qty) || qty <= 0) {
      return { ok: false, status: 400, error: 'كمية غير صالحة لأحد الأصناف' };
    }
    mergedQty.set(row.productId, (mergedQty.get(row.productId) ?? 0) + qty);
  }

  const publishedProductIds = new Set(
    shopDb.listings.filter((l) => l.status === 'published').map((l) => l.productId)
  );
  const listingByProductId = new Map(shopDb.listings.map((l) => [l.productId, l]));

  const orderItems: ShopOrderItem[] = [];
  let subtotal = 0;

  for (const [productId, qty] of mergedQty.entries()) {
    const prod = posDb.products.find((p) => p.id === productId && !p.hidden);
    if (!prod || !publishedProductIds.has(productId)) {
      return { ok: false, status: 404, error: 'أحد الأصناف المختارة غير منشور أو لم يعد متاحاً في المتجر' };
    }
    if (prod.itemType !== 'service' && prod.stock < qty) {
      return {
        ok: false,
        status: 409,
        error: `الكمية المتوفرة من "${prod.name}" هي (${prod.stock}) فقط`,
      };
    }

    const listing = listingByProductId.get(productId);
    const effectiveCategory = (listing?.categoryOverride || prod.category || 'عام').trim() || 'عام';
    const primaryImage = listing?.images?.[0] || prod.image;
    const unitPrice = round2(resolveProductPriceForQty(prod, qty));
    const lineTotal = round2(unitPrice * qty);
    subtotal = round2(subtotal + lineTotal);
    orderItems.push({
      productId: prod.id,
      name: prod.name,
      category: effectiveCategory,
      sku: prod.sku,
      quantity: qty,
      unitPrice,
      lineTotal,
      image: primaryImage,
    });
  }

  const taxEnabled = Boolean(posDb.settings.taxEnabled);
  const taxRate = Number(posDb.settings.taxRate ?? 0.15);
  const taxAmount = taxEnabled ? round2(subtotal * taxRate) : 0;
  const deliveryFee =
    config.deliveryFee > 0 &&
    (config.freeShippingThreshold <= 0 || subtotal < config.freeShippingThreshold)
      ? round2(config.deliveryFee)
      : 0;
  const grandTotal = round2(subtotal + taxAmount + deliveryFee);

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
    deliveryFee,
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
      notifMsg: `${order.customerName} (${order.city}) · ${order.grandTotal.toFixed(2)} د.ل — تم حجز الأصناف من المخزون (غير محصل بعد).`,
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

export function findShopOrderByLookup(lookup: { custom?: string; token?: string }): ShopOrder | undefined {
  const shopDb = readShopDb();
  return shopDb.orders.find(
    (o) =>
      (lookup.custom && o.mypayCustom === lookup.custom) ||
      (lookup.token && o.mypayToken === lookup.token)
  );
}

export function settleShopOrderPaymentIdempotent(
  lookup: { custom?: string; token?: string },
  outcome: 'success' | 'cancelled' | 'failed' | 'expired',
  posDb: PosDatabaseBridge,
  meta?: { verifiedAmount?: number }
): { settled: boolean; posMutated: boolean; order?: ShopOrder; error?: string } {
  const shopDb = readShopDb();
  const order = shopDb.orders.find(
    (o) =>
      (lookup.custom && o.mypayCustom === lookup.custom) ||
      (lookup.token && o.mypayToken === lookup.token)
  );
  if (!order) return { settled: false, posMutated: false, error: 'الطلب غير موجود' };

  if (order.paymentStatus === 'paid' || order.paymentStatus === 'refunded') {
    return { settled: order.paymentStatus === 'paid', posMutated: false, order };
  }

  if (outcome !== 'success') {
    order.paymentStatus = 'unpaid';
    order.fulfillmentStatus = 'cancelled';
    order.updatedAt = Date.now();
    writeShopDb(shopDb);
    return { settled: false, posMutated: false, order };
  }

  if (
    typeof meta?.verifiedAmount === 'number' &&
    Number.isFinite(meta.verifiedAmount) &&
    Math.abs(round2(meta.verifiedAmount) - round2(order.grandTotal)) > 0.05
  ) {
    return {
      settled: false,
      posMutated: false,
      order,
      error: 'قيمة الدفع المستلمة لا تطابق إجمالي الطلب',
    };
  }

  // Re-verify live POS stock atomically at settlement time so concurrent buyers never cause negative stock
  if (!order.stockDeducted) {
    for (const item of order.items) {
      const prod = posDb.products.find((p) => p.id === item.productId && !p.hidden);
      if (!prod || (prod.itemType !== 'service' && prod.stock < item.quantity)) {
        const cust = shopDb.customers.find((c) => c.id === order.customerId);
        if (cust) {
          cust.walletBalance = round2(cust.walletBalance + order.grandTotal);
          shopDb.walletTransactions.unshift({
            id: `wtx-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
            customerId: cust.id,
            type: 'order_refund',
            amount: order.grandTotal,
            balanceAfter: cust.walletBalance,
            reference: order.orderNumber,
            gateway: order.gateway || 'wallet',
            note: `استرداد تلقائي لطلب ${order.orderNumber} بسبب نفاد الكمية قبل تأكيد الدفع`,
            createdAt: Date.now(),
          });
        }
        order.paymentStatus = 'refunded';
        order.fulfillmentStatus = 'cancelled';
        order.updatedAt = Date.now();
        writeShopDb(shopDb);
        return {
          settled: false,
          posMutated: false,
          order,
          error: `نفدت الكمية المتاحة من "${item.name}" قبل إتمام الدفع، وتم إيداع المبلغ في محفظتك`,
        };
      }
    }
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

export function refundOrderOnStockFailure(
  orderId: string,
  reason: string
): ShopOrder | null {
  const shopDb = readShopDb();
  const order = shopDb.orders.find((o) => o.id === orderId);
  if (!order) return null;

  order.stockDeducted = false;
  order.fulfillmentStatus = 'cancelled';
  order.updatedAt = Date.now();
  order.notes = order.notes ? `${order.notes} | ${reason}` : reason;

  if (
    order.paymentStatus === 'paid' &&
    (order.paymentMethod === 'wallet' || order.paymentMethod === 'mypay')
  ) {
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
        note: `استرداد تلقائي للطلب ${order.orderNumber} بسبب نفاد المخزون`,
        createdAt: Date.now(),
      });
    }
  } else if (order.paymentStatus === 'awaiting_payment') {
    order.paymentStatus = 'unpaid';
  }

  writeShopDb(shopDb);
  return order;
}

export function updateShopOrderStatusByPos(
  orderId: string,
  nextStatus: ShopOrderFulfillmentStatus,
  posDb: PosDatabaseBridge
):
  | { ok: true; order: ShopOrder; posMutated: boolean; stockJustDeducted: boolean }
  | { ok: false; status: number; error: string } {
  const shopDb = readShopDb();
  const order = shopDb.orders.find((o) => o.id === orderId);
  if (!order) {
    return { ok: false, status: 404, error: 'الطلب غير موجود' };
  }

  if (order.fulfillmentStatus === 'cancelled') {
    return { ok: false, status: 409, error: 'لا يمكن تعديل حالة طلب ملغي مسبقاً' };
  }

  if (order.fulfillmentStatus === 'awaiting_payment' && nextStatus !== 'cancelled' && nextStatus !== 'awaiting_payment') {
    return { ok: false, status: 409, error: 'لا يمكن تجهيز أو شحن طلب لم يتم تأكيد دفعه بعد' };
  }

  if (
    order.fulfillmentStatus === 'delivered' &&
    nextStatus !== 'delivered' &&
    nextStatus !== 'cancelled'
  ) {
    return { ok: false, status: 409, error: 'لا يمكن إرجاع حالة طلب تم تسليمه مسبقاً' };
  }

  let posMutated = false;
  let stockJustDeducted = false;

  if (nextStatus === 'delivered' && order.paymentMethod === 'cod' && order.paymentStatus === 'unpaid') {
    const needsStockDeduct = !order.stockDeducted;
    order.paymentStatus = 'paid';
    syncConfirmedOrderIntoPos(order, posDb, {
      deductStock: needsStockDeduct,
      createCompletedInvoice: true,
      notifTitle: `تحصيل طلب المتجر ${order.orderNumber}`,
      notifMsg: `تم تسليم الطلب وتحصيل ${order.grandTotal.toFixed(2)} د.ل وإصدار الفاتورة.`,
    });
    if (needsStockDeduct && order.stockDeducted) {
      stockJustDeducted = true;
    }
    posMutated = true;
  }

  if (nextStatus === 'cancelled') {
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

    // Reverse POS accounting invoice & customer totalPurchases if an invoice had been issued
    if (order.posInvoiceId) {
      const inv = posDb.completedInvoices.find((i) => i.id === order.posInvoiceId);
      if (inv && inv.status !== 'returned') {
        const invTotals = calculateInvoiceTotals(inv, posDb.settings.taxEnabled);
        inv.status = 'returned';
        posDb.returns = posDb.returns || [];
        posDb.returns.unshift({
          id: `ret-shop-${order.id}`,
          invoiceId: inv.id,
          invoiceNumber: inv.number,
          customerId: inv.customerId,
          date: formatCurrentDate(),
          time: formatCurrentTime(),
          items: inv.items.map((it) => ({
            productId: it.productId,
            name: it.name,
            quantity: it.quantity,
            unitPrice: it.unitPrice,
            costPrice: it.costPrice,
          })),
          refundTotal: invTotals.grandTotal,
          taxRefunded: invTotals.taxAmount,
          cashRefunded: order.paymentMethod === 'cod' ? invTotals.grandTotal : 0,
          creditReduced: 0,
          reason: `إلغاء ومرتجع طلب المتجر ${order.orderNumber}`,
        });

        if (inv.customerId) {
          const posCust = posDb.customers.find((c) => c.id === inv.customerId);
          if (posCust) {
            posCust.totalPurchases = Math.max(
              0,
              round2(posCust.totalPurchases - invTotals.grandTotal)
            );
          }
        }
        posMutated = true;
      }
    }

    if (order.paymentStatus === 'paid' && (order.paymentMethod === 'wallet' || order.paymentMethod === 'mypay')) {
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

    posDb.notifications.unshift({
      id: `notif-shop-cancel-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      title: `إلغاء طلب المتجر ${order.orderNumber}`,
      message: `تم إرجاع الكميات إلى المخزون وعكس أثر الطلب محاسبياً.`,
      time: formatCurrentTime(),
      read: false,
      type: 'sale',
      priority: 'warning',
      actionSection: 'online_orders',
      actionLabel: 'طلبات المتجر',
      createdAt: Date.now(),
    });
    posMutated = true;
  }

  order.fulfillmentStatus = nextStatus;
  order.updatedAt = Date.now();
  writeShopDb(shopDb);

  return { ok: true, order, posMutated, stockJustDeducted };
}
