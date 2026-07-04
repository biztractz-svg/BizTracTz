import { supabase } from "@/integrations/supabase/client";

const TABLES = ["products", "customers", "suppliers", "branches", "sales", "sale_items", "expenses", "invoices", "invoice_items", "sale_returns", "sale_return_items", "product_categories"];

export async function downloadBackup(business_id: string, business_name: string) {
  const dump: Record<string, any[]> = {};
  for (const t of TABLES) {
    const { data } = await (supabase.from(t as any) as any).select("*").eq("business_id", business_id);
    dump[t] = data || [];
  }
  const blob = new Blob([JSON.stringify({ business_id, business_name, created_at: new Date().toISOString(), data: dump }, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${business_name.replace(/[^\w]+/g, "_")}_backup_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
}

export async function restoreBackup(business_id: string, file: File, onProgress?: (msg: string) => void) {
  const text = await file.text();
  const parsed = JSON.parse(text);
  const data = parsed.data || {};
  // Restore order matters for FKs
  const order = ["product_categories", "branches", "suppliers", "customers", "products", "sales", "sale_items", "expenses", "invoices", "invoice_items", "sale_returns", "sale_return_items"];
  for (const t of order) {
    const rows = (data[t] || []).map((r: any) => ({ ...r, business_id }));
    if (!rows.length) continue;
    onProgress?.(`Inarejesha ${t} (${rows.length})...`);
    const { error } = await (supabase.from(t as any) as any).upsert(rows);
    if (error) onProgress?.(`Warning ${t}: ${error.message}`);
  }
  onProgress?.("Imekamilika");
}
