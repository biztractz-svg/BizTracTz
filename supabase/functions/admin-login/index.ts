import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const ADMIN_EMAIL = "admin@biztracktz.local";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const MASTER = Deno.env.get("ADMIN_MASTER_PASSWORD")!;

    const { password } = await req.json();
    const ip = req.headers.get("x-forwarded-for") || "";
    const ua = req.headers.get("user-agent") || "";

    const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

    if (!password || password !== MASTER) {
      await admin.from("admin_login_attempts").insert({ ip, user_agent: ua, identifier: ADMIN_EMAIL, success: false, reason: "bad_password" });
      return json({ error: "Nywila si sahihi" }, 401);
    }

    // Ensure admin user exists
    const { data: list } = await admin.auth.admin.listUsers();
    let adminUser = list.users.find((u) => u.email === ADMIN_EMAIL);
    if (!adminUser) {
      const { data: created, error: ce } = await admin.auth.admin.createUser({
        email: ADMIN_EMAIL,
        password: crypto.randomUUID(),
        email_confirm: true,
        user_metadata: { full_name: "Platform Admin" },
      });
      if (ce || !created.user) {
        await admin.from("admin_login_attempts").insert({ ip, user_agent: ua, identifier: ADMIN_EMAIL, success: false, reason: ce?.message || "create_failed" });
        return json({ error: ce?.message || "Imeshindwa kuanzisha admin" }, 500);
      }
      adminUser = created.user;
    }

    // Ensure platform_admins row
    await admin.from("platform_admins").upsert({ user_id: adminUser.id }, { onConflict: "user_id" });

    // Generate magic link for sign-in
    const { data: linkData, error: le } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email: ADMIN_EMAIL,
    });
    if (le || !linkData) {
      await admin.from("admin_login_attempts").insert({ ip, user_agent: ua, identifier: ADMIN_EMAIL, success: false, reason: le?.message || "link_failed" });
      return json({ error: le?.message || "Imeshindwa kutengeneza session" }, 500);
    }

    await admin.from("admin_login_attempts").insert({ ip, user_agent: ua, identifier: ADMIN_EMAIL, success: true });

    return json({
      email: ADMIN_EMAIL,
      token_hash: linkData.properties?.hashed_token,
    });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
