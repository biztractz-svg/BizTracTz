import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useBusiness } from "@/contexts/BusinessContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Plus, Pencil, Trash2, Loader2, Tag } from "lucide-react";
import { toast } from "sonner";

export default function PromoCodes() {
  const { currentBusiness, currentRole } = useBusiness();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState<any>({
    code: "", description: "", discount_type: "percentage", discount_value: "10",
    min_purchase: "0", max_uses: "", one_time_per_customer: false, expires_at: "", is_active: true,
  });

  const load = useCallback(async () => {
    if (!currentBusiness) return;
    setLoading(true);
    const { data } = await supabase.from("promo_codes").select("*").eq("business_id", currentBusiness.id).order("created_at", { ascending: false });
    setItems(data || []); setLoading(false);
  }, [currentBusiness]);
  useEffect(() => { load(); }, [load]);

  const openNew = () => {
    setEditing(null);
    setForm({ code: "", description: "", discount_type: "percentage", discount_value: "10", min_purchase: "0", max_uses: "", one_time_per_customer: false, expires_at: "", is_active: true });
    setOpen(true);
  };
  const openEdit = (p: any) => {
    setEditing(p);
    setForm({
      code: p.code, description: p.description || "", discount_type: p.discount_type,
      discount_value: String(p.discount_value), min_purchase: String(p.min_purchase || 0),
      max_uses: p.max_uses ? String(p.max_uses) : "", one_time_per_customer: p.one_time_per_customer,
      expires_at: p.expires_at ? p.expires_at.slice(0, 10) : "", is_active: p.is_active,
    });
    setOpen(true);
  };

  const save = async () => {
    if (!currentBusiness) return;
    if (!form.code.trim()) return toast.error("Weka code");
    const payload: any = {
      business_id: currentBusiness.id,
      code: form.code.trim().toUpperCase(),
      description: form.description || null,
      discount_type: form.discount_type,
      discount_value: Number(form.discount_value) || 0,
      min_purchase: Number(form.min_purchase) || 0,
      max_uses: form.max_uses ? Number(form.max_uses) : null,
      one_time_per_customer: form.one_time_per_customer,
      expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
      is_active: form.is_active,
    };
    const { error } = editing
      ? await supabase.from("promo_codes").update(payload).eq("id", editing.id)
      : await supabase.from("promo_codes").insert(payload);
    if (error) return toast.error(error.message);
    toast.success("Imehifadhiwa"); setOpen(false); load();
  };

  const remove = async (id: string) => {
    if (!confirm("Futa promo hii?")) return;
    await supabase.from("promo_codes").delete().eq("id", id); load();
  };

  const isOwner = currentRole === "owner";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Tag className="w-6 h-6" /> Promo Codes</h1>
          <p className="text-sm text-muted-foreground">Simamia discount codes na promosheni.</p>
        </div>
        {isOwner && <Button onClick={openNew}><Plus className="w-4 h-4 mr-1" />New Promo</Button>}
      </div>

      <Card><CardContent className="p-0">
        {loading ? <div className="p-10 text-center"><Loader2 className="w-5 h-5 animate-spin mx-auto" /></div> :
          items.length === 0 ? <div className="p-10 text-center text-sm text-muted-foreground"><Tag className="w-8 h-8 mx-auto mb-2 opacity-40" />Hakuna promo codes bado.</div> :
          <div className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow>
                <TableHead>Code</TableHead><TableHead>Discount</TableHead><TableHead>Used</TableHead>
                <TableHead>Expires</TableHead><TableHead>Status</TableHead><TableHead></TableHead>
              </TableRow></TableHeader>
              <TableBody>{items.map(p => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono font-medium">{p.code}</TableCell>
                  <TableCell>{p.discount_type === "percentage" ? `${p.discount_value}%` : `${p.discount_value}`}</TableCell>
                  <TableCell>{p.used_count}{p.max_uses ? ` / ${p.max_uses}` : ""}</TableCell>
                  <TableCell>{p.expires_at ? new Date(p.expires_at).toLocaleDateString() : "—"}</TableCell>
                  <TableCell>{p.is_active ? <Badge>Active</Badge> : <Badge variant="outline">Inactive</Badge>}</TableCell>
                  <TableCell className="text-right">
                    {isOwner && <>
                      <Button size="icon" variant="ghost" onClick={() => openEdit(p)}><Pencil className="w-4 h-4" /></Button>
                      <Button size="icon" variant="ghost" onClick={() => remove(p.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                    </>}
                  </TableCell>
                </TableRow>
              ))}</TableBody>
            </Table>
          </div>
        }
      </CardContent></Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit" : "New"} Promo Code</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Code *</Label><Input value={form.code} onChange={e => setForm({...form, code: e.target.value.toUpperCase()})} placeholder="SUMMER20" /></div>
            <div><Label>Description</Label><Input value={form.description} onChange={e => setForm({...form, description: e.target.value})} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Type</Label>
                <Select value={form.discount_type} onValueChange={v => setForm({...form, discount_type: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percentage">Percentage %</SelectItem>
                    <SelectItem value="fixed">Fixed amount</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Value</Label><Input type="number" value={form.discount_value} onChange={e => setForm({...form, discount_value: e.target.value})} /></div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Min Purchase</Label><Input type="number" value={form.min_purchase} onChange={e => setForm({...form, min_purchase: e.target.value})} /></div>
              <div><Label>Max Uses (blank = ∞)</Label><Input type="number" value={form.max_uses} onChange={e => setForm({...form, max_uses: e.target.value})} /></div>
            </div>
            <div><Label>Expires At</Label><Input type="date" value={form.expires_at} onChange={e => setForm({...form, expires_at: e.target.value})} /></div>
            <div className="flex items-center gap-2"><Switch checked={form.one_time_per_customer} onCheckedChange={v => setForm({...form, one_time_per_customer: v})} /><Label>One-time per customer</Label></div>
            <div className="flex items-center gap-2"><Switch checked={form.is_active} onCheckedChange={v => setForm({...form, is_active: v})} /><Label>Active</Label></div>
          </div>
          <DialogFooter className="sticky bottom-0 bg-background pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
