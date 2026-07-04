import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const caller = userData.user;

    const body = await req.json();
    const { business_id, email, password, full_name, phone, role, branch_id } = body;
    if (!business_id || !email || !password || !role) {
      return new Response(JSON.stringify({ error: "Missing fields" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const admin = createClient(url, service);

    // Verify caller is owner of this business
    const { data: ownerCheck } = await admin
      .from("businesses").select("id").eq("id", business_id).eq("owner_user_id", caller.id).maybeSingle();
    if (!ownerCheck) {
      return new Response(JSON.stringify({ error: "Only the business owner can add employees" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Try to create the user
    let userId: string | null = null;
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email, password, email_confirm: true,
      user_metadata: { full_name, phone },
    });

    if (createErr) {
      // If already exists, look them up
      const msg = (createErr.message || "").toLowerCase();
      if (msg.includes("already") || msg.includes("registered") || msg.includes("exists")) {
        // Paginate to find existing user by email
        let page = 1;
        while (page <= 20 && !userId) {
          const { data: list, error: listErr } = await admin.auth.admin.listUsers({ page, perPage: 200 });
          if (listErr) break;
          const found = list.users.find((u) => (u.email || "").toLowerCase() === email.toLowerCase());
          if (found) userId = found.id;
          if (list.users.length < 200) break;
          page++;
        }
        if (!userId) {
          return new Response(JSON.stringify({ error: "User exists but could not be located" }), { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
      } else {
        return new Response(JSON.stringify({ error: createErr.message }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
    } else {
      userId = created.user.id;
    }

    // Check if membership already exists
    const { data: existing } = await admin
      .from("business_members").select("id").eq("business_id", business_id).eq("user_id", userId!).maybeSingle();

    if (existing) {
      return new Response(JSON.stringify({ error: "Employee already exists in this business" }), { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const { data: member, error: memErr } = await admin.from("business_members").insert({
      business_id, user_id: userId!, email, full_name: full_name || null,
      phone: phone || null, role, branch_id: branch_id || null, is_active: true,
    }).select().single();

    if (memErr) {
      return new Response(JSON.stringify({ error: memErr.message }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    return new Response(JSON.stringify({ success: true, member, user_id: userId }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
