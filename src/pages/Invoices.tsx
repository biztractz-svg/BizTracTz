import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useBusiness } from "@/contexts/BusinessContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { FileText, Plus, Loader2, Download, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/constants";
import { exportInvoicePDF } from "@/lib/reportExport";

interface Item { product_name: string; quantity: number; unit_price: number; }

export default function Invoices() {
  const { currentBusiness } = useBusiness();
  const { user } = useAuth();
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dlg, setDlg] = useState(false);
  const [form, setForm] = useState({ customer_name: "", customer_phone: "", customer_address: "", due_date: "", notes: "", discount: 0, tax: 0 });
  const [items, setItems] = useState<Item[]>([{ product_name: "", quantity: 1, unit_price: 0 }]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!currentBusiness) return;
    setLoading(true);
    const { data } = await supabase.from("invoices").select("*").eq("business_id", currentBusiness.id).order("created_at", { ascending: false });
    setList(data || []); setLoading(false);
  }, [currentBusiness]);
  useEffect(() => { load(); }, [load]);

  const subtotal = items.reduce((s, i) => s + Number(i.quantity || 0) * Number(i.unit_price || 0), 0);
  const total = Math.max(0, subtotal - Number(form.discount || 0) + Number(form.tax || 0));

  const save = async () => {
    if (!currentBusiness || !user) return;
    if (!form.customer_name.trim()) return toast.error("Andika jina la mteja");
    if (items.every((i) => !i.product_name)) return toast.error("Ongeza bidhaa angalau moja");
    setSaving(true);
    try {
      const invoice_number = `INV-${Date.now().toString().slice(-8)}`;
      const { data: inv, error } = await supabase.from("invoices").insert({
        business_id: currentBusiness.id,
        invoice_number, customer_name: form.customer_name,
        customer_phone: form.customer_phone || null, customer_address: form.customer_address || null,
        due_date: form.due_date || null, status: "sent",
        subtotal, discount: Number(form.discount || 0), tax: Number(form.tax || 0), total,
        notes: form.notes || null, created_by: user.id,
      }).select().single();
      if (error) throw error;
      const its = items.filter((i) => i.product_name).map((i) => ({
        invoice_id: inv.id, business_id: currentBusiness.id,
        product_name: i.product_name, quantity: i.quantity, unit_price: i.unit_price,
        line_total: Number(i.quantity) * Number(i.unit_price),
      }));
      await supabase.from("invoice_items").insert(its);
      toast.success("Invoice imehifadhiwa");
      setDlg(false); setForm({ customer_name: "", customer_phone: "", customer_address: "", due_date: "", notes: "", discount: 0, tax: 0 });
      setItems([{ product_name: "", quantity: 1, unit_price: 0 }]);
      load();
    } catch (e: any) { toast.error(e.message); } finally { setSaving(false); }
  };

  const download = async (inv: any) => {
    const { data: its } = await supabase.from("invoice_items").select("*").eq("invoice_id", inv.id);
    await exportInvoicePDF({
      business: {
        name: currentBusiness!.name,
        phone: (currentBusiness as any)?.phone,
        email: (currentBusiness as any)?.email,
        address: (currentBusiness as any)?.address,
        logo_url: currentBusiness?.logo_url,
        currency: currentBusiness?.currency,
      },
      invoice: { ...inv, issue_date: (inv.issue_date || inv.created_at).slice(0, 10) },
      items: (its || []).map((i: any) => ({ product_name: i.product_name, quantity: Number(i.quantity), unit_price: Number(i.unit_price), line_total: Number(i.line_total) })),
    });
  };

  const del = async (id: string) => {
    if (!confirm("Futa invoice hii?")) return;
    await supabase.from("invoices").delete().eq("id", id); load();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <div className="min-w-0"><h1 className="text-2xl font-bold flex items-center gap-2"><FileText className="w-6 h-6" /> Invoices</h1><p className="text-sm text-muted-foreground">Invoices za malipo</p></div>
        <Button onClick={() => setDlg(true)}><Plus className="w-4 h-4 mr-1" />Invoice Mpya</Button>
      </div>

      {loading ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> :
      <Card><CardContent className="p-0 overflow-x-auto">
        <Table>
          <TableHeader><TableRow><TableHead>No.</TableHead><TableHead>Tarehe</TableHead><TableHead>Mteja</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Total</TableHead><TableHead></TableHead></TableRow></TableHeader>
          <TableBody>
            {list.length === 0 ? <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">Hakuna invoices bado</TableCell></TableRow> :
              list.map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell className="font-mono text-xs">{inv.invoice_number}</TableCell>
                  <TableCell className="text-xs">{new Date(inv.created_at).toLocaleDateString()}</TableCell>
                  <TableCell>{inv.customer_name}</TableCell>
                  <TableCell><Badge>{inv.status}</Badge></TableCell>
                  <TableCell className="text-right font-medium">{formatCurrency(Number(inv.total), currentBusiness?.currency)}</TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="ghost" onClick={() => download(inv)}><Download className="w-4 h-4" /></Button>
                    <Button size="sm" variant="ghost" onClick={() => del(inv.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                  </TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </CardContent></Card>}

      <Dialog open={dlg} onOpenChange={setDlg}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Invoice Mpya</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid md:grid-cols-2 gap-3">
              <div><Label>Jina la Mteja *</Label><Input value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} /></div>
              <div><Label>Simu</Label><Input value={form.customer_phone} onChange={(e) => setForm({ ...form, customer_phone: e.target.value })} /></div>
              <div className="md:col-span-2"><Label>Anuani</Label><Input value={form.customer_address} onChange={(e) => setForm({ ...form, customer_address: e.target.value })} /></div>
              <div><Label>Due Date</Label><Input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} /></div>
            </div>
            <div className="border rounded p-2 space-y-2">
              <div className="text-sm font-semibold">Bidhaa</div>
              {items.map((it, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2">
                  <Input className="col-span-6" placeholder="Bidhaa" value={it.product_name} onChange={(e) => { const c = [...items]; c[idx].product_name = e.target.value; setItems(c); }} />
                  <Input className="col-span-2" type="number" placeholder="Qty" value={it.quantity} onChange={(e) => { const c = [...items]; c[idx].quantity = Number(e.target.value); setItems(c); }} />
                  <Input className="col-span-3" type="number" placeholder="Bei" value={it.unit_price} onChange={(e) => { const c = [...items]; c[idx].unit_price = Number(e.target.value); setItems(c); }} />
                  <Button variant="ghost" size="icon" className="col-span-1" onClick={() => setItems(items.filter((_, i) => i !== idx))}><Trash2 className="w-4 h-4" /></Button>
                </div>
              ))}
              <Button size="sm" variant="outline" onClick={() => setItems([...items, { product_name: "", quantity: 1, unit_price: 0 }])}><Plus className="w-3 h-3 mr-1" />Ongeza</Button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Discount</Label><Input type="number" value={form.discount} onChange={(e) => setForm({ ...form, discount: Number(e.target.value) })} /></div>
              <div><Label>Tax</Label><Input type="number" value={form.tax} onChange={(e) => setForm({ ...form, tax: Number(e.target.value) })} /></div>
            </div>
            <div><Label>Notes</Label><Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
            <div className="text-right text-lg font-bold">Total: {formatCurrency(total, currentBusiness?.currency)}</div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDlg(false)}>Funga</Button>
            <Button onClick={save} disabled={saving}>{saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Hifadhi</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
