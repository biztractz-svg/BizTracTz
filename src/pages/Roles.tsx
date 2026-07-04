import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useBusiness } from "@/contexts/BusinessContext";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import { Copy, Plus, Shield, Trash2, Users } from "lucide-react";
import { ACTIONS, MODULES } from "@/lib/permissions";

interface Role { id: string; name: string; description: string | null; is_system: boolean }
interface PermRow { role_id: string; module: string; action: string }
interface Assignment { id: string; user_id: string; role_id: string; profile?: { full_name: string | null; email: string | null } }
interface Member { user_id: string; profile: { full_name: string | null; email: string | null } | null }

export default function Roles() {
  const { currentBusiness } = useBusiness();
  const { user } = useAuth();
  const [roles, setRoles] = useState<Role[]>([]);
  const [perms, setPerms] = useState<PermRow[]>([]);
  const [assigns, setAssigns] = useState<Assignment[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [openNew, setOpenNew] = useState(false);
  const [form, setForm] = useState({ name: "", description: "" });
  const [saving, setSaving] = useState(false);

  const isOwner = user && currentBusiness && currentBusiness.owner_user_id === user.id;

  const load = useCallback(async () => {
    if (!currentBusiness) return;
    const { data: rs } = await supabase.from("roles").select("*").eq("business_id", currentBusiness.id).order("is_system", { ascending: false }).order("name");
    setRoles(rs || []);
    const ids = (rs || []).map((r: any) => r.id);
    if (ids.length) {
      const { data: ps } = await supabase.from("role_permissions").select("*").in("role_id", ids);
      setPerms(ps || []);
    }
    const { data: mems } = await supabase.from("business_members").select("user_id").eq("business_id", currentBusiness.id).eq("is_active", true);
    const uids = (mems || []).map((m: any) => m.user_id);
    if (uids.length) {
      const { data: profs } = await supabase.from("profiles").select("user_id, full_name, email").in("user_id", uids);
      const map = new Map((profs || []).map((p: any) => [p.user_id, p]));
      setMembers(uids.map((uid) => ({ user_id: uid, profile: map.get(uid) || null })));
    }
    const { data: assign } = await supabase.from("user_role_assignments").select("*").eq("business_id", currentBusiness.id);
    setAssigns(assign || []);
    if (!selectedId && rs && rs.length) setSelectedId(rs[0].id);
  }, [currentBusiness, selectedId]);

  useEffect(() => { load(); }, [load]);

  const selected = roles.find((r) => r.id === selectedId);
  const selectedPerms = useMemo(() => new Set(perms.filter((p) => p.role_id === selectedId).map((p) => `${p.module}:${p.action}`)), [perms, selectedId]);

  const togglePerm = async (module: string, action: string) => {
    if (!selectedId || !isOwner) return;
    const key = `${module}:${action}`;
    if (selectedPerms.has(key)) {
      await supabase.from("role_permissions").delete().eq("role_id", selectedId).eq("module", module).eq("action", action);
    } else {
      await supabase.from("role_permissions").insert({ role_id: selectedId, module, action });
    }
    await supabase.from("permission_audit_log").insert({
      business_id: currentBusiness!.id, actor_user_id: user!.id, role_id: selectedId,
      action: selectedPerms.has(key) ? "revoke" : "grant",
      details: { module, permission: action },
    });
    load();
  };

  const createRole = async () => {
    if (!form.name.trim() || !currentBusiness) return;
    setSaving(true);
    const { error } = await supabase.from("roles").insert({
      business_id: currentBusiness.id, name: form.name.trim(), description: form.description.trim() || null,
      created_by: user!.id, is_system: false,
    });
    setSaving(false);
    if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
    setOpenNew(false); setForm({ name: "", description: "" }); load();
    toast({ title: "Role created" });
  };

  const cloneRole = async (r: Role) => {
    if (!currentBusiness) return;
    const newName = `${r.name} (Copy)`;
    const { data: created, error } = await supabase.from("roles").insert({
      business_id: currentBusiness.id, name: newName, description: r.description,
      cloned_from: r.id, is_system: false, created_by: user!.id,
    }).select().single();
    if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
    const src = perms.filter((p) => p.role_id === r.id).map((p) => ({ role_id: created.id, module: p.module, action: p.action }));
    if (src.length) await supabase.from("role_permissions").insert(src);
    toast({ title: "Role cloned" });
    load();
  };

  const deleteRole = async (id: string) => {
    if (!confirm("Delete this role? Users assigned to it will lose these permissions.")) return;
    await supabase.from("roles").delete().eq("id", id);
    if (selectedId === id) setSelectedId(null);
    load();
  };

  const assignUser = async (userId: string) => {
    if (!selectedId || !currentBusiness) return;
    await supabase.from("user_role_assignments").insert({
      business_id: currentBusiness.id, user_id: userId, role_id: selectedId, assigned_by: user!.id,
    });
    load();
  };

  const unassignUser = async (assignmentId: string) => {
    await supabase.from("user_role_assignments").delete().eq("id", assignmentId);
    load();
  };

  if (!currentBusiness) return null;
  if (!isOwner) return (
    <div className="p-6"><Card><CardContent className="py-10 text-center text-muted-foreground">Only the business owner can manage roles and permissions.</CardContent></Card></div>
  );

  const selectedAssignments = assigns.filter((a) => a.role_id === selectedId);
  const assignedIds = new Set(selectedAssignments.map((a) => a.user_id));

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <Shield className="w-6 h-6 text-primary" />
          <h1 className="text-2xl font-bold">Roles & Permissions</h1>
        </div>
        <Dialog open={openNew} onOpenChange={setOpenNew}>
          <DialogTrigger asChild><Button><Plus className="w-4 h-4 mr-1" />New Role</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Create Role</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <Input placeholder="Role name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <Textarea placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <DialogFooter><Button onClick={createRole} disabled={saving}>Create</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid md:grid-cols-[280px,1fr] gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Roles ({roles.length})</CardTitle></CardHeader>
          <CardContent className="p-2 space-y-1 max-h-[70vh] overflow-y-auto">
            {roles.map((r) => (
              <div key={r.id} className={`flex items-center gap-1 rounded-md ${selectedId === r.id ? "bg-accent/40" : "hover:bg-muted/50"}`}>
                <button onClick={() => setSelectedId(r.id)} className="flex-1 text-left px-3 py-2 text-sm">
                  <div className="font-medium flex items-center gap-2">{r.name}{r.is_system && <Badge variant="secondary" className="text-[10px]">system</Badge>}</div>
                  {r.description && <div className="text-xs text-muted-foreground truncate">{r.description}</div>}
                </button>
                <Button size="icon" variant="ghost" onClick={() => cloneRole(r)} title="Clone"><Copy className="w-3.5 h-3.5" /></Button>
                {!r.is_system && (
                  <Button size="icon" variant="ghost" onClick={() => deleteRole(r.id)} title="Delete"><Trash2 className="w-3.5 h-3.5 text-destructive" /></Button>
                )}
              </div>
            ))}
          </CardContent>
        </Card>

        {selected && (
          <Card>
            <CardHeader><CardTitle className="text-lg">{selected.name}</CardTitle></CardHeader>
            <CardContent>
              <Tabs defaultValue="perms">
                <TabsList><TabsTrigger value="perms">Permissions</TabsTrigger><TabsTrigger value="users"><Users className="w-3.5 h-3.5 mr-1" />Users ({selectedAssignments.length})</TabsTrigger></TabsList>
                <TabsContent value="perms" className="mt-3">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="text-left px-3 py-2">Module</th>
                          {ACTIONS.map((a) => <th key={a} className="px-2 py-2 text-center capitalize">{a}</th>)}
                        </tr>
                      </thead>
                      <tbody>
                        {MODULES.map((m) => (
                          <tr key={m.key} className="border-t">
                            <td className="px-3 py-2 font-medium">{m.label}</td>
                            {ACTIONS.map((a) => (
                              <td key={a} className="px-2 py-2 text-center">
                                <Checkbox checked={selectedPerms.has(`${m.key}:${a}`)} onCheckedChange={() => togglePerm(m.key, a)} />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </TabsContent>
                <TabsContent value="users" className="mt-3 space-y-2">
                  {members.map((m) => {
                    const assign = selectedAssignments.find((a) => a.user_id === m.user_id);
                    return (
                      <div key={m.user_id} className="flex items-center justify-between border rounded-md px-3 py-2">
                        <div>
                          <div className="font-medium text-sm">{m.profile?.full_name || m.profile?.email || m.user_id}</div>
                          {m.profile?.email && <div className="text-xs text-muted-foreground">{m.profile.email}</div>}
                        </div>
                        {assign ? (
                          <Button size="sm" variant="outline" onClick={() => unassignUser(assign.id)}>Remove</Button>
                        ) : (
                          <Button size="sm" onClick={() => assignUser(m.user_id)}>Assign</Button>
                        )}
                      </div>
                    );
                  })}
                  {members.length === 0 && <div className="text-sm text-muted-foreground text-center py-6">No team members yet. Invite employees first.</div>}
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
