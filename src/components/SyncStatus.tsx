import { useEffect, useState } from "react";
import { Button } from "./ui/button";
import { Progress } from "./ui/progress";
import { Cloud, CloudOff, RefreshCw, Loader2 } from "lucide-react";
import { flushQueue, queueSize, watchOnline } from "@/lib/offlineQueue";
import { toast } from "sonner";

export function SyncStatus() {
  const [online, setOnline] = useState<boolean>(navigator.onLine);
  const [queue, setQueue] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });

  const refresh = async () => setQueue(await queueSize());
  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 5000);
    const off = watchOnline((o) => { setOnline(o); if (o) sync(); });
    return () => { clearInterval(t); off(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sync = async () => {
    if (syncing) return;
    setSyncing(true); setProgress({ done: 0, total: queue });
    try {
      const res = await flushQueue((done, total) => setProgress({ done, total }));
      if (res.ok > 0) toast.success(`Sync: ${res.ok} sale(s) zimepelekwa cloud`);
      if (res.failed > 0) toast.error(`${res.failed} zimeshindwa`);
    } finally { setSyncing(false); refresh(); }
  };

  return (
    <div className="rounded-md border p-3 space-y-2 bg-card">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm">
          {online ? <Cloud className="w-4 h-4 text-success" /> : <CloudOff className="w-4 h-4 text-destructive" />}
          <span className="font-medium">{online ? "Mtandao Upo (Online)" : "Hakuna Mtandao (Offline)"}</span>
        </div>
        <Button size="sm" variant="outline" onClick={sync} disabled={syncing || queue === 0}>
          {syncing ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <RefreshCw className="w-3 h-3 mr-1" />}
          Sync Now
        </Button>
      </div>
      <div className="text-xs text-muted-foreground">Mauzo yaliyo kwenye queue: <strong>{queue}</strong></div>
      {syncing && progress.total > 0 && (
        <div>
          <Progress value={(progress.done / progress.total) * 100} />
          <div className="text-[10px] text-muted-foreground mt-1">{progress.done} / {progress.total}</div>
        </div>
      )}
    </div>
  );
}
