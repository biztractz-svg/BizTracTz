import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useBusiness } from "@/contexts/BusinessContext";
import { usePlanLimits } from "@/hooks/usePlanLimits";
import { Link } from "react-router-dom";
import { AlertTriangle, Megaphone, X } from "lucide-react";

export function SystemBanners() {
  const { currentBusiness } = useBusiness();
  const { isExpired, daysRemaining } = usePlanLimits();
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [maintenance, setMaintenance] = useState<{ on: boolean; msg: string }>({ on: false, msg: "" });
  const [reminderDays, setReminderDays] = useState(5);
  const [dismissed, setDismissed] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem("biztrack_dismissed_ann") || "[]"); } catch { return []; }
  });

  useEffect(() => {
    (async () => {
      const [a, s] = await Promise.all([
        supabase.from("announcements").select("*").eq("is_active", true).order("created_at", { ascending: false }),
        supabase.from("platform_settings").select("*").in("key", ["maintenance_mode", "maintenance_message", "reminder_days_before"]),
      ]);
      setAnnouncements(a.data || []);
      const map: any = Object.fromEntries((s.data || []).map((r: any) => [r.key, r.value]));
      setMaintenance({ on: !!map.maintenance_mode, msg: typeof map.maintenance_message === "string" ? map.maintenance_message : "" });
      if (typeof map.reminder_days_before === "number") setReminderDays(map.reminder_days_before);
    })();
  }, []);

  const dismiss = (id: string) => {
    const next = [...dismissed, id];
    setDismissed(next);
    localStorage.setItem("biztrack_dismissed_ann", JSON.stringify(next));
  };

  const showExpiry = currentBusiness && (isExpired || (daysRemaining !== null && daysRemaining <= reminderDays));

  return (
    <div className="space-y-2 mb-3">
      {maintenance.on && (
        <div className="bg-destructive/10 border border-destructive text-destructive rounded-md p-3 text-sm flex gap-2 items-start">
          <AlertTriangle className="w-4 h-4 mt-0.5" />
          <div><strong>Maintenance:</strong> {maintenance.msg}</div>
        </div>
      )}
      {showExpiry && (
        <div className={`rounded-md p-3 text-sm flex justify-between items-center gap-2 ${isExpired ? "bg-destructive/10 border border-destructive text-destructive" : "bg-amber-500/10 border border-amber-500 text-amber-700 dark:text-amber-300"}`}>
          <div className="flex gap-2 items-center">
            <AlertTriangle className="w-4 h-4" />
            {isExpired
              ? <span>Plan yako ya biashara imeisha. Activate biashara yako ili kuendelea kutumia mfumo.</span>
              : <span>Plan yako itaisha katika siku <strong>{daysRemaining}</strong>. Tafadhali lipia kuendelea.</span>}
          </div>
          <Link to="/subscription" className="underline font-medium">Subscription</Link>
        </div>
      )}
      {announcements.filter(a => !dismissed.includes(a.id)).map(a => (
        <div key={a.id} className={`rounded-md p-3 text-sm flex justify-between items-start gap-2 ${a.level === "warning" ? "bg-amber-500/10 border border-amber-500" : a.level === "critical" ? "bg-destructive/10 border border-destructive" : "bg-primary/10 border border-primary/30"}`}>
          <div className="flex gap-2 items-start">
            <Megaphone className="w-4 h-4 mt-0.5" />
            <div><strong>{a.title}</strong><div className="text-xs opacity-90 whitespace-pre-wrap">{a.body}</div></div>
          </div>
          <button onClick={() => dismiss(a.id)} className="opacity-60 hover:opacity-100"><X className="w-4 h-4" /></button>
        </div>
      ))}
    </div>
  );
}
