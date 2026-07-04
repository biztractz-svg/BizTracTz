import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useBusiness } from "@/contexts/BusinessContext";
import { useAuth } from "@/contexts/AuthContext";
import { usePlanLimits } from "@/hooks/usePlanLimits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Search, Pencil, Trash2, PackagePlus, AlertTriangle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/constants";
import ProductDialog from "@/components/products/ProductDialog";
import StockMovementDialog from "@/components/products/StockMovementDialog";

export interface Product {
  id: string;
  name: string;
  sku: string | null;
  barcode: string | null;
  unit: string;
  cost_price: number;
  selling_price: number;
  stock_quantity: number;
  low_stock_threshold: number;
  image_url: string | null;
  is_active: boolean;
  category_id: string | null;
}

export default function Products() {
  const { currentBusiness, currentRole } = useBusiness();
  const { user } = useAuth();
  const limits = usePlanLimits();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Product | null>(null);
  const [open, setOpen] = useState(false);
  const [stockFor, setStockFor] = useState<Product | null>(null);

  const isOwner = currentRole === "owner";

  const tryNew = () => {
    if (!limits.canAddProduct) return toast.error(`Plan yako inaruhusu products ${limits.limits.max_products} tu. Boresha plan.`);
    setEditing(null); setOpen(true);
  };

  const load = useCallback(async () => {
    if (!currentBusiness) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("products")
      .select("*")
      .eq("business_id", currentBusiness.id)
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    setProducts((data as Product[]) || []);
    setLoading(false);
  }, [currentBusiness]);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this product?")) return;
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Product deleted");
    load();
  };

  const filtered = products.filter((p) =>
    [p.name, p.sku, p.barcode].some((f) => f?.toLowerCase().includes(search.toLowerCase()))
  );

  const currency = currentBusiness?.currency || "TZS";
  const lowStock = products.filter((p) => p.stock_quantity <= p.low_stock_threshold);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Products</h1>
          <p className="text-sm text-muted-foreground">{products.length} / {limits.limits.max_products} kwenye plan · {lowStock.length} low stock</p>
        </div>
        {isOwner && (
          <Button onClick={tryNew} disabled={!limits.canAddProduct}>
            <Plus className="w-4 h-4 mr-1" /> New product
          </Button>
        )}
      </div>

      {lowStock.length > 0 && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="flex items-start gap-3 py-4">
            <AlertTriangle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
            <div className="text-sm">
              <span className="font-semibold">{lowStock.length}</span> product(s) at or below low-stock threshold:{" "}
              <span className="text-muted-foreground">{lowStock.slice(0, 5).map((p) => p.name).join(", ")}{lowStock.length > 5 && "…"}</span>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="relative max-w-sm">
        <Search className="absolute left-2 top-2.5 w-4 h-4 text-muted-foreground" />
        <Input className="pl-8" placeholder="Search name, SKU, barcode" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="py-16 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center text-muted-foreground text-sm">
              {products.length === 0 ? "No products yet. Click 'New product' to add one." : "No matches"}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>SKU</TableHead>
                  <TableHead className="text-right">Cost</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead className="text-right">Stock</TableHead>
                  <TableHead className="text-right w-[160px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((p) => {
                  const low = p.stock_quantity <= p.low_stock_threshold;
                  return (
                    <TableRow key={p.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {p.image_url ? (
                            <img src={p.image_url} alt={p.name} className="w-9 h-9 rounded object-cover" />
                          ) : (
                            <div className="w-9 h-9 rounded bg-muted" />
                          )}
                          <div>
                            <div className="font-medium">{p.name}</div>
                            <div className="text-xs text-muted-foreground">{p.unit}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{p.sku || "—"}</TableCell>
                      <TableCell className="text-right">{formatCurrency(p.cost_price, currency)}</TableCell>
                      <TableCell className="text-right">{formatCurrency(p.selling_price, currency)}</TableCell>
                      <TableCell className="text-right">
                        <Badge variant={low ? "destructive" : "secondary"}>{p.stock_quantity}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button size="icon" variant="ghost" onClick={() => setStockFor(p)} title="Stock movement">
                          <PackagePlus className="w-4 h-4" />
                        </Button>
                        {isOwner && (
                          <>
                            <Button size="icon" variant="ghost" onClick={() => { setEditing(p); setOpen(true); }}>
                              <Pencil className="w-4 h-4" />
                            </Button>
                            <Button size="icon" variant="ghost" onClick={() => handleDelete(p.id)}>
                              <Trash2 className="w-4 h-4 text-destructive" />
                            </Button>
                          </>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <ProductDialog
        open={open}
        onOpenChange={setOpen}
        product={editing}
        businessId={currentBusiness?.id}
        userId={user?.id}
        onSaved={load}
      />
      <StockMovementDialog
        product={stockFor}
        onOpenChange={(o) => !o && setStockFor(null)}
        businessId={currentBusiness?.id}
        userId={user?.id}
        onSaved={load}
      />
    </div>
  );
}
