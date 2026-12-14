// Supabase Edge Function: AdMob Server-Side Verification (SSV)
// Deploy with: supabase functions deploy admob-ssv --no-verify-jwt

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async (req) => {
  try {
    const url = new URL(req.url);
    const userId = url.searchParams.get("user_id");
    const txId = url.searchParams.get("transaction_id");
    const rewardAmount = Number(url.searchParams.get("reward_amount") || "0.0015");
    const signature = url.searchParams.get("signature");

    if (!userId || !txId) {
      return new Response("Missing user_id or transaction_id", { status: 400 });
    }

    // ponytail: Verify AdMob ECDSA signature using Google's public keys before production release.
    if (!signature && Deno.env.get("REQUIRE_SSV_SIGNATURE") === "true") {
      return new Response("Missing SSV signature", { status: 403 });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { data, error } = await supabase.rpc("credit_ad_reward", {
      p_user_id: userId,
      p_ad_tx_id: txId,
      p_est_revenue_usd: rewardAmount,
    });

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), { status: 400 });
    }
    return new Response(JSON.stringify({ ok: true, creditedPopCoins: data }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), { status: 500 });
  }
});
