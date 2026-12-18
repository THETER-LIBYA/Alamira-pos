-- ============================================================================
-- منظومة الأميرة للهاتف النقال - المخطط العلاقي الكامل لقاعدة بيانات Supabase
-- يشمل جميع الجداول، الصلاحيات، الفهارس، سياسات الأمان RLS، والمزامنة الفورية Realtime
-- انسخ هذا الملف بالكامل والصقه في (Supabase -> SQL Editor) ثم اضغط Run
-- ============================================================================

-- 1. إعدادات المتجر ونقطة البيع
CREATE TABLE IF NOT EXISTS public.pos_settings (
  store_id TEXT PRIMARY KEY DEFAULT 'default-store',
  store_name TEXT NOT NULL DEFAULT 'الأميرة للهاتف النقال',
  store_subtitle TEXT NOT NULL DEFAULT 'نظام نقاط بيع وإدارة الأعمال',
  store_phone TEXT NOT NULL DEFAULT '',
  store_address TEXT NOT NULL DEFAULT '',
  invoice_footer_note TEXT NOT NULL DEFAULT '',
  cashier_name TEXT NOT NULL DEFAULT 'سالم',
  cashier_role TEXT NOT NULL DEFAULT 'مدير نقطة البيع',
  is_online BOOLEAN NOT NULL DEFAULT true,
  allow_negative_stock BOOLEAN NOT NULL DEFAULT false,
  allow_price_override BOOLEAN NOT NULL DEFAULT true,
  allow_discount BOOLEAN NOT NULL DEFAULT true,
  allow_returns BOOLEAN NOT NULL DEFAULT true,
  can_view_home_dashboard BOOLEAN NOT NULL DEFAULT true,
  can_view_profits BOOLEAN NOT NULL DEFAULT true,
  can_view_financials BOOLEAN NOT NULL DEFAULT true,
  can_manage_inventory BOOLEAN NOT NULL DEFAULT true,
  can_manage_purchases BOOLEAN NOT NULL DEFAULT true,
  can_manage_users BOOLEAN NOT NULL DEFAULT true,
  can_manage_settings BOOLEAN NOT NULL DEFAULT true,
  tax_enabled BOOLEAN NOT NULL DEFAULT true,
  tax_rate NUMERIC(6,4) NOT NULL DEFAULT 0.15,
  opening_cash NUMERIC(14,2) NOT NULL DEFAULT 1500.00,
  sound_alerts BOOLEAN NOT NULL DEFAULT true,
  push_notifications BOOLEAN NOT NULL DEFAULT false,
  printer_paper_width TEXT NOT NULL DEFAULT '80mm',
  auto_print_on_sale BOOLEAN NOT NULL DEFAULT false,
  open_cash_drawer_on_print BOOLEAN NOT NULL DEFAULT true,
  scanner_beep_enabled BOOLEAN NOT NULL DEFAULT true,
  next_invoice_seq INTEGER NOT NULL DEFAULT 126,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. المستخدمون والصلاحيات التفصيلية (RBAC)
CREATE TABLE IF NOT EXISTS public.pos_users (
  store_id TEXT NOT NULL DEFAULT 'default-store',
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  pin TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  can_override_price BOOLEAN NOT NULL DEFAULT false,
  can_negative_stock BOOLEAN NOT NULL DEFAULT false,
  can_give_discount BOOLEAN NOT NULL DEFAULT true,
  can_process_returns BOOLEAN NOT NULL DEFAULT false,
  can_view_home_dashboard BOOLEAN NOT NULL DEFAULT true,
  can_view_profits BOOLEAN NOT NULL DEFAULT false,
  can_view_financials BOOLEAN NOT NULL DEFAULT false,
  can_manage_inventory BOOLEAN NOT NULL DEFAULT false,
  can_manage_purchases BOOLEAN NOT NULL DEFAULT false,
  can_manage_users BOOLEAN NOT NULL DEFAULT false,
  can_manage_settings BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (store_id, id)
);

-- 3. بطاقات الأصناف والمخزون والباركود وشرائح الأسعار
CREATE TABLE IF NOT EXISTS public.pos_products (
  store_id TEXT NOT NULL DEFAULT 'default-store',
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'عام',
  company TEXT NOT NULL DEFAULT '',
  item_type TEXT NOT NULL DEFAULT 'goods',
  sku TEXT NOT NULL DEFAULT '',
  barcode TEXT NOT NULL DEFAULT '',
  extra_barcodes JSONB NOT NULL DEFAULT '[]'::jsonb,
  hidden BOOLEAN NOT NULL DEFAULT false,
  price NUMERIC(14,2) NOT NULL DEFAULT 0,
  wholesale_price NUMERIC(14,2),
  min_price NUMERIC(14,2),
  cost_price NUMERIC(14,2) NOT NULL DEFAULT 0,
  last_cost NUMERIC(14,2),
  avg_cost NUMERIC(14,2),
  stock INTEGER NOT NULL DEFAULT 0,
  location TEXT NOT NULL DEFAULT '',
  expiry_date TEXT NOT NULL DEFAULT '',
  price_tiers JSONB NOT NULL DEFAULT '[]'::jsonb,
  image TEXT NOT NULL DEFAULT '',
  is_shortcut BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (store_id, id)
);

-- 4. العملاء والذمم المدينة
CREATE TABLE IF NOT EXISTS public.pos_customers (
  store_id TEXT NOT NULL DEFAULT 'default-store',
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  balance NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_purchases NUMERIC(14,2) NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (store_id, id)
);

-- 5. الموردون والذمم الدائنة
CREATE TABLE IF NOT EXISTS public.pos_suppliers (
  store_id TEXT NOT NULL DEFAULT 'default-store',
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  balance NUMERIC(14,2) NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (store_id, id)
);

-- 6. فواتير المبيعات (المعتمدة والمرتجعة والمسودات المحفوظة)
CREATE TABLE IF NOT EXISTS public.pos_invoices (
  store_id TEXT NOT NULL DEFAULT 'default-store',
  id TEXT NOT NULL,
  number TEXT NOT NULL,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  customer_id TEXT,
  customer_name TEXT,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  discount_type TEXT NOT NULL DEFAULT 'fixed',
  discount_value NUMERIC(14,2) NOT NULL DEFAULT 0,
  tax_rate NUMERIC(6,4) NOT NULL DEFAULT 0.15,
  payment_method TEXT NOT NULL DEFAULT 'cash',
  paid_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  has_custom_paid BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'completed',
  notes TEXT NOT NULL DEFAULT '',
  created_at BIGINT NOT NULL DEFAULT 0,
  completed_at BIGINT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (store_id, id)
);

-- 7. مرتجعات المبيعات
CREATE TABLE IF NOT EXISTS public.pos_returns (
  store_id TEXT NOT NULL DEFAULT 'default-store',
  id TEXT NOT NULL,
  invoice_id TEXT,
  invoice_number TEXT NOT NULL,
  customer_id TEXT,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  refund_total NUMERIC(14,2) NOT NULL DEFAULT 0,
  tax_refunded NUMERIC(14,2),
  cash_refunded NUMERIC(14,2),
  credit_reduced NUMERIC(14,2),
  reason TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (store_id, id)
);

-- 8. فواتير ومرتجعات المشتريات
CREATE TABLE IF NOT EXISTS public.pos_purchases (
  store_id TEXT NOT NULL DEFAULT 'default-store',
  id TEXT NOT NULL,
  number TEXT NOT NULL,
  order_number INTEGER,
  supplier_id TEXT,
  supplier_name TEXT NOT NULL,
  supplier_ref TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_cost NUMERIC(14,2) NOT NULL DEFAULT 0,
  paid_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  withdraw_from_cash BOOLEAN NOT NULL DEFAULT true,
  is_paid BOOLEAN NOT NULL DEFAULT true,
  is_return BOOLEAN NOT NULL DEFAULT false,
  notes TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (store_id, id)
);

-- 9. سجل التالف المخزني
CREATE TABLE IF NOT EXISTS public.pos_damaged_records (
  store_id TEXT NOT NULL DEFAULT 'default-store',
  id TEXT NOT NULL,
  number TEXT NOT NULL,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_cost NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_loss NUMERIC(14,2) NOT NULL DEFAULT 0,
  reason TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (store_id, id)
);

-- 10. السندات والحركات المالية (قبض، دفع، مصاريف، مسحوبات، سحب مصرفي)
CREATE TABLE IF NOT EXISTS public.pos_vouchers (
  store_id TEXT NOT NULL DEFAULT 'default-store',
  id TEXT NOT NULL,
  number TEXT NOT NULL,
  type TEXT NOT NULL,
  amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  party_name TEXT NOT NULL,
  customer_id TEXT,
  supplier_id TEXT,
  note TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  created_at BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (store_id, id)
);

-- 11. سجل إقفالات نهاية اليوم (Z-Report)
CREATE TABLE IF NOT EXISTS public.pos_eod_closings (
  store_id TEXT NOT NULL DEFAULT 'default-store',
  id TEXT NOT NULL,
  number TEXT NOT NULL,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  cashier_name TEXT NOT NULL,
  expected_cash NUMERIC(14,2) NOT NULL DEFAULT 0,
  actual_cash NUMERIC(14,2) NOT NULL DEFAULT 0,
  variance NUMERIC(14,2) NOT NULL DEFAULT 0,
  net_sales NUMERIC(14,2) NOT NULL DEFAULT 0,
  net_profit NUMERIC(14,2) NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  created_at BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (store_id, id)
);

-- 12. سجل الإشعارات الذكية
CREATE TABLE IF NOT EXISTS public.pos_notifications (
  store_id TEXT NOT NULL DEFAULT 'default-store',
  id TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  time TEXT NOT NULL,
  read BOOLEAN NOT NULL DEFAULT false,
  type TEXT NOT NULL DEFAULT 'system',
  priority TEXT NOT NULL DEFAULT 'info',
  action_section TEXT,
  action_label TEXT,
  created_at BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (store_id, id)
);

-- 13. مرجع المزامنة الفورية والفاتورة الجارية
CREATE TABLE IF NOT EXISTS public.pos_sync_meta (
  store_id TEXT PRIMARY KEY DEFAULT 'default-store',
  active_invoice JSONB,
  last_device_id TEXT NOT NULL DEFAULT '',
  revision BIGINT NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- فهارس لتسريع الاستعلامات والبحث
CREATE INDEX IF NOT EXISTS idx_pos_products_barcode ON public.pos_products (store_id, barcode);
CREATE INDEX IF NOT EXISTS idx_pos_invoices_status ON public.pos_invoices (store_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pos_vouchers_created ON public.pos_vouchers (store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pos_notifications_created ON public.pos_notifications (store_id, created_at DESC);

-- ============================================================================
-- سياسات الأمان على مستوى الصفوف (Row Level Security)
-- ============================================================================
ALTER TABLE public.pos_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_damaged_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_vouchers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_eod_closings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_sync_meta ENABLE ROW LEVEL SECURITY;

-- سياسات التشغيل لمتجر محدد (store_id) للمستخدمين المصرّح لهم أو جلسة المتجر
-- ملاحظة أمنية: إذا أردت قصر الوصول على المستخدمين المسجلين بحساب بريد عبر Supabase Auth فقط،
-- استبدل (true) بـ (auth.role() = 'authenticated') في السياسات أدناه.
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'pos_settings',
    'pos_users',
    'pos_products',
    'pos_customers',
    'pos_suppliers',
    'pos_invoices',
    'pos_returns',
    'pos_purchases',
    'pos_damaged_records',
    'pos_vouchers',
    'pos_eod_closings',
    'pos_notifications',
    'pos_sync_meta'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS "allow_store_access_%I" ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "allow_store_access_%I" ON public.%I FOR ALL USING (store_id IS NOT NULL AND length(store_id) > 0) WITH CHECK (store_id IS NOT NULL AND length(store_id) > 0)',
      tbl,
      tbl
    );
  END LOOP;
END $$;

-- ============================================================================
-- تفعيل البث اللحظي (Supabase Realtime) لتحديث الأجهزة فوراً عند أي عملية بيع أو تعديل
-- ============================================================================
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'pos_settings',
    'pos_users',
    'pos_products',
    'pos_customers',
    'pos_suppliers',
    'pos_invoices',
    'pos_returns',
    'pos_purchases',
    'pos_damaged_records',
    'pos_vouchers',
    'pos_eod_closings',
    'pos_notifications',
    'pos_sync_meta'
  ] LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    EXCEPTION WHEN duplicate_object THEN
      NULL;
    END;
  END LOOP;
END $$;

-- ============================================================================
-- جداول المتجر الإلكتروني (/shop) ومحفظة الزبائن وبوابة MyPay
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.shop_customers (
  store_id TEXT NOT NULL DEFAULT 'default-store',
  id TEXT NOT NULL,
  phone TEXT NOT NULL,
  full_name TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'طرابلس',
  wallet_balance NUMERIC NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL,
  last_login_at BIGINT NOT NULL,
  PRIMARY KEY (store_id, id)
);

CREATE TABLE IF NOT EXISTS public.shop_wallet_transactions (
  store_id TEXT NOT NULL DEFAULT 'default-store',
  id TEXT NOT NULL,
  customer_id TEXT NOT NULL,
  type TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  balance_after NUMERIC NOT NULL,
  reference TEXT NOT NULL,
  gateway TEXT,
  note TEXT NOT NULL DEFAULT '',
  created_at BIGINT NOT NULL,
  PRIMARY KEY (store_id, id)
);

CREATE TABLE IF NOT EXISTS public.shop_orders (
  store_id TEXT NOT NULL DEFAULT 'default-store',
  id TEXT NOT NULL,
  order_number TEXT NOT NULL,
  customer_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  city TEXT NOT NULL,
  shipping_address TEXT NOT NULL,
  notes TEXT,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal NUMERIC NOT NULL DEFAULT 0,
  delivery_fee NUMERIC NOT NULL DEFAULT 0,
  tax_amount NUMERIC NOT NULL DEFAULT 0,
  grand_total NUMERIC NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL,
  payment_status TEXT NOT NULL,
  fulfillment_status TEXT NOT NULL,
  gateway TEXT,
  mypay_token TEXT,
  mypay_custom TEXT,
  pos_invoice_id TEXT,
  stock_deducted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  PRIMARY KEY (store_id, id)
);

ALTER TABLE public.shop_orders
  ADD COLUMN IF NOT EXISTS delivery_fee NUMERIC NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.shop_listings (
  store_id TEXT NOT NULL DEFAULT 'default-store',
  id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category_override TEXT NOT NULL DEFAULT '',
  images JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'draft',
  sort_order INTEGER NOT NULL DEFAULT 0,
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  badge_text TEXT,
  compare_at_price NUMERIC(14,2),
  created_at BIGINT NOT NULL DEFAULT 0,
  updated_at BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (store_id, id),
  UNIQUE (store_id, product_id)
);

ALTER TABLE public.shop_listings
  ADD COLUMN IF NOT EXISTS featured BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS badge_text TEXT,
  ADD COLUMN IF NOT EXISTS compare_at_price NUMERIC(14,2);

CREATE TABLE IF NOT EXISTS public.shop_wallet_topups (
  store_id TEXT NOT NULL DEFAULT 'default-store',
  id TEXT NOT NULL,
  custom TEXT NOT NULL,
  customer_id TEXT NOT NULL,
  phone TEXT NOT NULL,
  amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  gateway TEXT NOT NULL,
  mypay_token TEXT,
  payment_url TEXT,
  environment TEXT NOT NULL DEFAULT 'sandbox',
  status TEXT NOT NULL DEFAULT 'pending',
  trx_ref TEXT,
  created_at BIGINT NOT NULL DEFAULT 0,
  paid_at BIGINT,
  PRIMARY KEY (store_id, id),
  UNIQUE (store_id, custom)
);

CREATE TABLE IF NOT EXISTS public.shop_otp_challenges (
  store_id TEXT NOT NULL DEFAULT 'default-store',
  phone TEXT NOT NULL,
  salt TEXT NOT NULL,
  pin_hash TEXT NOT NULL,
  expires_at BIGINT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_sent_at BIGINT NOT NULL,
  resala_pin_id TEXT,
  PRIMARY KEY (store_id, phone)
);

CREATE INDEX IF NOT EXISTS idx_shop_customers_phone ON public.shop_customers (store_id, phone);
CREATE INDEX IF NOT EXISTS idx_shop_wallet_tx_customer ON public.shop_wallet_transactions (store_id, customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_shop_orders_customer ON public.shop_orders (store_id, customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_shop_listings_status ON public.shop_listings (store_id, status, sort_order ASC, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_shop_wallet_topups_token ON public.shop_wallet_topups (store_id, mypay_token);

ALTER TABLE public.shop_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_wallet_topups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_otp_challenges ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'shop_customers',
    'shop_wallet_transactions',
    'shop_orders',
    'shop_listings',
    'shop_wallet_topups'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS "allow_store_access_%I" ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "allow_store_access_%I" ON public.%I FOR ALL USING (store_id IS NOT NULL AND length(store_id) > 0) WITH CHECK (store_id IS NOT NULL AND length(store_id) > 0)',
      tbl,
      tbl
    );
  END LOOP;

  -- Restrict OTP challenge hashes strictly to backend service_role
  DROP POLICY IF EXISTS "allow_store_access_shop_otp_challenges" ON public.shop_otp_challenges;
  DROP POLICY IF EXISTS "service_only_shop_otp_challenges" ON public.shop_otp_challenges;
  CREATE POLICY "service_only_shop_otp_challenges"
    ON public.shop_otp_challenges
    FOR ALL
    USING (auth.role() = 'service_role')
    WITH CHECK (auth.role() = 'service_role');
END $$;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['shop_listings', 'shop_orders'] LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    EXCEPTION WHEN duplicate_object THEN
      NULL;
    END;
  END LOOP;
END $$;

-- ============================================================================
-- حاوية تخزين صور منتجات المتجر (Supabase Storage: shop-product-images)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'shop-product-images',
  'shop-product-images',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

DO $$
BEGIN
  DROP POLICY IF EXISTS "Public read shop product images" ON storage.objects;
  CREATE POLICY "Public read shop product images"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'shop-product-images');

  DROP POLICY IF EXISTS "Upload shop product images" ON storage.objects;
  CREATE POLICY "Upload shop product images"
    ON storage.objects FOR INSERT
    WITH CHECK (bucket_id = 'shop-product-images');

  DROP POLICY IF EXISTS "Delete shop product images" ON storage.objects;
  CREATE POLICY "Delete shop product images"
    ON storage.objects FOR DELETE
    USING (bucket_id = 'shop-product-images');
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

-- ============================================================================
-- دوال ذرية لمنع البيع المتزامن والمخزون السالب (Atomic Stock Concurrency RPC)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.deduct_pos_product_stock(
  p_store_id TEXT,
  p_product_id TEXT,
  p_qty INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_stock INTEGER;
  v_type TEXT;
BEGIN
  IF p_qty IS NULL OR p_qty <= 0 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_qty');
  END IF;

  SELECT stock, item_type INTO v_stock, v_type
  FROM public.pos_products
  WHERE store_id = p_store_id AND id = p_product_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_found');
  END IF;

  IF COALESCE(v_type, 'goods') = 'service' THEN
    RETURN jsonb_build_object('ok', true, 'remaining_stock', v_stock);
  END IF;

  IF v_stock < p_qty THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'insufficient_stock', 'available', v_stock);
  END IF;

  UPDATE public.pos_products
  SET stock = stock - p_qty,
      updated_at = NOW()
  WHERE store_id = p_store_id AND id = p_product_id;

  RETURN jsonb_build_object('ok', true, 'remaining_stock', v_stock - p_qty);
END;
$$;

CREATE OR REPLACE FUNCTION public.restore_pos_product_stock(
  p_store_id TEXT,
  p_product_id TEXT,
  p_qty INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_stock INTEGER;
BEGIN
  IF p_qty IS NULL OR p_qty <= 0 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_qty');
  END IF;

  UPDATE public.pos_products
  SET stock = stock + p_qty,
      updated_at = NOW()
  WHERE store_id = p_store_id AND id = p_product_id
    AND COALESCE(item_type, 'goods') <> 'service'
  RETURNING stock INTO v_stock;

  RETURN jsonb_build_object('ok', true, 'remaining_stock', COALESCE(v_stock, 0));
END;
$$;

