import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useBusiness } from "@/contexts/BusinessContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bell, Check, Trash2, Loader2, AlertTriangle, Info } from "lucide-react";

export default function Notifications() {
  const { currentBusiness } = useBusiness();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!currentBusiness) return; setLoading(true);
    const { data } = await supabase.from("notifications").select("*").eq("business_id", currentBusiness.id).order("created_at", { ascending: false }).limit(100);
    setItems(data || []); setLoading(false);
  }, [currentBusiness]);
  useEffect(() => { load(); }, [load]);

  // Auto-generate low stock notifications
  useEffect(() => {
    (async () => {
      if (!currentBusiness) return;
      const { data: low } = await supabase.from("products").select("id,name,stock_quantity,low_stock_threshold").eq("business_id", currentBusiness.id).eq("is_active", true);
      const needsNotif = (low || []).filter(p => Number(p.stock_quantity) <= Number(p.low_stock_threshold));
      for (const p of needsNotif) {
        const { data: ex } = await supabase.from("notifications").select("id").eq("business_id", currentBusiness.id).eq("type", "low_stock").ilike("title", `%${p.name}%`).gte("created_at", new Date(Date.now() - 86400000).toISOString()).maybeSingle();
        if (!ex) await supabase.from("notifications").insert({ business_id: currentBusiness.id, type: "low_stock", title: `Low stock: ${p.name}`, message: `Stock: ${p.stock_quantity}`, link: "/products" });
      }
      load();
    })();
  }, [currentBusiness, load]);

  const markRead = async (id: string) => { await supabase.from("notifications").update({ is_read: true }).eq("id", id); load(); };
  const markAll = async () => { if (!currentBusiness) return; await supabase.from("notifications").update({ is_read: true }).eq("business_id", currentBusiness.id).eq("is_read", false); load(); };
  const remove = async (id: string) => { await supabase.from("notifications").delete().eq("id", id); load(); };

  const Icon = ({ type }: { type: string }) => type === "low_stock" ? <AlertTriangle className="w-4 h-4 text-warning" /> : <Info className="w-4 h-4 text-primary" />;

  return (
    <div className="space-y-4">
      <div className="flex justify-between gap-2">
        <div><h1 className="text-2xl font-bold flex items-center gap-2"><Bell className="w-6 h-6" /> Notifications</h1><p className="text-sm text-muted-foreground">Taarifa zako</p></div>
        <Button variant="outline" onClick={markAll}><Check className="w-4 h-4 mr-1" />Soma zote</Button>
      </div>
      <Card><CardContent className="p-2">
        {loading ? <div className="p-10 text-center"><Loader2 className="w-5 h-5 animate-spin mx-auto" /></div> :
          items.length === 0 ? <div className="p-10 text-center text-sm text-muted-foreground">Hakuna taarifa.</div> :
          <div className="divide-y">
            {items.map(n => (
              <div key={n.id} className={`p-3 flex items-start gap-3 ${!n.is_read ? "bg-muted/30" : ""}`}>
                <Icon type={n.type} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2"><span className="font-medium text-sm">{n.title}</span>{!n.is_read && <Badge variant="default" className="h-4 text-[10px]">New</Badge>}</div>
                  {n.message && <p className="text-xs text-muted-foreground">{n.message}</p>}
                  <p className="text-[10px] text-muted-foreground mt-1">{new Date(n.created_at).toLocaleString()}</p>
                </div>
                <div className="flex gap-1">
                  {!n.is_read && <Button size="icon" variant="ghost" onClick={() => markRead(n.id)}><Check className="w-4 h-4" /></Button>}
                  <Button size="icon" variant="ghost" onClick={() => remove(n.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                </div>
              </div>
            ))}
          </div>
        }
      </CardContent></Card>
    </div>
  );
}
