export type DomainMode = 'shop' | 'pos' | 'path';

export function normalizeHostname(rawHost: string | undefined | null): string {
  return (rawHost || '')
    .trim()
    .toLowerCase()
    .split(',')[0]
    .trim()
    .split(':')[0]
    .replace(/\.$/, '');
}

function readEnvSetting(viteKey: string, nodeKey: string): string {
  try {
    const metaEnv = (import.meta as unknown as { env?: Record<string, unknown> })?.env;
    if (metaEnv && typeof metaEnv[viteKey] === 'string' && metaEnv[viteKey]) {
      return String(metaEnv[viteKey]);
    }
  } catch {
    // Ignore when import.meta.env is unavailable
  }
  if (typeof process !== 'undefined' && process.env) {
    const val = process.env[nodeKey] || process.env[viteKey];
    if (typeof val === 'string' && val) return val;
  }
  return '';
}

function parseHostList(raw: string): Set<string> {
  const out = new Set<string>();
  for (const part of raw.split(',')) {
    const normalized = normalizeHostname(part);
    if (normalized) {
      out.add(normalized);
      if (normalized.startsWith('www.')) {
        out.add(normalized.slice(4));
      } else if (normalized.split('.').length === 2) {
        out.add(`www.${normalized}`);
      }
    }
  }
  return out;
}

/**
 * Multi-tenant, domain-agnostic routing resolver (never tied to any single store domain):
 * - Optional env overrides: VITE_SHOP_DOMAINS / SHOP_DOMAINS, VITE_POS_DOMAINS / POS_DOMAINS,
 *   VITE_CUSTOM_DOMAIN_DEFAULT / CUSTOM_DOMAIN_DEFAULT ('shop' | 'path')
 * - Subdomain conventions for any custom domain:
 *   - pos.* / admin.* / erp.* / cashier.* / system.* -> POS at / (/shop fallback kept)
 *   - shop.* / store.* -> Storefront directly at /
 * - Preview / local / default *.vercel.app hosts -> path-based (/ = POS, /shop = Storefront)
 * - Any other custom domain (e.g. www.any-store.ly / any-store.com) -> defaults to 'shop' (or 'path' if configured)
 */
export function resolveDomainMode(hostname: string | undefined | null): DomainMode {
  const clean = normalizeHostname(hostname);
  if (!clean) return 'path';

  const explicitShop = parseHostList(readEnvSetting('VITE_SHOP_DOMAINS', 'SHOP_DOMAINS'));
  if (explicitShop.has(clean)) return 'shop';

  const explicitPos = parseHostList(readEnvSetting('VITE_POS_DOMAINS', 'POS_DOMAINS'));
  if (explicitPos.has(clean)) return 'pos';

  if (
    clean === 'localhost' ||
    clean === '127.0.0.1' ||
    clean.endsWith('.run.app') ||
    clean.endsWith('.vercel.app')
  ) {
    return 'path';
  }

  if (clean.startsWith('shop.') || clean.startsWith('store.')) {
    return 'shop';
  }

  if (
    clean.startsWith('pos.') ||
    clean.startsWith('admin.') ||
    clean.startsWith('erp.') ||
    clean.startsWith('cashier.') ||
    clean.startsWith('system.')
  ) {
    return 'pos';
  }

  const fallbackDefault = readEnvSetting(
    'VITE_CUSTOM_DOMAIN_DEFAULT',
    'CUSTOM_DOMAIN_DEFAULT'
  )
    .trim()
    .toLowerCase();
  if (fallbackDefault === 'path') {
    return 'path';
  }

  return 'shop';
}

export function isShopOnlyHost(hostname: string | undefined | null): boolean {
  return resolveDomainMode(hostname) === 'shop';
}

export function getShopBasePath(hostname: string | undefined | null): '/' | '/shop' {
  return isShopOnlyHost(hostname) ? '/' : '/shop';
}
