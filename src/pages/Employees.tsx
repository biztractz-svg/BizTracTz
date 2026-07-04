import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useBusiness } from "@/contexts/BusinessContext";
import { usePlanLimits } from "@/hooks/usePlanLimits";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Plus, Pencil, Trash2, Loader2, UserCog, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";

interface FormState {
  full_name: string;
  email: string;
  password: string;
  phone: string;
  role: "owner" | "cashier";
  branch_id: string;
  is_active: boolean;
  custom_role_id: string;
}

const emptyForm: FormState = {
  full_name: "", email: "", password: "", phone: "",
  role: "cashier", branch_id: "", is_active: true, custom_role_id: "",
};

export default function Employees() {
  const { currentBusiness, currentRole } = useBusiness();
  const limits = usePlanLimits();
  const [items, setItems] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [customRoles, setCustomRoles] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<any>(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);

  const load = useCallback(async () => {
    if (!currentBusiness) return;
    setLoading(true);
    const [m, b, r, a] = await Promise.all([
      supabase.from("business_members").select("*").eq("business_id", currentBusiness.id).order("created_at"),
      supabase.from("branches").select("*").eq("business_id", currentBusiness.id),
      supabase.from("roles").select("id, name, is_system").eq("business_id", currentBusiness.id).order("name"),
      supabase.from("user_role_assignments").select("id, user_id, role_id").eq("business_id", currentBusiness.id),
    ]);
    setItems(m.data || []);
    setBranches(b.data || []);
    setCustomRoles(r.data || []);
    setAssignments(a.data || []);
    setLoading(false);
  }, [currentBusiness]);

  useEffect(() => { load(); }, [load]);

  const roleNameFor = (userId: string) => {
    const ids = assignments.filter((x) => x.user_id === userId).map((x) => x.role_id);
    return customRoles.filter((r) => ids.includes(r.id)).map((r) => r.name).join(", ");
  };

  const openNew = () => {
    if (!limits.canAddEmployee) return toast.error(`Plan yako inaruhusu wafanyakazi ${limits.limits.max_employees} tu. Boresha plan.`);
    setEditing(null);
    setForm(emptyForm);
    setShowPass(false);
    setOpen(true);
  };

  const openEdit = (m: any) => {
    setEditing(m);
    const existing = assignments.find((a) => a.user_id === m.user_id);
    setForm({
      full_name: m.full_name || "", email: m.email || "", password: "",
      phone: m.phone || "", role: m.role, branch_id: m.branch_id || "",
      is_active: m.is_active, custom_role_id: existing?.role_id || "",
    });
    setOpen(true);
  };

  const randomPassword = () => {
    const chars = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
    let p = ""; for (let i = 0; i < 10; i++) p += chars[Math.floor(Math.random() * chars.length)];
    setForm((f) => ({ ...f, password: p }));
    setShowPass(true);
  };

  const save = async () => {
    if (!currentBusiness) return;
    setSaving(true);
    try {
      let targetUserId: string | null = null;
      if (editing) {
        const { error } = await supabase.from("business_members").update({
          full_name: form.full_name, phone: form.phone, role: form.role,
          branch_id: form.branch_id || null, is_active: form.is_active,
        }).eq("id", editing.id);
        if (error) throw error;
        targetUserId = editing.user_id;
        toast.success("Imehifadhiwa");
      } else {
        if (!form.email.trim() || !form.password.trim() || !form.full_name.trim()) {
          throw new Error("Jaza jina, email na password");
        }
        if (form.password.length < 6) throw new Error("Password iwe na herufi 6 au zaidi");

        const { data, error } = await supabase.functions.invoke("create-employee", {
          body: {
            business_id: currentBusiness.id,
            email: form.email.trim(),
            password: form.password,
            full_name: form.full_name.trim(),
            phone: form.phone.trim() || null,
            role: form.role,
            branch_id: form.branch_id || null,
          },
        });
        if (error) throw new Error(error.message);
        if (data?.error) throw new Error(data.error);
        targetUserId = data?.user_id || null;
        toast.success(`Mwajiriwa ameundwa. Ataingia kwa ${form.email}`);
      }

      // Sync custom role assignment
      if (targetUserId) {
        await supabase.from("user_role_assignments")
          .delete()
          .eq("business_id", currentBusiness.id)
          .eq("user_id", targetUserId);
        if (form.custom_role_id) {
          await supabase.from("user_role_assignments").insert({
            business_id: currentBusiness.id,
            user_id: targetUserId,
            role_id: form.custom_role_id,
          });
        }
      }

      setOpen(false);
      load();
    } catch (e: any) {
      toast.error(e.message || "Imeshindikana");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Ondoa mwajiriwa?")) return;
    await supabase.from("business_members").delete().eq("id", id);
    load();
  };

  const canManage = currentRole === "owner";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Employees</h1>
          <p className="text-sm text-muted-foreground">Wafanyakazi wa biashara · {limits.counts.employees} / {limits.limits.max_employees} kwenye plan {limits.plan?.name || ""}</p>
        </div>
        {canManage && (
          <Button onClick={openNew} disabled={!limits.canAddEmployee}>
            <Plus className="w-4 h-4 mr-1" />Ongeza Mwajiriwa
          </Button>
        )}
      </div>

      <Card><CardContent className="p-0">
        {loading ? (
          <div className="p-10 text-center"><Loader2 className="w-5 h-5 animate-spin mx-auto" /></div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted-foreground">
            <UserCog className="w-8 h-8 mx-auto mb-2 opacity-40" />Hakuna wafanyakazi.
          </div>
        ) : (
          <Table>
            <TableHeader><TableRow>
              <TableHead>Name</TableHead><TableHead>Email</TableHead>
              <TableHead>Access</TableHead><TableHead>Assigned Role</TableHead><TableHead>Status</TableHead><TableHead></TableHead>
            </TableRow></TableHeader>
            <TableBody>{items.map((m) => (
              <TableRow key={m.id}>
                <TableCell className="font-medium">{m.full_name || "-"}</TableCell>
                <TableCell>{m.email || "-"}</TableCell>
                <TableCell><Badge variant={m.role === "owner" ? "default" : "secondary"}>{m.role}</Badge></TableCell>
                <TableCell>{roleNameFor(m.user_id) ? <Badge variant="outline">{roleNameFor(m.user_id)}</Badge> : <span className="text-xs text-muted-foreground">—</span>}</TableCell>
                <TableCell>{m.is_active ? <Badge variant="default">Active</Badge> : <Badge variant="outline">Inactive</Badge>}</TableCell>
                <TableCell className="text-right">
                  {canManage && (
                    <>
                      <Button size="icon" variant="ghost" onClick={() => openEdit(m)}><Pencil className="w-4 h-4" /></Button>
                      {m.role !== "owner" && (
                        <Button size="icon" variant="ghost" onClick={() => remove(m.id)}>
                          <Trash2 className="w-4 h-4 text-destructive" />
                        </Button>
                      )}
                    </>
                  )}
                </TableCell>
              </TableRow>
            ))}</TableBody>
          </Table>
        )}
      </CardContent></Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Hariri Mwajiriwa" : "Ongeza Mwajiriwa Mpya"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Jina Kamili</Label>
              <Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input type="email" value={form.email} disabled={!!editing}
                onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            {!editing && (
              <div className="space-y-1.5">
                <Label>Password</Label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Input
                      type={showPass ? "text" : "password"}
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      placeholder="Angalau herufi 6"
                    />
                    <button type="button" onClick={() => setShowPass(!showPass)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground">
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <Button type="button" variant="outline" onClick={randomPassword}>Tengeneza</Button>
                </div>
                <p className="text-xs text-muted-foreground">Mpe mwajiriwa email + password hii kuingia.</p>
              </div>
            )}
            <div className="space-y-1.5">
              <Label>Simu</Label>
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Ngazi ya Ufikiaji (Access Level)</Label>
              <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v as any })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cashier">Cashier / Staff</SelectItem>
                  <SelectItem value="owner">Owner (Full Access)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Role / Job Title</Label>
              <Select value={form.custom_role_id || "none"} onValueChange={(v) => setForm({ ...form, custom_role_id: v === "none" ? "" : v })}>
                <SelectTrigger><SelectValue placeholder="Chagua role" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— Hakuna —</SelectItem>
                  {customRoles.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Ruhusa (permissions) hutokana na role uliyochagua. Simamia roles kwenye Settings › Roles & Permissions.</p>
            </div>
            {branches.length > 0 && (
              <div className="space-y-1.5">
                <Label>Branch</Label>
                <Select value={form.branch_id || "all"} onValueChange={(v) => setForm({ ...form, branch_id: v === "all" ? "" : v })}>
                  <SelectTrigger><SelectValue placeholder="Branch" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Branches</SelectItem>
                    {branches.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            {editing && (
              <div className="flex items-center gap-2">
                <Switch checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} />
                <span className="text-sm">Active</span>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
            <Button onClick={save} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
              {editing ? "Hifadhi" : "Unda Mwajiriwa"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
