import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { createPosExpressApp, type PosDatabaseState } from './src/server/apiApp';
import { isShopOnlyHost } from './src/utils/domainRouting';

export { createPosExpressApp, type PosDatabaseState };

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

    // Serve isolated shop.html for /shop routes and shop-only custom domains in dev
    app.use(async (req, res, next) => {
      if (req.method !== 'GET') return next();
      const reqPath = (req.path || '/').toLowerCase();
      if (
        reqPath.startsWith('/api/') ||
        reqPath.startsWith('/@') ||
        reqPath.startsWith('/src/') ||
        reqPath.startsWith('/node_modules/') ||
        reqPath.includes('.')
      ) {
        return next();
      }
      const isShopRequest =
        reqPath === '/shop' ||
        reqPath.startsWith('/shop/') ||
        isShopOnlyHost(req.hostname);
      if (!isShopRequest) return next();
      try {
        const shopHtmlPath = path.resolve(process.cwd(), 'shop.html');
        const rawHtml = fs.readFileSync(shopHtmlPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(transformed);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get(/^\/shop(\/.*)?$/, (_req, res) => {
      res.sendFile(path.join(distPath, 'shop.html'));
    });
    app.get(/.*/, (req, res) => {
      const targetHtml = isShopOnlyHost(req.hostname) ? 'shop.html' : 'index.html';
      res.sendFile(path.join(distPath, targetHtml));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Retail POS server listening on http://0.0.0.0:${PORT}`);
  });
}

if (!process.env.VERCEL && !process.env.AWS_LAMBDA_FUNCTION_NAME) {
  startServer().catch((err) => {
    console.error('Fatal server startup error:', err);
    process.exit(1);
  });
}
