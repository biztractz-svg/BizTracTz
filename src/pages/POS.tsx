import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useBusiness } from "@/contexts/BusinessContext";
import { useBranch } from "@/contexts/BranchContext";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Search, Plus, Minus, X, ShoppingCart, Loader2, Receipt as ReceiptIcon, ScanLine, Tag } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency, PAYMENT_METHODS } from "@/lib/constants";
import { generateReceiptPDF, receiptText, type ReceiptData } from "@/lib/receipt";
import { BarcodeScannerDialog } from "@/components/BarcodeScannerDialog";

interface Product { id: string; name: string; sku: string | null; barcode: string | null; selling_price: number; cost_price: number; stock_quantity: number; image_url: string | null; }
interface CartItem { product: Product; qty: number; discount: number; }
interface Customer { id: string; name: string; phone: string | null; }

export default function POS() {
  const { currentBusiness } = useBusiness();
  const { currentBranchId, branches } = useBranch();
  const { user } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discount, setDiscount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<string>("Cash");
  const [customerId, setCustomerId] = useState<string>("walkin");
  const [amountPaid, setAmountPaid] = useState("");
  const [checkout, setCheckout] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [lastSale, setLastSale] = useState<ReceiptData | null>(null);
  const [scanOpen, setScanOpen] = useState(false);
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<any>(null);

  const load = useCallback(async () => {
    if (!currentBusiness) return;
    const [p, c] = await Promise.all([
      supabase.from("products").select("id,name,sku,barcode,selling_price,cost_price,stock_quantity,image_url").eq("business_id", currentBusiness.id).eq("is_active", true).order("name"),
      supabase.from("customers").select("id,name,phone").eq("business_id", currentBusiness.id).order("name"),
    ]);
    if (p.data) setProducts(p.data as any);
    if (c.data) setCustomers(c.data as any);
  }, [currentBusiness]);
  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return products.slice(0, 60);
    return products.filter(p => p.name.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q) || p.barcode?.toLowerCase().includes(q));
  }, [products, search]);

  const addToCart = (p: Product) => {
    if (p.stock_quantity <= 0) { toast.error(`${p.name} haiko stockini`); return; }
    setCart(prev => {
      const found = prev.find(i => i.product.id === p.id);
      if (found) {
        if (found.qty + 1 > p.stock_quantity) { toast.error("Stock haitoshi"); return prev; }
        return prev.map(i => i.product.id === p.id ? { ...i, qty: i.qty + 1 } : i);
      }
      return [...prev, { product: p, qty: 1, discount: 0 }];
    });
  };
  const updateQty = (id: string, delta: number) => {
    setCart(prev => prev.map(i => {
      if (i.product.id !== id) return i;
      const q = i.qty + delta;
      if (q <= 0) return i;
      if (q > i.product.stock_quantity) { toast.error("Stock haitoshi"); return i; }
      return { ...i, qty: q };
    }));
  };
  const removeItem = (id: string) => setCart(prev => prev.filter(i => i.product.id !== id));

  const applyPromo = async () => {
    if (!currentBusiness || !promoInput.trim()) return;
    const { data } = await supabase.from("promo_codes").select("*").eq("business_id", currentBusiness.id).eq("code", promoInput.trim().toUpperCase()).eq("is_active", true).maybeSingle();
    if (!data) return toast.error("Promo code haipo");
    if (data.expires_at && new Date(data.expires_at) < new Date()) return toast.error("Promo imeisha");
    if (data.max_uses && data.used_count >= data.max_uses) return toast.error("Promo imekwisha kutumika");
    setAppliedPromo(data); toast.success(`Promo ${data.code} imetumika`);
  };

  const subtotal = cart.reduce((s, i) => s + i.qty * i.product.selling_price, 0);
  const promoDiscount = appliedPromo
    ? (subtotal >= Number(appliedPromo.min_purchase || 0)
        ? (appliedPromo.discount_type === "percentage" ? (subtotal * Number(appliedPromo.discount_value)) / 100 : Number(appliedPromo.discount_value))
        : 0)
    : 0;
  const totalDiscount = discount + promoDiscount;
  const taxRate = Number(currentBusiness?.tax_rate || 0);
  const tax = ((subtotal - totalDiscount) * taxRate) / 100;
  const total = Math.max(0, subtotal - totalDiscount + tax);
  const paid = Number(amountPaid) || total;
  const change = Math.max(0, paid - total);

  const onScan = (code: string) => {
    const p = products.find(x => x.barcode === code || x.sku === code);
    if (p) { addToCart(p); toast.success(`Added ${p.name}`); }
    else toast.error("Product haipo. Ongeza kwenye Products.");
  };

  const handleCheckout = async () => {
    if (!currentBusiness || !user || cart.length === 0) return;
    setProcessing(true);
    try {
      const receipt_number = `R${Date.now().toString().slice(-9)}`;
      const cust = customers.find(c => c.id === customerId);
      const activeBranchId = currentBranchId || branches[0]?.id || null;
      const { data: sale, error } = await supabase.from("sales").insert({
        business_id: currentBusiness.id,
        branch_id: activeBranchId,
        receipt_number,
        customer_id: customerId === "walkin" ? null : customerId,
        customer_name: cust?.name || null,
        cashier_id: user.id,
        cashier_name: user.user_metadata?.full_name || user.email,
        subtotal, discount: totalDiscount, tax, total,
        amount_paid: paid, change_due: change,
        payment_method: paymentMethodToEnum(paymentMethod),
        status: "completed",
        promo_code_id: appliedPromo?.id || null,
        promo_code: appliedPromo?.code || null,
      }).select().single();
      if (error) throw error;

      const items = cart.map(i => ({
        sale_id: sale.id, business_id: currentBusiness.id,
        product_id: i.product.id, product_name: i.product.name, sku: i.product.sku,
        quantity: i.qty, unit_price: i.product.selling_price, unit_cost: i.product.cost_price,
        discount: i.discount, line_total: i.qty * i.product.selling_price - i.discount,
      }));
      const { error: itemErr } = await supabase.from("sale_items").insert(items);
      if (itemErr) throw itemErr;

      if (appliedPromo) {
        await supabase.from("promo_redemptions").insert({
          business_id: currentBusiness.id, promo_code_id: appliedPromo.id, sale_id: sale.id,
          customer_id: customerId === "walkin" ? null : customerId, discount_amount: promoDiscount, redeemed_by: user.id,
        });
        await supabase.from("promo_codes").update({ used_count: (appliedPromo.used_count || 0) + 1 }).eq("id", appliedPromo.id);
      }

      const rd: ReceiptData = {
        business: { name: currentBusiness.name, phone: (currentBusiness as any).phone, address: (currentBusiness as any).address, currency: currentBusiness.currency },
        receipt_number, created_at: sale.created_at,
        cashier_name: user.user_metadata?.full_name || user.email,
        customer_name: cust?.name,
        items: cart.map(i => ({ product_name: i.product.name, quantity: i.qty, unit_price: i.product.selling_price, line_total: i.qty * i.product.selling_price })),
        subtotal, discount: totalDiscount, tax, total, amount_paid: paid, change_due: change, payment_method: paymentMethod,
      };
      setLastSale(rd);
      toast.success("Mauzo yamekamilika!");
      setCart([]); setDiscount(0); setAmountPaid(""); setCustomerId("walkin"); setAppliedPromo(null); setPromoInput(""); setCheckout(false);
      load();
    } catch (e: any) { toast.error(e.message); }
    finally { setProcessing(false); }
  };

  return (
    <div className="grid lg:grid-cols-[1fr_400px] gap-4 h-[calc(100vh-7rem)]">
      <div className="flex flex-col gap-3 min-h-0">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
            <Input autoFocus value={search} onChange={e => setSearch(e.target.value)} placeholder="Tafuta jina / SKU / barcode..." className="pl-9 h-11" />
          </div>
          <Button variant="outline" className="h-11" onClick={() => setScanOpen(true)}><ScanLine className="w-4 h-4" /></Button>
        </div>
        <ScrollArea className="flex-1 -mx-1 px-1">
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2">
            {filtered.map(p => (
              <button key={p.id} onClick={() => addToCart(p)} disabled={p.stock_quantity <= 0} className="text-left rounded-lg border bg-card hover:border-primary hover:shadow-md transition-all p-2 disabled:opacity-40">
                <div className="aspect-square rounded-md bg-muted mb-1.5 overflow-hidden flex items-center justify-center">
                  {p.image_url ? <img src={p.image_url} alt={p.name} className="w-full h-full object-cover" /> : <ShoppingCart className="w-6 h-6 text-muted-foreground" />}
                </div>
                <div className="text-xs font-medium line-clamp-2 leading-tight">{p.name}</div>
                <div className="text-xs text-primary font-bold mt-0.5">{formatCurrency(p.selling_price, currentBusiness?.currency)}</div>
                <div className="text-[10px] text-muted-foreground">Stock: {p.stock_quantity}</div>
              </button>
            ))}
            {filtered.length === 0 && <div className="col-span-full text-center py-10 text-sm text-muted-foreground">Hakuna bidhaa. Ongeza bidhaa kwenye Products.</div>}
          </div>
        </ScrollArea>
      </div>

      <Card className="flex flex-col min-h-0">
        <CardContent className="p-3 flex-1 flex flex-col gap-2 min-h-0">
          <div className="flex items-center justify-between">
            <div className="font-semibold flex items-center gap-1.5"><ShoppingCart className="w-4 h-4" /> Cart</div>
            <Badge variant="secondary">{cart.length}</Badge>
          </div>
          <ScrollArea className="flex-1 -mx-1 px-1">
            {cart.length === 0 ? <div className="text-center py-10 text-sm text-muted-foreground">Cart tupu</div> : (
              <div className="space-y-1.5">
                {cart.map(i => (
                  <div key={i.product.id} className="flex items-center gap-2 p-2 rounded-md bg-muted/50">
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{i.product.name}</div>
                      <div className="text-xs text-muted-foreground">{formatCurrency(i.product.selling_price, currentBusiness?.currency)} × {i.qty} = <span className="text-foreground font-medium">{formatCurrency(i.product.selling_price * i.qty, currentBusiness?.currency)}</span></div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button size="icon" variant="outline" className="h-6 w-6" onClick={() => updateQty(i.product.id, -1)}><Minus className="w-3 h-3" /></Button>
                      <span className="text-sm w-6 text-center">{i.qty}</span>
                      <Button size="icon" variant="outline" className="h-6 w-6" onClick={() => updateQty(i.product.id, 1)}><Plus className="w-3 h-3" /></Button>
                      <Button size="icon" variant="ghost" className="h-6 w-6 text-destructive" onClick={() => removeItem(i.product.id)}><X className="w-3 h-3" /></Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
          <div className="border-t pt-2 space-y-1 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>{formatCurrency(subtotal, currentBusiness?.currency)}</span></div>
            <div className="flex items-center justify-between gap-2"><span className="text-muted-foreground">Discount</span><Input type="number" value={discount} onChange={e => setDiscount(Number(e.target.value) || 0)} className="h-7 w-24 text-right" /></div>
            <div className="flex items-center gap-1">
              <Tag className="w-3 h-3 text-muted-foreground" />
              <Input value={promoInput} onChange={e => setPromoInput(e.target.value.toUpperCase())} placeholder="Promo code" className="h-7 text-xs" />
              {appliedPromo ? <Button size="sm" variant="ghost" className="h-7" onClick={() => { setAppliedPromo(null); setPromoInput(""); }}>Ondoa</Button> : <Button size="sm" variant="outline" className="h-7" onClick={applyPromo}>Apply</Button>}
            </div>
            {promoDiscount > 0 && <div className="flex justify-between text-primary"><span>Promo ({appliedPromo?.code})</span><span>-{formatCurrency(promoDiscount, currentBusiness?.currency)}</span></div>}
            {tax > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Tax ({taxRate}%)</span><span>{formatCurrency(tax, currentBusiness?.currency)}</span></div>}
            <div className="flex justify-between text-base font-bold pt-1 border-t"><span>Total</span><span className="text-primary">{formatCurrency(total, currentBusiness?.currency)}</span></div>
          </div>
          <Button disabled={cart.length === 0} className="w-full h-11" onClick={() => { setAmountPaid(String(total)); setCheckout(true); }}>Charge {formatCurrency(total, currentBusiness?.currency)}</Button>
        </CardContent>
      </Card>

      <Dialog open={checkout} onOpenChange={setCheckout}>
        <DialogContent>
          <DialogHeader><DialogTitle>Maliza Mauzo</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-sm">Customer</label>
              <Select value={customerId} onValueChange={setCustomerId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="walkin">Walk-in Customer</SelectItem>
                  {customers.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm">Payment Method</label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{PAYMENT_METHODS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm">Amount Paid</label>
              <Input type="number" value={amountPaid} onChange={e => setAmountPaid(e.target.value)} />
            </div>
            <div className="text-sm flex justify-between p-2 bg-muted rounded"><span>Change</span><span className="font-bold">{formatCurrency(change, currentBusiness?.currency)}</span></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCheckout(false)}>Cancel</Button>
            <Button onClick={handleCheckout} disabled={processing}>{processing && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Confirm Sale</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!lastSale} onOpenChange={() => setLastSale(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle className="flex items-center gap-2"><ReceiptIcon className="w-5 h-5" /> Receipt {lastSale?.receipt_number}</DialogTitle></DialogHeader>
          {lastSale && <div className="space-y-2 text-sm font-mono bg-muted p-3 rounded max-h-72 overflow-auto whitespace-pre-wrap">{receiptText(lastSale)}</div>}
          <DialogFooter className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={async () => { if (lastSale) (await generateReceiptPDF(lastSale)).save(`${lastSale.receipt_number}.pdf`); }}>Download PDF</Button>
            <Button variant="outline" onClick={async () => { if (lastSale) (await generateReceiptPDF(lastSale)).output("dataurlnewwindow"); }}>Print</Button>
            <Button variant="outline" onClick={() => lastSale && window.open(`https://wa.me/?text=${encodeURIComponent(receiptText(lastSale))}`)}>WhatsApp</Button>
            <Button onClick={() => setLastSale(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <BarcodeScannerDialog open={scanOpen} onOpenChange={setScanOpen} onDetected={onScan} />
    </div>
  );
}

function paymentMethodToEnum(label: string): any {
  const map: Record<string, string> = {
    "Cash": "cash", "M-Pesa": "mpesa", "Airtel Money": "airtel_money", "Tigo Pesa": "tigo_pesa",
    "Mixx by Yas": "tigo_pesa", "HaloPesa": "halopesa", "Bank Transfer": "bank_transfer", "Credit Sale": "credit",
  };
  return map[label] || "other";
}
