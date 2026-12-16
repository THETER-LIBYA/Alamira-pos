import type { Request, Response } from 'express';
import { createPosExpressApp } from '../src/server/apiApp';

const app = createPosExpressApp();

export const config = {
  api: {
    bodyParser: false,
  },
};

export default function handler(req: Request, res: Response) {
  return app(req, res);
}
