import crypto from 'crypto';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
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
} from '../data/seedData';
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
  ShopListingStatus,
  ShopOrder,
  ShopOrderFulfillmentStatus,
  ShopOrderPaymentMethod,
  ShopProductListing,
  ShopStorefrontConfig,
  StoreUser,
  Supplier,
  WalletTransaction,
} from '../types/pos';
import { sanitizeStorefrontConfig } from '../utils/shopConfigDefaults';
import {
  calculateFinancialSummary,
  normalizeUserPermissions,
  syncSettingsWithActiveUser,
} from '../utils/posEngine';
import {
  getServerSupabaseClient,
  getStoreId,
  isSupabaseConfigured,
} from '../utils/supabaseClient';
import { hydrateFromSupabase, syncStateDiffToSupabase } from '../utils/supabaseSync';
import {
  getResalaSentView,
  isResalaConfigured,
  mapResalaErrorToArabic,
  normalizeLibyanPhone,
  sendResalaPin,
  sendResalaTemplate,
} from './resalaClient';
import {
  createMyPayPayment,
  getMyPayConfig,
  getMyPayPaymentStatus,
  isMyPayConfigured,
  MYPAY_GATEWAY_LABELS,
  MyPayWebhookPayload,
  verifyMyPayWebhookSignature,
} from './mypayClient';
import {
  attachOrderMyPaySession,
  attachTopupPaymentSession,
  buildPublicShopCatalog,
  bulkUpdateShopListings,
  canRequestOtp,
  createPendingTopup,
  createPosSessionToken,
  createShopSessionToken,
  createSignedOtpChallengeToken,
  deleteShopListingById,
  ensureStarterListings,
  findShopOrderByLookup,
  findWalletTopupRecord,
  getAdminShopListings,
  getStorefrontConfig,
  mergeShopDbFromRemote,
  OtpChallengeRecord,
  placeShopOrder,
  publishAllMissingPosListings,
  readShopDb,
  refundOrderOnStockFailure,
  removeShopListingForDeletedProduct,
  saveOtpChallenge,
  searchPosProductsForShop,
  settleShopOrderPaymentIdempotent,
  settleWalletTopupIdempotent,
  updateShopListingById,
  updateShopOrderStatusByPos,
  updateStorefrontConfig,
  upsertShopCustomerAndLinkPos,
  upsertShopListing,
  verifyOtpChallenge,
  verifyPosSessionToken,
  verifyShopSessionToken,
  verifySignedOtpChallengeToken,
  WalletTopupRecord,
  writeShopDb,
} from './shopStore';
import { analyzeProductBoxWithGemini } from './smartProductAnalyzer';
import { getShopBasePath, normalizeHostname } from '../utils/domainRouting';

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
  : path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'pos-db.json');
const MEDIA_DIR = path.join(DATA_DIR, 'shop-media');

/* ============================================================================
 * Async Mutex to serialize all concurrent stock / wallet / order mutations
 * ============================================================================ */
let storeLockChain: Promise<void> = Promise.resolve();

function withStoreMutationLock<T>(fn: () => Promise<T> | T): Promise<T> {
  const next = storeLockChain.then(() => fn());
  storeLockChain = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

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
          returns: Array.isArray(parsed.returns) ? parsed.returns : [],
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
  if (!force && local.customers.length > 0 && now - lastShopSupabasePullAt < 3_000) {
    return local;
  }
  try {
    const client = getServerSupabaseClient();
    if (!client) return local;
    const storeId = getStoreId();

    const [custRes, txRes, ordRes, listRes, topupRes, otpRes, shopMetaRes] = await Promise.all([
      client.from('shop_customers').select('*').eq('store_id', storeId),
      client
        .from('shop_wallet_transactions')
        .select('*')
        .eq('store_id', storeId)
        .order('created_at', { ascending: false })
        .limit(300),
      client
        .from('shop_orders')
        .select('*')
        .eq('store_id', storeId)
        .order('created_at', { ascending: false })
        .limit(300),
      client
        .from('shop_listings')
        .select('*')
        .eq('store_id', storeId)
        .order('sort_order', { ascending: true }),
      client
        .from('shop_wallet_topups')
        .select('*')
        .eq('store_id', storeId)
        .order('created_at', { ascending: false })
        .limit(200),
      client.from('shop_otp_challenges').select('*').eq('store_id', storeId),
      client
        .from('pos_sync_meta')
        .select('*')
        .eq('store_id', `${storeId}::shop_state`)
        .maybeSingle(),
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
          deliveryFee:
            typeof r.delivery_fee === 'number' || r.delivery_fee != null
              ? Number(r.delivery_fee || 0)
              : 0,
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

    const shopListingsTableOk = !listRes.error && Array.isArray(listRes.data);
    const tableListings: ShopProductListing[] = shopListingsTableOk
      ? (listRes.data as Record<string, unknown>[]).map((r) => ({
          id: String(r.id),
          productId: String(r.product_id),
          description: String(r.description || ''),
          categoryOverride: r.category_override ? String(r.category_override) : undefined,
          images: Array.isArray(r.images) ? (r.images as string[]) : [],
          status: (String(r.status || 'draft') as ShopListingStatus) || 'draft',
          sortOrder: Number(r.sort_order || 0),
          featured: Boolean(r.featured),
          badgeText: r.badge_text ? String(r.badge_text) : undefined,
          compareAtPrice: (() => {
            const num =
              typeof r.compare_at_price === 'number'
                ? r.compare_at_price
                : Number(r.compare_at_price);
            return Number.isFinite(num) && num > 0 ? num : undefined;
          })(),
          createdAt: Number(r.created_at || Date.now()),
          updatedAt: Number(r.updated_at || Date.now()),
        }))
      : [];

    const backupPayload = (shopMetaRes?.data?.active_invoice ?? null) as {
      listings?: unknown[];
      excludedProductIds?: unknown[];
      listingsUpdatedAt?: number;
      explicitEmpty?: boolean;
      storefrontConfig?: Partial<ShopStorefrontConfig>;
    } | null;
    const remoteStorefrontConfig = backupPayload?.storefrontConfig
      ? sanitizeStorefrontConfig(backupPayload.storefrontConfig)
      : undefined;
    const backupExcludedProductIds: string[] = Array.isArray(backupPayload?.excludedProductIds)
      ? Array.from(
          new Set(
            backupPayload!.excludedProductIds.filter(
              (id): id is string => typeof id === 'string' && id.length > 0
            )
          )
        )
      : [];
    const hasBackupListings = Boolean(
      !shopMetaRes?.error &&
        backupPayload &&
        Array.isArray(backupPayload.listings) &&
        typeof backupPayload.listingsUpdatedAt === 'number'
    );
    const backupListings: ShopProductListing[] = hasBackupListings
      ? (backupPayload!.listings as Record<string, unknown>[])
          .map((r) => ({
            id: String(r.id || ''),
            productId: String(r.productId ?? r.product_id ?? ''),
            description: String(r.description || ''),
            categoryOverride: r.categoryOverride
              ? String(r.categoryOverride)
              : r.category_override
              ? String(r.category_override)
              : undefined,
            images: Array.isArray(r.images) ? (r.images as string[]) : [],
            status: (String(r.status || 'draft') as ShopListingStatus) || 'draft',
            sortOrder: Number(r.sortOrder ?? r.sort_order ?? 0),
            featured: Boolean(r.featured),
            badgeText: r.badgeText ? String(r.badgeText) : undefined,
            compareAtPrice:
              typeof r.compareAtPrice === 'number' &&
              Number.isFinite(r.compareAtPrice) &&
              r.compareAtPrice > 0
                ? r.compareAtPrice
                : undefined,
            createdAt: Number(r.createdAt ?? r.created_at ?? Date.now()),
            updatedAt: Number(r.updatedAt ?? r.updated_at ?? Date.now()),
          }))
          .filter((l) => Boolean(l.id && l.productId))
      : [];
    const backupUpdatedAt = hasBackupListings ? Number(backupPayload!.listingsUpdatedAt || 0) : 0;
    const backupExplicitEmpty = Boolean(backupPayload?.explicitEmpty);
    const tableMaxUpdatedAt = tableListings.reduce((m, l) => Math.max(m, l.updatedAt || 0), 0);

    let listings: ShopProductListing[] = tableListings;
    let hasRemoteListings = shopListingsTableOk;
    if (hasBackupListings) {
      if (!shopListingsTableOk) {
        listings = backupListings;
        hasRemoteListings = true;
      } else if (tableListings.length === 0 && backupListings.length > 0) {
        listings = backupListings;
        hasRemoteListings = true;
      } else if (backupListings.length > 0 && backupUpdatedAt > tableMaxUpdatedAt) {
        listings = backupListings;
        hasRemoteListings = true;
      } else if (
        backupListings.length === 0 &&
        backupExplicitEmpty &&
        backupUpdatedAt > tableMaxUpdatedAt
      ) {
        listings = [];
        hasRemoteListings = true;
      }
    }

    const walletTopups: WalletTopupRecord[] = Array.isArray(topupRes.data)
      ? (topupRes.data as Record<string, unknown>[]).map((r) => ({
          id: String(r.id),
          custom: String(r.custom),
          customerId: String(r.customer_id),
          phone: String(r.phone),
          amount: Number(r.amount || 0),
          gateway: String(r.gateway || 'moamalat') as MyPayGatewayAlias,
          mypayToken: r.mypay_token ? String(r.mypay_token) : undefined,
          paymentUrl: r.payment_url ? String(r.payment_url) : undefined,
          environment: r.environment === 'production' ? 'production' : 'sandbox',
          status: (String(r.status || 'pending') as WalletTopupRecord['status']) || 'pending',
          trxRef: r.trx_ref ? String(r.trx_ref) : undefined,
          createdAt: Number(r.created_at || Date.now()),
          paidAt: r.paid_at ? Number(r.paid_at) : undefined,
        }))
      : [];

    const otpChallenges: Record<string, OtpChallengeRecord> = {};
    if (Array.isArray(otpRes.data)) {
      for (const r of otpRes.data as Record<string, unknown>[]) {
        const phone = String(r.phone || '');
        if (!phone) continue;
        otpChallenges[phone] = {
          phone,
          salt: String(r.salt || ''),
          pinHash: String(r.pin_hash || ''),
          expiresAt: Number(r.expires_at || 0),
          attempts: Number(r.attempts || 0),
          lastSentAt: Number(r.last_sent_at || 0),
          resalaPinId: r.resala_pin_id ? String(r.resala_pin_id) : undefined,
        };
      }
    }

    lastShopSupabasePullAt = now;
    if (
      customers.length > 0 ||
      walletTransactions.length > 0 ||
      orders.length > 0 ||
      listings.length > 0 ||
      backupExcludedProductIds.length > 0 ||
      hasRemoteListings ||
      Boolean(remoteStorefrontConfig) ||
      walletTopups.length > 0 ||
      Object.keys(otpChallenges).length > 0
    ) {
      return mergeShopDbFromRemote({
        customers,
        walletTransactions,
        walletTopups,
        otpChallenges,
        orders,
        listings,
        excludedProductIds: backupExcludedProductIds,
        hasRemoteListings,
        storefrontConfig: remoteStorefrontConfig,
      });
    }
  } catch {
    // Optional shop tables may not exist in Supabase yet; fallback to local
  }
  return local;
}

interface MirrorSyncStatus {
  cloudSynced: boolean;
  listingsSynced: boolean;
  warning?: string;
}

async function flushPosOnlyToSupabase(
  prevDb: PosDatabaseState,
  nextDb: PosDatabaseState
): Promise<void> {
  if (!isSupabaseConfigured || prevDb === nextDb) return;
  try {
    await syncStateDiffToSupabase(prevDb, nextDb);
  } catch (err) {
    console.warn('Supabase POS mirror skipped:', err instanceof Error ? err.message : err);
  }
}

async function mirrorPosAndShopToSupabase(
  prevDb: PosDatabaseState,
  nextDb: PosDatabaseState,
  options?: { syncPos?: boolean; allowEmptyListings?: boolean }
): Promise<MirrorSyncStatus> {
  if (!isSupabaseConfigured) {
    return { cloudSynced: false, listingsSynced: false, warning: 'Supabase not configured' };
  }
  if (options?.syncPos !== false && prevDb !== nextDb) {
    try {
      await syncStateDiffToSupabase(prevDb, nextDb);
    } catch (err) {
      console.warn('Supabase POS mirror skipped:', err instanceof Error ? err.message : err);
    }
  }

  const warnings: string[] = [];
  let backupSynced = false;
  let tableSynced = false;

  try {
    const client = getServerSupabaseClient();
    if (!client) {
      return { cloudSynced: false, listingsSynced: false, warning: 'Supabase client unavailable' };
    }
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
        shopDb.walletTransactions.slice(0, 150).map((t) => ({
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

    if (shopDb.walletTopups.length > 0) {
      await client.from('shop_wallet_topups').upsert(
        shopDb.walletTopups.slice(0, 150).map((tp) => ({
          store_id: storeId,
          id: tp.id,
          custom: tp.custom,
          customer_id: tp.customerId,
          phone: tp.phone,
          amount: tp.amount,
          gateway: tp.gateway,
          mypay_token: tp.mypayToken ?? null,
          payment_url: tp.paymentUrl ?? null,
          environment: tp.environment,
          status: tp.status,
          trx_ref: tp.trxRef ?? null,
          created_at: tp.createdAt,
          paid_at: tp.paidAt ?? null,
        })),
        { onConflict: 'store_id,id' }
      );
    }

    if (shopDb.orders.length > 0) {
      const orderRows = shopDb.orders.slice(0, 150).map((o) => ({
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
        delivery_fee: o.deliveryFee ?? 0,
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
      }));
      const { error: ordErr } = await client
        .from('shop_orders')
        .upsert(orderRows, { onConflict: 'store_id,id' });
      if (ordErr && /delivery_fee|column/i.test(ordErr.message || '')) {
        const compatRows = orderRows.map(({ delivery_fee: _df, ...rest }) => rest);
        await client.from('shop_orders').upsert(compatRows, { onConflict: 'store_id,id' });
      }
    }

    const dedupedByProduct = new Map<string, ShopProductListing>();
    for (const l of shopDb.listings) {
      const prev = dedupedByProduct.get(l.productId);
      if (!prev || l.updatedAt >= prev.updatedAt) {
        dedupedByProduct.set(l.productId, l);
      }
    }
    const dedupedListings = Array.from(dedupedByProduct.values());

    // Save storefrontConfig even if listings is currently empty; protect listings array from accidental blank overwrites
    if (dedupedListings.length > 0 || options?.allowEmptyListings) {
      const { error: backupErr } = await client.from('pos_sync_meta').upsert(
        {
          store_id: `${storeId}::shop_state`,
          active_invoice: {
            listings: dedupedListings,
            excludedProductIds: shopDb.excludedProductIds || [],
            listingsUpdatedAt: Date.now(),
            explicitEmpty: dedupedListings.length === 0 && Boolean(options?.allowEmptyListings),
            storefrontConfig: shopDb.storefrontConfig,
          },
          last_device_id: 'shop-state-backup',
          revision: Date.now(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'store_id' }
      );
      if (backupErr) {
        warnings.push(`pos_sync_meta(shop_state): ${backupErr.message}`);
        console.warn('Supabase shop_state backup error:', backupErr.message);
      } else {
        backupSynced = true;
      }
    } else if (shopDb.storefrontConfig?.updatedAt) {
      const { data: existingMeta } = await client
        .from('pos_sync_meta')
        .select('active_invoice')
        .eq('store_id', `${storeId}::shop_state`)
        .maybeSingle();
      const prevInv = (existingMeta?.active_invoice ?? {}) as Record<string, unknown>;
      const { error: cfgBackupErr } = await client.from('pos_sync_meta').upsert(
        {
          store_id: `${storeId}::shop_state`,
          active_invoice: {
            ...prevInv,
            storefrontConfig: shopDb.storefrontConfig,
          },
          last_device_id: 'shop-state-backup',
          revision: Date.now(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'store_id' }
      );
      if (!cfgBackupErr) backupSynced = true;
      tableSynced = true;
    } else {
      tableSynced = true;
    }

    if (dedupedListings.length > 0) {
      const richListingRows = dedupedListings.map((l) => ({
        store_id: storeId,
        id: l.id,
        product_id: l.productId,
        description: l.description,
        category_override: l.categoryOverride ?? '',
        images: l.images,
        status: l.status,
        sort_order: l.sortOrder,
        featured: Boolean(l.featured),
        badge_text: l.badgeText ?? null,
        compare_at_price: l.compareAtPrice ?? null,
        created_at: l.createdAt,
        updated_at: l.updatedAt,
      }));
      let { error: listUpErr } = await client
        .from('shop_listings')
        .upsert(richListingRows, { onConflict: 'store_id,product_id' });
      if (listUpErr && /featured|badge_text|compare_at_price|column/i.test(listUpErr.message || '')) {
        const compatListingRows = richListingRows.map(
          ({ featured: _f, badge_text: _b, compare_at_price: _c, ...rest }) => rest
        );
        const retry = await client
          .from('shop_listings')
          .upsert(compatListingRows, { onConflict: 'store_id,product_id' });
        listUpErr = retry.error;
      }
      if (listUpErr) {
        warnings.push(`shop_listings: ${listUpErr.message}`);
        console.warn('Supabase shop_listings upsert error:', listUpErr.message);
      } else {
        tableSynced = true;
      }
    } else {
      tableSynced = true;
    }

    const challengeRows = Object.values(shopDb.otpChallenges || {}).map((ch) => ({
      store_id: storeId,
      phone: ch.phone,
      salt: ch.salt,
      pin_hash: ch.pinHash,
      expires_at: ch.expiresAt,
      attempts: ch.attempts,
      last_sent_at: ch.lastSentAt,
      resala_pin_id: ch.resalaPinId ?? null,
    }));
    if (challengeRows.length > 0) {
      await client
        .from('shop_otp_challenges')
        .upsert(challengeRows, { onConflict: 'store_id,phone' });
    }
  } catch (err) {
    warnings.push(err instanceof Error ? err.message : 'Supabase sync failed');
  }

  const synced = backupSynced || tableSynced;
  return {
    cloudSynced: synced,
    listingsSynced: synced,
    warning: warnings.length > 0 ? warnings.join(' | ') : undefined,
  };
}

async function flushMirrorToSupabase(
  prevDb: PosDatabaseState,
  nextDb: PosDatabaseState,
  options?: { syncPos?: boolean; allowEmptyListings?: boolean }
): Promise<MirrorSyncStatus> {
  if (!isSupabaseConfigured) {
    return { cloudSynced: false, listingsSynced: false, warning: 'Supabase not configured' };
  }
  return mirrorPosAndShopToSupabase(prevDb, nextDb, options);
}

async function deleteShopListingFromSupabase(
  listingId: string
): Promise<{ listingsSynced: boolean }> {
  if (!isSupabaseConfigured) return { listingsSynced: false };
  const client = getServerSupabaseClient();
  if (!client) return { listingsSynced: false };
  const storeId = getStoreId();
  let ok = false;
  try {
    const { error: delErr } = await client
      .from('shop_listings')
      .delete()
      .eq('store_id', storeId)
      .eq('id', listingId);
    if (!delErr) ok = true;
  } catch {
    // Ignore if optional table isn't provisioned yet
  }
  try {
    const shopSnap = readShopDb();
    const remaining = shopSnap.listings;
    const { error: metaErr } = await client.from('pos_sync_meta').upsert(
      {
        store_id: `${storeId}::shop_state`,
        active_invoice: {
          listings: remaining,
          excludedProductIds: shopSnap.excludedProductIds || [],
          listingsUpdatedAt: Date.now(),
          explicitEmpty: remaining.length === 0,
          storefrontConfig: shopSnap.storefrontConfig,
        },
        last_device_id: 'shop-state-backup',
        revision: Date.now(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'store_id' }
    );
    if (!metaErr) ok = true;
  } catch {
    // Ignore
  }
  return { listingsSynced: ok };
}

async function applySupabaseAtomicStockBatch(
  items: { productId: string; quantity: number }[],
  mode: 'deduct' | 'restore'
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isSupabaseConfigured || items.length === 0) return { ok: true };
  const client = getServerSupabaseClient();
  if (!client) return { ok: true };

  const storeId = getStoreId();
  const applied: { productId: string; quantity: number }[] = [];

  for (const item of items) {
    try {
      const rpcName =
        mode === 'deduct' ? 'deduct_pos_product_stock' : 'restore_pos_product_stock';
      const { data, error } = await client.rpc(rpcName, {
        p_store_id: storeId,
        p_product_id: item.productId,
        p_qty: item.quantity,
      });

      if (error) {
        // RPC may not be installed yet on older DB schema -> fall back safely
        return { ok: true };
      }

      const payload = (data || {}) as { ok?: boolean; reason?: string; available?: number };
      if (mode === 'deduct' && payload.ok === false && payload.reason === 'insufficient_stock') {
        for (const prev of applied) {
          await client.rpc('restore_pos_product_stock', {
            p_store_id: storeId,
            p_product_id: prev.productId,
            p_qty: prev.quantity,
          });
        }
        return {
          ok: false,
          error: `الكمية المتاحة الآن (${payload.available ?? 0}) فقط، يرجى مراجعة السلة`,
        };
      }
      applied.push(item);
    } catch {
      return { ok: true };
    }
  }

  return { ok: true };
}

const SHOP_COOKIE_NAME = 'alamira_shop_session';
const SHOP_OTP_COOKIE_NAME = 'alamira_shop_otp';
const POS_COOKIE_NAME = 'alamira_pos_session';

const POS_LOGIN_FAILURES = new Map<string, { count: number; lockedUntil: number; lastAttemptAt: number }>();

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
  const proto =
    (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'http';
  const rawHost =
    (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host') || '';
  const hostname = normalizeHostname(rawHost);

  if (hostname && hostname !== 'localhost' && hostname !== '127.0.0.1') {
    return `${proto}://${rawHost}`;
  }

  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured;
  }

  return `${proto}://${rawHost || 'localhost:3000'}`;
}

function getShopReturnBase(req: Request): string {
  const origin = getRequestOrigin(req);
  const rawHost =
    (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host') || '';
  const basePath = getShopBasePath(rawHost);
  return basePath === '/' ? origin : `${origin}/shop`;
}

function appendCookie(
  req: Request,
  res: Response,
  name: string,
  value: string,
  maxAgeSec: number
): void {
  const proto =
    (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol;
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

function setPosSessionCookie(req: Request, res: Response, token: string): void {
  appendCookie(req, res, POS_COOKIE_NAME, token, 24 * 60 * 60);
}

function clearPosSessionCookie(req: Request, res: Response): void {
  appendCookie(req, res, POS_COOKIE_NAME, '', 0);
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

function resolveAuthenticatedPosUserId(req: Request): string | null {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    const uid = verifyPosSessionToken(auth.slice(7).trim());
    if (uid) return uid;
  }
  const cookies = parseCookies(req.headers.cookie);
  return verifyPosSessionToken(cookies[POS_COOKIE_NAME]);
}

function verifyPinConstantTime(candidate: string, actual: string): boolean {
  const aHash = crypto.createHash('sha256').update(String(candidate || ''), 'utf8').digest();
  const bHash = crypto.createHash('sha256').update(String(actual || ''), 'utf8').digest();
  return crypto.timingSafeEqual(aHash, bHash);
}

function stripUserPin(user: StoreUser): StoreUser {
  return {
    ...normalizeUserPermissions(user),
    pin: '',
  };
}

function sanitizePosStateForUser(state: PosDatabaseState): PosDatabaseState {
  return {
    ...state,
    users: (state.users || []).map(stripUserPin),
  };
}

function isSameUserStructureExceptPin(aRaw: StoreUser, bRaw: StoreUser): boolean {
  const a = normalizeUserPermissions(aRaw);
  const b = normalizeUserPermissions(bRaw);
  return (
    a.id === b.id &&
    a.name === b.name &&
    a.role === b.role &&
    a.canOverridePrice === b.canOverridePrice &&
    a.canNegativeStock === b.canNegativeStock &&
    a.canGiveDiscount === b.canGiveDiscount &&
    a.canProcessReturns === b.canProcessReturns &&
    a.canViewHomeDashboard === b.canViewHomeDashboard &&
    a.canViewProfits === b.canViewProfits &&
    a.canViewFinancials === b.canViewFinancials &&
    a.canManageInventory === b.canManageInventory &&
    a.canManagePurchases === b.canManagePurchases &&
    a.canManageUsers === b.canManageUsers &&
    a.canManageSettings === b.canManageSettings
  );
}

const PROTECTED_SETTINGS_KEYS: (keyof CashierSettings)[] = [
  'storeName',
  'storeSubtitle',
  'taxEnabled',
  'taxRate',
  'allowNegativeStock',
  'allowPriceOverride',
  'allowDiscount',
  'allowReturns',
  'canViewHomeDashboard',
  'canViewProfits',
  'canViewFinancials',
  'canManageInventory',
  'canManagePurchases',
  'canManageUsers',
  'canManageSettings',
  'openingCash',
];

function verifyCsrfForCookieMutation(req: Request): boolean {
  if (req.headers.authorization?.startsWith('Bearer ')) {
    return true;
  }
  const xrw = req.headers['x-requested-with'];
  if (xrw === 'AlamiraShop' || xrw === 'AlamiraPos') {
    return true;
  }
  const origin = req.headers.origin;
  const host =
    (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host');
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
  app.use((req, _res, next) => {
    if (req.body !== undefined && req.readableEnded) {
      (req as Request & { _body?: boolean })._body = true;
      if (!(req as Request & { rawBody?: Buffer }).rawBody && typeof req.body === 'object') {
        (req as Request & { rawBody?: Buffer }).rawBody = Buffer.from(
          JSON.stringify(req.body),
          'utf8'
        );
      }
    }
    next();
  });
  app.use(
    express.json({
      limit: '10mb',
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

  function requirePosAuth(
    req: Request,
    res: Response,
    currentDb: PosDatabaseState,
    capabilityCheck?: (user: StoreUser) => boolean,
    deniedMessage = 'ليس لديك صلاحية لتنفيذ هذا الإجراء'
  ): StoreUser | null {
    if (
      req.method !== 'GET' &&
      req.method !== 'HEAD' &&
      req.method !== 'OPTIONS' &&
      !verifyCsrfForCookieMutation(req)
    ) {
      res.status(403).json({ ok: false, error: 'طلب غير مصرح به' });
      return null;
    }

    const userId = resolveAuthenticatedPosUserId(req);
    if (!userId) {
      res.status(401).json({ ok: false, error: 'يرجى تسجيل الدخول إلى المنظومة أولاً' });
      return null;
    }

    const found = (currentDb.users || []).find((u) => u.id === userId);
    if (!found) {
      clearPosSessionCookie(req, res);
      res.status(401).json({ ok: false, error: 'انتهت جلسة المنظومة، يرجى تسجيل الدخول مجدداً' });
      return null;
    }

    const normalizedUser = normalizeUserPermissions(found);
    if (capabilityCheck && !capabilityCheck(normalizedUser)) {
      res.status(403).json({ ok: false, error: deniedMessage });
      return null;
    }

    return normalizedUser;
  }

  // Public bootstrap for POS lock screen (user cards without PINs or business secrets)
  app.get('/api/pos/auth/bootstrap', async (_req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    res.json({
      ok: true,
      storeName: db.settings.storeName,
      storeSubtitle: db.settings.storeSubtitle,
      users: (db.users || []).map(stripUserPin),
      settings: {
        storeName: db.settings.storeName,
        storeSubtitle: db.settings.storeSubtitle,
        taxEnabled: db.settings.taxEnabled,
        taxRate: db.settings.taxRate,
      },
    });
  });

  // POS PIN Login (constant-time PIN verification + brute-force lockout + HttpOnly & Bearer token)
  app.post('/api/pos/auth/login', async (req, res) => {
    const { userId, pin } = (req.body || {}) as { userId?: string; pin?: string };
    if (!userId || typeof userId !== 'string' || typeof pin !== 'string') {
      res.status(400).json({ ok: false, error: 'معرّف المستخدم ورمز الدخول مطلوبان' });
      return;
    }

    const cleanPin = pin.trim();
    if (!/^\d{4,8}$/.test(cleanPin)) {
      res.status(422).json({ ok: false, error: 'رمز الدخول يجب أن يكون من 4 إلى 8 أرقام' });
      return;
    }

    const ip = req.ip || 'unknown';
    const failKey = `${ip}:${userId}`;
    const now = Date.now();
    for (const [k, rec] of POS_LOGIN_FAILURES.entries()) {
      if (now > Math.max(rec.lockedUntil, rec.lastAttemptAt) + 10 * 60 * 1000) {
        POS_LOGIN_FAILURES.delete(k);
      }
    }

    const existingFail = POS_LOGIN_FAILURES.get(failKey);
    if (existingFail && now < existingFail.lockedUntil) {
      const waitSeconds = Math.max(1, Math.ceil((existingFail.lockedUntil - now) / 1000));
      res.status(429).json({
        ok: false,
        locked: true,
        waitSeconds,
        error: `تم قفل الدخول مؤقتاً بسبب تكرار المحاولات الخاطئة. انتظر ${waitSeconds} ثانية.`,
      });
      return;
    }

    const loginResult = await withStoreMutationLock(async () => {
      db = await pullPosDbWithSupabase(readDatabase());
      const prev = structuredClone(db);
      const target = db.users.find((u) => u.id === userId);
      if (!target) {
        return { ok: false as const, status: 401, error: 'الحساب غير موجود' };
      }

      const validPin = verifyPinConstantTime(cleanPin, target.pin.trim());
      if (!validPin) {
        const withinWindow = existingFail && now - existingFail.lastAttemptAt < 5 * 60 * 1000;
        const nextCount = (withinWindow ? existingFail.count : 0) + 1;
        const locked = nextCount >= 5;
        POS_LOGIN_FAILURES.set(failKey, {
          count: locked ? 0 : nextCount,
          lockedUntil: locked ? now + 30_000 : 0,
          lastAttemptAt: now,
        });
        return {
          ok: false as const,
          status: locked ? 429 : 401,
          locked,
          remainingAttempts: locked ? 0 : Math.max(0, 5 - nextCount),
          error: locked
            ? 'تم تجاوز عدد المحاولات الخاطئة. تم قفل شاشة الدخول لمدة 30 ثانية.'
            : 'رمز الدخول غير صحيح، حاول مرة أخرى',
        };
      }

      POS_LOGIN_FAILURES.delete(failKey);
      const nextUsers = db.users.map((u) => ({
        ...normalizeUserPermissions(u),
        active: u.id === target.id,
      }));
      const activatedUser = nextUsers.find((u) => u.id === target.id)!;
      const nextSettings = syncSettingsWithActiveUser(db.settings, activatedUser);

      db = {
        ...db,
        users: nextUsers,
        settings: nextSettings,
        updatedAt: Date.now(),
      };
      writeDatabase(db);
      await flushPosOnlyToSupabase(prev, db);
      return { ok: true as const, user: activatedUser, state: db };
    });

    if (!loginResult.ok) {
      res.status(loginResult.status).json({
        ok: false,
        locked: loginResult.locked,
        remainingAttempts: loginResult.remainingAttempts,
        error: loginResult.error,
      });
      return;
    }

    const sessionToken = createPosSessionToken(loginResult.user.id);
    setPosSessionCookie(req, res, sessionToken);

    res.json({
      ok: true,
      sessionToken,
      user: stripUserPin(loginResult.user),
      state: sanitizePosStateForUser(loginResult.state),
    });
  });

  app.post('/api/pos/auth/logout', (req, res) => {
    clearPosSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.post('/api/pos/auth/change-pin', async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db);
    if (!actingUser) return;

    const { currentPin, newPin, targetUserId } = (req.body || {}) as {
      currentPin?: string;
      newPin?: string;
      targetUserId?: string;
    };
    const cleanNew = String(newPin || '').trim();
    if (!/^\d{4,8}$/.test(cleanNew)) {
      res.status(422).json({ ok: false, error: 'الرمز الجديد يجب أن يتكون من 4 إلى 8 أرقام' });
      return;
    }

    const effectiveTargetId =
      targetUserId && targetUserId !== actingUser.id ? targetUserId : actingUser.id;
    if (effectiveTargetId !== actingUser.id && !actingUser.canManageUsers) {
      res.status(403).json({ ok: false, error: 'لا تملك صلاحية تغيير رمز مستخدم آخر' });
      return;
    }

    const outcome = await withStoreMutationLock(async () => {
      db = await pullPosDbWithSupabase(readDatabase());
      const prev = structuredClone(db);
      const idx = db.users.findIndex((u) => u.id === effectiveTargetId);
      if (idx < 0) return { ok: false as const, status: 404, error: 'المستخدم غير موجود' };

      const target = db.users[idx];
      if (effectiveTargetId === actingUser.id) {
        if (!verifyPinConstantTime(String(currentPin || '').trim(), target.pin.trim())) {
          return { ok: false as const, status: 401, error: 'رمز الدخول الحالي غير صحيح' };
        }
      }

      const nextUsers = db.users.map((u) =>
        u.id === effectiveTargetId ? { ...u, pin: cleanNew } : u
      );
      db = { ...db, users: nextUsers, updatedAt: Date.now() };
      writeDatabase(db);
      await flushPosOnlyToSupabase(prev, db);
      return { ok: true as const };
    });

    if (!outcome.ok) {
      res.status(outcome.status).json({ ok: false, error: outcome.error });
      return;
    }
    res.json({ ok: true });
  });

  // Get full POS state (authenticated, PINs stripped)
  app.get('/api/pos/state', async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db);
    if (!actingUser) return;
    res.json(sanitizePosStateForUser(db));
  });

  // Full state synchronization endpoint (authenticated + server privilege enforcement + atomic lock)
  app.put('/api/pos/state', async (req, res) => {
    const preDb = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, preDb);
    if (!actingUser) return;

    const incoming = req.body as Partial<PosDatabaseState>;
    if (!incoming || !Array.isArray(incoming.products) || !incoming.activeInvoice) {
      res.status(400).json({ error: 'Invalid POS state payload' });
      return;
    }

    const result = await withStoreMutationLock(async () => {
      const prev = readDatabase();
      const currentActor = normalizeUserPermissions(
        prev.users.find((u) => u.id === actingUser.id) || actingUser
      );

      let nextUsers = prev.users;
      if (Array.isArray(incoming.users)) {
        if (!currentActor.canManageUsers) {
          if (incoming.users.length !== prev.users.length) {
            return { ok: false as const, status: 403, error: 'غير مصرح بتعديل قائمة المستخدمين' };
          }
          const prevById = new Map(prev.users.map((u) => [u.id, u]));
          for (const iu of incoming.users) {
            const pu = prevById.get(iu.id);
            if (!pu || !isSameUserStructureExceptPin(iu, pu)) {
              return { ok: false as const, status: 403, error: 'غير مصرح بتعديل صلاحيات المستخدمين' };
            }
          }
          // Preserve authoritative server users & PINs
          nextUsers = prev.users;
        } else {
          const prevById = new Map(prev.users.map((u) => [u.id, u]));
          nextUsers = incoming.users.map((iu) => {
            const norm = normalizeUserPermissions(iu);
            const prevU = prevById.get(norm.id);
            const cleanPin = norm.pin && norm.pin.trim() ? norm.pin.trim() : prevU?.pin || '1234';
            return { ...norm, pin: cleanPin };
          });
        }
      }

      let nextSettings = prev.settings;
      if (incoming.settings && typeof incoming.settings === 'object') {
        if (!currentActor.canManageSettings) {
          for (const key of PROTECTED_SETTINGS_KEYS) {
            if (
              key in incoming.settings &&
              incoming.settings[key] !== undefined &&
              incoming.settings[key] !== prev.settings[key]
            ) {
              return { ok: false as const, status: 403, error: 'غير مصرح بتعديل إعدادات المنظومة' };
            }
          }
          nextSettings = {
            ...prev.settings,
            soundAlerts:
              typeof incoming.settings.soundAlerts === 'boolean'
                ? incoming.settings.soundAlerts
                : prev.settings.soundAlerts,
            pushNotifications:
              typeof incoming.settings.pushNotifications === 'boolean'
                ? incoming.settings.pushNotifications
                : prev.settings.pushNotifications,
            printerPaperWidth:
              incoming.settings.printerPaperWidth === '58mm' ||
              incoming.settings.printerPaperWidth === '80mm'
                ? incoming.settings.printerPaperWidth
                : prev.settings.printerPaperWidth,
            autoPrintOnSale:
              typeof incoming.settings.autoPrintOnSale === 'boolean'
                ? incoming.settings.autoPrintOnSale
                : prev.settings.autoPrintOnSale,
            openCashDrawerOnPrint:
              typeof incoming.settings.openCashDrawerOnPrint === 'boolean'
                ? incoming.settings.openCashDrawerOnPrint
                : prev.settings.openCashDrawerOnPrint,
            scannerBeepEnabled:
              typeof incoming.settings.scannerBeepEnabled === 'boolean'
                ? incoming.settings.scannerBeepEnabled
                : prev.settings.scannerBeepEnabled,
          };
        } else {
          nextSettings = { ...prev.settings, ...incoming.settings };
        }
      }

      db = {
        ...prev,
        ...incoming,
        users: nextUsers,
        settings: nextSettings,
        updatedAt: Date.now(),
      };
      writeDatabase(db);
      await flushPosOnlyToSupabase(prev, db);
      return { ok: true as const, updatedAt: db.updatedAt };
    });

    if (!result.ok) {
      res.status(result.status).json({ ok: false, error: result.error });
      return;
    }

    res.json({ ok: true, updatedAt: result.updatedAt });
  });

  // Reset to clean seed state (Admin / Settings + Users manager only)
  app.post('/api/pos/reset', async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(
      req,
      res,
      db,
      (u) => u.canManageUsers && u.canManageSettings,
      'إعادة ضبط قاعدة البيانات متاحة للمدير العام فقط'
    );
    if (!actingUser) return;

    await withStoreMutationLock(async () => {
      const prev = readDatabase();
      db = createSeedDatabase();
      writeDatabase(db);
      await flushPosOnlyToSupabase(prev, db);
    });
    res.json(sanitizePosStateForUser(db));
  });

  // Server-computed accounting summary endpoint (Financials / Profits permission)
  app.get('/api/pos/summary', async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(
      req,
      res,
      db,
      (u) => u.canViewFinancials || u.canViewProfits,
      'لا تملك صلاحية الاطلاع على التقارير المالية'
    );
    if (!actingUser) return;
    res.json(calculateFinancialSummary(db));
  });

  // Dedicated REST endpoints for direct integrations / verification
  app.get('/api/pos/products', async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db);
    if (!actingUser) return;
    res.json(db.products);
  });

  app.post('/api/pos/products', async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(
      req,
      res,
      db,
      (u) => u.canManageInventory,
      'لا تملك صلاحية إضافة الأصناف إلى المخزون'
    );
    if (!actingUser) return;

    const body = req.body as Partial<Product>;
    if (!body.name || typeof body.price !== 'number') {
      res.status(400).json({ error: 'Product name and numeric price are required' });
      return;
    }

    const unitPrice = Math.max(0, Number(body.price));
    const product = await withStoreMutationLock(async () => {
      const prev = await pullPosDbWithSupabase(readDatabase());
      const created: Product = {
        id: body.id || `prod-${Date.now()}`,
        name: String(body.name).trim(),
        category: String(body.category || 'إلكترونيات').trim(),
        company: body.company ? String(body.company).trim() : undefined,
        itemType: body.itemType || 'goods',
        sku: String(body.sku || `SKU-${Date.now().toString().slice(-4)}`).trim(),
        barcode: String(body.barcode || `628${Date.now().toString().slice(-10)}`).trim(),
        extraBarcodes: Array.isArray(body.extraBarcodes) ? body.extraBarcodes : [],
        hidden: Boolean(body.hidden),
        price: unitPrice,
        wholesalePrice:
          body.wholesalePrice !== undefined ? Number(body.wholesalePrice) : undefined,
        minPrice: body.minPrice !== undefined ? Number(body.minPrice) : undefined,
        costPrice: Math.max(0, Number(body.costPrice ?? unitPrice * 0.65)),
        stock: Number(body.stock ?? 0),
        location: body.location,
        expiryDate: body.expiryDate,
        priceTiers: Array.isArray(body.priceTiers) ? body.priceTiers : [],
        image: body.image,
        isShortcut: Boolean(body.isShortcut),
      };
      db = {
        ...prev,
        products: [created, ...prev.products.filter((p) => p.id !== created.id)],
        updatedAt: Date.now(),
      };
      writeDatabase(db);
      await flushPosOnlyToSupabase(prev, db);
      return created;
    });

    res.status(201).json(product);
  });

  app.patch('/api/pos/products/:id', async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(
      req,
      res,
      db,
      (u) => u.canManageInventory,
      'لا تملك صلاحية تعديل الأصناف'
    );
    if (!actingUser) return;

    const { id } = req.params;
    const raw = (req.body || {}) as Record<string, unknown>;
    const patch: Partial<Product> = {};
    const parseNonNegNum = (v: unknown): number | null => {
      const n = typeof v === 'number' ? v : Number(v);
      return Number.isFinite(n) && n >= 0 ? n : null;
    };

    if (typeof raw.name === 'string') {
      const trimmed = raw.name.trim();
      if (!trimmed) {
        res.status(400).json({ error: 'اسم الصنف لا يمكن أن يكون فارغاً' });
        return;
      }
      patch.name = trimmed;
    }
    if (typeof raw.category === 'string') patch.category = raw.category.trim() || 'عام';
    if (typeof raw.company === 'string') patch.company = raw.company.trim() || undefined;
    if (typeof raw.sku === 'string') patch.sku = raw.sku.trim();
    if (typeof raw.barcode === 'string') patch.barcode = raw.barcode.trim();
    if (typeof raw.location === 'string') patch.location = raw.location.trim() || undefined;
    if (typeof raw.expiryDate === 'string') patch.expiryDate = raw.expiryDate.trim() || undefined;
    if (typeof raw.image === 'string') patch.image = raw.image.trim() || undefined;
    if (raw.itemType === 'goods' || raw.itemType === 'service') patch.itemType = raw.itemType;
    if (typeof raw.hidden === 'boolean') patch.hidden = raw.hidden;
    if (typeof raw.isShortcut === 'boolean') patch.isShortcut = raw.isShortcut;
    if (Array.isArray(raw.extraBarcodes)) {
      patch.extraBarcodes = raw.extraBarcodes
        .filter((b): b is string => typeof b === 'string' && b.trim().length > 0)
        .map((b) => b.trim());
    }
    if (Array.isArray(raw.priceTiers)) {
      patch.priceTiers = raw.priceTiers
        .filter(
          (t): t is { minQty: number; price: number } =>
            Boolean(t) &&
            typeof t === 'object' &&
            Number.isFinite(Number((t as { minQty?: unknown }).minQty)) &&
            Number((t as { minQty?: unknown }).minQty) > 0 &&
            Number.isFinite(Number((t as { price?: unknown }).price)) &&
            Number((t as { price?: unknown }).price) >= 0
        )
        .map((t) => ({
          minQty: Math.trunc(Number(t.minQty)),
          price: Number(Number(t.price).toFixed(2)),
        }));
    }

    const numericChecks: Array<['price' | 'costPrice' | 'stock' | 'wholesalePrice' | 'minPrice' | 'lastCost' | 'avgCost', boolean]> = [
      ['price', false],
      ['costPrice', false],
      ['stock', true],
      ['wholesalePrice', false],
      ['minPrice', false],
      ['lastCost', false],
      ['avgCost', false],
    ];
    for (const [key, isInt] of numericChecks) {
      if (raw[key] === undefined) continue;
      if (raw[key] === null && (key === 'wholesalePrice' || key === 'minPrice' || key === 'lastCost' || key === 'avgCost')) {
        patch[key] = undefined;
        continue;
      }
      const parsed = parseNonNegNum(raw[key]);
      if (parsed === null) {
        res.status(400).json({ error: `قيمة غير صالحة للحقل ${key}` });
        return;
      }
      patch[key] = isInt ? Math.trunc(parsed) : Number(parsed.toFixed(2));
    }

    const updated = await withStoreMutationLock(async () => {
      const prev = await pullPosDbWithSupabase(readDatabase());
      const idx = prev.products.findIndex((p) => p.id === id);
      if (idx < 0) return null;
      const nextProducts = prev.products.map((p) =>
        p.id === id ? { ...p, ...patch, id } : p
      );
      db = { ...prev, products: nextProducts, updatedAt: Date.now() };
      writeDatabase(db);
      await flushPosOnlyToSupabase(prev, db);
      return nextProducts[idx];
    });

    if (!updated) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    res.json(updated);
  });

  app.delete('/api/pos/products/:id', async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(
      req,
      res,
      db,
      (u) => u.canManageInventory,
      'لا تملك صلاحية حذف الأصناف'
    );
    if (!actingUser) return;

    const { id } = req.params;
    await withStoreMutationLock(async () => {
      const prev = await pullPosDbWithSupabase(readDatabase());
      await pullShopDbWithSupabase(true);
      db = {
        ...prev,
        products: prev.products.filter((p) => p.id !== id),
        updatedAt: Date.now(),
      };
      writeDatabase(db);
      const removedListingId = removeShopListingForDeletedProduct(id);
      await flushPosOnlyToSupabase(prev, db);
      if (removedListingId) {
        await deleteShopListingFromSupabase(removedListingId);
      }
    });
    res.json({ ok: true });
  });

  /* ==========================================================================
   * Admin Storefront Product Curation («إدارة منتجات المتجر») + Supabase Storage
   * ========================================================================== */

  app.get('/api/pos/shop-products-search', async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db, (u) => u.canManageInventory);
    if (!actingUser) return;

    const q = typeof req.query.q === 'string' ? req.query.q : '';
    await pullShopDbWithSupabase(true);
    res.json({
      ok: true,
      products: searchPosProductsForShop(db, q),
    });
  });

  app.get('/api/pos/shop-listings', async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db, (u) => u.canManageInventory);
    if (!actingUser) return;

    await pullShopDbWithSupabase(true);
    const listings = getAdminShopListings(db);
    res.json({
      ok: true,
      listings,
      supabaseConfigured: isSupabaseConfigured,
      cloudSynced: isSupabaseConfigured,
    });
  });

  app.post('/api/pos/shop-listings/publish-all', async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db, (u) => u.canManageInventory);
    if (!actingUser) return;

    const clientProducts = Array.isArray((req.body as { products?: Product[] } | undefined)?.products)
      ? ((req.body as { products?: Product[] }).products ?? [])
      : [];

    const result = await withStoreMutationLock(async () => {
      db = await pullPosDbWithSupabase(readDatabase());
      await pullShopDbWithSupabase(true);
      let posMutated = false;
      const prevDbSnapshot = structuredClone(db);

      if (clientProducts.length > 0) {
        const existingIds = new Set(db.products.map((p) => p.id));
        const missingFromServer = clientProducts.filter(
          (cp) => cp && typeof cp.id === 'string' && !existingIds.has(cp.id)
        );
        if (missingFromServer.length > 0) {
          db.products = [...missingFromServer, ...db.products];
          writeDatabase(db);
          posMutated = true;
        }
      }

      const out = publishAllMissingPosListings(db);
      const syncStatus = await flushMirrorToSupabase(posMutated ? prevDbSnapshot : db, db, {
        syncPos: posMutated,
      });
      return { ...out, syncStatus };
    });
    res.json({
      ok: true,
      createdCount: result.createdCount,
      listings: result.listings,
      supabaseConfigured: isSupabaseConfigured,
      cloudSynced: result.syncStatus.listingsSynced,
      cloudWarning: result.syncStatus.warning,
    });
  });

  app.get('/api/pos/shop-config', async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db);
    if (!actingUser) return;

    await pullShopDbWithSupabase(true);
    const config = getStorefrontConfig();
    res.json({
      ok: true,
      config,
      supabaseConfigured: isSupabaseConfigured,
    });
  });

  app.put('/api/pos/shop-config', async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(
      req,
      res,
      db,
      (u) => u.canManageInventory || u.canManageSettings,
      'لا تملك صلاحية تعديل إعدادات المتجر الإلكتروني'
    );
    if (!actingUser) return;

    const patch = (req.body || {}) as Partial<ShopStorefrontConfig>;
    const result = await withStoreMutationLock(async () => {
      db = await pullPosDbWithSupabase(readDatabase());
      await pullShopDbWithSupabase(true);
      const config = updateStorefrontConfig(patch);
      const syncStatus = await flushMirrorToSupabase(db, db);
      return { config, syncStatus };
    });

    res.json({
      ok: true,
      config: result.config,
      supabaseConfigured: isSupabaseConfigured,
      cloudSynced: result.syncStatus.cloudSynced,
      cloudWarning: result.syncStatus.warning,
    });
  });

  app.post('/api/pos/shop-listings/bulk-action', async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db, (u) => u.canManageInventory);
    if (!actingUser) return;

    const body = (req.body || {}) as {
      action?: 'publish_drafts' | 'hide_out_of_stock' | 'reorder';
      orderedIds?: string[];
    };
    if (
      body.action !== 'publish_drafts' &&
      body.action !== 'hide_out_of_stock' &&
      body.action !== 'reorder'
    ) {
      res.status(400).json({ ok: false, message: 'الإجراء الجماعي غير مدعوم' });
      return;
    }

    const result = await withStoreMutationLock(async () => {
      db = await pullPosDbWithSupabase(readDatabase());
      await pullShopDbWithSupabase(true);
      const out = bulkUpdateShopListings(db, body.action!, body.orderedIds);
      const syncStatus = await flushMirrorToSupabase(db, db);
      return { ...out, syncStatus };
    });

    res.json({
      ok: true,
      affectedCount: result.affectedCount,
      listings: result.listings,
      supabaseConfigured: isSupabaseConfigured,
      cloudSynced: result.syncStatus.listingsSynced,
      cloudWarning: result.syncStatus.warning,
    });
  });

  app.post('/api/pos/shop-listings', async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db, (u) => u.canManageInventory);
    if (!actingUser) return;

    const body = (req.body || {}) as {
      id?: string;
      productId?: string;
      description?: string;
      categoryOverride?: string;
      images?: string[];
      status?: ShopListingStatus;
      sortOrder?: number;
      featured?: boolean;
      badgeText?: string;
      compareAtPrice?: number | null;
      productSnapshot?: Product;
    };

    if (!body.productId) {
      res.status(400).json({ ok: false, message: 'معرّف الصنف الأصلي productId مطلوب' });
      return;
    }

    const result = await withStoreMutationLock(async () => {
      db = await pullPosDbWithSupabase(readDatabase());
      await pullShopDbWithSupabase(true);
      let posMutated = false;
      const prevDbSnapshot = structuredClone(db);

      if (
        body.productSnapshot &&
        body.productSnapshot.id === body.productId &&
        !db.products.some((p) => p.id === body.productId)
      ) {
        db.products = [body.productSnapshot, ...db.products];
        writeDatabase(db);
        posMutated = true;
      }

      const upserted = upsertShopListing(db, {
        id: body.id,
        productId: body.productId!,
        description: body.description,
        categoryOverride: body.categoryOverride,
        images: body.images,
        status: body.status,
        sortOrder: body.sortOrder,
        featured: body.featured,
        badgeText: body.badgeText,
        compareAtPrice: body.compareAtPrice,
      });

      if (!upserted.ok) return upserted;

      const syncStatus = await flushMirrorToSupabase(posMutated ? prevDbSnapshot : db, db);
      return { ...upserted, syncStatus };
    });

    if (!result.ok) {
      res.status(result.status).json({ ok: false, message: result.error });
      return;
    }

    res.status(result.isNew ? 201 : 200).json({
      ok: true,
      listing: result.view,
      supabaseConfigured: isSupabaseConfigured,
      cloudSynced: result.syncStatus.listingsSynced,
      cloudWarning: result.syncStatus.warning,
    });
  });

  app.patch('/api/pos/shop-listings/:id', async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db, (u) => u.canManageInventory);
    if (!actingUser) return;

    const { id } = req.params;
    const body = (req.body || {}) as {
      description?: string;
      categoryOverride?: string;
      images?: string[];
      status?: ShopListingStatus;
      sortOrder?: number;
      featured?: boolean;
      badgeText?: string;
      compareAtPrice?: number | null;
    };

    const result = await withStoreMutationLock(async () => {
      db = await pullPosDbWithSupabase(readDatabase());
      await pullShopDbWithSupabase(true);
      const updated = updateShopListingById(db, id, body);
      if (!updated.ok) return updated;
      const syncStatus = await flushMirrorToSupabase(db, db);
      return { ...updated, syncStatus };
    });

    if (!result.ok) {
      res.status(result.status).json({ ok: false, message: result.error });
      return;
    }
    res.json({
      ok: true,
      listing: result.view,
      supabaseConfigured: isSupabaseConfigured,
      cloudSynced: result.syncStatus.listingsSynced,
      cloudWarning: result.syncStatus.warning,
    });
  });

  app.delete('/api/pos/shop-listings/:id', async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db, (u) => u.canManageInventory);
    if (!actingUser) return;

    const { id } = req.params;
    const result = await withStoreMutationLock(async () => {
      await pullShopDbWithSupabase(true);
      const deleted = deleteShopListingById(id);
      if (!deleted.ok) return deleted;
      const delStatus = await deleteShopListingFromSupabase(id);
      return { ...deleted, delStatus };
    });

    if (!result.ok) {
      res.status(result.status).json({ ok: false, message: result.error });
      return;
    }
    res.json({
      ok: true,
      deletedId: result.deletedId,
      supabaseConfigured: isSupabaseConfigured,
      cloudSynced: result.delStatus.listingsSynced,
    });
  });

  // Token-efficient Single-Shot Smart Product Box Analyzer (barcode-first on client + single frame Gemini Vision)
  app.post('/api/pos/smart-analyze-product', async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db, (u) => u.canManageInventory);
    if (!actingUser) return;

    const body = (req.body || {}) as {
      imageDataUrl?: string;
      detectedBarcode?: string;
      existingCategories?: string[];
    };

    if (!body.imageDataUrl || typeof body.imageDataUrl !== 'string') {
      res.status(400).json({ ok: false, message: 'صورة المنتج مطلوبة للتحليل الذكي' });
      return;
    }

    const result = await analyzeProductBoxWithGemini({
      imageDataUrl: body.imageDataUrl,
      detectedBarcode: body.detectedBarcode,
      existingCategories: body.existingCategories,
    });

    if (!result.ok) {
      res.status(result.status).json({
        ok: false,
        message: result.error,
        detectedBarcode: body.detectedBarcode || '',
      });
      return;
    }

    res.json({
      ok: true,
      product: result.product,
    });
  });

  // Upload product image to Supabase Storage bucket `shop-product-images` (with local fallback)
  app.post('/api/pos/shop-images', async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db, (u) => u.canManageInventory);
    if (!actingUser) return;

    const { filename, dataUrl } = (req.body || {}) as {
      filename?: string;
      dataUrl?: string;
    };

    if (!dataUrl || typeof dataUrl !== 'string') {
      res.status(400).json({ ok: false, message: 'بيانات الصورة مطلوبة' });
      return;
    }

    const match = /^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/i.exec(
      dataUrl.trim()
    );
    if (!match) {
      res.status(422).json({
        ok: false,
        message: 'صيغة الصورة غير مدعومة، يُسمح فقط بـ JPG أو PNG أو WebP أو GIF',
      });
      return;
    }

    const rawMime = match[1].toLowerCase();
    const mime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
    const ext =
      mime === 'image/png'
        ? 'png'
        : mime === 'image/webp'
        ? 'webp'
        : mime === 'image/gif'
        ? 'gif'
        : 'jpg';
    const buffer = Buffer.from(match[2], 'base64');

    if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
      res.status(422).json({
        ok: false,
        message: 'حجم الصورة يتجاوز الحد الأقصى المسموح به (5 ميجابايت)',
      });
      return;
    }

    const safeStem = (filename || 'product')
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'product';
    const objectName = `${getStoreId()}/${Date.now()}-${crypto.randomBytes(3).toString('hex')}-${safeStem}.${ext}`;

    const client = getServerSupabaseClient();
    if (client) {
      try {
        const { error: upErr } = await client.storage
          .from('shop-product-images')
          .upload(objectName, buffer, {
            contentType: mime,
            upsert: false,
          });
        if (!upErr) {
          const { data: pubData } = client.storage
            .from('shop-product-images')
            .getPublicUrl(objectName);
          if (pubData?.publicUrl) {
            res.status(201).json({ ok: true, url: pubData.publicUrl, storage: 'supabase' });
            return;
          }
        }
      } catch (err) {
        console.warn('Supabase storage upload fallback:', err instanceof Error ? err.message : err);
      }
    }

    // Local filesystem fallback when Supabase Storage bucket is unavailable
    if (!fs.existsSync(MEDIA_DIR)) {
      fs.mkdirSync(MEDIA_DIR, { recursive: true });
    }
    const localFileName = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${safeStem}.${ext}`;
    fs.writeFileSync(path.join(MEDIA_DIR, localFileName), buffer);
    res.status(201).json({
      ok: true,
      url: `/api/shop/media/${encodeURIComponent(localFileName)}`,
      storage: 'local',
    });
  });

  app.get('/api/shop/media/:file', (req, res) => {
    const cleanFile = path.basename(req.params.file || '');
    if (!cleanFile || cleanFile.includes('..') || !/\.(?:png|jpe?g|webp|gif)$/i.test(cleanFile)) {
      res.status(400).end();
      return;
    }
    const filePath = path.join(MEDIA_DIR, cleanFile);
    if (!fs.existsSync(filePath)) {
      res.status(404).end();
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(filePath);
  });

  /* ==========================================================================
   * Online Storefront (/shop), Resala SMS/OTP & MyPay Wallet Integration
   * ========================================================================== */

  app.get('/api/shop/manifest.webmanifest', async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    await pullShopDbWithSupabase(true);
    const reqHost = normalizeHostname(
      (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host
    );
    const shopBase = getShopBasePath(reqHost);
    const isRootShop = shopBase === '/';
    const cfg = getStorefrontConfig();
    const storeName =
      cfg.storeNameOverride?.trim() || db.settings.storeName?.trim() || 'الأميرة للهاتف النقال';
    const fullName = storeName.includes('متجر') ? storeName : `متجر ${storeName}`;
    const shortRaw = fullName.length <= 14 ? fullName : storeName.slice(0, 14);
    const manifestDesc =
      cfg.storeSubtitleOverride?.trim() ||
      'تسوق أحدث الهواتف الذكية والإكسسوارات الأصلية مع التوصيل لجميع المدن الليبية والدفع عبر المحفظة و MyPay.';

    res
      .status(200)
      .setHeader('Content-Type', 'application/manifest+json; charset=utf-8')
      .setHeader('Cache-Control', 'no-cache')
      .json({
        id: isRootShop ? '/?app=shop' : '/shop',
        name: fullName,
        short_name: shortRaw,
        description: manifestDesc,
        lang: 'ar',
        dir: 'rtl',
        theme_color: cfg.primaryColor || '#003D26',
        background_color: cfg.deepColor || '#002A1B',
        display: 'standalone',
        orientation: 'portrait',
        start_url: shopBase,
        scope: shopBase,
        categories: ['shopping', 'lifestyle'],
        icons: [
          {
            src: '/shop-pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/shop-pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/shop-pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      });
  });

  app.get('/api/shop/config', (_req, res) => {
    const mypayCfg = getMyPayConfig();
    res.json({
      resalaConfigured: isResalaConfigured(),
      mypayConfigured: isMyPayConfigured(),
      mypayEnv: mypayCfg.env,
      supabaseConfigured: isSupabaseConfigured,
      gateways: Object.entries(MYPAY_GATEWAY_LABELS).map(([alias, label]) => ({
        alias,
        label,
      })),
    });
  });

  app.get('/api/shop/catalog', async (_req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    await pullShopDbWithSupabase(true);
    ensureStarterListings(db);
    res.json({
      ...buildPublicShopCatalog(db),
      supabaseConfigured: isSupabaseConfigured,
    });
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

    await pullShopDbWithSupabase(true);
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

    await withStoreMutationLock(async () => {
      saveOtpChallenge(normalized, resalaRes.data.pin, resalaRes.data.id);
      await flushMirrorToSupabase(db, db, { syncPos: false });
    });
    const otpCookieToken = createSignedOtpChallengeToken(normalized, resalaRes.data.pin);
    setShopOtpCookie(req, res, otpCookieToken);

    const shopDb = readShopDb();
    const existingCustomer = shopDb.customers.find(
      (c) => normalizeLibyanPhone(c.phone) === normalized
    );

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

    const authResult = await withStoreMutationLock(async () => {
      await pullShopDbWithSupabase(true);
      let verified = verifyOtpChallenge(normalized, pinCode);
      // Only fall back to signed HttpOnly cookie when server state has no challenge record (e.g. cold serverless instance)
      if (!verified.ok && verified.reason === 'not_found') {
        const cookies = parseCookies(req.headers.cookie);
        const otpCookie = cookies[SHOP_OTP_COOKIE_NAME];
        if (otpCookie) {
          const cookieCheck = verifySignedOtpChallengeToken(otpCookie, normalized, pinCode);
          if (cookieCheck.ok) {
            verified = { ok: true };
          } else {
            return { ok: false as const, status: 401, message: cookieCheck.error };
          }
        }
      }
      if (!verified.ok) {
        return { ok: false as const, status: 401, message: verified.error };
      }

      db = await pullPosDbWithSupabase(readDatabase());
      const prevDbSnapshot = structuredClone(db);
      const upserted = upsertShopCustomerAndLinkPos(normalized, db, {
        fullName,
        city,
        isRegistration,
      });
      if (!upserted.ok) {
        return { ok: false as const, status: 422, message: upserted.error };
      }
      if (upserted.posMutated) {
        writeDatabase(db);
      }
      await flushMirrorToSupabase(prevDbSnapshot, db);
      return { ok: true as const, upserted };
    });

    if (!authResult.ok) {
      res.status(authResult.status).json({ ok: false, message: authResult.message });
      return;
    }

    clearShopOtpCookie(req, res);
    const sessionToken = createShopSessionToken(authResult.upserted.customer.id);
    setShopSessionCookie(req, res, sessionToken);

    const shopDb = readShopDb();
    const walletTransactions = shopDb.walletTransactions.filter(
      (t) => t.customerId === authResult.upserted.customer.id
    );
    const orders = shopDb.orders.filter(
      (o) => o.customerId === authResult.upserted.customer.id
    );

    res.json({
      ok: true,
      sessionToken,
      isNew: authResult.upserted.isNew,
      customer: authResult.upserted.customer,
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
    const shopDb = await pullShopDbWithSupabase(true);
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

    const prep = await withStoreMutationLock(async () => {
      const shopDb = await pullShopDbWithSupabase(true);
      const customer = shopDb.customers.find((c) => c.id === customerId);
      if (!customer) return null;
      const cfg = getMyPayConfig();
      const pending = createPendingTopup(customer, numAmount, chosenGateway, cfg.env);
      await flushMirrorToSupabase(db, db, { syncPos: false });
      return { customer, pending };
    });

    if (!prep) {
      res.status(401).json({ ok: false, message: 'الجلسة غير صالحة' });
      return;
    }

    const shopReturnBase = getShopReturnBase(req);
    const paymentRes = await createMyPayPayment({
      amount: prep.pending.amount,
      custom: prep.pending.custom,
      returnUrl: `${shopReturnBase}?payment=success&kind=topup&custom=${encodeURIComponent(prep.pending.custom)}`,
      cancelUrl: `${shopReturnBase}?payment=cancel&kind=topup&custom=${encodeURIComponent(prep.pending.custom)}`,
      fullName: prep.customer.fullName,
      phone: `0${prep.customer.phone.slice(3)}`,
      paymentGateway: chosenGateway,
    });

    if (!paymentRes.ok) {
      await withStoreMutationLock(async () => {
        settleWalletTopupIdempotent({ custom: prep.pending.custom }, 'failed');
        await flushMirrorToSupabase(db, db, { syncPos: false });
      });
      res.status(paymentRes.code >= 400 ? paymentRes.code : 502).json({
        ok: false,
        missingConfig: paymentRes.missingConfig,
        message: paymentRes.error,
      });
      return;
    }

    await withStoreMutationLock(async () => {
      attachTopupPaymentSession(prep.pending.id, paymentRes.data.token, paymentRes.data.paymentUrl);
      await flushMirrorToSupabase(db, db, { syncPos: false });
    });

    res.json({
      ok: true,
      custom: prep.pending.custom,
      token: paymentRes.data.token,
      paymentUrl: paymentRes.data.paymentUrl,
      environment: paymentRes.data.environment,
    });
  });

  // 4. Reconcile Wallet Top-up using MyPay GET /payment/status (Authoritative server check + ownership + amount)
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

    await pullShopDbWithSupabase(true);
    const ownedRec = findWalletTopupRecord({ custom, token });
    if (!ownedRec) {
      res.status(404).json({ ok: false, message: 'لم يتم العثور على طلب شحن مطابق' });
      return;
    }
    if (ownedRec.customerId !== customerId) {
      res.status(403).json({ ok: false, message: 'هذه العملية لا تتبع لحسابك' });
      return;
    }

    const statusRes = await getMyPayPaymentStatus({
      custom: ownedRec.custom,
      token: ownedRec.mypayToken || token,
    });
    if (!statusRes.ok) {
      res.status(statusRes.code >= 400 ? statusRes.code : 502).json({
        ok: false,
        message: statusRes.error,
      });
      return;
    }

    const st = statusRes.data.status;
    if (
      statusRes.data.currency &&
      statusRes.data.currency.toUpperCase() !== 'LYD'
    ) {
      res.status(422).json({ ok: false, message: 'عملة الدفع غير متطابقة مع الدينار الليبي' });
      return;
    }

    if (st === 'success') {
      const parsedAmount = Number(statusRes.data.amount);
      const verifiedAmount = Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : undefined;
      const settled = await withStoreMutationLock(async () => {
        await pullShopDbWithSupabase(true);
        const s = settleWalletTopupIdempotent(
          { custom: statusRes.data.custom || ownedRec.custom, token: statusRes.data.token || token },
          'success',
          {
            trxRef: statusRes.data.trx_ref,
            gateway: statusRes.data.gateway,
            verifiedAmount,
          }
        );
        await flushMirrorToSupabase(db, db, { syncPos: false });
        return s;
      });

      if (settled.error) {
        res.status(422).json({ ok: false, message: settled.error });
        return;
      }

      res.json({
        ok: true,
        status: 'success',
        newlyCredited: settled.newlyCredited,
        balanceAfter: settled.balanceAfter,
      });
      return;
    }

    if (st === 'cancelled' || st === 'failed' || st === 'expired') {
      await withStoreMutationLock(async () => {
        settleWalletTopupIdempotent(
          { custom: statusRes.data.custom || ownedRec.custom, token: statusRes.data.token || token },
          st
        );
        await flushMirrorToSupabase(db, db, { syncPos: false });
      });
    }

    res.json({ ok: true, status: st });
  });

  // 5. Place Online Order (Wallet / MyPay Direct / Cash on Delivery) -> Syncs atomically to POS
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

    const orderPlacement = await withStoreMutationLock(async () => {
      const prevShopSnapshot = structuredClone(await pullShopDbWithSupabase(true));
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
        return placed;
      }

      if (placed.order.stockDeducted) {
        const rpcCheck = await applySupabaseAtomicStockBatch(
          placed.order.items.map((it) => ({ productId: it.productId, quantity: it.quantity })),
          'deduct'
        );
        if (!rpcCheck.ok) {
          // Roll back both POS and Shop mutations if distributed DB stock ran out
          db = prevDbSnapshot;
          writeDatabase(db);
          writeShopDb(prevShopSnapshot);
          return { ok: false as const, status: 409, error: rpcCheck.error };
        }
      }

      if (placed.posMutated) {
        writeDatabase(db);
      }
      await flushMirrorToSupabase(prevDbSnapshot, db, { syncPos: placed.posMutated });
      return placed;
    });

    if (!orderPlacement.ok) {
      res.status(orderPlacement.status).json({ ok: false, message: orderPlacement.error });
      return;
    }

    if (paymentMethod === 'mypay') {
      const shopReturnBase = getShopReturnBase(req);
      const mypayRes = await createMyPayPayment({
        amount: orderPlacement.order.grandTotal,
        custom: orderPlacement.order.mypayCustom || orderPlacement.order.id,
        returnUrl: `${shopReturnBase}?payment=success&kind=order&custom=${encodeURIComponent(
          orderPlacement.order.mypayCustom || orderPlacement.order.id
        )}`,
        cancelUrl: `${shopReturnBase}?payment=cancel&kind=order&custom=${encodeURIComponent(
          orderPlacement.order.mypayCustom || orderPlacement.order.id
        )}`,
        fullName: orderPlacement.order.customerName,
        phone: `0${orderPlacement.order.customerPhone.slice(3)}`,
        paymentGateway: orderPlacement.order.gateway || 'moamalat',
      });

      if (!mypayRes.ok) {
        await withStoreMutationLock(async () => {
          db = await pullPosDbWithSupabase(readDatabase());
          const prevDbSnapshot = structuredClone(db);
          const settled = settleShopOrderPaymentIdempotent(
            { custom: orderPlacement.order.mypayCustom || orderPlacement.order.id },
            'failed',
            db
          );
          if (settled.posMutated) {
            writeDatabase(db);
          }
          await flushMirrorToSupabase(prevDbSnapshot, db, { syncPos: settled.posMutated });
        });
        res.status(mypayRes.code >= 400 ? mypayRes.code : 502).json({
          ok: false,
          missingConfig: mypayRes.missingConfig,
          message: mypayRes.error,
        });
        return;
      }

      await withStoreMutationLock(async () => {
        attachOrderMyPaySession(orderPlacement.order.id, mypayRes.data.token);
        await flushMirrorToSupabase(db, db, { syncPos: false });
      });

      res.status(201).json({
        ok: true,
        order: { ...orderPlacement.order, mypayToken: mypayRes.data.token },
        paymentUrl: mypayRes.data.paymentUrl,
        token: mypayRes.data.token,
      });
      return;
    }

    // Optional Resala SMS order confirmation template when RESALA_TEMPLATE_ORDER_ID is configured
    const orderTemplateId = (process.env.RESALA_TEMPLATE_ORDER_ID || '').trim();
    if (orderTemplateId && isResalaConfigured()) {
      void sendResalaTemplate({
        sms_template_id: orderTemplateId,
        records: [
          {
            phone: orderPlacement.order.customerPhone,
            $1: orderPlacement.order.orderNumber,
            $2: orderPlacement.order.customerName,
            $3: orderPlacement.order.grandTotal.toFixed(2),
          },
        ],
      });
    }

    const shopDb = readShopDb();
    const updatedCustomer = shopDb.customers.find((c) => c.id === customerId);

    res.status(201).json({
      ok: true,
      order: orderPlacement.order,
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
    if (!custom && !token) {
      res.status(400).json({ ok: false, message: 'معرّف الطلب مطلوب' });
      return;
    }

    await pullShopDbWithSupabase(true);
    const ownedOrder = findShopOrderByLookup({ custom, token });
    if (!ownedOrder) {
      res.status(404).json({ ok: false, message: 'الطلب غير موجود' });
      return;
    }
    if (ownedOrder.customerId !== customerId) {
      res.status(403).json({ ok: false, message: 'هذا الطلب لا يتبع لحسابك' });
      return;
    }

    const statusRes = await getMyPayPaymentStatus({
      custom: ownedOrder.mypayCustom || custom,
      token: ownedOrder.mypayToken || token,
    });
    if (!statusRes.ok) {
      res.status(statusRes.code >= 400 ? statusRes.code : 502).json({
        ok: false,
        message: statusRes.error,
      });
      return;
    }

    if (
      statusRes.data.currency &&
      statusRes.data.currency.toUpperCase() !== 'LYD'
    ) {
      res.status(422).json({ ok: false, message: 'عملة الدفع غير متطابقة' });
      return;
    }

    const st = statusRes.data.status;
    if (st === 'success' || st === 'cancelled' || st === 'failed' || st === 'expired') {
      const parsedAmount = Number(statusRes.data.amount);
      const verifiedAmount = Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : undefined;
      const settled = await withStoreMutationLock(async () => {
        await pullShopDbWithSupabase(true);
        db = await pullPosDbWithSupabase(readDatabase());
        const prevDbSnapshot = structuredClone(db);
        const s = settleShopOrderPaymentIdempotent(
          {
            custom: statusRes.data.custom || ownedOrder.mypayCustom || custom,
            token: statusRes.data.token || ownedOrder.mypayToken || token,
          },
          st,
          db,
          { verifiedAmount }
        );
        if (s.posMutated && s.order?.stockDeducted) {
          const rpcCheck = await applySupabaseAtomicStockBatch(
            s.order.items.map((it) => ({ productId: it.productId, quantity: it.quantity })),
            'deduct'
          );
          if (!rpcCheck.ok) {
            db = prevDbSnapshot;
            writeDatabase(db);
            const refundedOrder = refundOrderOnStockFailure(s.order.id, rpcCheck.error);
            await flushMirrorToSupabase(prevDbSnapshot, db, { syncPos: false });
            return {
              settled: false,
              posMutated: false,
              order: refundedOrder ?? s.order,
              error: 'نفدت الكمية أثناء تأكيد الدفع؛ تم تحويل قيمة الطلب تلقائياً إلى رصيد محفظتك.',
            };
          }
        }
        if (s.posMutated) {
          writeDatabase(db);
        }
        await flushMirrorToSupabase(prevDbSnapshot, db, { syncPos: s.posMutated });
        return s;
      });

      if (settled.error && !settled.settled) {
        res.status(409).json({ ok: false, status: st, message: settled.error, order: settled.order });
        return;
      }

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
    const shopDb = await pullShopDbWithSupabase(true);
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
    if (payload.currency && String(payload.currency).trim().toUpperCase() !== 'LYD') {
      res.status(422).json({ error: 'Invalid payment currency; expected LYD' });
      return;
    }

    const custom = String(payload.custom || '');
    const token = String(payload.token || '');
    const parsedWebhookAmount =
      typeof payload.amount === 'number'
        ? payload.amount
        : typeof payload.amount === 'string' && payload.amount.trim()
        ? Number(payload.amount)
        : NaN;
    const verifiedAmount =
      Number.isFinite(parsedWebhookAmount) && parsedWebhookAmount > 0
        ? parsedWebhookAmount
        : undefined;

    const outcome: 'success' | 'cancelled' | 'failed' | 'expired' =
      payload.status === 'success' || payload.event === 'payment.success'
        ? 'success'
        : payload.status === 'cancelled' || payload.event === 'payment.cancelled'
        ? 'cancelled'
        : payload.status === 'expired' || payload.event === 'payment.expired'
        ? 'expired'
        : 'failed';

    await withStoreMutationLock(async () => {
      await pullShopDbWithSupabase(true);
      if (custom.startsWith('TOPUP-')) {
        settleWalletTopupIdempotent(
          { custom, token },
          outcome,
          {
            trxRef: payload.trx_ref,
            gateway: payload.gateway,
            verifiedAmount,
          }
        );
        await flushMirrorToSupabase(db, db, { syncPos: false });
      } else if (custom.startsWith('ORD-')) {
        db = await pullPosDbWithSupabase(readDatabase());
        const prevDbSnapshot = structuredClone(db);
        const settled = settleShopOrderPaymentIdempotent({ custom, token }, outcome, db, {
          verifiedAmount,
        });
        if (settled.posMutated && settled.order?.stockDeducted) {
          const rpcCheck = await applySupabaseAtomicStockBatch(
            settled.order.items.map((it) => ({ productId: it.productId, quantity: it.quantity })),
            'deduct'
          );
          if (!rpcCheck.ok) {
            db = prevDbSnapshot;
            writeDatabase(db);
            refundOrderOnStockFailure(settled.order.id, rpcCheck.error);
            await flushMirrorToSupabase(prevDbSnapshot, db, { syncPos: false });
            return;
          }
        }
        if (settled.posMutated) {
          writeDatabase(db);
        }
        await flushMirrorToSupabase(prevDbSnapshot, db, { syncPos: settled.posMutated });
      }
    });

    res.status(200).json({ received: true });
  });

  // 7. POS Admin Management Endpoints for Online Orders & Resala SMS
  app.get('/api/pos/shop-orders', async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db);
    if (!actingUser) return;

    const shopDb = await pullShopDbWithSupabase(true);
    res.json({
      orders: shopDb.orders,
      customersCount: shopDb.customers.length,
      totalWalletLiability: shopDb.customers.reduce((sum, c) => sum + c.walletBalance, 0),
    });
  });

  app.patch('/api/pos/shop-orders/:id/status', async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db);
    if (!actingUser) return;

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

    const result = await withStoreMutationLock(async () => {
      await pullShopDbWithSupabase(true);
      db = await pullPosDbWithSupabase(readDatabase());
      const prevDbSnapshot = structuredClone(db);
      const r = updateShopOrderStatusByPos(id, status, db);
      if (!r.ok) return r;
      if (status === 'cancelled' && r.posMutated) {
        await applySupabaseAtomicStockBatch(
          r.order.items.map((it) => ({ productId: it.productId, quantity: it.quantity })),
          'restore'
        );
      } else if (r.stockJustDeducted) {
        const rpcCheck = await applySupabaseAtomicStockBatch(
          r.order.items.map((it) => ({ productId: it.productId, quantity: it.quantity })),
          'deduct'
        );
        if (!rpcCheck.ok) {
          db = prevDbSnapshot;
          writeDatabase(db);
          return { ok: false as const, status: 409, error: rpcCheck.error };
        }
      }
      if (r.posMutated) {
        writeDatabase(db);
      }
      await flushMirrorToSupabase(prevDbSnapshot, db, { syncPos: r.posMutated });
      return r;
    });

    if (!result.ok) {
      res.status(result.status || 409).json({ ok: false, message: result.error });
      return;
    }
    res.json({ ok: true, order: result.order });
  });

  app.get('/api/pos/resala/sent-view', async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(
      req,
      res,
      db,
      (u) => u.canManageSettings || u.canManageUsers,
      'لا تملك صلاحية الاطلاع على سجل رسائل العملاء'
    );
    if (!actingUser) return;

    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const filters =
      typeof req.query.filters === 'string' ? req.query.filters : 'source:message|pin';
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
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(
      req,
      res,
      db,
      (u) => u.canManageSettings || u.canManageUsers,
      'لا تملك صلاحية إرسال رسائل SMS من المنظومة'
    );
    if (!actingUser) return;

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
