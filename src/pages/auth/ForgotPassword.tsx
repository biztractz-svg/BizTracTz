import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [idNumber, setIdNumber] = useState("");
  const [txRef, setTxRef] = useState("");
  const [amountPaid, setAmountPaid] = useState<number | "">("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [resetFee, setResetFee] = useState(0);
  const [instructions, setInstructions] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      const [s, i] = await Promise.all([
        supabase.from("platform_settings").select("*").eq("key", "password_reset_fee_tzs").maybeSingle(),
        supabase.from("payment_instructions").select("*").eq("is_active", true).order("display_order"),
      ]);
      if (s.data?.value) setResetFee(typeof s.data.value === "number" ? s.data.value : Number(s.data.value) || 0);
      setInstructions(i.data || []);
    })();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      // Best-effort: find business id
      let businessId: string | null = null;
      try {
        const { data: prof } = await supabase.from("profiles").select("user_id").eq("email", email).maybeSingle();
        if (prof?.user_id) {
          const { data: mem } = await supabase.from("business_members").select("business_id").eq("user_id", prof.user_id).eq("is_active", true).maybeSingle();
          businessId = mem?.business_id || null;
        }
      } catch {}

      const { error } = await supabase.from("password_reset_requests").insert({
        business_id: businessId,
        user_email: email,
        full_name: fullName,
        phone,
        business_name: businessName,
        id_number: idNumber || null,
        transaction_reference: txRef || null,
        amount_paid: amountPaid === "" ? null : amountPaid,
        admin_notes: notes || null,
        status: "pending",
      });
      if (error) throw error;
      setSent(true);
      toast.success("Request ya kurekebisha password imetumwa kwa BizTrack Manager");
    } catch (err: any) {
      toast.error(err.message || "Imeshindikana");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-primary p-4">
      <Card className="w-full max-w-2xl shadow-elegant">
        <CardHeader className="text-center">
          <CardTitle>Sahau Password</CardTitle>
          <CardDescription>Jaza taarifa zako sahihi. BizTrack Manager atathibitisha na kukupa password mpya ya muda.</CardDescription>
        </CardHeader>
        <CardContent>
          {sent ? (
            <p className="text-sm text-center text-muted-foreground">
              Request yako imetumwa. BizTrack Manager atakukaribia kupitia <strong>{phone || email}</strong> baada ya kuhakiki taarifa zako.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="grid md:grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Email ya account *</Label><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Jina Kamili *</Label><Input required value={fullName} onChange={(e) => setFullName(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Simu *</Label><Input required value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Jina la Biashara *</Label><Input required value={businessName} onChange={(e) => setBusinessName(e.target.value)} /></div>
              <div className="space-y-1.5 md:col-span-2"><Label>NIDA / Kitambulisho (Optional)</Label><Input value={idNumber} onChange={(e) => setIdNumber(e.target.value)} /></div>

              {resetFee > 0 && (
                <div className="md:col-span-2 border rounded p-3 bg-muted/30 text-sm">
                  <div className="font-semibold mb-1">Ada ya Kurekebisha: TZS {resetFee.toLocaleString()}</div>
                  {instructions.map((p) => (
                    <div key={p.id} className="text-xs"><strong>{p.method}</strong> · {p.account_name} · <span className="font-mono">{p.account_number}</span></div>
                  ))}
                </div>
              )}

              {resetFee > 0 && <>
                <div className="space-y-1.5"><Label>Transaction Reference</Label><Input value={txRef} onChange={(e) => setTxRef(e.target.value)} /></div>
                <div className="space-y-1.5"><Label>Kiasi Kilicholipwa (TZS)</Label><Input type="number" value={amountPaid} onChange={(e) => setAmountPaid(+e.target.value)} /></div>
              </>}

              <div className="space-y-1.5 md:col-span-2"><Label>Maelezo ya Ziada</Label><Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>

              <div className="md:col-span-2">
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading && <Loader2 className="w-4 h-4 animate-spin mr-1" />}
                  Tuma Request
                </Button>
              </div>
            </form>
          )}
          <p className="text-center text-sm text-muted-foreground mt-4">
            <Link to="/login" className="text-primary font-medium hover:underline">Rudi kwenye login</Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
