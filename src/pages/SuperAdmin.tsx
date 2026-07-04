import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useBusiness } from "@/contexts/BusinessContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Shield, Loader2, Building2, Users, Key as KeyIcon, FileText, Copy, CheckCircle2, XCircle, Plus, Megaphone, Wrench, Settings as SettingsIcon, CreditCard, DollarSign, Edit, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ALL_FEATURES } from "@/lib/planFeatures";

export default function SuperAdmin() {
  const { isPlatformAdmin } = useBusiness();
  const [businesses, setBusinesses] = useState<any[]>([]);
  const [audits, setAudits] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [keys, setKeys] = useState<any[]>([]);
  const [subReqs, setSubReqs] = useState<any[]>([]);
  const [attempts, setAttempts] = useState<any[]>([]);
  const [resets, setResets] = useState<any[]>([]);
  const [payInstr, setPayInstr] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [updCodes, setUpdCodes] = useState<any[]>([]);
  const [settings, setSettings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // generator form
  const [gPlan, setGPlan] = useState("");
  const [gLock, setGLock] = useState("");
  const [gDays, setGDays] = useState(30);
  const [gQty, setGQty] = useState(1);
  const [gNotes, setGNotes] = useState("");
  const [generating, setGenerating] = useState(false);

  // create-business form
  const [cbName, setCbName] = useState("");
  const [cbCategory, setCbCategory] = useState("other");
  const [cbPhone, setCbPhone] = useState("");
  const [cbAddress, setCbAddress] = useState("");
  const [cbOwnerEmail, setCbOwnerEmail] = useState("");
  const [cbOwnerName, setCbOwnerName] = useState("");
  const [cbOwnerPhone, setCbOwnerPhone] = useState("");
  const [cbPassword, setCbPassword] = useState("");
  const [cbPlan, setCbPlan] = useState("free");
  const [cbDays, setCbDays] = useState(30);
  const [creatingBiz, setCreatingBiz] = useState(false);

  // plan dialog
  const [planDlg, setPlanDlg] = useState(false);
  const [planEdit, setPlanEdit] = useState<any>(null);
  const [planForm, setPlanForm] = useState<any>({ code: "", name: "", price_monthly: 0, max_branches: 1, max_employees: 2, max_products: 50, features: [] as string[], duration_days: 30, description: "", is_active: true });

  // payment instruction dialog
  const [piDlg, setPiDlg] = useState(false);
  const [piEdit, setPiEdit] = useState<any>(null);
  const [piForm, setPiForm] = useState<any>({ method: "M-Pesa", account_name: "", account_number: "", instructions: "", is_active: true, display_order: 0 });

  // announcement dialog
  const [anDlg, setAnDlg] = useState(false);
  const [anForm, setAnForm] = useState<any>({ title: "", body: "", level: "info", is_active: true });

  // password reset dialog
  const [rstDlg, setRstDlg] = useState(false);
  const [rstSel, setRstSel] = useState<any>(null);
  const [rstTemp, setRstTemp] = useState("");
  const [rstNote, setRstNote] = useState("");

  const createBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cbName || !cbOwnerEmail || !cbPassword) return toast.error("Jaza taarifa zote muhimu");
    setCreatingBiz(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-business", {
        body: {
          business_name: cbName, category: cbCategory, phone: cbPhone, address: cbAddress,
          owner_email: cbOwnerEmail, owner_password: cbPassword,
          owner_full_name: cbOwnerName, owner_phone: cbOwnerPhone,
          subscription_plan: cbPlan, subscription_days: cbDays,
        },
      });
      if (error) {
        const ctx: any = (error as any).context;
        let msg = error.message;
        try { const body = ctx && (await ctx.json?.()); if (body?.error) msg = body.error; } catch {}
        throw new Error(msg);
      }
      if (data?.error) throw new Error(data.error);
      toast.success(`Biashara "${data.business.name}" imesajiliwa`);
      setCbName(""); setCbPhone(""); setCbAddress(""); setCbOwnerEmail("");
      setCbOwnerName(""); setCbOwnerPhone(""); setCbPassword("");
      load();
    } catch (err: any) {
      toast.error(err.message || "Imeshindwa");
    } finally { setCreatingBiz(false); }
  };

  const CATEGORIES = [
    ["poultry_shop","Duka la Kuku"],["butchery","Bucha"],["fish_shop","Duka la Samaki"],
    ["grocery","Grocery"],["retail_store","Retail"],["mini_market","Mini Market"],
    ["wholesale_shop","Wholesale"],["pharmacy","Pharmacy"],["hardware","Hardware"],
    ["restaurant","Restaurant"],["bar","Bar"],["salon","Salon"],
    ["electronics_shop","Electronics"],["fashion_shop","Fashion"],["other","Other"],
  ] as const;

  const load = useCallback(async () => {
    setLoading(true);
    const [b, a, t, p, k, s, l, r, pi, an, uc, ps] = await Promise.all([
      supabase.from("businesses").select("*").order("created_at", { ascending: false }),
      supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(100),
      supabase.from("support_tickets").select("*").order("created_at", { ascending: false }),
      supabase.from("subscription_plans").select("*").order("price_monthly"),
      supabase.from("product_keys").select("*").order("created_at", { ascending: false }),
      supabase.from("subscription_requests").select("*, business:businesses(name)").order("created_at", { ascending: false }),
      supabase.from("admin_login_attempts").select("*").order("attempted_at", { ascending: false }).limit(50),
      supabase.from("password_reset_requests").select("*").order("created_at", { ascending: false }),
      supabase.from("payment_instructions").select("*").order("display_order"),
      supabase.from("announcements").select("*").order("created_at", { ascending: false }),
      supabase.from("update_codes").select("*").order("created_at", { ascending: false }),
      supabase.from("platform_settings").select("*").order("key"),
    ]);
    setBusinesses(b.data || []); setAudits(a.data || []); setTickets(t.data || []);
    setPlans(p.data || []); setKeys(k.data || []); setSubReqs(s.data || []);
    setAttempts(l.data || []); setResets(r.data || []); setPayInstr(pi.data || []);
    setAnnouncements(an.data || []); setUpdCodes(uc.data || []); setSettings(ps.data || []);
    setLoading(false);
  }, []);
  useEffect(() => { if (isPlatformAdmin) load(); }, [isPlatformAdmin, load]);

  const toggleStatus = async (b: any) => {
    const newStatus = b.status === "active" ? "suspended" : "active";
    const { error } = await supabase.from("businesses").update({ status: newStatus }).eq("id", b.id);
    if (error) return toast.error(error.message); toast.success(`Biashara: ${newStatus}`); load();
  };

  const generate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gPlan) return toast.error("Chagua plan");
    setGenerating(true);
    const { data, error } = await supabase.functions.invoke("generate-product-key", {
      body: { plan: gPlan, business_name_lock: gLock || null, duration_days: gDays, quantity: gQty, notes: gNotes || null },
    });
    setGenerating(false);
    if (error || data?.error) return toast.error(data?.error || error?.message || "Imeshindwa");
    toast.success(`${data.keys.length} key(s) zimetengenezwa`);
    setGLock(""); setGNotes(""); setGQty(1); load();
  };

  const copyKey = (k: string) => { navigator.clipboard.writeText(k); toast.success("Imecopy"); };

  const approveReq = async (r: any) => {
    const plan = plans.find((p) => p.code === r.plan);
    const days = plan?.duration_days || 30;
    const expiry = new Date(Date.now() + days * 86400000).toISOString();
    const { error: ub } = await supabase.from("businesses").update({
      subscription_plan: r.plan, subscription_status: "active", status: "active",
      subscription_expiry: expiry, subscription_expires_at: expiry,
    }).eq("id", r.business_id);
    if (ub) return toast.error(ub.message);
    await supabase.from("subscription_requests").update({ status: "approved", reviewed_at: new Date().toISOString() }).eq("id", r.id);
    await supabase.from("notifications").insert({
      business_id: r.business_id, type: "subscription",
      title: "Plan imeidhinishwa",
      message: `Plan yako (${r.plan}) imeidhinishwa. Itaisha ${new Date(expiry).toLocaleDateString()}.`,
    });
    toast.success("Imeapprove"); load();
  };
  const rejectReq = async (r: any) => {
    await supabase.from("subscription_requests").update({ status: "rejected", reviewed_at: new Date().toISOString() }).eq("id", r.id);
    await supabase.from("notifications").insert({
      business_id: r.business_id, type: "system",
      title: "Request ya plan imekataliwa",
      message: `Ombi lako la plan ${r.plan} limekataliwa. Wasiliana na BizTrack Manager.`,
    });
    toast.success("Imerejected"); load();
  };
  const revokeKey = async (k: any) => {
    if (!confirm("Futa key hii?")) return;
    await supabase.from("product_keys").delete().eq("id", k.id); toast.success("Imefutwa"); load();
  };

  // === Plans CRUD ===
  const openPlan = (p: any | null) => {
    setPlanEdit(p);
    setPlanForm(p ? {
      code: p.code, name: p.name, price_monthly: p.price_monthly, max_branches: p.max_branches,
      max_employees: p.max_employees, max_products: p.max_products,
      features: Array.isArray(p.features) ? p.features : [],
      duration_days: p.duration_days || 30, description: p.description || "", is_active: p.is_active,
    } : { code: "", name: "", price_monthly: 0, max_branches: 1, max_employees: 2, max_products: 50, features: [], duration_days: 30, description: "", is_active: true });
    setPlanDlg(true);
  };
  const togglePlanFeature = (key: string) => {
    setPlanForm((f: any) => ({
      ...f,
      features: f.features.includes(key) ? f.features.filter((x: string) => x !== key) : [...f.features, key],
    }));
  };
  const savePlan = async () => {
    const payload = {
      ...planForm,
      features: Array.isArray(planForm.features) ? planForm.features : [],
      price_monthly: +planForm.price_monthly,
      max_branches: +planForm.max_branches, max_employees: +planForm.max_employees,
      max_products: +planForm.max_products, duration_days: +planForm.duration_days,
    };
    const { error } = planEdit
      ? await supabase.from("subscription_plans").update(payload).eq("id", planEdit.id)
      : await supabase.from("subscription_plans").insert(payload);
    if (error) return toast.error(error.message);
    toast.success("Plan imehifadhiwa"); setPlanDlg(false); load();
  };

  // === Payment instructions CRUD ===
  const openPI = (p: any | null) => {
    setPiEdit(p);
    setPiForm(p ? { ...p } : { method: "M-Pesa", account_name: "", account_number: "", instructions: "", is_active: true, display_order: 0 });
    setPiDlg(true);
  };
  const savePI = async () => {
    const payload = { ...piForm, display_order: +piForm.display_order };
    const { error } = piEdit
      ? await supabase.from("payment_instructions").update(payload).eq("id", piEdit.id)
      : await supabase.from("payment_instructions").insert(payload);
    if (error) return toast.error(error.message);
    toast.success("Imehifadhiwa"); setPiDlg(false); load();
  };
  const delPI = async (id: string) => {
    if (!confirm("Futa?")) return;
    await supabase.from("payment_instructions").delete().eq("id", id); load();
  };

  // === Announcements ===
  const saveAnn = async () => {
    const { error } = await supabase.from("announcements").insert(anForm);
    if (error) return toast.error(error.message);
    toast.success("Tangazo limewekwa"); setAnDlg(false); setAnForm({ title: "", body: "", level: "info", is_active: true }); load();
  };
  const toggleAnn = async (a: any) => {
    await supabase.from("announcements").update({ is_active: !a.is_active }).eq("id", a.id); load();
  };
  const delAnn = async (id: string) => { if (!confirm("Futa?")) return; await supabase.from("announcements").delete().eq("id", id); load(); };

  // === Update codes ===
  const [ucForm, setUcForm] = useState({ version: "", notes: "" });
  const makeUpdCode = async () => {
    if (!ucForm.version) return toast.error("Weka version");
    const code = "UPD-" + Math.random().toString(36).slice(2, 6).toUpperCase() + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
    const { error } = await supabase.from("update_codes").insert({ code, version: ucForm.version, notes: ucForm.notes });
    if (error) return toast.error(error.message);
    toast.success(`Code: ${code}`); setUcForm({ version: "", notes: "" }); load();
  };
  const delUC = async (id: string) => { if (!confirm("Futa?")) return; await supabase.from("update_codes").delete().eq("id", id); load(); };

  // === Settings ===
  const updateSetting = async (key: string, value: any) => {
    const { error } = await supabase.from("platform_settings").update({ value }).eq("key", key);
    if (error) return toast.error(error.message);
    toast.success("Imehifadhiwa"); load();
  };

  // === Password reset processing ===
  const openReset = (r: any) => {
    setRstSel(r);
    setRstTemp(Math.random().toString(36).slice(2, 10) + "A1!");
    setRstNote(""); setRstDlg(true);
  };
  const approveReset = async () => {
    if (!rstSel) return;
    try {
      const { data, error } = await supabase.functions.invoke("admin-reset-password", {
        body: { email: rstSel.user_email, new_password: rstTemp, request_id: rstSel.id, force_change: true },
      });
      if (error) {
        const ctx: any = (error as any).context;
        let msg = error.message;
        try { const b = ctx && (await ctx.json?.()); if (b?.error) msg = b.error; } catch {}
        throw new Error(msg);
      }
      if (data?.error) throw new Error(data.error);
      await supabase.from("password_reset_requests").update({ admin_notes: rstNote }).eq("id", rstSel.id);
      toast.success("Password imebadilishwa. Mpe user temp password kwa simu/SMS.");
      setRstDlg(false); load();
    } catch (e: any) { toast.error(e.message); }
  };
  const rejectReset = async (r: any) => {
    await supabase.from("password_reset_requests").update({ status: "rejected", fulfilled_at: new Date().toISOString() }).eq("id", r.id);
    load();
  };

  if (!isPlatformAdmin) return <Card><CardContent className="p-10 text-center text-sm text-muted-foreground">Hakuna ruhusa. Super Admin tu.</CardContent></Card>;

  const stats = [
    { l: "Total Businesses", v: businesses.length, i: Building2 },
    { l: "Active", v: businesses.filter((b) => b.status === "active").length, i: CheckCircle2 },
    { l: "Pending Requests", v: subReqs.filter((r) => r.status === "pending").length, i: FileText },
    { l: "Unused Keys", v: keys.filter((k) => !k.is_used).length, i: KeyIcon },
  ];

  const settingValue = (key: string) => settings.find((s) => s.key === key)?.value;

  return (
    <div className="space-y-4 p-4 md:p-6">
      <div><h1 className="text-2xl font-bold flex items-center gap-2"><Shield className="w-6 h-6 text-accent" /> BizTrack Manager Panel</h1><p className="text-sm text-muted-foreground">BizTrack TZ — Platform Management</p></div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {stats.map((s) => <Card key={s.l}><CardContent className="p-4"><div className="flex justify-between items-start"><div><div className="text-xs text-muted-foreground">{s.l}</div><div className="text-2xl font-bold">{s.v}</div></div><s.i className="w-5 h-5 text-primary" /></div></CardContent></Card>)}
      </div>

      {loading ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> :
        <Tabs defaultValue="businesses">
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="businesses">Businesses</TabsTrigger>
            <TabsTrigger value="new-business">Sajili Biashara</TabsTrigger>
            <TabsTrigger value="plans">Plans</TabsTrigger>
            <TabsTrigger value="requests">Subscription Requests</TabsTrigger>
            <TabsTrigger value="keys">Product Keys</TabsTrigger>
            <TabsTrigger value="resets">Password Resets</TabsTrigger>
            <TabsTrigger value="payments">Payment Methods</TabsTrigger>
            <TabsTrigger value="announcements">Announcements</TabsTrigger>
            <TabsTrigger value="updates">Update Codes</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
            <TabsTrigger value="tickets">Tickets</TabsTrigger>
            <TabsTrigger value="security">Security</TabsTrigger>
            <TabsTrigger value="audit">Audit</TabsTrigger>
          </TabsList>

          <TabsContent value="businesses">
            <Card><CardContent className="p-0">
              <Table>
                <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Category</TableHead><TableHead>Plan</TableHead><TableHead>Status</TableHead><TableHead>Expiry</TableHead><TableHead></TableHead></TableRow></TableHeader>
                <TableBody>{businesses.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell className="font-medium">{b.name}</TableCell>
                    <TableCell>{b.category}</TableCell>
                    <TableCell><Badge variant="secondary">{b.subscription_plan}</Badge></TableCell>
                    <TableCell><Badge variant={b.status === "active" ? "default" : "destructive"}>{b.status}</Badge></TableCell>
                    <TableCell className="text-xs">{b.subscription_expiry ? new Date(b.subscription_expiry).toLocaleDateString() : "-"}</TableCell>
                    <TableCell><div className="flex gap-1 flex-wrap">
                      <Button size="sm" variant="outline" onClick={() => toggleStatus(b)}>{b.status === "active" ? "Suspend" : "Activate"}</Button>
                      <Button size="sm" variant="outline" onClick={async () => {
                        const newPw = prompt("Andika nywila mpya ya owner (6+ herufi):", "Boss" + Math.floor(Math.random() * 9000 + 1000));
                        if (!newPw || newPw.length < 6) return;
                        const { data: mem } = await supabase.from("business_members").select("email").eq("business_id", b.id).eq("role", "owner").maybeSingle();
                        if (!mem?.email) return toast.error("Owner email haijapatikana");
                        const { data, error } = await supabase.functions.invoke("admin-reset-password", { body: { email: mem.email, new_password: newPw, force_change: true } });
                        if (error || data?.error) return toast.error(data?.error || error?.message || "Imeshindwa");
                        toast.success(`Owner password imebadilishwa. Mpe: ${newPw}`);
                      }}>Reset Owner PW</Button>
                      <Button size="sm" variant="destructive" onClick={async () => {
                        const typed = prompt(`ONYO: Kufuta biashara "${b.name}" kutafuta data zote (mauzo, bidhaa, wafanyakazi n.k.). Hakuna kurudi nyuma.\n\nAndika jina la biashara ili kuthibitisha:`);
                        if (typed !== b.name) return;
                        const purgeUsers = confirm("Futa pia akaunti za watumiaji (owner + cashiers) waliokuwa wa biashara hii tu?");
                        const { data, error } = await supabase.functions.invoke("delete-business", { body: { business_id: b.id, delete_users: purgeUsers } });
                        if (error || data?.error) return toast.error(data?.error || error?.message || "Imeshindwa");
                        toast.success(`Biashara imefutwa${data?.users_deleted ? ` (users: ${data.users_deleted})` : ""}`);
                        load();
                      }}><Trash2 className="w-3 h-3 mr-1" />Futa</Button>
                    </div></TableCell>
                  </TableRow>
                ))}</TableBody>
              </Table>
            </CardContent></Card>
          </TabsContent>

          <TabsContent value="new-business">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2"><Plus className="w-4 h-4" /> Sajili Biashara Mpya</CardTitle>
                <CardDescription>Tengeneza biashara mpya pamoja na akaunti ya Boss.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={createBusiness} className="grid md:grid-cols-2 gap-3">
                  <div className="space-y-1.5"><Label>Jina la Biashara *</Label><Input required value={cbName} onChange={(e) => setCbName(e.target.value)} /></div>
                  <div className="space-y-1.5"><Label>Aina ya Biashara</Label>
                    <Select value={cbCategory} onValueChange={setCbCategory}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{CATEGORIES.map(([v,l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5"><Label>Simu</Label><Input value={cbPhone} onChange={(e) => setCbPhone(e.target.value)} /></div>
                  <div className="space-y-1.5"><Label>Anwani</Label><Input value={cbAddress} onChange={(e) => setCbAddress(e.target.value)} /></div>
                  <div className="md:col-span-2 border-t pt-3 mt-2"><h3 className="text-sm font-semibold mb-1">Boss / Owner</h3></div>
                  <div className="space-y-1.5"><Label>Jina Kamili</Label><Input value={cbOwnerName} onChange={(e) => setCbOwnerName(e.target.value)} /></div>
                  <div className="space-y-1.5"><Label>Simu</Label><Input value={cbOwnerPhone} onChange={(e) => setCbOwnerPhone(e.target.value)} /></div>
                  <div className="space-y-1.5"><Label>Email *</Label><Input type="email" required value={cbOwnerEmail} onChange={(e) => setCbOwnerEmail(e.target.value)} /></div>
                  <div className="space-y-1.5"><Label>Password *</Label><Input type="password" required minLength={8} value={cbPassword} onChange={(e) => setCbPassword(e.target.value)} /></div>
                  <div className="space-y-1.5"><Label>Plan</Label>
                    <Select value={cbPlan} onValueChange={setCbPlan}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{plans.map((p) => <SelectItem key={p.id} value={p.code}>{p.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5"><Label>Siku</Label><Input type="number" min={1} value={cbDays} onChange={(e) => setCbDays(+e.target.value)} /></div>
                  <div className="md:col-span-2">
                    <Button type="submit" disabled={creatingBiz}>{creatingBiz && <Loader2 className="w-4 h-4 animate-spin mr-1" />}Sajili Biashara</Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="plans">
            <Card>
              <CardHeader className="flex flex-row justify-between items-center"><div><CardTitle className="text-base flex items-center gap-2"><DollarSign className="w-4 h-4" /> Plans Management</CardTitle><CardDescription>Tengeneza/edit plan, limits na features.</CardDescription></div><Button size="sm" onClick={() => openPlan(null)}><Plus className="w-4 h-4 mr-1" />Plan Mpya</Button></CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Name</TableHead><TableHead>Bei</TableHead><TableHead>Limits</TableHead><TableHead>Features</TableHead><TableHead>Active</TableHead><TableHead></TableHead></TableRow></TableHeader>
                  <TableBody>{plans.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell><Badge>{p.code}</Badge></TableCell>
                      <TableCell className="font-medium">{p.name}</TableCell>
                      <TableCell>{Number(p.price_monthly).toLocaleString()} / {p.duration_days || 30}d</TableCell>
                      <TableCell className="text-xs">B:{p.max_branches} · E:{p.max_employees} · P:{p.max_products}</TableCell>
                      <TableCell className="text-xs max-w-xs">{(p.features || []).join(", ")}</TableCell>
                      <TableCell>{p.is_active ? <Badge>On</Badge> : <Badge variant="secondary">Off</Badge>}</TableCell>
                      <TableCell><Button size="icon" variant="ghost" onClick={() => openPlan(p)}><Edit className="w-4 h-4" /></Button></TableCell>
                    </TableRow>
                  ))}</TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="requests">
            <Card><CardContent className="p-0">
              {subReqs.length === 0 ? <div className="p-10 text-center text-sm text-muted-foreground">Hakuna requests.</div> :
                <Table>
                  <TableHeader><TableRow><TableHead>Business</TableHead><TableHead>Plan</TableHead><TableHead>Payer</TableHead><TableHead>Amount</TableHead><TableHead>Ref</TableHead><TableHead>Status</TableHead><TableHead>Date</TableHead><TableHead></TableHead></TableRow></TableHeader>
                  <TableBody>{subReqs.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{r.business?.name}</TableCell>
                      <TableCell><Badge>{r.plan}</Badge></TableCell>
                      <TableCell className="text-xs">{r.payer_name || "-"}<br/>{r.payer_phone || ""}</TableCell>
                      <TableCell>{r.amount || "-"}</TableCell>
                      <TableCell className="text-xs">{r.payment_method}: {r.payment_ref}</TableCell>
                      <TableCell><Badge variant={r.status === "approved" ? "default" : r.status === "rejected" ? "destructive" : "secondary"}>{r.status}</Badge></TableCell>
                      <TableCell className="text-xs">{new Date(r.created_at).toLocaleDateString()}</TableCell>
                      <TableCell>{r.status === "pending" && <div className="flex gap-1">
                        <Button size="sm" onClick={() => approveReq(r)}><CheckCircle2 className="w-3 h-3" /></Button>
                        <Button size="sm" variant="destructive" onClick={() => rejectReq(r)}><XCircle className="w-3 h-3" /></Button>
                      </div>}</TableCell>
                    </TableRow>
                  ))}</TableBody>
                </Table>}
            </CardContent></Card>
          </TabsContent>

          <TabsContent value="keys">
            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="lg:col-span-1">
                <CardHeader><CardTitle className="text-base">Generate Key</CardTitle></CardHeader>
                <CardContent>
                  <form onSubmit={generate} className="space-y-3">
                    <div className="space-y-1.5"><Label>Plan</Label>
                      <Select value={gPlan} onValueChange={setGPlan}>
                        <SelectTrigger><SelectValue placeholder="Chagua" /></SelectTrigger>
                        <SelectContent>{plans.map((p) => <SelectItem key={p.id} value={p.code}>{p.name}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5"><Label>Business Name Lock</Label><Input value={gLock} onChange={(e) => setGLock(e.target.value)} /></div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1.5"><Label>Days</Label><Input type="number" value={gDays} onChange={(e) => setGDays(+e.target.value)} /></div>
                      <div className="space-y-1.5"><Label>Quantity</Label><Input type="number" min={1} max={50} value={gQty} onChange={(e) => setGQty(+e.target.value)} /></div>
                    </div>
                    <div className="space-y-1.5"><Label>Notes</Label><Textarea value={gNotes} onChange={(e) => setGNotes(e.target.value)} rows={2} /></div>
                    <Button type="submit" className="w-full" disabled={generating}>{generating && <Loader2 className="w-4 h-4 animate-spin mr-1" />}Generate</Button>
                  </form>
                </CardContent>
              </Card>
              <Card className="lg:col-span-2"><CardContent className="p-0">
                {keys.length === 0 ? <div className="p-10 text-center text-sm text-muted-foreground">Hakuna keys.</div> :
                  <Table>
                    <TableHeader><TableRow><TableHead>Key</TableHead><TableHead>Plan</TableHead><TableHead>Lock</TableHead><TableHead>Status</TableHead><TableHead></TableHead></TableRow></TableHeader>
                    <TableBody>{keys.map((k) => (
                      <TableRow key={k.id}>
                        <TableCell className="font-mono text-xs">{k.key_code}</TableCell>
                        <TableCell><Badge>{k.plan}</Badge></TableCell>
                        <TableCell className="text-xs">{k.business_name_lock || "—"}</TableCell>
                        <TableCell>{k.is_used ? <Badge variant="secondary">Used</Badge> : <Badge>Free</Badge>}</TableCell>
                        <TableCell><div className="flex gap-1">
                          <Button size="sm" variant="ghost" onClick={() => copyKey(k.key_code)}><Copy className="w-3 h-3" /></Button>
                          {!k.is_used && <Button size="sm" variant="ghost" onClick={() => revokeKey(k)}><XCircle className="w-3 h-3" /></Button>}
                        </div></TableCell>
                      </TableRow>
                    ))}</TableBody>
                  </Table>}
              </CardContent></Card>
            </div>
          </TabsContent>

          <TabsContent value="resets">
            <Card><CardContent className="p-0">
              {resets.length === 0 ? <div className="p-10 text-center text-sm text-muted-foreground">Hakuna requests.</div> :
                <Table>
                  <TableHeader><TableRow><TableHead>Email</TableHead><TableHead>Jina</TableHead><TableHead>Simu</TableHead><TableHead>Biashara</TableHead><TableHead>Ref/Amount</TableHead><TableHead>Status</TableHead><TableHead>Date</TableHead><TableHead></TableHead></TableRow></TableHeader>
                  <TableBody>{resets.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="text-xs">{r.user_email}</TableCell>
                      <TableCell className="text-xs">{r.full_name || "-"}</TableCell>
                      <TableCell className="text-xs">{r.phone || "-"}</TableCell>
                      <TableCell className="text-xs">{r.business_name || "-"}</TableCell>
                      <TableCell className="text-xs">{r.transaction_reference || "-"}<br/>{r.amount_paid || ""}</TableCell>
                      <TableCell><Badge variant={r.status === "approved" ? "default" : r.status === "rejected" ? "destructive" : "secondary"}>{r.status}</Badge>{r.temp_password && <div className="font-mono text-xs mt-1">{r.temp_password}</div>}</TableCell>
                      <TableCell className="text-xs">{new Date(r.created_at).toLocaleString()}</TableCell>
                      <TableCell>{r.status === "pending" && <div className="flex gap-1">
                        <Button size="sm" onClick={() => openReset(r)}>Approve</Button>
                        <Button size="sm" variant="destructive" onClick={() => rejectReset(r)}><XCircle className="w-3 h-3" /></Button>
                      </div>}</TableCell>
                    </TableRow>
                  ))}</TableBody>
                </Table>}
            </CardContent></Card>
          </TabsContent>

          <TabsContent value="payments">
            <Card>
              <CardHeader className="flex flex-row justify-between items-center"><div><CardTitle className="text-base flex items-center gap-2"><CreditCard className="w-4 h-4" /> Payment Methods</CardTitle><CardDescription>Namba za malipo zinazoonekana kwa users.</CardDescription></div><Button size="sm" onClick={() => openPI(null)}><Plus className="w-4 h-4 mr-1" />Mpya</Button></CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader><TableRow><TableHead>Method</TableHead><TableHead>Jina</TableHead><TableHead>Namba</TableHead><TableHead>Order</TableHead><TableHead>Active</TableHead><TableHead></TableHead></TableRow></TableHeader>
                  <TableBody>{payInstr.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell><Badge>{p.method}</Badge></TableCell>
                      <TableCell>{p.account_name}</TableCell>
                      <TableCell className="font-mono">{p.account_number}</TableCell>
                      <TableCell>{p.display_order}</TableCell>
                      <TableCell>{p.is_active ? <Badge>On</Badge> : <Badge variant="secondary">Off</Badge>}</TableCell>
                      <TableCell><Button size="icon" variant="ghost" onClick={() => openPI(p)}><Edit className="w-4 h-4" /></Button><Button size="icon" variant="ghost" onClick={() => delPI(p.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button></TableCell>
                    </TableRow>
                  ))}</TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="announcements">
            <Card>
              <CardHeader className="flex flex-row justify-between items-center"><div><CardTitle className="text-base flex items-center gap-2"><Megaphone className="w-4 h-4" /> Announcement Center</CardTitle><CardDescription>Tangaza kwa users wote.</CardDescription></div><Button size="sm" onClick={() => setAnDlg(true)}><Plus className="w-4 h-4 mr-1" />Tangazo</Button></CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader><TableRow><TableHead>Title</TableHead><TableHead>Level</TableHead><TableHead>Body</TableHead><TableHead>Active</TableHead><TableHead></TableHead></TableRow></TableHeader>
                  <TableBody>{announcements.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="font-medium">{a.title}</TableCell>
                      <TableCell><Badge variant={a.level === "critical" ? "destructive" : a.level === "warning" ? "secondary" : "default"}>{a.level}</Badge></TableCell>
                      <TableCell className="text-xs max-w-md truncate">{a.body}</TableCell>
                      <TableCell><Switch checked={a.is_active} onCheckedChange={() => toggleAnn(a)} /></TableCell>
                      <TableCell><Button size="icon" variant="ghost" onClick={() => delAnn(a.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button></TableCell>
                    </TableRow>
                  ))}</TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="updates">
            <div className="grid gap-4 lg:grid-cols-3">
              <Card>
                <CardHeader><CardTitle className="text-base">Tengeneza Update Code</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-1.5"><Label>Version</Label><Input value={ucForm.version} onChange={(e) => setUcForm({ ...ucForm, version: e.target.value })} placeholder="mfano 1.0.2" /></div>
                  <div className="space-y-1.5"><Label>Notes</Label><Textarea rows={2} value={ucForm.notes} onChange={(e) => setUcForm({ ...ucForm, notes: e.target.value })} /></div>
                  <Button onClick={makeUpdCode} className="w-full">Tengeneza</Button>
                </CardContent>
              </Card>
              <Card className="lg:col-span-2"><CardContent className="p-0">
                <Table>
                  <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Version</TableHead><TableHead>Used by</TableHead><TableHead>Notes</TableHead><TableHead></TableHead></TableRow></TableHeader>
                  <TableBody>{updCodes.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell className="font-mono text-xs">{u.code}</TableCell>
                      <TableCell>{u.version}</TableCell>
                      <TableCell className="text-xs">{u.used_at ? new Date(u.used_at).toLocaleDateString() : "-"}</TableCell>
                      <TableCell className="text-xs">{u.notes || "-"}</TableCell>
                      <TableCell><Button size="icon" variant="ghost" onClick={() => copyKey(u.code)}><Copy className="w-3 h-3" /></Button><Button size="icon" variant="ghost" onClick={() => delUC(u.id)}><Trash2 className="w-3 h-3 text-destructive" /></Button></TableCell>
                    </TableRow>
                  ))}</TableBody>
                </Table>
              </CardContent></Card>
            </div>
          </TabsContent>

          <TabsContent value="settings">
            <Card>
              <CardHeader><CardTitle className="text-base flex items-center gap-2"><SettingsIcon className="w-4 h-4" /> Platform Settings</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid md:grid-cols-2 gap-3">
                  <div className="space-y-1.5"><Label>Ada ya Password Reset (TZS)</Label>
                    <Input type="number" defaultValue={settingValue("password_reset_fee_tzs") || 0} onBlur={(e) => updateSetting("password_reset_fee_tzs", +e.target.value)} />
                  </div>
                  <div className="space-y-1.5"><Label>Siku za Reminder kabla ya kuisha</Label>
                    <Input type="number" defaultValue={settingValue("reminder_days_before") || 5} onBlur={(e) => updateSetting("reminder_days_before", +e.target.value)} />
                  </div>
                </div>
                <div className="border-t pt-3">
                  <div className="flex items-center justify-between mb-2">
                    <div><Label className="flex items-center gap-1"><Wrench className="w-3 h-3" /> Maintenance Mode</Label><p className="text-xs text-muted-foreground">Fungia mfumo wakati wa matengenezo.</p></div>
                    <Switch checked={!!settingValue("maintenance_mode")} onCheckedChange={(v) => updateSetting("maintenance_mode", v)} />
                  </div>
                  <Label>Ujumbe wa Maintenance</Label>
                  <Textarea rows={2} defaultValue={settingValue("maintenance_message") || ""} onBlur={(e) => updateSetting("maintenance_message", e.target.value)} />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="tickets">
            <Card><CardContent className="p-0">
              {tickets.length === 0 ? <div className="p-10 text-center text-sm text-muted-foreground">Hakuna tickets.</div> :
                <Table><TableHeader><TableRow><TableHead>Subject</TableHead><TableHead>Status</TableHead><TableHead>Date</TableHead></TableRow></TableHeader>
                  <TableBody>{tickets.map((t) => <TableRow key={t.id}><TableCell>{t.subject}</TableCell><TableCell><Badge>{t.status}</Badge></TableCell><TableCell>{new Date(t.created_at).toLocaleDateString()}</TableCell></TableRow>)}</TableBody>
                </Table>}
            </CardContent></Card>
          </TabsContent>

          <TabsContent value="security">
            <Card><CardContent className="p-0">
              {attempts.length === 0 ? <div className="p-10 text-center text-sm text-muted-foreground">Hakuna login attempts.</div> :
                <Table>
                  <TableHeader><TableRow><TableHead>IP</TableHead><TableHead>Success</TableHead><TableHead>Reason</TableHead><TableHead>When</TableHead></TableRow></TableHeader>
                  <TableBody>{attempts.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="text-xs">{a.ip || "-"}</TableCell>
                      <TableCell>{a.success ? <Badge>OK</Badge> : <Badge variant="destructive">Fail</Badge>}</TableCell>
                      <TableCell className="text-xs">{a.reason || "-"}</TableCell>
                      <TableCell className="text-xs">{new Date(a.attempted_at).toLocaleString()}</TableCell>
                    </TableRow>
                  ))}</TableBody>
                </Table>}
            </CardContent></Card>
          </TabsContent>

          <TabsContent value="audit">
            <Card><CardContent className="p-0">
              {audits.length === 0 ? <div className="p-10 text-center text-sm text-muted-foreground">Hakuna logs.</div> :
                <Table><TableHeader><TableRow><TableHead>Action</TableHead><TableHead>Entity</TableHead><TableHead>Date</TableHead></TableRow></TableHeader>
                  <TableBody>{audits.map((a) => <TableRow key={a.id}><TableCell>{a.action}</TableCell><TableCell>{a.entity_type}</TableCell><TableCell className="text-xs">{new Date(a.created_at).toLocaleString()}</TableCell></TableRow>)}</TableBody>
                </Table>}
            </CardContent></Card>
          </TabsContent>
        </Tabs>}

      {/* Plan dialog */}
      <Dialog open={planDlg} onOpenChange={setPlanDlg}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{planEdit ? "Edit Plan" : "Plan Mpya"}</DialogTitle></DialogHeader>
          <div className="grid md:grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>Code (unique)</Label><Input value={planForm.code} disabled={!!planEdit} onChange={(e) => setPlanForm({ ...planForm, code: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Jina</Label><Input value={planForm.name} onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Bei (TZS)</Label><Input type="number" value={planForm.price_monthly} onChange={(e) => setPlanForm({ ...planForm, price_monthly: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Siku</Label><Input type="number" value={planForm.duration_days} onChange={(e) => setPlanForm({ ...planForm, duration_days: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Max Branches</Label><Input type="number" value={planForm.max_branches} onChange={(e) => setPlanForm({ ...planForm, max_branches: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Max Employees</Label><Input type="number" value={planForm.max_employees} onChange={(e) => setPlanForm({ ...planForm, max_employees: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Max Products</Label><Input type="number" value={planForm.max_products} onChange={(e) => setPlanForm({ ...planForm, max_products: e.target.value })} /></div>
            <div className="space-y-1.5 flex items-center gap-2"><Switch checked={planForm.is_active} onCheckedChange={(v) => setPlanForm({ ...planForm, is_active: v })} /><Label>Active</Label></div>
            <div className="space-y-1.5 md:col-span-2">
              <Label>Features (chagua zile zilizopo kwenye plan)</Label>
              <div className="grid grid-cols-2 gap-2 border rounded p-3 max-h-60 overflow-y-auto">
                {ALL_FEATURES.map((f) => (
                  <label key={f.key} className="flex items-start gap-2 text-sm cursor-pointer hover:bg-muted/50 p-1.5 rounded">
                    <Checkbox checked={planForm.features.includes(f.key)} onCheckedChange={() => togglePlanFeature(f.key)} />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium">{f.label}</div>
                      <div className="text-xs text-muted-foreground">{f.description}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
            <div className="space-y-1.5 md:col-span-2"><Label>Description</Label><Textarea rows={2} value={planForm.description} onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setPlanDlg(false)}>Ghairi</Button><Button onClick={savePlan}>Hifadhi</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payment instruction dialog */}
      <Dialog open={piDlg} onOpenChange={setPiDlg}>
        <DialogContent>
          <DialogHeader><DialogTitle>{piEdit ? "Edit" : "Mpya"} Payment</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5"><Label>Method</Label><Input value={piForm.method} onChange={(e) => setPiForm({ ...piForm, method: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Account Name</Label><Input value={piForm.account_name} onChange={(e) => setPiForm({ ...piForm, account_name: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Account Number</Label><Input value={piForm.account_number} onChange={(e) => setPiForm({ ...piForm, account_number: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Instructions</Label><Textarea rows={3} value={piForm.instructions || ""} onChange={(e) => setPiForm({ ...piForm, instructions: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5"><Label>Order</Label><Input type="number" value={piForm.display_order} onChange={(e) => setPiForm({ ...piForm, display_order: e.target.value })} /></div>
              <div className="flex items-center gap-2 pt-6"><Switch checked={piForm.is_active} onCheckedChange={(v) => setPiForm({ ...piForm, is_active: v })} /><Label>Active</Label></div>
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setPiDlg(false)}>Ghairi</Button><Button onClick={savePI}>Hifadhi</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Announcement dialog */}
      <Dialog open={anDlg} onOpenChange={setAnDlg}>
        <DialogContent>
          <DialogHeader><DialogTitle>Tangazo Jipya</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5"><Label>Title</Label><Input value={anForm.title} onChange={(e) => setAnForm({ ...anForm, title: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Body</Label><Textarea rows={4} value={anForm.body} onChange={(e) => setAnForm({ ...anForm, body: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Level</Label>
              <Select value={anForm.level} onValueChange={(v) => setAnForm({ ...anForm, level: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="info">Info</SelectItem><SelectItem value="warning">Warning</SelectItem><SelectItem value="critical">Critical</SelectItem></SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setAnDlg(false)}>Ghairi</Button><Button onClick={saveAnn}>Tuma</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Password reset dialog */}
      <Dialog open={rstDlg} onOpenChange={setRstDlg}>
        <DialogContent>
          <DialogHeader><DialogTitle>Approve Password Reset</DialogTitle></DialogHeader>
          <div className="space-y-3 text-sm">
            <div className="border rounded p-3 bg-muted/30">
              <div><strong>Email:</strong> {rstSel?.user_email}</div>
              <div><strong>Jina:</strong> {rstSel?.full_name}</div>
              <div><strong>Simu:</strong> {rstSel?.phone}</div>
              <div><strong>Biashara:</strong> {rstSel?.business_name}</div>
              {rstSel?.transaction_reference && <div><strong>Ref:</strong> {rstSel.transaction_reference} ({rstSel.amount_paid})</div>}
            </div>
            <div className="space-y-1.5"><Label>Temporary Password</Label><Input className="font-mono" value={rstTemp} onChange={(e) => setRstTemp(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Note</Label><Textarea rows={2} value={rstNote} onChange={(e) => setRstNote(e.target.value)} /></div>
            <p className="text-xs text-muted-foreground">Baada ya kuhifadhi, pigia simu/SMS user umpe password hii ya muda; aliambiwe abadilishe akiingia.</p>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setRstDlg(false)}>Ghairi</Button><Button onClick={approveReset}>Hifadhi</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
