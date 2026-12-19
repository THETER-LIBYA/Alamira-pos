import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const SHOP_DOMAIN_HEAD_SCRIPT = `<script>(function(){try{var h=(window.location.hostname||'').toLowerCase().split(':')[0];var p=(window.location.pathname||'/').toLowerCase();var s=!h||h==='localhost'||h==='127.0.0.1'||h.endsWith('.vercel.app')||h.endsWith('.run.app');var pos=/^(pos|admin|erp|cashier|system)\\./.test(h);var shopDom=!s&&!pos;var shopPath=p==='/shop'||p.indexOf('/shop/')===0;if(shopDom||shopPath){var t=document.getElementById('app-theme-color');var at=document.getElementById('app-apple-title');var ai=document.getElementById('app-apple-icon');var si=document.getElementById('app-svg-icon');if(t)t.setAttribute('content','#003D26');if(at)at.setAttribute('content','متجر الأميرة');if(ai)ai.setAttribute('href','/shop-apple-touch-icon.png');if(si)si.setAttribute('href','/shop-icon.svg');var mh=shopDom?'/api/shop/manifest.webmanifest':'/shop-manifest.webmanifest';var links=document.querySelectorAll('link[rel="manifest"]');if(links.length>0){links[0].setAttribute('href',mh);for(var i=1;i<links.length;i++){links[i].parentNode&&links[i].parentNode.removeChild(links[i]);}}else{var l=document.createElement('link');l.rel='manifest';l.href=mh;document.head.appendChild(l);}}}catch(e){}})();</script>`;

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: false,
        includeAssets: [
          'favicon.ico',
          'apple-touch-icon.png',
          'icon.svg',
          'logo.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'shop-apple-touch-icon.png',
          'shop-icon.svg',
          'shop-pwa-192x192.png',
          'shop-pwa-512x512.png',
          'shop-pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/',
          name: 'الأميرة للهاتف النقال | المنظومة',
          short_name: 'منظومة POS',
          description:
            'نظام الأميرة للهاتف النقال لنقاط البيع وإدارة المبيعات والمخزون والعملاء والحسابات.',
          lang: 'ar',
          dir: 'rtl',
          theme_color: '#211C50',
          background_color: '#F1F2FF',
          display: 'standalone',
          orientation: 'portrait',
          start_url: '/',
          scope: '/',
          categories: ['business', 'finance', 'productivity'],
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
          shortcuts: [
            {
              name: 'فاتورة مبيعات جديدة',
              short_name: 'بيع سريع',
              description: 'الانتقال المباشر إلى شاشة نقطة البيع',
              url: '/?section=sales_invoice',
              icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
            },
            {
              name: 'المخزون والأصناف',
              short_name: 'المخزون',
              description: 'إدارة بطاقات الأصناف والجرد',
              url: '/?section=inventory_cards',
              icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
            },
            {
              name: 'التقارير والأرباح',
              short_name: 'التقارير',
              description: 'عرض المبيعات وصافي الأرباح',
              url: '/?section=reports',
              icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
            },
          ],
        },
        workbox: {
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,jpg,webp,woff,woff2}'],
          globIgnores: ['**/shop-sw.js', '**/shop-manifest.webmanifest', '**/shop.html'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [
            /^\/api\//,
            /^\/shop(\/|$)/,
            /^\/shop\.html$/,
            /^\/shop-manifest\.webmanifest$/,
            /^\/shop-sw\.js$/,
          ],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      // Keep POS manifest (/manifest.webmanifest) strictly on index.html and
      // Shop manifest (/shop-manifest.webmanifest) strictly on shop.html.
      {
        name: 'dual-pwa-html-isolation',
        enforce: 'post',
        transformIndexHtml: {
          order: 'post',
          handler(html, ctx) {
            // Strip vite-plugin-pwa's eager dev-ready HMR script; it calls import.meta.hot.send()
            // before WS connect (and when DISABLE_HMR=true), throwing SendBeforeConnectError in Vite 8.
            // Our app registers the SW explicitly via virtual:pwa-register in usePWAInstall.ts.
            const cleanedHtml = html.replace(
              /<script[^>]*id=["']vite-plugin-pwa:register-dev-sw["'][^>]*>[\s\S]*?<\/script>\s*/gi,
              ''
            );
            const isShopEntry =
              cleanedHtml.includes('href="/shop-manifest.webmanifest"') ||
              ctx.filename?.endsWith('shop.html') ||
              ctx.path === '/shop.html' ||
              ctx.path === '/shop' ||
              ctx.path?.startsWith('/shop/') ||
              ctx.originalUrl?.startsWith('/shop');
            if (isShopEntry) {
              const stripped = cleanedHtml.replace(
                /<link[^>]*href=["']\/manifest\.webmanifest["'][^>]*>\s*/gi,
                ''
              );
              if (/href=["']\/shop-manifest\.webmanifest["']/i.test(stripped)) {
                return stripped;
              }
              return stripped.replace(
                /<\/head>/i,
                '  <link rel="manifest" href="/shop-manifest.webmanifest" id="app-manifest-link" />\n  </head>'
              );
            }
            // For index.html, ensure custom-domain Shop PWA detection runs AFTER VitePWA injects manifest
            if (
              !cleanedHtml.includes('app-manifest-link') ||
              cleanedHtml.includes('href="/manifest.webmanifest"')
            ) {
              return cleanedHtml.replace(/<\/head>/i, `  ${SHOP_DOMAIN_HEAD_SCRIPT}\n  </head>`);
            }
            return cleanedHtml;
          },
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    build: {
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
          shop: path.resolve(__dirname, 'shop.html'),
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
