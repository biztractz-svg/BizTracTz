import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useBusiness } from "@/contexts/BusinessContext";
import { formatCurrency } from "@/lib/constants";
import { Link } from "react-router-dom";
import {
  TrendingUp, DollarSign, Package, Users, Building2, AlertTriangle, ShoppingBag, Receipt, Loader2
} from "lucide-react";

export default function Dashboard() {
  const { currentBusiness } = useBusiness();
  const [stats, setStats] = useState({ today: 0, week: 0, month: 0, year: 0, gross: 0, net: 0, stockValue: 0, products: 0, employees: 0, customers: 0, suppliers: 0, lowStock: 0 });
  const [recentSales, setRecentSales] = useState<any[]>([]);
  const [topProducts, setTopProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!currentBusiness) return;
    setLoading(true);
    const bid = currentBusiness.id;
    const now = new Date();
    const d0 = new Date(now); d0.setHours(0,0,0,0);
    const w0 = new Date(now); w0.setDate(now.getDate() - 7);
    const m0 = new Date(now); m0.setDate(1); m0.setHours(0,0,0,0);
    const y0 = new Date(now.getFullYear(), 0, 1);

    const [s, p, c, sup, emp, items, recent] = await Promise.all([
      supabase.from("sales").select("total, created_at").eq("business_id", bid).eq("status", "completed").gte("created_at", y0.toISOString()),
      supabase.from("products").select("stock_quantity,cost_price,low_stock_threshold").eq("business_id", bid),
      supabase.from("customers").select("id", { count: "exact", head: true }).eq("business_id", bid),
      supabase.from("suppliers").select("id", { count: "exact", head: true }).eq("business_id", bid),
      supabase.from("business_members").select("id", { count: "exact", head: true }).eq("business_id", bid).eq("is_active", true),
      supabase.from("sale_items").select("product_name, line_total, unit_cost, quantity").eq("business_id", bid).gte("created_at", m0.toISOString()),
      supabase.from("sales").select("receipt_number, total, created_at, customer_name").eq("business_id", bid).order("created_at", { ascending: false }).limit(5),
    ]);

    const sales = s.data || [];
    const today = sales.filter(x => new Date(x.created_at) >= d0).reduce((a,x) => a + Number(x.total), 0);
    const week = sales.filter(x => new Date(x.created_at) >= w0).reduce((a,x) => a + Number(x.total), 0);
    const month = sales.filter(x => new Date(x.created_at) >= m0).reduce((a,x) => a + Number(x.total), 0);
    const year = sales.reduce((a,x) => a + Number(x.total), 0);

    const itemsArr = items.data || [];
    const cogs = itemsArr.reduce((a,i) => a + Number(i.unit_cost) * Number(i.quantity), 0);
    const revM = itemsArr.reduce((a,i) => a + Number(i.line_total), 0);
    const gross = revM - cogs;

    const prods = p.data || [];
    const stockValue = prods.reduce((a,x) => a + Number(x.stock_quantity) * Number(x.cost_price), 0);
    const lowStock = prods.filter(x => Number(x.stock_quantity) <= Number(x.low_stock_threshold)).length;

    // top products
    const tp = new Map<string, number>();
    itemsArr.forEach(i => tp.set(i.product_name, (tp.get(i.product_name) || 0) + Number(i.line_total)));
    setTopProducts(Array.from(tp.entries()).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([name, total]) => ({ name, total })));

    setRecentSales(recent.data || []);
    setStats({
      today, week, month, year, gross, net: gross, stockValue,
      products: prods.length, employees: emp.count || 0, customers: c.count || 0, suppliers: sup.count || 0, lowStock,
    });
    setLoading(false);
  }, [currentBusiness]);
  useEffect(() => { load(); }, [load]);

  const cur = currentBusiness?.currency || "TZS";
  const cards = [
    { label: "Sales Today", value: stats.today, icon: DollarSign, fmt: true, color: "text-success" },
    { label: "Sales This Week", value: stats.week, icon: TrendingUp, fmt: true },
    { label: "Sales This Month", value: stats.month, icon: TrendingUp, fmt: true },
    { label: "Sales This Year", value: stats.year, icon: TrendingUp, fmt: true },
    { label: "Gross Profit (Mo)", value: stats.gross, icon: DollarSign, fmt: true, color: "text-primary" },
    { label: "Stock Value", value: stats.stockValue, icon: Package, fmt: true },
    { label: "Products", value: stats.products, icon: ShoppingBag },
    { label: "Customers", value: stats.customers, icon: Users },
    { label: "Suppliers", value: stats.suppliers, icon: Building2 },
    { label: "Employees", value: stats.employees, icon: Users },
    { label: "Low Stock", value: stats.lowStock, icon: AlertTriangle, color: stats.lowStock ? "text-destructive" : "" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground text-sm">Karibu {currentBusiness?.name}</p>
      </div>

      {loading ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> :
      <>
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          {cards.map(s => (
            <Card key={s.label}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground">{s.label}</CardTitle>
                <s.icon className="w-4 h-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className={`text-2xl font-bold ${s.color || ""}`}>{s.fmt ? formatCurrency(s.value, cur) : s.value}</div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle className="text-base">Top Products (mwezi huu)</CardTitle></CardHeader>
            <CardContent>
              {topProducts.length === 0 ? <p className="text-sm text-muted-foreground text-center py-6">Hakuna mauzo bado. <Link to="/pos" className="text-primary underline">Anza POS</Link></p> :
                <div className="space-y-2">{topProducts.map(p => (
                  <div key={p.name} className="flex justify-between text-sm"><span className="truncate">{p.name}</span><span className="font-semibold">{formatCurrency(p.total, cur)}</span></div>
                ))}</div>
              }
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base flex items-center gap-2"><Receipt className="w-4 h-4" /> Recent Sales</CardTitle></CardHeader>
            <CardContent>
              {recentSales.length === 0 ? <p className="text-sm text-muted-foreground text-center py-6">Hakuna transactions.</p> :
                <div className="space-y-2">{recentSales.map(s => (
                  <div key={s.receipt_number} className="flex justify-between text-sm">
                    <div><div className="font-mono text-xs">{s.receipt_number}</div><div className="text-xs text-muted-foreground">{s.customer_name || "Walk-in"} · {new Date(s.created_at).toLocaleTimeString()}</div></div>
                    <span className="font-semibold">{formatCurrency(s.total, cur)}</span>
                  </div>
                ))}</div>
              }
            </CardContent>
          </Card>
        </div>
      </>}
    </div>
  );
}
