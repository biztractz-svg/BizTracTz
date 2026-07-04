import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useBusiness } from "@/contexts/BusinessContext";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Search, Eye, Loader2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/constants";
import { generateReceiptPDF, receiptText, type ReceiptData } from "@/lib/receipt";

export default function Sales() {
  const { currentBusiness, currentRole } = useBusiness();
  const [sales, setSales] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [viewing, setViewing] = useState<any>(null);
  const [viewItems, setViewItems] = useState<any[]>([]);

  const load = useCallback(async () => {
    if (!currentBusiness) return;
    setLoading(true);
    const { data } = await supabase.from("sales").select("*").eq("business_id", currentBusiness.id).order("created_at", { ascending: false }).limit(500);
    setSales(data || []); setLoading(false);
  }, [currentBusiness]);
  useEffect(() => { load(); }, [load]);

  const openSale = async (s: any) => {
    setViewing(s);
    const { data } = await supabase.from("sale_items").select("*").eq("sale_id", s.id);
    setViewItems(data || []);
  };

  const buildReceipt = (): ReceiptData | null => {
    if (!viewing || !currentBusiness) return null;
    return {
      business: { name: currentBusiness.name, phone: (currentBusiness as any).phone, address: (currentBusiness as any).address, currency: currentBusiness.currency },
      receipt_number: viewing.receipt_number, created_at: viewing.created_at,
      cashier_name: viewing.cashier_name, customer_name: viewing.customer_name,
      items: viewItems.map(i => ({ product_name: i.product_name, quantity: i.quantity, unit_price: i.unit_price, line_total: i.line_total })),
      subtotal: viewing.subtotal, discount: viewing.discount, tax: viewing.tax, total: viewing.total,
      amount_paid: viewing.amount_paid, change_due: viewing.change_due, payment_method: viewing.payment_method,
    };
  };

  const cancelSale = async (s: any) => {
    if (!confirm("Hakika ufute mauzo haya? Stock itarejeshwa.")) return;
    const { error } = await supabase.from("sales").update({ status: "cancelled" }).eq("id", s.id);
    if (error) return toast.error(error.message);
    const { data: items } = await supabase.from("sale_items").select("*").eq("sale_id", s.id);
    if (items) {
      for (const it of items) {
        await supabase.from("inventory_movements").insert({
          business_id: s.business_id, product_id: it.product_id, movement_type: "return",
          quantity: it.quantity, reference: `CANCEL:${s.id}`, performed_by: (await supabase.auth.getUser()).data.user?.id,
        });
      }
    }
    toast.success("Mauzo yamefutwa"); load();
  };

  const filtered = sales.filter(s => !search || s.receipt_number?.toLowerCase().includes(search.toLowerCase()) || s.customer_name?.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h1 className="text-2xl font-bold">Sales History</h1><p className="text-sm text-muted-foreground">Mauzo yote ya biashara yako</p></div>
        <div className="relative w-72 max-w-full">
          <Search className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Receipt / Customer..." className="pl-9" />
        </div>
      </div>
      <Card><CardContent className="p-0">
        {loading ? <div className="p-10 text-center"><Loader2 className="w-5 h-5 animate-spin mx-auto" /></div> :
          filtered.length === 0 ? <div className="p-10 text-center text-sm text-muted-foreground">Hakuna mauzo bado. Anza POS.</div> :
          <Table>
            <TableHeader><TableRow>
              <TableHead>Receipt</TableHead><TableHead>Date</TableHead><TableHead>Customer</TableHead><TableHead>Cashier</TableHead><TableHead>Payment</TableHead><TableHead className="text-right">Total</TableHead><TableHead>Status</TableHead><TableHead></TableHead>
            </TableRow></TableHeader>
            <TableBody>{filtered.map(s => (
              <TableRow key={s.id}>
                <TableCell className="font-mono text-xs">{s.receipt_number}</TableCell>
                <TableCell className="text-xs">{new Date(s.created_at).toLocaleString()}</TableCell>
                <TableCell>{s.customer_name || "-"}</TableCell>
                <TableCell className="text-xs">{s.cashier_name}</TableCell>
                <TableCell><Badge variant="outline">{s.payment_method}</Badge></TableCell>
                <TableCell className="text-right font-semibold">{formatCurrency(s.total, currentBusiness?.currency)}</TableCell>
                <TableCell><Badge variant={s.status === "completed" ? "default" : "destructive"}>{s.status}</Badge></TableCell>
                <TableCell className="text-right">
                  <Button size="icon" variant="ghost" onClick={() => openSale(s)}><Eye className="w-4 h-4" /></Button>
                  {currentRole === "owner" && s.status === "completed" && <Button size="icon" variant="ghost" onClick={() => cancelSale(s)}><XCircle className="w-4 h-4 text-destructive" /></Button>}
                </TableCell>
              </TableRow>
            ))}</TableBody>
          </Table>
        }
      </CardContent></Card>

      <Dialog open={!!viewing} onOpenChange={() => setViewing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Receipt {viewing?.receipt_number}</DialogTitle></DialogHeader>
          {viewing && <div className="space-y-2 text-sm font-mono bg-muted p-3 rounded max-h-80 overflow-auto whitespace-pre-wrap">{buildReceipt() && receiptText(buildReceipt()!)}</div>}
          <DialogFooter className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={async () => { const r = buildReceipt(); if (r) (await generateReceiptPDF(r)).save(`${r.receipt_number}.pdf`); }}>PDF</Button>
            <Button variant="outline" onClick={async () => { const r = buildReceipt(); if (r) (await generateReceiptPDF(r)).output("dataurlnewwindow"); }}>Print</Button>
            <Button variant="outline" onClick={() => { const r = buildReceipt(); if (r) window.open(`https://wa.me/?text=${encodeURIComponent(receiptText(r))}`); }}>WhatsApp</Button>
            <Button onClick={() => setViewing(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
