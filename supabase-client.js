// PopCoins Supabase Client Bridge (Falls back cleanly to local demo mode until keys are added)
(() => {
  // Paste your free Supabase project URL and Anon Key here:
  const SUPABASE_URL = "https://gjiandjffgdapmubvegd.supabase.co";
  const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdqaWFuZGpmZmdkYXBtdWJ2ZWdkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyNDU0MzUsImV4cCI6MjExMjgyMTQzNX0.P08VPjsJMsjac__iqVFIHoSR88sbcoMiN04_jzszIWo";

  const isConfigured =
    Boolean(SUPABASE_URL) &&
    Boolean(SUPABASE_ANON_KEY) &&
    typeof window !== "undefined" &&
    Boolean(window.supabase);

  const client = isConfigured
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

  async function signInWithGoogle() {
    if (!client) return { demo: true, email: "player.google@popcoins.app" };
    const { error } = await client.auth.signInWithOAuth({ provider: "google" });
    if (error) throw error;
    return { redirected: true };
  }

  async function signInWithEmail(email, refCode) {
    if (!client) return { demo: true, email, refCode };
    const { error } = await client.auth.signInWithOtp({ email });
    if (error) throw error;
    if (refCode) localStorage.setItem("pending_ref_code", refCode.trim());
    return { otpSent: true };
  }

  async function fetchProfile() {
    if (!client) return null;
    const { data: authData } = await client.auth.getUser();
    const user = authData?.user;
    if (!user) return null;

    const pendingRef = localStorage.getItem("pending_ref_code");
    if (pendingRef) {
      await client.rpc("apply_referral_code", { p_invite_code: pendingRef });
      localStorage.removeItem("pending_ref_code");
    }

    const { data } = await client
      .from("profiles")
      .select("email, popcoins, vault_coins, energy, sparks, streak_days, current_level, invite_code, first_cashout_done")
      .eq("id", user.id)
      .single();
    return data || null;
  }

  async function requestCashout(network, walletAddress) {
    if (!client) return { demo: true };
    const { data, error } = await client.rpc("request_cashout", {
      p_network: network,
      p_wallet_address: walletAddress,
    });
    if (error) throw error;
    return { cashoutId: data };
  }

  async function signOut() {
    if (client) await client.auth.signOut();
  }

  async function deleteAccount() {
    if (client) {
      const { error } = await client.rpc("delete_my_account");
      if (error) throw error;
      await client.auth.signOut();
    }
  }

  if (typeof window !== "undefined") {
    window.PopBackend = {
      isConfigured: () => isConfigured,
      signInWithGoogle,
      signInWithEmail,
      fetchProfile,
      requestCashout,
      signOut,
      deleteAccount,
    };
  } else {
    module.exports = { isConfigured };
  }
})();
