import express from 'express';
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
  NotificationItem,
  Product,
  PurchaseRecord,
  ReturnRecord,
  StoreUser,
  Supplier,
} from './src/types/pos';
import {
  calculateFinancialSummary,
  normalizeUserPermissions,
  syncSettingsWithActiveUser,
} from './src/utils/posEngine';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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

const DATA_DIR = path.resolve(__dirname, 'data');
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
  const tmpFile = `${DB_FILE}.tmp`;
  const payload: PosDatabaseState = {
    ...state,
    updatedAt: Date.now(),
  };
  fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '5mb' }));

  let db = readDatabase();

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, updatedAt: db.updatedAt });
  });

  // Get full POS state
  app.get('/api/pos/state', (_req, res) => {
    db = readDatabase();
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
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Retail POS server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
