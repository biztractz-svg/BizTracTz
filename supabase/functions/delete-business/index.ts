import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("Missing auth");

    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) throw new Error("Unauthorized");

    const admin = createClient(url, service);

    // Verify caller is platform admin
    const { data: isAdmin } = await admin
      .from("platform_admins")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (!isAdmin) throw new Error("Only platform admins can delete businesses");

    const { business_id, delete_users } = await req.json();
    if (!business_id) throw new Error("business_id required");

    // Collect member user_ids first (before cascade wipes them)
    const { data: members } = await admin
      .from("business_members")
      .select("user_id")
      .eq("business_id", business_id);
    const memberIds = (members || []).map((m: any) => m.user_id).filter(Boolean);

    // Delete the business row — FK cascades should remove tenant data.
    const { error: delErr } = await admin.from("businesses").delete().eq("id", business_id);
    if (delErr) throw delErr;

    // Optionally purge auth users that no longer belong to any business
    let usersDeleted = 0;
    if (delete_users && memberIds.length) {
      for (const uid of memberIds) {
        const { data: stillMember } = await admin
          .from("business_members")
          .select("id")
          .eq("user_id", uid)
          .limit(1);
        if (!stillMember || stillMember.length === 0) {
          const { error: uerr } = await admin.auth.admin.deleteUser(uid);
          if (!uerr) usersDeleted++;
        }
      }
    }

    return new Response(JSON.stringify({ success: true, users_deleted: usersDeleted }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e.message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
