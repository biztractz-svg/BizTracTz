// Minimal offline queue for sales using localforage.
// Queue items are flushed to Supabase when online. Supports progress callback.
import localforage from "localforage";
import { supabase } from "@/integrations/supabase/client";

const store = localforage.createInstance({ name: "biztrack", storeName: "queue" });

export interface QueuedSale {
  id: string; // local uuid
  business_id: string;
  payload: { sale: any; items: any[] };
  created_at: string;
}

export async function enqueueSale(business_id: string, payload: { sale: any; items: any[] }) {
  const id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const item: QueuedSale = { id, business_id, payload, created_at: new Date().toISOString() };
  await store.setItem(id, item);
  return id;
}

export async function getQueue(): Promise<QueuedSale[]> {
  const out: QueuedSale[] = [];
  await store.iterate<QueuedSale, void>((v) => { out.push(v); });
  return out.sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export async function queueSize() { return (await store.keys()).length; }

export async function flushQueue(onProgress?: (done: number, total: number) => void): Promise<{ ok: number; failed: number }> {
  const items = await getQueue();
  let ok = 0, failed = 0;
  for (let i = 0; i < items.length; i++) {
    const q = items[i];
    try {
      const { data: sale, error } = await supabase.from("sales").insert(q.payload.sale).select().single();
      if (error) throw error;
      const items2 = q.payload.items.map((it: any) => ({ ...it, sale_id: sale.id }));
      const { error: ie } = await supabase.from("sale_items").insert(items2);
      if (ie) throw ie;
      await store.removeItem(q.id); ok++;
    } catch { failed++; }
    onProgress?.(i + 1, items.length);
  }
  return { ok, failed };
}

export function watchOnline(cb: (online: boolean) => void) {
  const on = () => cb(true);
  const off = () => cb(false);
  window.addEventListener("online", on);
  window.addEventListener("offline", off);
  return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
}

/** Cache key/value reads for offline (products, customers, business). */
const cacheStore = localforage.createInstance({ name: "biztrack", storeName: "cache" });
export const offlineCache = {
  async set(key: string, val: any) { await cacheStore.setItem(key, val); },
  async get<T = any>(key: string): Promise<T | null> { return await cacheStore.getItem<T>(key); },
};
