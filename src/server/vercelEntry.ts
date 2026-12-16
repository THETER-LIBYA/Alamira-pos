import type { Request, Response } from 'express';
import { createPosExpressApp } from './apiApp';

let app: ReturnType<typeof createPosExpressApp> | null = null;
let initError: string | null = null;

try {
  app = createPosExpressApp();
} catch (err) {
  initError = err instanceof Error ? err.stack || err.message : String(err);
  console.error('Vercel API initialization failed:', initError);
}

export const config = {
  api: {
    bodyParser: false,
  },
};

export default function handler(req: Request, res: Response) {
  if (!app) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        ok: false,
        error: 'API initialization failed',
        detail: initError,
      })
    );
    return;
  }
  return app(req, res);
}
