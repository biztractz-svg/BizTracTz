// Admin-only: forcibly reset a user's password using service role.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const auth = req.headers.get("Authorization") ?? "";
    const userClient = createClient(url, anon, { global: { headers: { Authorization: auth } } });
    const { data: u, error: ue } = await userClient.auth.getUser();
    if (ue || !u.user) return json({ error: "Unauthorized" }, 401);

    const admin = createClient(url, service);
    const { data: isAdmin } = await admin.from("platform_admins").select("id").eq("user_id", u.user.id).maybeSingle();
    if (!isAdmin) return json({ error: "Forbidden" }, 403);

    const { email, new_password, request_id, force_change } = await req.json();
    if (!email || !new_password) return json({ error: "email na new_password vinahitajika" }, 400);
    if (String(new_password).length < 6) return json({ error: "Password lazima iwe na herufi 6+" }, 400);

    // Locate user
    let userId: string | null = null;
    let page = 1;
    while (page <= 30 && !userId) {
      const { data: list } = await admin.auth.admin.listUsers({ page, perPage: 200 });
      const found = list.users.find((x) => (x.email || "").toLowerCase() === String(email).toLowerCase());
      if (found) userId = found.id;
      if (list.users.length < 200) break;
      page++;
    }
    if (!userId) return json({ error: "User hajapatikana" }, 404);

    const { error: upErr } = await admin.auth.admin.updateUserById(userId, {
      password: new_password,
      email_confirm: true,
    });
    if (upErr) return json({ error: upErr.message }, 400);

    if (force_change) {
      await admin.from("profiles").update({ must_change_password: true }).eq("user_id", userId);
    }

    if (request_id) {
      await admin.from("password_reset_requests").update({
        status: "approved", temp_password: new_password,
        fulfilled_at: new Date().toISOString(),
      }).eq("id", request_id);
    }

    return json({ success: true });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
