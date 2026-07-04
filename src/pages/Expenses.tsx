import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useBusiness } from "@/contexts/BusinessContext";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency, PAYMENT_METHODS } from "@/lib/constants";

const CATEGORIES = ["Rent", "Salary", "Utility", "Transport", "Marketing", "Supplies", "Maintenance", "Tax", "Other"];

export default function Expenses() {
  const { currentBusiness } = useBusiness();
  const { user } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<any>(null);
  const [open, setOpen] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({ category: "Other", description: "", amount: "0", payment_method: "Cash", expense_date: today });

  const load = useCallback(async () => {
    if (!currentBusiness) return; setLoading(true);
    const { data } = await supabase.from("expenses").select("*").eq("business_id", currentBusiness.id).order("expense_date", { ascending: false }).limit(500);
    setItems(data || []); setLoading(false);
  }, [currentBusiness]);
  useEffect(() => { load(); }, [load]);

  const openNew = () => { setEditing(null); setForm({ category: "Other", description: "", amount: "0", payment_method: "Cash", expense_date: today }); setOpen(true); };
  const openEdit = (e: any) => { setEditing(e); setForm({ category: e.category, description: e.description || "", amount: String(e.amount), payment_method: pmLabel(e.payment_method), expense_date: e.expense_date }); setOpen(true); };
  const save = async () => {
    if (!currentBusiness || !user) return;
    const payload = { business_id: currentBusiness.id, created_by: user.id, category: form.category, description: form.description, amount: Number(form.amount), payment_method: pmEnum(form.payment_method) as any, expense_date: form.expense_date };
    const { error } = editing ? await supabase.from("expenses").update(payload).eq("id", editing.id) : await supabase.from("expenses").insert(payload);
    if (error) return toast.error(error.message); toast.success("Imehifadhiwa"); setOpen(false); load();
  };
  const remove = async (id: string) => { if (!confirm("Futa?")) return; await supabase.from("expenses").delete().eq("id", id); load(); };
  const total = items.reduce((s, i) => s + Number(i.amount), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between gap-2">
        <div><h1 className="text-2xl font-bold">Expenses</h1><p className="text-sm text-muted-foreground">Matumizi: <span className="font-semibold text-destructive">{formatCurrency(total, currentBusiness?.currency)}</span></p></div>
        <Button onClick={openNew}><Plus className="w-4 h-4 mr-1" />Ongeza</Button>
      </div>
      <Card><CardContent className="p-0">
        {loading ? <div className="p-10 text-center"><Loader2 className="w-5 h-5 animate-spin mx-auto" /></div> :
          items.length === 0 ? <div className="p-10 text-center text-sm text-muted-foreground">Hakuna matumizi.</div> :
          <Table>
            <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Category</TableHead><TableHead>Description</TableHead><TableHead>Method</TableHead><TableHead className="text-right">Amount</TableHead><TableHead></TableHead></TableRow></TableHeader>
            <TableBody>{items.map(e => (
              <TableRow key={e.id}>
                <TableCell>{e.expense_date}</TableCell>
                <TableCell>{e.category}</TableCell>
                <TableCell>{e.description || "-"}</TableCell>
                <TableCell>{e.payment_method}</TableCell>
                <TableCell className="text-right font-semibold">{formatCurrency(e.amount, currentBusiness?.currency)}</TableCell>
                <TableCell className="text-right">
                  <Button size="icon" variant="ghost" onClick={() => openEdit(e)}><Pencil className="w-4 h-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => remove(e.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                </TableCell>
              </TableRow>
            ))}</TableBody>
          </Table>
        }
      </CardContent></Card>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit" : "New"} Expense</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Select value={form.category} onValueChange={v => setForm({...form, category: v})}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
            </Select>
            <Input type="number" placeholder="Kiasi *" value={form.amount} onChange={e => setForm({...form, amount: e.target.value})} />
            <Input type="date" value={form.expense_date} onChange={e => setForm({...form, expense_date: e.target.value})} />
            <Select value={form.payment_method} onValueChange={v => setForm({...form, payment_method: v})}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{PAYMENT_METHODS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
            </Select>
            <Textarea placeholder="Description" value={form.description} onChange={e => setForm({...form, description: e.target.value})} />
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={save}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function pmEnum(l: string) { return ({"Cash":"cash","M-Pesa":"mpesa","Airtel Money":"airtel_money","Tigo Pesa":"tigo_pesa","Mixx by Yas":"tigo_pesa","HaloPesa":"halopesa","Bank Transfer":"bank_transfer","Credit Sale":"credit"} as any)[l] || "other"; }
function pmLabel(e: string) { return ({cash:"Cash",mpesa:"M-Pesa",airtel_money:"Airtel Money",tigo_pesa:"Tigo Pesa",halopesa:"HaloPesa",bank_transfer:"Bank Transfer",credit:"Credit Sale"} as any)[e] || "Cash"; }
