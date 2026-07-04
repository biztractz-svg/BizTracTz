import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useBusiness } from "@/contexts/BusinessContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Undo2, Plus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/constants";

const REASONS = ["Bidhaa imeharibika", "Bidhaa si sahihi", "Mteja amebadilisha mawazo", "Bidhaa imeisha muda", "Nyingine"];

export default function Returns() {
  const { currentBusiness } = useBusiness();
  const { user } = useAuth();
  const [returns, setReturns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dlg, setDlg] = useState(false);
  const [receiptNo, setReceiptNo] = useState("");
  const [foundSale, setFoundSale] = useState<any>(null);
  const [foundItems, setFoundItems] = useState<any[]>([]);
  const [picked, setPicked] = useState<Record<string, { qty: number; reason?: string; restock: boolean }>>({});
  const [reason, setReason] = useState(REASONS[0]);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!currentBusiness) return;
    setLoading(true);
    const { data } = await supabase.from("sale_returns").select("*").eq("business_id", currentBusiness.id).order("created_at", { ascending: false }).limit(200);
    setReturns(data || []); setLoading(false);
  }, [currentBusiness]);
  useEffect(() => { load(); }, [load]);

  const findSale = async () => {
    if (!currentBusiness || !receiptNo.trim()) return;
    const { data: s } = await supabase.from("sales").select("*").eq("business_id", currentBusiness.id).eq("receipt_number", receiptNo.trim()).maybeSingle();
    if (!s) return toast.error("Receipt haijapatikana");
    setFoundSale(s);
    const { data: it } = await supabase.from("sale_items").select("*").eq("sale_id", s.id);
    setFoundItems(it || []);
    const init: any = {};
    (it || []).forEach((i: any) => { init[i.id] = { qty: 0, restock: true }; });
    setPicked(init);
  };

  const submit = async () => {
    if (!foundSale || !currentBusiness || !user) return;
    const items = foundItems
      .filter((it) => (picked[it.id]?.qty || 0) > 0)
      .map((it) => ({
        product_id: it.product_id, product_name: it.product_name,
        quantity: picked[it.id].qty, unit_price: it.unit_price,
        line_total: picked[it.id].qty * Number(it.unit_price),
        reason,
        restock: picked[it.id].restock,
      }));
    if (items.length === 0) return toast.error("Chagua angalau bidhaa moja");
    setSaving(true);
    try {
      const refund = items.reduce((s, i) => s + i.line_total, 0);
      const return_number = `RET-${Date.now().toString().slice(-8)}`;
      const { data: ret, error } = await supabase.from("sale_returns").insert({
        business_id: currentBusiness.id,
        sale_id: foundSale.id, receipt_number: foundSale.receipt_number,
        customer_name: foundSale.customer_name, reason, notes,
        refund_amount: refund, return_number, processed_by: user.id,
      }).select().single();
      if (error) throw error;
      const itemsToInsert = items.map((it) => ({ ...it, return_id: ret.id, business_id: currentBusiness.id }));
      await supabase.from("sale_return_items").insert(itemsToInsert);
      for (const it of items.filter((i) => i.restock && i.product_id)) {
        await supabase.from("inventory_movements").insert({
          business_id: currentBusiness.id, product_id: it.product_id, movement_type: "return",
          quantity: it.quantity, reference: `RETURN:${ret.id}`, performed_by: user.id,
        });
      }
      toast.success("Return imerekodiwa");
      setDlg(false); setReceiptNo(""); setFoundSale(null); setFoundItems([]); setPicked({}); setNotes("");
      load();
    } catch (e: any) { toast.error(e.message); } finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <div className="min-w-0"><h1 className="text-2xl font-bold flex items-center gap-2"><Undo2 className="w-6 h-6" /> Returns</h1><p className="text-sm text-muted-foreground">Bidhaa zilizo rudishwa</p></div>
        <Button onClick={() => setDlg(true)}><Plus className="w-4 h-4 mr-1" />Return Mpya</Button>
      </div>

      {loading ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> :
      <Card><CardContent className="p-0 overflow-x-auto">
        <Table>
          <TableHeader><TableRow><TableHead>No.</TableHead><TableHead>Tarehe</TableHead><TableHead>Receipt</TableHead><TableHead>Customer</TableHead><TableHead>Sababu</TableHead><TableHead className="text-right">Kiasi</TableHead></TableRow></TableHeader>
          <TableBody>
            {returns.length === 0 ? <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">Hakuna returns bado</TableCell></TableRow> :
              returns.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-mono text-xs">{r.return_number}</TableCell>
                  <TableCell className="text-xs">{new Date(r.created_at).toLocaleString()}</TableCell>
                  <TableCell className="font-mono text-xs">{r.receipt_number || "-"}</TableCell>
                  <TableCell>{r.customer_name || "Walk-in"}</TableCell>
                  <TableCell><Badge variant="secondary">{r.reason}</Badge></TableCell>
                  <TableCell className="text-right font-medium">{formatCurrency(Number(r.refund_amount), currentBusiness?.currency)}</TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </CardContent></Card>}

      <Dialog open={dlg} onOpenChange={setDlg}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Rudisha Bidhaa</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="flex gap-2">
              <Input placeholder="Receipt number (mfn R123456789)" value={receiptNo} onChange={(e) => setReceiptNo(e.target.value)} />
              <Button onClick={findSale}>Tafuta</Button>
            </div>
            {foundSale && (
              <>
                <div className="text-sm text-muted-foreground">Mauzo: {foundSale.receipt_number} • {new Date(foundSale.created_at).toLocaleString()} • Total: {formatCurrency(foundSale.total, currentBusiness?.currency)}</div>
                <div className="space-y-2 max-h-72 overflow-y-auto border rounded p-2">
                  {foundItems.map((it) => (
                    <div key={it.id} className="flex items-center gap-2 p-2 rounded hover:bg-muted/50">
                      <Checkbox checked={(picked[it.id]?.qty || 0) > 0} onCheckedChange={(c) => setPicked((p) => ({ ...p, [it.id]: { ...(p[it.id] || { restock: true }), qty: c ? Number(it.quantity) : 0 } }))} />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">{it.product_name}</div>
                        <div className="text-xs text-muted-foreground">Aliuziwa: {it.quantity} × {formatCurrency(it.unit_price, currentBusiness?.currency)}</div>
                      </div>
                      <Input type="number" min={0} max={Number(it.quantity)} value={picked[it.id]?.qty || 0} onChange={(e) => setPicked((p) => ({ ...p, [it.id]: { ...(p[it.id] || { restock: true }), qty: Math.min(Number(e.target.value), Number(it.quantity)) } }))} className="w-20 h-8" />
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>Sababu kuu</Label>
                    <Select value={reason} onValueChange={setReason}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{REASONS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                </div>
                <div><Label>Maelezo (optional)</Label><Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDlg(false)}>Funga</Button>
            <Button onClick={submit} disabled={saving || !foundSale}>{saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Hifadhi Return</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
