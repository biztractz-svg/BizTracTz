import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useBusiness } from "@/contexts/BusinessContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BarChart3, Loader2, FileSpreadsheet, FileText } from "lucide-react";
import { formatCurrency } from "@/lib/constants";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell } from "recharts";
import { exportReportExcel, exportReportPDF } from "@/lib/reportExport";

export default function Reports() {
  const { currentBusiness } = useBusiness();
  const today = new Date().toISOString().slice(0, 10);
  const monthAgo = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const [from, setFrom] = useState(monthAgo);
  const [to, setTo] = useState(today);
  const [sales, setSales] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [saleItems, setSaleItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!currentBusiness) return; setLoading(true);
    const [s, e, p] = await Promise.all([
      supabase.from("sales").select("*").eq("business_id", currentBusiness.id).gte("created_at", from).lte("created_at", to + "T23:59:59").eq("status", "completed"),
      supabase.from("expenses").select("*").eq("business_id", currentBusiness.id).gte("expense_date", from).lte("expense_date", to),
      supabase.from("products").select("*").eq("business_id", currentBusiness.id),
    ]);
    setSales(s.data || []); setExpenses(e.data || []); setProducts(p.data || []);
    if (s.data && s.data.length) {
      const { data: si } = await supabase.from("sale_items").select("*").in("sale_id", s.data.map((x: any) => x.id));
      setSaleItems(si || []);
    } else setSaleItems([]);
    setLoading(false);
  }, [currentBusiness, from, to]);
  useEffect(() => { load(); }, [load]);

  const totals = useMemo(() => {
    const revenue = sales.reduce((a, s) => a + Number(s.total), 0);
    const cogs = saleItems.reduce((a, i) => a + Number(i.unit_cost) * Number(i.quantity), 0);
    const exp = expenses.reduce((a, e) => a + Number(e.amount), 0);
    const grossProfit = revenue - cogs;
    const netProfit = grossProfit - exp;
    return { revenue, cogs, exp, grossProfit, netProfit, count: sales.length };
  }, [sales, saleItems, expenses]);

  const dailyData = useMemo(() => {
    const map = new Map<string, number>();
    sales.forEach(s => { const d = s.created_at.slice(0,10); map.set(d, (map.get(d) || 0) + Number(s.total)); });
    return Array.from(map.entries()).sort().map(([date, total]) => ({ date: date.slice(5), total }));
  }, [sales]);

  const topProducts = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number }>();
    saleItems.forEach(i => {
      const cur = map.get(i.product_id) || { name: i.product_name, qty: 0, revenue: 0 };
      cur.qty += Number(i.quantity); cur.revenue += Number(i.line_total);
      map.set(i.product_id, cur);
    });
    return Array.from(map.values()).sort((a,b) => b.revenue - a.revenue).slice(0, 10);
  }, [saleItems]);

  const lowStock = products.filter(p => Number(p.stock_quantity) <= Number(p.low_stock_threshold));
  const stockValue = products.reduce((s, p) => s + Number(p.stock_quantity) * Number(p.cost_price), 0);

  const expByCat = useMemo(() => {
    const m = new Map<string, number>();
    expenses.forEach(e => m.set(e.category, (m.get(e.category) || 0) + Number(e.amount)));
    return Array.from(m.entries()).map(([name, value]) => ({ name, value }));
  }, [expenses]);

  const CURRENCY = currentBusiness?.currency;
  const COLORS = ["hsl(var(--primary))", "hsl(var(--accent))", "hsl(var(--success))", "hsl(var(--warning))", "hsl(var(--destructive))", "hsl(var(--muted-foreground))"];

  const payload = () => ({
    business: {
      name: currentBusiness!.name,
      phone: (currentBusiness as any)?.phone,
      address: (currentBusiness as any)?.address,
      email: (currentBusiness as any)?.email,
      logo_url: currentBusiness?.logo_url,
      currency: currentBusiness?.currency,
    },
    period: { from, to },
    summary: { revenue: totals.revenue, cogs: totals.cogs, grossProfit: totals.grossProfit, expenses: totals.exp, netProfit: totals.netProfit, stockValue, salesCount: totals.count },
    sales, saleItems, topProducts, products, expenses,
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between gap-3 items-end">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold flex items-center gap-2"><BarChart3 className="w-6 h-6" /> Reports</h1>
          <p className="text-sm text-muted-foreground">Ripoti rasmi za biashara</p>
        </div>
        <div className="flex flex-wrap gap-2 items-end">
          <div><label className="text-xs">From</label><Input type="date" value={from} onChange={e => setFrom(e.target.value)} className="h-9" /></div>
          <div><label className="text-xs">To</label><Input type="date" value={to} onChange={e => setTo(e.target.value)} className="h-9" /></div>
          <Button variant="outline" onClick={() => exportReportPDF(payload())}><FileText className="w-4 h-4 mr-1" />PDF</Button>
          <Button onClick={() => exportReportExcel(payload())}><FileSpreadsheet className="w-4 h-4 mr-1" />Excel</Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[{l:"Revenue",v:totals.revenue},{l:"Gross Profit",v:totals.grossProfit},{l:"Expenses",v:totals.exp,d:true},{l:"Net Profit",v:totals.netProfit}].map(k => (
          <Card key={k.l}><CardContent className="p-4 min-w-0"><div className="text-xs text-muted-foreground truncate">{k.l}</div><div className={`text-base md:text-xl font-bold truncate ${k.d ? "text-destructive" : ""}`}>{formatCurrency(k.v, CURRENCY)}</div></CardContent></Card>
        ))}
      </div>

      {loading ? <div className="p-10 text-center"><Loader2 className="w-5 h-5 animate-spin mx-auto" /></div> :
      <Tabs defaultValue="sales">
        <TabsList className="flex-wrap h-auto"><TabsTrigger value="sales">Sales</TabsTrigger><TabsTrigger value="products">Top Products</TabsTrigger><TabsTrigger value="inventory">Inventory</TabsTrigger><TabsTrigger value="expenses">Expenses</TabsTrigger></TabsList>
        <TabsContent value="sales">
          <Card><CardHeader><CardTitle className="text-base">Daily Sales Trend</CardTitle></CardHeader><CardContent>
            {dailyData.length === 0 ? <p className="text-sm text-muted-foreground text-center py-8">Hakuna data.</p> :
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={dailyData}><XAxis dataKey="date" /><YAxis /><Tooltip formatter={(v: any) => formatCurrency(v, CURRENCY)} /><Line type="monotone" dataKey="total" stroke="hsl(var(--primary))" strokeWidth={2} /></LineChart>
            </ResponsiveContainer>}
          </CardContent></Card>
        </TabsContent>
        <TabsContent value="products">
          <Card><CardContent className="p-4">
            {topProducts.length === 0 ? <p className="text-sm text-muted-foreground text-center py-8">Hakuna mauzo.</p> :
            <><ResponsiveContainer width="100%" height={280}>
              <BarChart data={topProducts}><XAxis dataKey="name" hide /><YAxis /><Tooltip formatter={(v:any)=>formatCurrency(v, CURRENCY)} /><Bar dataKey="revenue" fill="hsl(var(--accent))" /></BarChart>
            </ResponsiveContainer>
            <div className="overflow-x-auto">
              <Table><TableHeader><TableRow><TableHead>Product</TableHead><TableHead className="text-right">Qty</TableHead><TableHead className="text-right">Revenue</TableHead></TableRow></TableHeader><TableBody>
                {topProducts.map((p,i) => <TableRow key={i}><TableCell className="max-w-xs truncate">{p.name}</TableCell><TableCell className="text-right">{p.qty}</TableCell><TableCell className="text-right">{formatCurrency(p.revenue, CURRENCY)}</TableCell></TableRow>)}
              </TableBody></Table>
            </div></>}
          </CardContent></Card>
        </TabsContent>
        <TabsContent value="inventory">
          <Card><CardContent className="p-4 space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div className="min-w-0"><div className="text-xs text-muted-foreground">Total</div><div className="text-base md:text-xl font-bold">{products.length}</div></div>
              <div className="min-w-0"><div className="text-xs text-muted-foreground truncate">Stock Value</div><div className="text-base md:text-xl font-bold truncate">{formatCurrency(stockValue, CURRENCY)}</div></div>
              <div className="min-w-0"><div className="text-xs text-muted-foreground">Low Stock</div><div className="text-base md:text-xl font-bold text-destructive">{lowStock.length}</div></div>
            </div>
            {lowStock.length > 0 && <div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead>Product</TableHead><TableHead className="text-right">Stock</TableHead><TableHead className="text-right">Threshold</TableHead></TableRow></TableHeader><TableBody>
              {lowStock.map(p => <TableRow key={p.id}><TableCell>{p.name}</TableCell><TableCell className="text-right text-destructive">{p.stock_quantity}</TableCell><TableCell className="text-right">{p.low_stock_threshold}</TableCell></TableRow>)}
            </TableBody></Table></div>}
          </CardContent></Card>
        </TabsContent>
        <TabsContent value="expenses">
          <Card><CardContent className="p-4">
            {expByCat.length === 0 ? <p className="text-sm text-muted-foreground text-center py-8">Hakuna matumizi.</p> :
            <ResponsiveContainer width="100%" height={280}>
              <PieChart><Pie data={expByCat} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} label>{expByCat.map((_,i)=><Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip formatter={(v:any)=>formatCurrency(v, CURRENCY)} /></PieChart>
            </ResponsiveContainer>}
          </CardContent></Card>
        </TabsContent>
      </Tabs>}
    </div>
  );
}
