import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) return json({ error: "Unauthorized" }, 401);

    const admin = createClient(url, service);
    const { data: isAdmin } = await admin.from("platform_admins").select("id").eq("user_id", userData.user.id).maybeSingle();
    if (!isAdmin) return json({ error: "Super Admin tu ndiye anayeruhusiwa" }, 403);

    const body = await req.json();
    const {
      business_name, category, currency, phone, address,
      owner_email, owner_password, owner_full_name, owner_phone,
      subscription_plan, subscription_days,
    } = body;

    if (!business_name || !owner_email || !owner_password) {
      return json({ error: "Jaza jina la biashara, email na password ya owner" }, 400);
    }

    // Ensure unique business name (case-insensitive)
    const { data: existingBiz } = await admin
      .from("businesses").select("id").ilike("name", business_name.trim()).maybeSingle();
    if (existingBiz) return json({ error: "Jina la biashara tayari lipo" }, 409);

    // Create or find owner auth user
    let ownerId: string | null = null;
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email: owner_email, password: owner_password, email_confirm: true,
      user_metadata: { full_name: owner_full_name, phone: owner_phone },
    });
    if (createErr) {
      const msg = (createErr.message || "").toLowerCase();
      if (msg.includes("already") || msg.includes("registered") || msg.includes("exists")) {
        let page = 1;
        while (page <= 20 && !ownerId) {
          const { data: list } = await admin.auth.admin.listUsers({ page, perPage: 200 });
          const found = list.users.find((u) => (u.email || "").toLowerCase() === owner_email.toLowerCase());
          if (found) ownerId = found.id;
          if (list.users.length < 200) break;
          page++;
        }
        if (!ownerId) return json({ error: "Owner exists lakini hakupatikana" }, 409);
      } else {
        return json({ error: createErr.message }, 400);
      }
    } else {
      ownerId = created.user.id;
    }

    const expiry = subscription_days
      ? new Date(Date.now() + Number(subscription_days) * 86400000).toISOString()
      : null;

    const VALID_CATS = ["poultry_shop","butchery","fish_shop","grocery","retail_store","mini_market","wholesale_shop","pharmacy","hardware","restaurant","bar","salon","electronics_shop","fashion_shop","other"];
    const VALID_PLANS = ["free","basic","premium","enterprise"];
    const cat = VALID_CATS.includes(category) ? category : "other";
    const plan = VALID_PLANS.includes(subscription_plan) ? subscription_plan : "free";

    const { data: biz, error: bErr } = await admin.from("businesses").insert({
      name: business_name.trim(),
      category: cat,
      currency: currency || "TZS",
      phone: phone || null,
      address: address || null,
      owner_user_id: ownerId!,
      status: "active",
      subscription_plan: plan,
      subscription_status: plan !== "free" ? "active" : "pending",
      subscription_expiry: expiry,
      subscription_expires_at: expiry,
    }).select().single();
    if (bErr) return json({ error: "DB: " + bErr.message }, 400);

    // Create default main branch
    const { data: branch } = await admin.from("branches").insert({
      business_id: biz.id, name: "Main Branch", is_main: true, is_active: true,
    }).select().single();

    // Owner membership
    const { error: mErr } = await admin.from("business_members").insert({
      business_id: biz.id, user_id: ownerId!, email: owner_email,
      full_name: owner_full_name || null, phone: owner_phone || null,
      role: "owner", branch_id: branch?.id || null, is_active: true,
    });
    if (mErr) return json({ error: mErr.message }, 400);

    return json({ success: true, business: biz });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
