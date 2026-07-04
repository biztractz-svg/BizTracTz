import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useBusiness } from "@/contexts/BusinessContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Gift, Copy, Share2, Trophy, Loader2 } from "lucide-react";
import { toast } from "sonner";

export default function Referrals() {
  const { currentBusiness, refresh } = useBusiness();
  const [refCode, setRefCode] = useState<string>("");
  const [creditDays, setCreditDays] = useState(0);
  const [applyCode, setApplyCode] = useState("");
  const [applying, setApplying] = useState(false);
  const [referrals, setReferrals] = useState<any[]>([]);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!currentBusiness) return;
    setLoading(true);
    const { data: biz } = await supabase.from("businesses").select("referral_code, referral_credit_days, referred_by_business_id").eq("id", currentBusiness.id).maybeSingle();
    setRefCode(biz?.referral_code || "");
    setCreditDays(biz?.referral_credit_days || 0);
    const { data: refs } = await supabase.from("referrals").select("id, referred_business_id, referral_code, status, created_at, reward_value").eq("referrer_business_id", currentBusiness.id).order("created_at", { ascending: false });
    setReferrals(refs || []);
    setLoading(false);
  }, [currentBusiness]);
  useEffect(() => { load(); }, [load]);

  const copy = async () => {
    await navigator.clipboard.writeText(refCode);
    toast.success("Referral code imecopiwa");
  };

  const share = () => {
    const url = window.location.origin;
    const text = `Jiunge na BizTrack TZ ukitumia referral code yangu: ${refCode} — ${url}`;
    if (navigator.share) navigator.share({ text }).catch(() => {});
    else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`);
  };

  const apply = async () => {
    if (!currentBusiness || !applyCode.trim()) return;
    setApplying(true);
    try {
      const { data, error } = await supabase.rpc("apply_referral_code", {
        _referred_business_id: currentBusiness.id,
        _code: applyCode.trim().toUpperCase(),
      });
      if (error) throw error;
      const res = data as any;
      if (!res?.ok) {
        const errMap: any = {
          not_owner: "Wewe si owner",
          invalid_code: "Code haipo",
          self_referral: "Huwezi kutumia code yako mwenyewe",
          already_referred: "Umeshatumia referral code",
        };
        toast.error(errMap[res?.error] || "Imeshindwa");
      } else {
        toast.success("Referral imetumika!"); setApplyCode(""); refresh(); load();
      }
    } catch (e: any) { toast.error(e.message); }
    finally { setApplying(false); }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Gift className="w-6 h-6" /> Invite & Earn</h1>
        <p className="text-sm text-muted-foreground">Alika biashara nyingine, pata siku za bure za subscription.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="md:col-span-2">
          <CardHeader><CardTitle className="text-base">Referral Code Yako</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="flex-1 rounded-lg border-2 border-dashed border-primary/40 bg-primary/5 p-4 text-center">
                <div className="text-3xl font-bold tracking-widest text-primary">{refCode || "—"}</div>
                <div className="text-xs text-muted-foreground mt-1">Shiriki code hii kupata rewards</div>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={copy}><Copy className="w-4 h-4 mr-1" />Copy</Button>
              <Button onClick={share}><Share2 className="w-4 h-4 mr-1" />Shiriki</Button>
            </div>
            <div className="pt-3 border-t space-y-2">
              <div className="text-sm font-medium">Weka Referral Code (kutoka mtu aliyekualika)</div>
              <div className="flex gap-2">
                <Input value={applyCode} onChange={e => setApplyCode(e.target.value.toUpperCase())} placeholder="Enter code" />
                <Button onClick={apply} disabled={applying || !applyCode}>{applying && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}Apply</Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base flex items-center gap-2"><Trophy className="w-4 h-4 text-accent" /> Rewards</CardTitle></CardHeader>
          <CardContent>
            <div className="text-4xl font-bold text-primary">{creditDays}</div>
            <div className="text-sm text-muted-foreground">Siku za bonus zilizopatikana</div>
            <div className="text-xs text-muted-foreground mt-3">Kila mtu unayemwalika = +30 siku za subscription.</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Watu Uliowaalika ({referrals.length})</CardTitle></CardHeader>
        <CardContent className="p-0">
          {loading ? <div className="p-10 text-center"><Loader2 className="w-5 h-5 animate-spin mx-auto" /></div> :
            referrals.length === 0 ? <div className="p-10 text-center text-sm text-muted-foreground">Bado hujawaalika mtu.</div> :
            <div className="overflow-x-auto">
              <Table>
                <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Code</TableHead><TableHead>Reward</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
                <TableBody>{referrals.map(r => (
                  <TableRow key={r.id}>
                    <TableCell>{new Date(r.created_at).toLocaleDateString()}</TableCell>
                    <TableCell className="font-mono">{r.referral_code}</TableCell>
                    <TableCell>+{r.reward_value} siku</TableCell>
                    <TableCell><Badge>{r.status}</Badge></TableCell>
                  </TableRow>
                ))}</TableBody>
              </Table>
            </div>
          }
        </CardContent>
      </Card>
    </div>
  );
}
