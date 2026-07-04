import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useBusiness } from "@/contexts/BusinessContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2, Shield, Building2, User, KeyRound, ChevronLeft } from "lucide-react";

const ADMIN_KEYWORD = "BizTracTz";

type Role = "owner" | "cashier";

export default function Login() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { memberships, loading: bizLoading, isPlatformAdmin, refresh } = useBusiness();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [businessName, setBusinessName] = useState("");
  const [businessId, setBusinessId] = useState<string | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [pendingRedirect, setPendingRedirect] = useState<"app" | "admin" | null>(null);

  // admin mode
  const [adminMode, setAdminMode] = useState(false);
  const [adminPassword, setAdminPassword] = useState("");

  // Wait for AuthContext + BusinessContext to hydrate before navigating
  useEffect(() => {
    if (!pendingRedirect || !user || bizLoading) return;
    if (pendingRedirect === "admin") {
      navigate("/admin", { replace: true });
    } else {
      if (memberships.length > 0 || isPlatformAdmin) {
        navigate("/", { replace: true });
      }
    }
    setPendingRedirect(null);
  }, [pendingRedirect, user, bizLoading, memberships, isPlatformAdmin, navigate]);

  // Already signed-in: auto-redirect away from /login
  useEffect(() => {
    if (!user || bizLoading) return;
    if (isPlatformAdmin && memberships.length === 0) {
      navigate("/admin", { replace: true });
    } else if (memberships.length > 0) {
      navigate("/", { replace: true });
    }
  }, [user, bizLoading, memberships, isPlatformAdmin, navigate]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("admin-login", { body: { password: adminPassword } });
      if (error) {
        const ctx: any = (error as any).context;
        let msg = error.message;
        try { const body = ctx && (await ctx.json?.()); if (body?.error) msg = body.error; } catch {}
        throw new Error(msg);
      }
      if (data?.error) throw new Error(data.error);
      const { error: ve } = await supabase.auth.verifyOtp({ token_hash: data.token_hash, type: "magiclink" });
      if (ve) throw ve;
      toast.success("Karibu Manager");
      await refresh();
      setPendingRedirect("admin");
    } catch (err: any) { toast.error(err.message || "Login failed"); }
    finally { setLoading(false); }
  };

  const step1Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = businessName.trim();
    if (name === ADMIN_KEYWORD) { setAdminMode(true); return; }
    if (!name) return toast.error("Andika jina la biashara");
    setLoading(true);
    const { data, error } = await supabase.rpc("find_business_by_name", { _name: name });
    setLoading(false);
    if (error) return toast.error(error.message);
    const found = Array.isArray(data) ? data[0] : data;
    if (!found?.id) return toast.error("Biashara haijapatikana. Wasiliana na BizTrack Manager kuandikishwa.");
    setBusinessId(found.id);
    setBusinessName(found.name);
    setStep(2);
  };

  const step2Select = (r: Role) => { setRole(r); setStep(3); };

  const step3Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessId) return;
    setLoading(true);
    try {
      const { data: signIn, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw new Error(error.message === "Invalid login credentials"
        ? "Email au nywila si sahihi. Hakikisha umeandika kama BizTrack Manager alivyokupa, au tumia 'Sahau?' kuomba reset."
        : error.message);
      const { data: mem } = await supabase
        .from("business_members")
        .select("id, role, is_active")
        .eq("business_id", businessId)
        .eq("user_id", signIn.user!.id)
        .eq("is_active", true)
        .maybeSingle();
      if (!mem) {
        await supabase.auth.signOut();
        throw new Error("Huna ruhusa katika biashara hii. Wasiliana na BizTrack Manager.");
      }
      await supabase.from("profiles").update({ current_business_id: businessId }).eq("user_id", signIn.user!.id);
      toast.success(`Karibu tena! Una ingia kama ${mem.role === "owner" ? "Boss" : "Cashier"}`);
      await refresh();
      setPendingRedirect("app");
    } catch (err: any) {
      toast.error(err.message || "Login imeshindikana");
    } finally { setLoading(false); }
  };

  const reset = () => {
    setStep(1); setBusinessId(null); setRole(null); setEmail(""); setPassword("");
    setAdminMode(false); setAdminPassword("");
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-primary p-4">
      <Card className="w-full max-w-md shadow-elegant">
        <CardHeader className="text-center">
          <div className="mx-auto w-20 h-20 rounded-2xl bg-white flex items-center justify-center mb-3 shadow-elegant overflow-hidden">
            <img src="/biztrack-logo.png" alt="BizTrack TZ" className="w-full h-full object-contain" />
          </div>
          <CardTitle className="text-2xl">
            {adminMode ? "Admin Login" : "BizTrack TZ"}
          </CardTitle>
          <CardDescription>
            {adminMode
              ? "Ingiza nywila ya BizTrack Manager"
              : step === 1 ? "Andika jina la biashara yako"
              : step === 2 ? `Biashara: ${businessName}`
              : `${businessName} • ${role === "owner" ? "Boss" : "Cashier"}`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {adminMode ? (
            <form onSubmit={handleAdminLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="apw">Admin Password</Label>
                <Input id="apw" type="password" required value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
                Ingia kama Admin
              </Button>
              <Button type="button" variant="ghost" className="w-full" onClick={reset}>
                <ChevronLeft className="w-4 h-4 mr-1" /> Rudi nyuma
              </Button>
            </form>
          ) : step === 1 ? (
            <form onSubmit={step1Submit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="biz" className="flex items-center gap-1"><Building2 className="w-4 h-4" /> Jina la Biashara</Label>
                <Input id="biz" autoFocus required value={businessName} onChange={(e) => setBusinessName(e.target.value)} placeholder="Mfano: Duka la Mama Joyce" />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading && <Loader2 className="w-4 h-4 animate-spin mr-1" />}
                Endelea
              </Button>
              <p className="text-center text-xs text-muted-foreground mt-2">
                Hujasajiliwa? <Link to="/signup" className="text-primary font-medium hover:underline">Soma maelezo</Link>
              </p>
            </form>
          ) : step === 2 ? (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground text-center">Chagua nafasi yako</p>
              <Button type="button" variant="outline" className="w-full h-16 justify-start gap-3" onClick={() => step2Select("owner")}>
                <Shield className="w-6 h-6 text-primary" />
                <div className="text-left">
                  <div className="font-semibold">Boss / Owner</div>
                  <div className="text-xs text-muted-foreground">Mmiliki wa biashara</div>
                </div>
              </Button>
              <Button type="button" variant="outline" className="w-full h-16 justify-start gap-3" onClick={() => step2Select("cashier")}>
                <User className="w-6 h-6 text-accent" />
                <div className="text-left">
                  <div className="font-semibold">Cashier / Muuzaji</div>
                  <div className="text-xs text-muted-foreground">Mfanyakazi anayeuza</div>
                </div>
              </Button>
              <Button type="button" variant="ghost" className="w-full" onClick={reset}>
                <ChevronLeft className="w-4 h-4 mr-1" /> Badilisha biashara
              </Button>
            </div>
          ) : (
            <form onSubmit={step3Submit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email yako</Label>
                <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
              </div>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <Label htmlFor="password" className="flex items-center gap-1"><KeyRound className="w-3 h-3" /> Password</Label>
                  <Link to="/forgot-password" className="text-xs text-primary hover:underline">Sahau?</Link>
                </div>
                <Input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading && <Loader2 className="w-4 h-4 animate-spin mr-1" />}
                Ingia
              </Button>
              <Button type="button" variant="ghost" className="w-full" onClick={() => setStep(2)}>
                <ChevronLeft className="w-4 h-4 mr-1" /> Rudi nyuma
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
