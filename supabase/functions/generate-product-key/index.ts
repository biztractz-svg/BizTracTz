import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function randomKey() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 16; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s.match(/.{1,4}/g)!.join("-");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace("Bearer ", "");
    if (!token) return json({ error: "Auth required" }, 401);

    const userClient = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: authHeader } } });
    const { data: ud } = await userClient.auth.getUser(token);
    if (!ud?.user) return json({ error: "Auth invalid" }, 401);

    const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
    const { data: pa } = await admin.from("platform_admins").select("id").eq("user_id", ud.user.id).maybeSingle();
    if (!pa) return json({ error: "Admin only" }, 403);

    const { plan, business_name_lock, duration_days, expiry_date, notes, quantity } = await req.json();
    if (!plan) return json({ error: "Plan inahitajika" }, 400);
    const qty = Math.max(1, Math.min(50, Number(quantity) || 1));

    const rows = Array.from({ length: qty }).map(() => ({
      key_code: randomKey(),
      plan,
      business_name_lock: business_name_lock || null,
      duration_days: duration_days || 30,
      expiry_date: expiry_date || null,
      notes: notes || null,
      created_by_admin: ud.user.id,
    }));

    const { data, error } = await admin.from("product_keys").insert(rows).select();
    if (error) return json({ error: error.message }, 500);

    return json({ ok: true, keys: data });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
