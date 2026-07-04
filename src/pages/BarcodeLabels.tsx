import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useBusiness } from "@/contexts/BusinessContext";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Printer, Barcode as BarcodeIcon } from "lucide-react";
import { BarcodePreview } from "@/components/BarcodePreview";
import { printLabels } from "@/lib/barcode";
import { formatCurrency } from "@/lib/constants";
import { toast } from "sonner";

export default function BarcodeLabels() {
  const { currentBusiness } = useBusiness();
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [showName, setShowName] = useState(true);
  const [showPrice, setShowPrice] = useState(true);
  const [showCode, setShowCode] = useState(true);
  const [labelsPerRow, setLabelsPerRow] = useState("3");

  const load = useCallback(async () => {
    if (!currentBusiness) return;
    const { data } = await supabase.from("products").select("id,name,sku,barcode,selling_price").eq("business_id", currentBusiness.id).eq("is_active", true).order("name");
    setProducts(data || []);
  }, [currentBusiness]);
  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return products.slice(0, 100);
    return products.filter(p => p.name.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q) || p.barcode?.toLowerCase().includes(q));
  }, [products, search]);

  const totalLabels = Object.values(selected).reduce((s, n) => s + n, 0);

  const doPrint = () => {
    const labels: any[] = [];
    for (const [id, qty] of Object.entries(selected)) {
      const p = products.find(x => x.id === id);
      if (!p || !p.barcode) continue;
      for (let i = 0; i < qty; i++) {
        labels.push({
          name: p.name,
          barcode: p.barcode,
          code: p.sku || p.barcode,
          price: showPrice ? formatCurrency(p.selling_price, currentBusiness?.currency) : undefined,
        });
      }
    }
    if (labels.length === 0) return toast.error("Chagua bidhaa kwanza");
    printLabels(labels, {
      showName, showPrice, showCode,
      businessName: currentBusiness?.name,
      labelsPerRow: Number(labelsPerRow) || 3,
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><BarcodeIcon className="w-6 h-6" /> Barcode Labels</h1>
        <p className="text-sm text-muted-foreground">Chagua bidhaa na chapisha barcode labels.</p>
      </div>

      <Card><CardContent className="p-4 space-y-3">
        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-[200px]">
            <Label>Search</Label>
            <div className="relative"><Search className="absolute left-2 top-2.5 w-4 h-4 text-muted-foreground" /><Input value={search} onChange={e => setSearch(e.target.value)} className="pl-8" placeholder="Jina / SKU / Barcode" /></div>
          </div>
          <div><Label>Labels per row</Label>
            <Select value={labelsPerRow} onValueChange={setLabelsPerRow}>
              <SelectTrigger className="w-24"><SelectValue /></SelectTrigger>
              <SelectContent>{[1,2,3,4,5].map(n => <SelectItem key={n} value={String(n)}>{n}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-1.5 text-sm"><Checkbox checked={showName} onCheckedChange={v => setShowName(!!v)} />Name</label>
            <label className="flex items-center gap-1.5 text-sm"><Checkbox checked={showCode} onCheckedChange={v => setShowCode(!!v)} />Code</label>
            <label className="flex items-center gap-1.5 text-sm"><Checkbox checked={showPrice} onCheckedChange={v => setShowPrice(!!v)} />Price</label>
          </div>
          <Button onClick={doPrint} disabled={totalLabels === 0}><Printer className="w-4 h-4 mr-1" />Print {totalLabels || ""} Labels</Button>
        </div>
      </CardContent></Card>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map(p => (
          <Card key={p.id}><CardContent className="p-3 flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium truncate">{p.name}</div>
              <div className="text-xs text-muted-foreground">{p.sku || "—"}</div>
              <div className="mt-1 max-w-[160px]"><BarcodePreview value={p.barcode || ""} height={30} /></div>
            </div>
            <div className="flex items-center gap-1">
              <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => setSelected(s => ({...s, [p.id]: Math.max(0, (s[p.id] || 0) - 1)}))}>-</Button>
              <Input type="number" min="0" value={selected[p.id] || 0} onChange={e => setSelected(s => ({...s, [p.id]: Math.max(0, Number(e.target.value) || 0)}))} className="w-14 h-7 text-center" />
              <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => setSelected(s => ({...s, [p.id]: (s[p.id] || 0) + 1}))}>+</Button>
            </div>
          </CardContent></Card>
        ))}
      </div>
    </div>
  );
}
