import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import type { Product } from "@/pages/Products";

const TYPES = [
  { value: "purchase", label: "Purchase (Add stock)" },
  { value: "adjustment", label: "Adjustment (Add stock)" },
  { value: "return", label: "Customer return (Add stock)" },
  { value: "damaged", label: "Damaged (Remove stock)" },
  { value: "expired", label: "Expired (Remove stock)" },
  { value: "transfer_out", label: "Transfer out (Remove stock)" },
];

interface Props {
  product: Product | null;
  onOpenChange: (v: boolean) => void;
  businessId?: string;
  userId?: string;
  onSaved: () => void;
}

export default function StockMovementDialog({ product, onOpenChange, businessId, userId, onSaved }: Props) {
  const [type, setType] = useState("purchase");
  const [qty, setQty] = useState("1");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (product) { setType("purchase"); setQty("1"); setNotes(""); } }, [product]);

  const submit = async () => {
    if (!product || !businessId || !userId) return;
    const quantity = Number(qty);
    if (!quantity || quantity <= 0) return toast.error("Enter a valid quantity");
    setSaving(true);
    const { error } = await supabase.from("inventory_movements").insert({
      business_id: businessId,
      product_id: product.id,
      movement_type: type as any,
      quantity,
      performed_by: userId,
      notes: notes || null,
    });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Stock updated");
    onSaved();
    onOpenChange(false);
  };

  return (
    <Dialog open={!!product} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Stock movement · {product?.name}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-2">
            <Label>Movement type</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-2"><Label>Quantity</Label><Input type="number" min="0" value={qty} onChange={(e) => setQty(e.target.value)} /></div>
          <div className="space-y-2"><Label>Notes</Label><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
          <div className="text-xs text-muted-foreground">Current stock: {product?.stock_quantity}</div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={saving}>
            {saving && <Loader2 className="w-4 h-4 animate-spin mr-1" />}
            Record
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
