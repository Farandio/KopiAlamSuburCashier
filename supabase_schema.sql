-- Supabase PostgreSQL Schema for Multi-Tenant POS SaaS
-- Jalankan script ini di SQL Editor Supabase Anda

-- 1. Tenants (Merchants)
CREATE TABLE IF NOT EXISTS public.tenants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    subscription_status TEXT DEFAULT 'trial',
    expiry_date TIMESTAMPTZ NOT NULL,
    tax_rate REAL DEFAULT 0,
    currency TEXT DEFAULT 'IDR',
    address TEXT,
    phone TEXT,
    bank_name TEXT,
    bank_account_name TEXT,
    bank_account_number TEXT,
    qris_enabled BOOLEAN DEFAULT true,
    qris_image_url TEXT,
    logo_url TEXT,
    receipt_footer TEXT DEFAULT 'Terima Kasih',
    auto_print BOOLEAN DEFAULT false,
    plan_name TEXT DEFAULT 'Trial',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 1.5 Categories
CREATE TABLE IF NOT EXISTS public.categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    UNIQUE(tenant_id, name)
);

-- 1.8 Outlets
CREATE TABLE IF NOT EXISTS public.outlets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    address TEXT,
    phone TEXT,
    is_main INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Profiles (Pengganti tabel users, terhubung ke Supabase Auth)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    whatsapp TEXT,
    role TEXT NOT NULL DEFAULT 'cashier',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Products
CREATE TABLE IF NOT EXISTS public.products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    price REAL NOT NULL,
    stock INTEGER DEFAULT 0,
    category TEXT,
    image_url TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Transactions
CREATE TABLE IF NOT EXISTS public.transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.profiles(id),
    total_amount REAL NOT NULL,
    payment_method TEXT,
    status TEXT DEFAULT 'completed',
    customer_id UUID,
    customer_name TEXT,
    customer_phone TEXT,
    discount_name TEXT,
    discount_amount REAL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Transaction Items
CREATE TABLE IF NOT EXISTS public.transaction_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_id UUID REFERENCES public.transactions(id) ON DELETE CASCADE,
    product_id UUID REFERENCES public.products(id),
    quantity INTEGER NOT NULL,
    price_at_time REAL NOT NULL
);

-- 6. Shifts (Manajemen Shift Kasir)
CREATE TABLE IF NOT EXISTS public.shifts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.profiles(id),
    outlet_id UUID REFERENCES public.outlets(id),
    start_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    end_time TIMESTAMPTZ,
    starting_cash REAL NOT NULL DEFAULT 0,
    expected_cash REAL NOT NULL DEFAULT 0,
    actual_cash REAL,
    difference REAL,
    status TEXT DEFAULT 'open',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Customers
CREATE TABLE IF NOT EXISTS public.customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    address TEXT,
    city TEXT,
    birth_date DATE,
    gender TEXT,
    customer_type TEXT DEFAULT 'Regular',
    notes TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Expenses
CREATE TABLE IF NOT EXISTS public.expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
    amount REAL NOT NULL,
    category TEXT NOT NULL,
    description TEXT,
    expense_date DATE DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ROW LEVEL SECURITY (RLS) --
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outlets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transaction_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;

-- Fungsi Bypass untuk membaca Tenant ID secara aman (mencegah infinite recursion)
CREATE OR REPLACE FUNCTION public.get_auth_tenant_id()
RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
AS $$
  SELECT tenant_id FROM public.profiles WHERE id = auth.uid();
$$;

-- RLS POLICIES --

-- Profiles: Dibuat terbuka untuk auth user agar tidak terjadi looping saat get_auth_tenant_id dipanggil
DROP POLICY IF EXISTS "Profiles view policy" ON public.profiles;
DROP POLICY IF EXISTS "Profiles can view own tenant data" ON public.profiles;
CREATE POLICY "Profiles view policy" ON public.profiles
    FOR SELECT USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "Profiles insert policy" ON public.profiles;
CREATE POLICY "Profiles insert policy" ON public.profiles FOR INSERT WITH CHECK (tenant_id = public.get_auth_tenant_id());
DROP POLICY IF EXISTS "Profiles update policy" ON public.profiles;
CREATE POLICY "Profiles update policy" ON public.profiles FOR UPDATE USING (tenant_id = public.get_auth_tenant_id());
DROP POLICY IF EXISTS "Profiles delete policy" ON public.profiles;
CREATE POLICY "Profiles delete policy" ON public.profiles FOR DELETE USING (tenant_id = public.get_auth_tenant_id());

-- Tenants
DROP POLICY IF EXISTS "Tenants view policy" ON public.tenants;
CREATE POLICY "Tenants view policy" ON public.tenants
    FOR SELECT USING (id = public.get_auth_tenant_id());
DROP POLICY IF EXISTS "Tenants update policy" ON public.tenants;
CREATE POLICY "Tenants update policy" ON public.tenants
    FOR UPDATE USING (id = public.get_auth_tenant_id());

-- Products
DROP POLICY IF EXISTS "Products view policy" ON public.products;
CREATE POLICY "Products view policy" ON public.products FOR SELECT USING (tenant_id = public.get_auth_tenant_id());
DROP POLICY IF EXISTS "Products insert policy" ON public.products;
CREATE POLICY "Products insert policy" ON public.products FOR INSERT WITH CHECK (tenant_id = public.get_auth_tenant_id());
DROP POLICY IF EXISTS "Products update policy" ON public.products;
CREATE POLICY "Products update policy" ON public.products FOR UPDATE USING (tenant_id = public.get_auth_tenant_id());
DROP POLICY IF EXISTS "Products delete policy" ON public.products;
CREATE POLICY "Products delete policy" ON public.products FOR DELETE USING (tenant_id = public.get_auth_tenant_id());

-- Categories
DROP POLICY IF EXISTS "Categories view policy" ON public.categories;
CREATE POLICY "Categories view policy" ON public.categories FOR SELECT USING (tenant_id = public.get_auth_tenant_id());
DROP POLICY IF EXISTS "Categories insert policy" ON public.categories;
CREATE POLICY "Categories insert policy" ON public.categories FOR INSERT WITH CHECK (tenant_id = public.get_auth_tenant_id());
DROP POLICY IF EXISTS "Categories delete policy" ON public.categories;
CREATE POLICY "Categories delete policy" ON public.categories FOR DELETE USING (tenant_id = public.get_auth_tenant_id());

-- Outlets
DROP POLICY IF EXISTS "Outlets view policy" ON public.outlets;
CREATE POLICY "Outlets view policy" ON public.outlets FOR SELECT USING (tenant_id = public.get_auth_tenant_id());
DROP POLICY IF EXISTS "Outlets insert policy" ON public.outlets;
CREATE POLICY "Outlets insert policy" ON public.outlets FOR INSERT WITH CHECK (tenant_id = public.get_auth_tenant_id());
DROP POLICY IF EXISTS "Outlets update policy" ON public.outlets;
CREATE POLICY "Outlets update policy" ON public.outlets FOR UPDATE USING (tenant_id = public.get_auth_tenant_id());
DROP POLICY IF EXISTS "Outlets delete policy" ON public.outlets;
CREATE POLICY "Outlets delete policy" ON public.outlets FOR DELETE USING (tenant_id = public.get_auth_tenant_id());

-- Transactions
DROP POLICY IF EXISTS "Transactions view policy" ON public.transactions;
CREATE POLICY "Transactions view policy" ON public.transactions FOR SELECT USING (tenant_id = public.get_auth_tenant_id());
DROP POLICY IF EXISTS "Transactions insert policy" ON public.transactions;
CREATE POLICY "Transactions insert policy" ON public.transactions FOR INSERT WITH CHECK (tenant_id = public.get_auth_tenant_id());
DROP POLICY IF EXISTS "Transactions update policy" ON public.transactions;
CREATE POLICY "Transactions update policy" ON public.transactions FOR UPDATE USING (tenant_id = public.get_auth_tenant_id());

-- Transaction Items
DROP POLICY IF EXISTS "Transaction items view policy" ON public.transaction_items;
CREATE POLICY "Transaction items view policy" ON public.transaction_items FOR SELECT USING (transaction_id IN (SELECT id FROM public.transactions WHERE tenant_id = public.get_auth_tenant_id()));
DROP POLICY IF EXISTS "Transaction items insert policy" ON public.transaction_items;
CREATE POLICY "Transaction items insert policy" ON public.transaction_items FOR INSERT WITH CHECK (transaction_id IN (SELECT id FROM public.transactions WHERE tenant_id = public.get_auth_tenant_id()));

-- Shifts
DROP POLICY IF EXISTS "Shifts view policy" ON public.shifts;
CREATE POLICY "Shifts view policy" ON public.shifts FOR SELECT USING (tenant_id = public.get_auth_tenant_id());
DROP POLICY IF EXISTS "Shifts insert policy" ON public.shifts;
CREATE POLICY "Shifts insert policy" ON public.shifts FOR INSERT WITH CHECK (tenant_id = public.get_auth_tenant_id());
DROP POLICY IF EXISTS "Shifts update policy" ON public.shifts;
CREATE POLICY "Shifts update policy" ON public.shifts FOR UPDATE USING (tenant_id = public.get_auth_tenant_id());

-- Customers
DROP POLICY IF EXISTS "Customers view policy" ON public.customers;
CREATE POLICY "Customers view policy" ON public.customers FOR SELECT USING (tenant_id = public.get_auth_tenant_id());
DROP POLICY IF EXISTS "Customers insert policy" ON public.customers;
CREATE POLICY "Customers insert policy" ON public.customers FOR INSERT WITH CHECK (tenant_id = public.get_auth_tenant_id());
DROP POLICY IF EXISTS "Customers update policy" ON public.customers;
CREATE POLICY "Customers update policy" ON public.customers FOR UPDATE USING (tenant_id = public.get_auth_tenant_id());
DROP POLICY IF EXISTS "Customers delete policy" ON public.customers;
CREATE POLICY "Customers delete policy" ON public.customers FOR DELETE USING (tenant_id = public.get_auth_tenant_id());

-- Expenses
DROP POLICY IF EXISTS "Expenses view policy" ON public.expenses;
CREATE POLICY "Expenses view policy" ON public.expenses FOR SELECT USING (tenant_id = public.get_auth_tenant_id());
DROP POLICY IF EXISTS "Expenses insert policy" ON public.expenses;
CREATE POLICY "Expenses insert policy" ON public.expenses FOR INSERT WITH CHECK (tenant_id = public.get_auth_tenant_id());
DROP POLICY IF EXISTS "Expenses update policy" ON public.expenses;
CREATE POLICY "Expenses update policy" ON public.expenses FOR UPDATE USING (tenant_id = public.get_auth_tenant_id());
DROP POLICY IF EXISTS "Expenses delete policy" ON public.expenses;
CREATE POLICY "Expenses delete policy" ON public.expenses FOR DELETE USING (tenant_id = public.get_auth_tenant_id());

-- ==========================================
-- SUPABASE STORAGE: QRIS Images Bucket
-- ==========================================
-- Buat bucket (jalankan sekali saja)
INSERT INTO storage.buckets (id, name, public) 
VALUES ('qris-images', 'qris-images', true)
ON CONFLICT (id) DO NOTHING;

-- Policy: User yang login bisa UPLOAD gambar ke folder tenant_id mereka
DROP POLICY IF EXISTS "Auth users can upload qris" ON storage.objects;
CREATE POLICY "Auth users can upload qris" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'qris-images' 
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = public.get_auth_tenant_id()::text
  );

-- Policy: Siapa saja bisa MELIHAT gambar QRIS (public bucket)
DROP POLICY IF EXISTS "Public can view qris" ON storage.objects;
CREATE POLICY "Public can view qris" ON storage.objects
  FOR SELECT USING (bucket_id = 'qris-images');

-- Policy: User yang login bisa UPDATE gambar di folder tenant mereka
DROP POLICY IF EXISTS "Auth users can update qris" ON storage.objects;
CREATE POLICY "Auth users can update qris" ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'qris-images' 
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = public.get_auth_tenant_id()::text
  );

-- Policy: User yang login bisa HAPUS gambar di folder tenant mereka
DROP POLICY IF EXISTS "Auth users can delete qris" ON storage.objects;
CREATE POLICY "Auth users can delete qris" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'qris-images' 
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = public.get_auth_tenant_id()::text
  );
