import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useBusiness } from "@/contexts/BusinessContext";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Warehouse, Loader2, AlertTriangle } from "lucide-react";
import { formatCurrency } from "@/lib/constants";

export default function Inventory() {
  const { currentBusiness } = useBusiness();
  const [movements, setMovements] = useState<any[]>([]);
  const [products, setProducts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!currentBusiness) return; setLoading(true);
    const [m, p] = await Promise.all([
      supabase.from("inventory_movements").select("*").eq("business_id", currentBusiness.id).order("created_at", { ascending: false }).limit(200),
      supabase.from("products").select("id,name").eq("business_id", currentBusiness.id),
    ]);
    setMovements(m.data || []);
    setProducts(Object.fromEntries((p.data || []).map(x => [x.id, x.name])));
    setLoading(false);
  }, [currentBusiness]);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-4">
      <div><h1 className="text-2xl font-bold flex items-center gap-2"><Warehouse className="w-6 h-6" /> Inventory Movements</h1><p className="text-sm text-muted-foreground">Historia ya stock</p></div>
      <Card><CardContent className="p-0">
        {loading ? <div className="p-10 text-center"><Loader2 className="w-5 h-5 animate-spin mx-auto" /></div> :
          movements.length === 0 ? <div className="p-10 text-center text-sm text-muted-foreground">Hakuna mwendo wa stock.</div> :
          <Table>
            <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Product</TableHead><TableHead>Type</TableHead><TableHead className="text-right">Qty</TableHead><TableHead className="text-right">Cost</TableHead><TableHead>Reference</TableHead></TableRow></TableHeader>
            <TableBody>{movements.map(m => (
              <TableRow key={m.id}>
                <TableCell className="text-xs">{new Date(m.created_at).toLocaleString()}</TableCell>
                <TableCell>{products[m.product_id] || m.product_id.slice(0,8)}</TableCell>
                <TableCell><Badge variant={["sale","damaged","expired","transfer_out"].includes(m.movement_type) ? "destructive" : "default"}>{m.movement_type}</Badge></TableCell>
                <TableCell className="text-right">{m.quantity}</TableCell>
                <TableCell className="text-right">{m.unit_cost ? formatCurrency(Number(m.unit_cost), currentBusiness?.currency) : "-"}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{m.reference || "-"}</TableCell>
              </TableRow>
            ))}</TableBody>
          </Table>
        }
      </CardContent></Card>
    </div>
  );
}
