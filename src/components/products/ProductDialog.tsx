import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { UNITS } from "@/lib/constants";
import { Loader2, Upload, RefreshCw, Printer } from "lucide-react";
import { toast } from "sonner";
import type { Product } from "@/pages/Products";
import { BarcodePreview } from "@/components/BarcodePreview";
import { printLabels } from "@/lib/barcode";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  product: Product | null;
  businessId?: string;
  userId?: string;
  onSaved: () => void;
}

const empty = {
  name: "", sku: "", barcode: "", unit: "Piece", description: "",
  cost_price: "0", selling_price: "0", stock_quantity: "0", low_stock_threshold: "0",
  image_url: "" as string | null,
};

export default function ProductDialog({ open, onOpenChange, product, businessId, userId, onSaved }: Props) {
  const [form, setForm] = useState(empty);
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (product) {
      setForm({
        name: product.name, sku: product.sku || "", barcode: product.barcode || "",
        unit: product.unit, description: "",
        cost_price: String(product.cost_price), selling_price: String(product.selling_price),
        stock_quantity: String(product.stock_quantity), low_stock_threshold: String(product.low_stock_threshold),
        image_url: product.image_url,
      });
    } else {
      setForm(empty);
    }
    setFile(null);
  }, [product, open]);

  const set = (k: keyof typeof empty, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    if (!businessId || !userId) return;
    if (!form.name.trim()) return toast.error("Name is required");
    setSaving(true);
    try {
      let image_url = form.image_url;
      if (file) {
        const ext = file.name.split(".").pop();
        const path = `${userId}/${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage.from("product-images").upload(path, file);
        if (upErr) throw upErr;
        image_url = supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl;
      }
      const payload = {
        business_id: businessId,
        name: form.name.trim(),
        sku: form.sku || null,
        barcode: form.barcode || null,
        unit: form.unit,
        description: form.description || null,
        cost_price: Number(form.cost_price) || 0,
        selling_price: Number(form.selling_price) || 0,
        low_stock_threshold: Number(form.low_stock_threshold) || 0,
        image_url,
      };
      if (product) {
        const { error } = await supabase.from("products").update(payload).eq("id", product.id);
        if (error) throw error;
        toast.success("Product updated");
      } else {
        const opening = Number(form.stock_quantity) || 0;
        const { data: created, error } = await supabase
          .from("products").insert({ ...payload, stock_quantity: 0 }).select().single();
        if (error) throw error;
        if (opening > 0) {
          await supabase.from("inventory_movements").insert({
            business_id: businessId,
            product_id: created.id,
            movement_type: "opening",
            quantity: opening,
            unit_cost: payload.cost_price,
            performed_by: userId,
            notes: "Opening stock",
          });
        }
        toast.success("Product created");
      }
      onSaved();
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e.message || "Failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{product ? "Edit product" : "New product"}</DialogTitle></DialogHeader>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2 md:col-span-2">
            <Label>Name *</Label>
            <Input value={form.name} onChange={(e) => set("name", e.target.value)} />
          </div>
          <div className="space-y-2"><Label>SKU</Label><Input value={form.sku} onChange={(e) => set("sku", e.target.value)} /></div>
          <div className="space-y-2">
            <Label>Barcode</Label>
            <div className="flex gap-1">
              <Input value={form.barcode} onChange={(e) => set("barcode", e.target.value)} placeholder="Auto-generated on save" />
              <Button type="button" size="icon" variant="outline" title="Generate" onClick={() => set("barcode", "BT" + Date.now().toString().slice(-10))}><RefreshCw className="w-3.5 h-3.5" /></Button>
              {form.barcode && <Button type="button" size="icon" variant="outline" title="Print" onClick={() => printLabels([{ name: form.name || "Product", barcode: form.barcode, code: form.sku || form.barcode, price: form.selling_price }])}><Printer className="w-3.5 h-3.5" /></Button>}
            </div>
            {form.barcode && <div className="pt-1"><BarcodePreview value={form.barcode} height={40} /></div>}
          </div>
          <div className="space-y-2">
            <Label>Unit</Label>
            <Select value={form.unit} onValueChange={(v) => set("unit", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{UNITS.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-2"><Label>Low-stock threshold</Label><Input type="number" min="0" value={form.low_stock_threshold} onChange={(e) => set("low_stock_threshold", e.target.value)} /></div>
          <div className="space-y-2"><Label>Cost price</Label><Input type="number" min="0" value={form.cost_price} onChange={(e) => set("cost_price", e.target.value)} /></div>
          <div className="space-y-2"><Label>Selling price</Label><Input type="number" min="0" value={form.selling_price} onChange={(e) => set("selling_price", e.target.value)} /></div>
          {!product && (
            <div className="space-y-2 md:col-span-2">
              <Label>Opening stock</Label>
              <Input type="number" min="0" value={form.stock_quantity} onChange={(e) => set("stock_quantity", e.target.value)} />
            </div>
          )}
          <div className="space-y-2 md:col-span-2">
            <Label>Description</Label>
            <Textarea value={form.description} onChange={(e) => set("description", e.target.value)} />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label>Image</Label>
            <label className="flex items-center gap-3 border-2 border-dashed rounded-md p-3 cursor-pointer hover:bg-muted/50">
              <Upload className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">{file ? file.name : form.image_url ? "Replace image" : "Upload image"}</span>
              <input type="file" accept="image/*" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </label>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={saving}>
            {saving && <Loader2 className="w-4 h-4 animate-spin mr-1" />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
