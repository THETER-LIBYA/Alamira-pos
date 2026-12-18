import type {
  PriceTier,
  Product,
  ProductItemType,
  ShopAdminListingView,
  ShopListingStatus,
  ShopProductDTO,
  ShopProductListing,
  ShopStorefrontConfig,
  ShopStoreMeta,
} from '../types/pos';
import { sanitizeStorefrontConfig } from './shopConfigDefaults';
import { getStoreId, getSupabaseClient, isSupabaseConfigured } from './supabaseClient';

export function sanitizePublicStoreSubtitle(rawSubtitle?: string | null): string {
  const cleaned = (rawSubtitle || '').trim();
  if (!cleaned || /نقاط\s*(?:ال)?بيع|إدارة\s*الأعمال|POS/i.test(cleaned)) {
    return 'أحدث الهواتف والإكسسوارات الأصلية · جودة وثقة';
  }
  return cleaned;
}

function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function normalizeListingRows(rows: Record<string, unknown>[]): ShopProductListing[] {
  return rows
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
      badgeText: r.badgeText
        ? String(r.badgeText)
        : r.badge_text
        ? String(r.badge_text)
        : undefined,
      compareAtPrice: (() => {
        const raw = r.compareAtPrice ?? r.compare_at_price;
        const num = typeof raw === 'number' ? raw : Number(raw);
        return Number.isFinite(num) && num > 0 ? num : undefined;
      })(),
      createdAt: Number(r.createdAt ?? r.created_at ?? Date.now()),
      updatedAt: Number(r.updatedAt ?? r.updated_at ?? Date.now()),
    }))
    .filter((l) => Boolean(l.id && l.productId));
}

function dedupeListingsByProduct(listings: ShopProductListing[]): ShopProductListing[] {
  const map = new Map<string, ShopProductListing>();
  for (const l of listings) {
    const prev = map.get(l.productId);
    if (!prev || l.updatedAt >= prev.updatedAt) {
      map.set(l.productId, l);
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => a.sortOrder - b.sortOrder || b.updatedAt - a.updatedAt
  );
}

export async function pullBrowserShopListingsRaw(): Promise<ShopProductListing[] | null> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured) return null;
  const storeId = getStoreId();

  const [listRes, metaRes] = await Promise.all([
    client
      .from('shop_listings')
      .select('*')
      .eq('store_id', storeId)
      .order('sort_order', { ascending: true }),
    client
      .from('pos_sync_meta')
      .select('*')
      .eq('store_id', `${storeId}::shop_state`)
      .maybeSingle(),
  ]);

  const tableOk = !listRes.error && Array.isArray(listRes.data);
  const tableListings = tableOk
    ? normalizeListingRows(listRes.data as Record<string, unknown>[])
    : [];

  const backupPayload = (metaRes.data?.active_invoice ?? null) as {
    listings?: unknown[];
    listingsUpdatedAt?: number;
    explicitEmpty?: boolean;
  } | null;
  const backupOk = Boolean(
    !metaRes.error &&
      backupPayload &&
      Array.isArray(backupPayload.listings) &&
      typeof backupPayload.listingsUpdatedAt === 'number'
  );
  const backupListings = backupOk
    ? normalizeListingRows(backupPayload!.listings as Record<string, unknown>[])
    : [];
  const backupUpdatedAt = backupOk ? Number(backupPayload!.listingsUpdatedAt || 0) : 0;
  const backupExplicitEmpty = Boolean(backupPayload?.explicitEmpty);
  const tableMaxUpdatedAt = tableListings.reduce((m, l) => Math.max(m, l.updatedAt || 0), 0);

  if (!tableOk && !backupOk) return null;
  if (backupOk) {
    if (!tableOk) {
      return dedupeListingsByProduct(backupListings);
    }
    if (tableListings.length === 0 && backupListings.length > 0) {
      return dedupeListingsByProduct(backupListings);
    }
    if (backupListings.length > 0 && backupUpdatedAt > tableMaxUpdatedAt) {
      return dedupeListingsByProduct(backupListings);
    }
    if (backupListings.length === 0 && backupExplicitEmpty && backupUpdatedAt > tableMaxUpdatedAt) {
      return [];
    }
  }
  return dedupeListingsByProduct(tableListings);
}

export async function pushBrowserShopListings(
  listings: ShopProductListing[],
  deletedListing?: { listingId: string; productId?: string } | string
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured) return false;
  const storeId = getStoreId();
  const deduped = dedupeListingsByProduct(listings);
  const deletedListingId =
    typeof deletedListing === 'string' ? deletedListing : deletedListing?.listingId;
  const deletedProductId =
    typeof deletedListing === 'string' ? undefined : deletedListing?.productId;
  let ok = false;

  try {
    if (deduped.length > 0 || deletedListingId) {
      let existingExcluded: string[] = [];
      let existingConfig: ShopStorefrontConfig | undefined;
      try {
        const { data: metaData } = await client
          .from('pos_sync_meta')
          .select('active_invoice')
          .eq('store_id', `${storeId}::shop_state`)
          .maybeSingle();
        const prevPayload = (metaData?.active_invoice ?? null) as {
          excludedProductIds?: unknown[];
          storefrontConfig?: ShopStorefrontConfig;
        } | null;
        if (Array.isArray(prevPayload?.excludedProductIds)) {
          existingExcluded = prevPayload!.excludedProductIds.filter(
            (id): id is string => typeof id === 'string' && id.length > 0
          );
        }
        if (prevPayload?.storefrontConfig) {
          existingConfig = sanitizeStorefrontConfig(prevPayload.storefrontConfig);
        }
      } catch {
        // Ignore read failure before upsert
      }

      const activeSet = new Set(deduped.map((l) => l.productId));
      const nextExcluded = Array.from(
        new Set([
          ...existingExcluded.filter((pid) => !activeSet.has(pid)),
          ...(deletedProductId ? [deletedProductId] : []),
        ])
      );

      const { error: metaErr } = await client.from('pos_sync_meta').upsert(
        {
          store_id: `${storeId}::shop_state`,
          active_invoice: {
            listings: deduped,
            excludedProductIds: nextExcluded,
            listingsUpdatedAt: Date.now(),
            explicitEmpty: deduped.length === 0 && Boolean(deletedListingId),
            ...(existingConfig ? { storefrontConfig: existingConfig } : {}),
          },
          last_device_id: 'shop-state-backup',
          revision: Date.now(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'store_id' }
      );
      if (!metaErr) ok = true;
    }
  } catch {
    // Ignore
  }

  try {
    if (deletedListingId) {
      const { error: delErr } = await client
        .from('shop_listings')
        .delete()
        .eq('store_id', storeId)
        .eq('id', deletedListingId);
      if (!delErr) ok = true;
    } else if (deduped.length > 0) {
      const richRows = deduped.map((l) => ({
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
      let { error: upErr } = await client
        .from('shop_listings')
        .upsert(richRows, { onConflict: 'store_id,product_id' });
      if (upErr && /featured|badge_text|compare_at_price|column/i.test(upErr.message || '')) {
        const compatRows = deduped.map((l) => ({
          store_id: storeId,
          id: l.id,
          product_id: l.productId,
          description: l.description,
          category_override: l.categoryOverride ?? '',
          images: l.images,
          status: l.status,
          sort_order: l.sortOrder,
          created_at: l.createdAt,
          updated_at: l.updatedAt,
        }));
        const retry = await client
          .from('shop_listings')
          .upsert(compatRows, { onConflict: 'store_id,product_id' });
        upErr = retry.error;
      }
      if (!upErr) ok = true;
    }
  } catch {
    // Optional table may not be provisioned
  }

  return ok;
}

export async function pullBrowserStorefrontConfig(): Promise<ShopStorefrontConfig | null> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured) return null;
  const storeId = getStoreId();
  try {
    const { data, error } = await client
      .from('pos_sync_meta')
      .select('active_invoice')
      .eq('store_id', `${storeId}::shop_state`)
      .maybeSingle();
    if (error) return null;
    const payload = (data?.active_invoice ?? null) as {
      storefrontConfig?: Partial<ShopStorefrontConfig>;
    } | null;
    if (!payload?.storefrontConfig) return null;
    return sanitizeStorefrontConfig(payload.storefrontConfig);
  } catch {
    return null;
  }
}

export async function pushBrowserStorefrontConfig(
  config: ShopStorefrontConfig
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured) return false;
  const storeId = getStoreId();
  const cleanConfig = sanitizeStorefrontConfig({ ...config, updatedAt: Date.now() });
  try {
    const { data: metaData } = await client
      .from('pos_sync_meta')
      .select('active_invoice')
      .eq('store_id', `${storeId}::shop_state`)
      .maybeSingle();
    const prevPayload = (metaData?.active_invoice ?? {}) as Record<string, unknown>;
    const { error } = await client.from('pos_sync_meta').upsert(
      {
        store_id: `${storeId}::shop_state`,
        active_invoice: {
          ...prevPayload,
          storefrontConfig: cleanConfig,
        },
        last_device_id: 'shop-state-backup',
        revision: Date.now(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'store_id' }
    );
    return !error;
  } catch {
    return false;
  }
}

export function buildAdminViewsFromPos(
  listings: ShopProductListing[],
  posProducts: Product[]
): ShopAdminListingView[] {
  const posMap = new Map(posProducts.map((p) => [p.id, p]));
  return dedupeListingsByProduct(listings).map((listing) => {
    const posProd = posMap.get(listing.productId);
    const effectiveCategory =
      (listing.categoryOverride || posProd?.category || 'عام').trim() || 'عام';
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
  });
}

export async function uploadBrowserShopImageFallback(
  file: File
): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured) return null;
  const storeId = getStoreId();
  const ext =
    file.type === 'image/png'
      ? 'png'
      : file.type === 'image/webp'
      ? 'webp'
      : file.type === 'image/gif'
      ? 'gif'
      : 'jpg';
  const safeStem =
    file.name
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'product';
  const objectName = `${storeId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeStem}.${ext}`;
  try {
    const { error } = await client.storage
      .from('shop-product-images')
      .upload(objectName, file, { contentType: file.type || 'image/jpeg', upsert: false });
    if (error) return null;
    const { data } = client.storage.from('shop-product-images').getPublicUrl(objectName);
    return data?.publicUrl || null;
  } catch {
    return null;
  }
}

export async function fetchPublicCatalogFromBrowserFallback(): Promise<{
  store?: ShopStoreMeta;
  categories: string[];
  products: ShopProductDTO[];
} | null> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured) return null;
  const storeId = getStoreId();

  const [listings, storefrontConfig, prodRes, settingsRes] = await Promise.all([
    pullBrowserShopListingsRaw(),
    pullBrowserStorefrontConfig(),
    client.from('pos_products').select('*').eq('store_id', storeId),
    client.from('pos_settings').select('*').eq('store_id', storeId).maybeSingle(),
  ]);

  if (!listings || !Array.isArray(prodRes.data)) return null;
  const effectiveConfig = storefrontConfig ? sanitizeStorefrontConfig(storefrontConfig) : undefined;
  const hiddenCategorySet = new Set(
    (effectiveConfig?.hiddenCategories ?? []).map((c) => c.trim())
  );

  const posMap = new Map<string, Product>();
  for (const r of prodRes.data as Record<string, unknown>[]) {
    const hidden = Boolean(r.hidden);
    if (hidden) continue;
    const p: Product = {
      id: String(r.id),
      name: String(r.name || ''),
      category: String(r.category || 'عام'),
      company: r.company ? String(r.company) : undefined,
      itemType: (String(r.item_type || 'goods') as ProductItemType) || 'goods',
      sku: String(r.sku || ''),
      barcode: String(r.barcode || ''),
      extraBarcodes: Array.isArray(r.extra_barcodes) ? (r.extra_barcodes as string[]) : [],
      hidden,
      price: Number(r.price || 0),
      costPrice: Number(r.cost_price || 0),
      stock: Number(r.stock || 0),
      image: r.image ? String(r.image) : undefined,
      isShortcut: Boolean(r.is_shortcut),
      priceTiers: Array.isArray(r.price_tiers) ? (r.price_tiers as PriceTier[]) : [],
    };
    posMap.set(p.id, p);
  }

  const publishedRows: ShopProductDTO[] = [];
  const sortedPublished = listings
    .filter((l) => l.status === 'published')
    .sort((a, b) => {
      if (Boolean(a.featured) !== Boolean(b.featured)) return a.featured ? -1 : 1;
      return a.sortOrder - b.sortOrder || b.updatedAt - a.updatedAt;
    });

  for (const listing of sortedPublished) {
    const p = posMap.get(listing.productId);
    if (!p) continue;
    if (effectiveConfig?.hideOutOfStock && p.itemType !== 'service' && p.stock <= 0) continue;
    const effectiveCategory =
      (listing.categoryOverride || p.category || 'عام').trim() || 'عام';
    if (hiddenCategorySet.has(effectiveCategory)) continue;
    const gallery =
      listing.images.length > 0 ? listing.images : p.image ? [p.image] : [];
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
  const orderIdx = new Map((effectiveConfig?.categoryOrder ?? []).map((c, idx) => [c.trim(), idx]));
  const categories = rawCategories.sort((a, b) => {
    const ia = orderIdx.get(a);
    const ib = orderIdx.get(b);
    if (ia !== undefined && ib !== undefined) return ia - ib;
    if (ia !== undefined) return -1;
    if (ib !== undefined) return 1;
    return 0;
  });

  const sRow = settingsRes.data as Record<string, unknown> | null;
  const store: ShopStoreMeta | undefined = sRow || effectiveConfig
    ? {
        storeName:
          effectiveConfig?.storeNameOverride ||
          String(sRow?.store_name || 'الأميرة للهاتف النقال'),
        storeSubtitle: sanitizePublicStoreSubtitle(
          effectiveConfig?.storeSubtitleOverride || String(sRow?.store_subtitle || '')
        ),
        storePhone: effectiveConfig?.supportPhone || String(sRow?.store_phone || ''),
        storeAddress: String(sRow?.store_address || ''),
        taxEnabled: Boolean(sRow?.tax_enabled),
        taxRate: Number(sRow?.tax_rate ?? 0.15),
        storefrontConfig: effectiveConfig,
      }
    : undefined;

  return { store, categories, products: publishedRows };
}
