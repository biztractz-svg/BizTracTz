import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useBusiness } from "@/contexts/BusinessContext";
import { usePlanLimits } from "@/hooks/usePlanLimits";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Plus, Pencil, Trash2, Loader2, Building2 } from "lucide-react";
import { toast } from "sonner";

export default function Branches() {
  const { currentBusiness } = useBusiness();
  const limits = usePlanLimits();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<any>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", address: "", phone: "", is_main: false });

  const load = useCallback(async () => {
    if (!currentBusiness) return; setLoading(true);
    const { data } = await supabase.from("branches").select("*").eq("business_id", currentBusiness.id).order("created_at");
    setItems(data || []); setLoading(false);
  }, [currentBusiness]);
  useEffect(() => { load(); }, [load]);

  const openNew = () => {
    if (!limits.canAddBranch) return toast.error(`Plan yako (${limits.plan?.name || ""}) inaruhusu matawi ${limits.limits.max_branches} tu. Boresha plan.`);
    setEditing(null); setForm({ name: "", address: "", phone: "", is_main: items.length === 0 }); setOpen(true);
  };
  const openEdit = (b: any) => { setEditing(b); setForm({ name: b.name, address: b.address || "", phone: b.phone || "", is_main: b.is_main }); setOpen(true); };
  const save = async () => {
    if (!currentBusiness || !form.name.trim()) return toast.error("Jina lazima");
    if (!editing && !limits.canAddBranch) return toast.error("Umefika limit ya plan yako");
    const payload = { ...form, business_id: currentBusiness.id };
    const { error } = editing ? await supabase.from("branches").update(form).eq("id", editing.id) : await supabase.from("branches").insert(payload);
    if (error) return toast.error(error.message); toast.success("Imehifadhiwa"); setOpen(false); load(); limits.refresh();
  };
  const remove = async (id: string) => { if (!confirm("Futa?")) return; await supabase.from("branches").delete().eq("id", id); load(); limits.refresh(); };


  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Branches</h1>
          <p className="text-sm text-muted-foreground">Matawi ya biashara · {limits.counts.branches} / {limits.limits.max_branches} kwenye plan {limits.plan?.name || ""}</p>
        </div>
        <Button onClick={openNew} disabled={!limits.canAddBranch}><Plus className="w-4 h-4 mr-1" />Ongeza Tawi</Button>
      </div>
      <Card><CardContent className="p-0">
        {loading ? <div className="p-10 text-center"><Loader2 className="w-5 h-5 animate-spin mx-auto" /></div> :
          items.length === 0 ? <div className="p-10 text-center text-sm text-muted-foreground"><Building2 className="w-8 h-8 mx-auto mb-2 opacity-40" />Hakuna matawi bado.</div> :
          <Table>
            <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Address</TableHead><TableHead>Phone</TableHead><TableHead>Type</TableHead><TableHead></TableHead></TableRow></TableHeader>
            <TableBody>{items.map(b => (
              <TableRow key={b.id}>
                <TableCell className="font-medium">{b.name}</TableCell>
                <TableCell>{b.address || "-"}</TableCell>
                <TableCell>{b.phone || "-"}</TableCell>
                <TableCell>{b.is_main ? <Badge>Main</Badge> : <Badge variant="outline">Branch</Badge>}</TableCell>
                <TableCell className="text-right">
                  <Button size="icon" variant="ghost" onClick={() => openEdit(b)}><Pencil className="w-4 h-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => remove(b.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                </TableCell>
              </TableRow>
            ))}</TableBody>
          </Table>
        }
      </CardContent></Card>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit" : "New"} Branch</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Jina la Tawi *" value={form.name} onChange={e => setForm({...form, name: e.target.value})} />
            <Input placeholder="Anuani" value={form.address} onChange={e => setForm({...form, address: e.target.value})} />
            <Input placeholder="Simu" value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} />
            <div className="flex items-center gap-2"><Switch checked={form.is_main} onCheckedChange={v => setForm({...form, is_main: v})} /><Label>Tawi Kuu</Label></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={save}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
