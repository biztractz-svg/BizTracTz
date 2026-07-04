import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useBusiness } from "@/contexts/BusinessContext";
import { useAuth } from "@/contexts/AuthContext";
import { usePlanLimits } from "@/hooks/usePlanLimits";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CheckCircle2, Loader2, CreditCard, Key, Clock, AlertTriangle } from "lucide-react";
import { formatCurrency } from "@/lib/constants";
import { toast } from "sonner";

export default function Subscription() {
  const { currentBusiness, refresh } = useBusiness();
  const { user } = useAuth();
  const { isExpired, daysRemaining } = usePlanLimits();
  const [plans, setPlans] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [instructions, setInstructions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [keyCode, setKeyCode] = useState("");
  const [updateCode, setUpdateCode] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [redeemingUpd, setRedeemingUpd] = useState(false);
  const [reqPlan, setReqPlan] = useState("");
  const [reqRef, setReqRef] = useState("");
  const [reqMethod, setReqMethod] = useState("M-Pesa");
  const [reqPayerName, setReqPayerName] = useState("");
  const [reqPayerPhone, setReqPayerPhone] = useState("");
  const [reqAmount, setReqAmount] = useState<number | "">("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!currentBusiness) return;
    setLoading(true);
    const [p, r, i] = await Promise.all([
      supabase.from("subscription_plans").select("*").eq("is_active", true).order("price_monthly"),
      supabase.from("subscription_requests").select("*").eq("business_id", currentBusiness.id).order("created_at", { ascending: false }),
      supabase.from("payment_instructions").select("*").eq("is_active", true).order("display_order"),
    ]);
    setPlans(p.data || []); setRequests(r.data || []); setInstructions(i.data || []); setLoading(false);
  }, [currentBusiness]);
  useEffect(() => { load(); }, [load]);

  const redeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentBusiness) return;
    setRedeeming(true);
    const { data, error } = await supabase.functions.invoke("redeem-product-key", {
      body: { business_id: currentBusiness.id, key_code: keyCode },
    });
    setRedeeming(false);
    if (error || data?.error) return toast.error(data?.error || error?.message || "Imeshindwa");
    toast.success(`Plan imeactivate: ${data.plan}`);
    setKeyCode(""); refresh(); load();
  };

  const redeemUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentBusiness) return;
    setRedeemingUpd(true);
    const { data: code } = await supabase.from("update_codes").select("*").eq("code", updateCode.trim()).eq("is_active", true).maybeSingle();
    if (!code) { setRedeemingUpd(false); return toast.error("Update code haipo au imezimwa"); }
    if (code.used_by_business_id && code.used_by_business_id !== currentBusiness.id) {
      setRedeemingUpd(false); return toast.error("Update code imeshatumika");
    }
    const { error } = await supabase.from("update_codes").update({ used_by_business_id: currentBusiness.id, used_at: new Date().toISOString() }).eq("id", code.id);
    setRedeemingUpd(false);
    if (error) return toast.error(error.message);
    toast.success(`Update ${code.version} imewekwa`);
    setUpdateCode("");
  };

  const submitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentBusiness || !reqPlan) return;
    setSubmitting(true);
    const plan = plans.find((p) => p.code === reqPlan);
    const { error } = await supabase.from("subscription_requests").insert({
      business_id: currentBusiness.id, plan: reqPlan, status: "pending", request_type: "subscription",
      payment_ref: reqRef, payment_method: reqMethod,
      amount: reqAmount || plan?.price_monthly || null,
      payer_name: reqPayerName, payer_phone: reqPayerPhone,
      requested_by: user?.id,
    });
    setSubmitting(false);
    if (error) return toast.error(error.message);
    toast.success("Request imetumwa. BizTrack Manager atakukaribia.");
    setReqRef(""); setReqPlan(""); setReqPayerName(""); setReqPayerPhone(""); setReqAmount(""); load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><CreditCard className="w-6 h-6" /> Subscription</h1>
        <p className="text-sm text-muted-foreground">
          Plan ya sasa: <Badge variant="default" className="ml-1">{currentBusiness?.subscription_plan}</Badge>
          {" "}Status: <Badge variant={isExpired ? "destructive" : "default"} className="ml-1">{isExpired ? "Expired" : currentBusiness?.subscription_status || currentBusiness?.status}</Badge>
          {daysRemaining !== null && !isExpired && <span className="ml-2 text-xs">(siku {daysRemaining} zilizobaki)</span>}
        </p>
      </div>

      {isExpired && (
        <Card className="border-destructive">
          <CardContent className="p-6 flex gap-3">
            <AlertTriangle className="w-6 h-6 text-destructive" />
            <div>
              <div className="font-semibold">Mda wa plan yako umeisha</div>
              <p className="text-sm text-muted-foreground">Activate biashara yako kupitia product key au omba plan ili kuendelea kutumia mfumo huu.</p>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Key className="w-5 h-5" /> Ingiza Product Key</CardTitle>
          <CardDescription>Una key kutoka kwa BizTrack Manager? Iingize hapa kuactivate plan yako.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={redeem} className="flex gap-2 flex-wrap">
            <Input className="flex-1 min-w-[240px] font-mono uppercase" placeholder="XXXX-XXXX-XXXX-XXXX" value={keyCode} onChange={(e) => setKeyCode(e.target.value.toUpperCase())} />
            <Button type="submit" disabled={redeeming || !keyCode}>{redeeming && <Loader2 className="w-4 h-4 animate-spin mr-1" />}Activate</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Update Code (mfumo)</CardTitle>
          <CardDescription>Weka code ya update uliyopewa na BizTrack Manager.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={redeemUpdate} className="flex gap-2 flex-wrap">
            <Input className="flex-1 min-w-[240px] font-mono uppercase" placeholder="UPD-XXXX-XXXX" value={updateCode} onChange={(e) => setUpdateCode(e.target.value.toUpperCase())} />
            <Button type="submit" disabled={redeemingUpd || !updateCode}>{redeemingUpd && <Loader2 className="w-4 h-4 animate-spin mr-1" />}Tumia</Button>
          </form>
        </CardContent>
      </Card>

      {instructions.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base">Maelezo ya Malipo</CardTitle><CardDescription>Tumia njia yoyote hapa chini kulipia, kisha jaza fomu ya request.</CardDescription></CardHeader>
          <CardContent className="grid md:grid-cols-2 gap-3">
            {instructions.map((p) => (
              <div key={p.id} className="border rounded p-3 text-sm">
                <div className="font-semibold">{p.method}</div>
                <div className="text-muted-foreground">Jina: {p.account_name}</div>
                <div className="font-mono">Namba: {p.account_number}</div>
                {p.instructions && <div className="text-xs mt-1 whitespace-pre-wrap">{p.instructions}</div>}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {loading ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> :
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {plans.map((p) => {
            const active = currentBusiness?.subscription_plan === p.code;
            return (
              <Card key={p.id} className={active ? "border-primary border-2" : ""}>
                <CardHeader><CardTitle className="flex justify-between items-center">{p.name}{active && <Badge>Active</Badge>}</CardTitle>{p.description && <CardDescription>{p.description}</CardDescription>}</CardHeader>
                <CardContent className="space-y-3">
                  <div className="text-3xl font-bold">{formatCurrency(p.price_monthly, currentBusiness?.currency)}<span className="text-xs text-muted-foreground font-normal">/{p.duration_days || 30}d</span></div>
                  <ul className="space-y-1.5 text-sm">
                    <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-success" /> Products: {p.max_products}</li>
                    <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-success" /> Employees: {p.max_employees}</li>
                    <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-success" /> Branches: {p.max_branches}</li>
                    {(p.features || []).map((f: string, i: number) => <li key={i} className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-success" /> {f}</li>)}
                  </ul>
                  <Button className="w-full" variant={active ? "outline" : "default"} disabled={active} onClick={() => { setReqPlan(p.code); setReqAmount(p.price_monthly); }}>{active ? "Current" : "Omba Plan hii"}</Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      }

      {reqPlan && (
        <Card>
          <CardHeader><CardTitle>Omba Plan: {reqPlan}</CardTitle><CardDescription>Lipia kupitia njia hapo juu, kisha jaza taarifa hapa chini.</CardDescription></CardHeader>
          <CardContent>
            <form onSubmit={submitRequest} className="grid gap-3 md:grid-cols-2">
              <div className="space-y-1.5"><Label>Jina la Aliyelipa *</Label><Input required value={reqPayerName} onChange={(e) => setReqPayerName(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Simu ya Aliyelipa *</Label><Input required value={reqPayerPhone} onChange={(e) => setReqPayerPhone(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Njia ya Malipo</Label><Input value={reqMethod} onChange={(e) => setReqMethod(e.target.value)} placeholder="M-Pesa / TigoPesa / Bank" /></div>
              <div className="space-y-1.5"><Label>Kiasi Kilicholipwa (TZS)</Label><Input type="number" value={reqAmount} onChange={(e) => setReqAmount(+e.target.value)} /></div>
              <div className="space-y-1.5 md:col-span-2"><Label>Reference / Transaction ID *</Label><Input value={reqRef} onChange={(e) => setReqRef(e.target.value)} required /></div>
              <div className="md:col-span-2 flex gap-2">
                <Button type="submit" disabled={submitting}>{submitting && <Loader2 className="w-4 h-4 animate-spin mr-1" />}Tuma Request</Button>
                <Button type="button" variant="ghost" onClick={() => setReqPlan("")}>Ghairi</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Clock className="w-5 h-5" /> Requests Zako</CardTitle></CardHeader>
        <CardContent>
          {requests.length === 0 ? <p className="text-sm text-muted-foreground">Hakuna requests bado.</p> :
            <div className="space-y-2">
              {requests.map((r) => (
                <div key={r.id} className="flex justify-between items-center border rounded p-3 text-sm">
                  <div>
                    <div className="font-medium">{r.plan} {r.amount && <span className="text-muted-foreground">— {formatCurrency(r.amount, currentBusiness?.currency)}</span>}</div>
                    <div className="text-xs text-muted-foreground">{r.payment_method} · Ref: {r.payment_ref} · {new Date(r.created_at).toLocaleString()}</div>
                    {r.admin_notes && <div className="text-xs mt-1">Note: {r.admin_notes}</div>}
                  </div>
                  <Badge variant={r.status === "approved" ? "default" : r.status === "rejected" ? "destructive" : "secondary"}>{r.status}</Badge>
                </div>
              ))}
            </div>
          }
        </CardContent>
      </Card>
    </div>
  );
}
