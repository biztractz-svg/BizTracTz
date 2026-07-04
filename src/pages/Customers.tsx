import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useBusiness } from "@/contexts/BusinessContext";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, Search, Pencil, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/constants";

export default function Customers() {
  const { currentBusiness } = useBusiness();
  const { user } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<any>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", email: "", address: "", notes: "" });

  const load = useCallback(async () => {
    if (!currentBusiness) return;
    setLoading(true);
    const { data } = await supabase.from("customers").select("*").eq("business_id", currentBusiness.id).order("name");
    setItems(data || []); setLoading(false);
  }, [currentBusiness]);
  useEffect(() => { load(); }, [load]);

  const openNew = () => { setEditing(null); setForm({ name: "", phone: "", email: "", address: "", notes: "" }); setOpen(true); };
  const openEdit = (c: any) => { setEditing(c); setForm({ name: c.name, phone: c.phone || "", email: c.email || "", address: c.address || "", notes: c.notes || "" }); setOpen(true); };

  const save = async () => {
    if (!currentBusiness || !user || !form.name.trim()) return toast.error("Jina lazima");
    const payload = { ...form, business_id: currentBusiness.id, created_by: user.id };
    const { error } = editing
      ? await supabase.from("customers").update(form).eq("id", editing.id)
      : await supabase.from("customers").insert(payload);
    if (error) return toast.error(error.message);
    toast.success("Imehifadhiwa"); setOpen(false); load();
  };
  const remove = async (id: string) => { if (!confirm("Futa?")) return; const { error } = await supabase.from("customers").delete().eq("id", id); if (error) return toast.error(error.message); toast.success("Imefutwa"); load(); };

  const filtered = items.filter(i => !search || i.name.toLowerCase().includes(search.toLowerCase()) || i.phone?.includes(search));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between gap-2">
        <div><h1 className="text-2xl font-bold">Customers</h1><p className="text-sm text-muted-foreground">Wateja wako</p></div>
        <div className="flex gap-2"><div className="relative"><Search className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" /><Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Tafuta..." className="pl-9 w-64" /></div><Button onClick={openNew}><Plus className="w-4 h-4 mr-1" />Ongeza</Button></div>
      </div>
      <Card><CardContent className="p-0">
        {loading ? <div className="p-10 text-center"><Loader2 className="w-5 h-5 animate-spin mx-auto" /></div> :
          filtered.length === 0 ? <div className="p-10 text-center text-sm text-muted-foreground">Hakuna wateja bado.</div> :
          <Table>
            <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Phone</TableHead><TableHead>Email</TableHead><TableHead className="text-right">Total Purchases</TableHead><TableHead className="text-right">Outstanding</TableHead><TableHead></TableHead></TableRow></TableHeader>
            <TableBody>{filtered.map(c => (
              <TableRow key={c.id}>
                <TableCell className="font-medium">{c.name}</TableCell>
                <TableCell>{c.phone || "-"}</TableCell>
                <TableCell>{c.email || "-"}</TableCell>
                <TableCell className="text-right">{formatCurrency(c.total_purchases, currentBusiness?.currency)}</TableCell>
                <TableCell className="text-right text-destructive">{formatCurrency(c.outstanding_balance, currentBusiness?.currency)}</TableCell>
                <TableCell className="text-right">
                  <Button size="icon" variant="ghost" onClick={() => openEdit(c)}><Pencil className="w-4 h-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => remove(c.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                </TableCell>
              </TableRow>
            ))}</TableBody>
          </Table>
        }
      </CardContent></Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit" : "New"} Customer</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Jina *" value={form.name} onChange={e => setForm({...form, name: e.target.value})} />
            <Input placeholder="Simu" value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} />
            <Input placeholder="Email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} />
            <Input placeholder="Anuani" value={form.address} onChange={e => setForm({...form, address: e.target.value})} />
            <Textarea placeholder="Notes" value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} />
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={save}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
