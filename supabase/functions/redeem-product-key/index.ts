import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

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
    const { data: ud, error: ue } = await userClient.auth.getUser(token);
    if (ue || !ud.user) return json({ error: "Auth invalid" }, 401);

    const { business_id, key_code } = await req.json();
    if (!business_id || !key_code) return json({ error: "Tafadhali jaza business na key" }, 400);

    const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

    // Verify caller is owner of business
    const { data: biz } = await admin.from("businesses").select("id, name, owner_user_id").eq("id", business_id).maybeSingle();
    if (!biz) return json({ error: "Biashara haipo" }, 404);
    if (biz.owner_user_id !== ud.user.id) return json({ error: "Mmiliki tu anaweza activate" }, 403);

    // Lookup key
    const { data: key } = await admin.from("product_keys").select("*").eq("key_code", key_code.trim().toUpperCase()).maybeSingle();
    if (!key) return json({ error: "Product key haipo" }, 404);
    if (key.is_used) return json({ error: "Key hii imeshatumika" }, 400);
    if (key.expiry_date && new Date(key.expiry_date) < new Date()) return json({ error: "Key hii imeisha muda" }, 400);
    if (key.business_name_lock && key.business_name_lock.trim().toLowerCase() !== biz.name.trim().toLowerCase()) {
      return json({ error: `Key hii ni ya biashara: ${key.business_name_lock}` }, 400);
    }

    const now = new Date();
    const expiry = new Date(now.getTime() + (key.duration_days || 30) * 86400000);

    // Activate business
    const { error: ub } = await admin.from("businesses").update({
      subscription_plan: key.plan,
      subscription_status: "active",
      subscription_expiry: expiry.toISOString(),
      status: "active",
    }).eq("id", business_id);
    if (ub) return json({ error: ub.message }, 500);

    await admin.from("product_keys").update({
      is_used: true,
      used_at: now.toISOString(),
      used_by_business_id: business_id,
    }).eq("id", key.id);

    await admin.from("audit_logs").insert({
      business_id, user_id: ud.user.id, action: "redeem_product_key",
      entity_type: "product_key", entity_id: key.id, meta: { plan: key.plan, expiry },
    });

    return json({ ok: true, plan: key.plan, expiry });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
