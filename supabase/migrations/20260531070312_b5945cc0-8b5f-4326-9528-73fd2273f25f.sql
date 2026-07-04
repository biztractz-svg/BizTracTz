
-- Enums
CREATE TYPE public.payment_method AS ENUM ('cash','mpesa','airtel_money','tigo_pesa','halopesa','card','bank_transfer','credit','other');
CREATE TYPE public.sale_status AS ENUM ('completed','returned','cancelled','refunded');
CREATE TYPE public.purchase_status AS ENUM ('draft','ordered','received','partial','cancelled');
CREATE TYPE public.notification_type AS ENUM ('info','low_stock','sale','expense','subscription','system');
CREATE TYPE public.ticket_status AS ENUM ('open','in_progress','resolved','closed');

-- CUSTOMERS
CREATE TABLE public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  name text NOT NULL,
  phone text,
  email text,
  address text,
  notes text,
  total_purchases numeric NOT NULL DEFAULT 0,
  outstanding_balance numeric NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.customers TO authenticated;
GRANT ALL ON public.customers TO service_role;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members view customers" ON public.customers FOR SELECT TO authenticated USING (is_business_member(auth.uid(), business_id));
CREATE POLICY "members manage customers" ON public.customers FOR ALL TO authenticated USING (is_business_member(auth.uid(), business_id)) WITH CHECK (is_business_member(auth.uid(), business_id));
CREATE TRIGGER customers_updated BEFORE UPDATE ON public.customers FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- SUPPLIERS
CREATE TABLE public.suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  name text NOT NULL,
  contact_person text,
  phone text,
  email text,
  address text,
  notes text,
  outstanding_balance numeric NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.suppliers TO authenticated;
GRANT ALL ON public.suppliers TO service_role;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members view suppliers" ON public.suppliers FOR SELECT TO authenticated USING (is_business_member(auth.uid(), business_id));
CREATE POLICY "owners manage suppliers" ON public.suppliers FOR ALL TO authenticated USING (is_business_owner(auth.uid(), business_id)) WITH CHECK (is_business_owner(auth.uid(), business_id));
CREATE TRIGGER suppliers_updated BEFORE UPDATE ON public.suppliers FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- SALES
CREATE TABLE public.sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  branch_id uuid,
  receipt_number text NOT NULL,
  customer_id uuid,
  customer_name text,
  cashier_id uuid NOT NULL,
  cashier_name text,
  subtotal numeric NOT NULL DEFAULT 0,
  discount numeric NOT NULL DEFAULT 0,
  tax numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL DEFAULT 0,
  amount_paid numeric NOT NULL DEFAULT 0,
  change_due numeric NOT NULL DEFAULT 0,
  payment_method payment_method NOT NULL DEFAULT 'cash',
  status sale_status NOT NULL DEFAULT 'completed',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_sales_business_created ON public.sales(business_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE ON public.sales TO authenticated;
GRANT ALL ON public.sales TO service_role;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members view sales" ON public.sales FOR SELECT TO authenticated USING (is_business_member(auth.uid(), business_id));
CREATE POLICY "members create sales" ON public.sales FOR INSERT TO authenticated WITH CHECK (is_business_member(auth.uid(), business_id) AND cashier_id = auth.uid());
CREATE POLICY "owners update sales" ON public.sales FOR UPDATE TO authenticated USING (is_business_owner(auth.uid(), business_id));
CREATE TRIGGER sales_updated BEFORE UPDATE ON public.sales FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- SALE ITEMS
CREATE TABLE public.sale_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id uuid NOT NULL REFERENCES public.sales(id) ON DELETE CASCADE,
  business_id uuid NOT NULL,
  product_id uuid NOT NULL,
  product_name text NOT NULL,
  sku text,
  quantity numeric NOT NULL,
  unit_price numeric NOT NULL,
  unit_cost numeric NOT NULL DEFAULT 0,
  discount numeric NOT NULL DEFAULT 0,
  line_total numeric NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_sale_items_sale ON public.sale_items(sale_id);
CREATE INDEX idx_sale_items_product ON public.sale_items(product_id);
GRANT SELECT, INSERT ON public.sale_items TO authenticated;
GRANT ALL ON public.sale_items TO service_role;
ALTER TABLE public.sale_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members view sale_items" ON public.sale_items FOR SELECT TO authenticated USING (is_business_member(auth.uid(), business_id));
CREATE POLICY "members create sale_items" ON public.sale_items FOR INSERT TO authenticated WITH CHECK (is_business_member(auth.uid(), business_id));

-- Trigger: when sale_item inserted on a completed sale -> deduct stock via inventory_movements
CREATE OR REPLACE FUNCTION public.apply_sale_item_stock()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE s_status sale_status; s_branch uuid; s_cashier uuid;
BEGIN
  SELECT status, branch_id, cashier_id INTO s_status, s_branch, s_cashier FROM public.sales WHERE id = NEW.sale_id;
  IF s_status = 'completed' THEN
    INSERT INTO public.inventory_movements (business_id, branch_id, product_id, movement_type, quantity, unit_cost, reference, performed_by)
    VALUES (NEW.business_id, s_branch, NEW.product_id, 'sale', NEW.quantity, NEW.unit_cost, 'SALE:'||NEW.sale_id::text, s_cashier);
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER sale_item_stock AFTER INSERT ON public.sale_items FOR EACH ROW EXECUTE FUNCTION public.apply_sale_item_stock();

-- PURCHASE ORDERS
CREATE TABLE public.purchase_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  branch_id uuid,
  supplier_id uuid,
  supplier_name text,
  reference text NOT NULL,
  status purchase_status NOT NULL DEFAULT 'draft',
  subtotal numeric NOT NULL DEFAULT 0,
  tax numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL DEFAULT 0,
  notes text,
  created_by uuid,
  received_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.purchase_orders TO authenticated;
GRANT ALL ON public.purchase_orders TO service_role;
ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members view po" ON public.purchase_orders FOR SELECT TO authenticated USING (is_business_member(auth.uid(), business_id));
CREATE POLICY "owners manage po" ON public.purchase_orders FOR ALL TO authenticated USING (is_business_owner(auth.uid(), business_id)) WITH CHECK (is_business_owner(auth.uid(), business_id));
CREATE TRIGGER po_updated BEFORE UPDATE ON public.purchase_orders FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.purchase_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_order_id uuid NOT NULL REFERENCES public.purchase_orders(id) ON DELETE CASCADE,
  business_id uuid NOT NULL,
  product_id uuid NOT NULL,
  product_name text NOT NULL,
  quantity numeric NOT NULL,
  unit_cost numeric NOT NULL,
  received_quantity numeric NOT NULL DEFAULT 0,
  line_total numeric NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.purchase_order_items TO authenticated;
GRANT ALL ON public.purchase_order_items TO service_role;
ALTER TABLE public.purchase_order_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members view po_items" ON public.purchase_order_items FOR SELECT TO authenticated USING (is_business_member(auth.uid(), business_id));
CREATE POLICY "owners manage po_items" ON public.purchase_order_items FOR ALL TO authenticated USING (is_business_owner(auth.uid(), business_id)) WITH CHECK (is_business_owner(auth.uid(), business_id));

-- EXPENSES
CREATE TABLE public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  branch_id uuid,
  category text NOT NULL,
  description text,
  amount numeric NOT NULL,
  payment_method payment_method NOT NULL DEFAULT 'cash',
  receipt_url text,
  expense_date date NOT NULL DEFAULT CURRENT_DATE,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_expenses_business_date ON public.expenses(business_id, expense_date DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.expenses TO authenticated;
GRANT ALL ON public.expenses TO service_role;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members view expenses" ON public.expenses FOR SELECT TO authenticated USING (is_business_member(auth.uid(), business_id));
CREATE POLICY "owners manage expenses" ON public.expenses FOR ALL TO authenticated USING (is_business_owner(auth.uid(), business_id)) WITH CHECK (is_business_owner(auth.uid(), business_id));
CREATE TRIGGER expenses_updated BEFORE UPDATE ON public.expenses FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- NOTIFICATIONS
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  user_id uuid,
  type notification_type NOT NULL DEFAULT 'info',
  title text NOT NULL,
  message text,
  link text,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_notifications_business ON public.notifications(business_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members view notifications" ON public.notifications FOR SELECT TO authenticated USING (is_business_member(auth.uid(), business_id) AND (user_id IS NULL OR user_id = auth.uid()));
CREATE POLICY "members update notifications" ON public.notifications FOR UPDATE TO authenticated USING (is_business_member(auth.uid(), business_id));
CREATE POLICY "members insert notifications" ON public.notifications FOR INSERT TO authenticated WITH CHECK (is_business_member(auth.uid(), business_id));
CREATE POLICY "members delete notifications" ON public.notifications FOR DELETE TO authenticated USING (is_business_member(auth.uid(), business_id));

-- SUPPORT TICKETS
CREATE TABLE public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid,
  user_id uuid NOT NULL,
  subject text NOT NULL,
  message text NOT NULL,
  status ticket_status NOT NULL DEFAULT 'open',
  admin_response text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.support_tickets TO authenticated;
GRANT ALL ON public.support_tickets TO service_role;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users view own tickets" ON public.support_tickets FOR SELECT TO authenticated USING (user_id = auth.uid() OR is_platform_admin(auth.uid()));
CREATE POLICY "users create tickets" ON public.support_tickets FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "admins update tickets" ON public.support_tickets FOR UPDATE TO authenticated USING (is_platform_admin(auth.uid()) OR user_id = auth.uid());
CREATE TRIGGER tickets_updated BEFORE UPDATE ON public.support_tickets FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Helper: update customer aggregates after sale
CREATE OR REPLACE FUNCTION public.update_customer_after_sale()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.customer_id IS NOT NULL AND NEW.status = 'completed' THEN
    UPDATE public.customers
    SET total_purchases = total_purchases + NEW.total,
        outstanding_balance = outstanding_balance + GREATEST(NEW.total - NEW.amount_paid, 0)
    WHERE id = NEW.customer_id;
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER sale_update_customer AFTER INSERT ON public.sales FOR EACH ROW EXECUTE FUNCTION public.update_customer_after_sale();
