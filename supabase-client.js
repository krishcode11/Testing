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

  function isNativeAndroid() {
    return Boolean(typeof window !== "undefined" && window.Capacitor?.isNativePlatform?.());
  }

  // Handle OAuth deep-link callback inside Capacitor Android APK
  if (client && isNativeAndroid() && window.Capacitor?.Plugins?.App) {
    window.Capacitor.Plugins.App.addListener("appUrlOpen", async ({ url }) => {
      if (!url || !url.includes("login-callback")) return;
      try {
        await window.Capacitor.Plugins.Browser?.close();
      } catch { /* ignore */ }

      const hash = url.split("#")[1];
      if (hash) {
        const params = new URLSearchParams(hash);
        const access_token = params.get("access_token");
        const refresh_token = params.get("refresh_token");
        if (access_token && refresh_token) {
          await client.auth.setSession({ access_token, refresh_token });
          location.reload();
          return;
        }
      }
      const code = new URL(url).searchParams.get("code");
      if (code) {
        await client.auth.exchangeCodeForSession(code);
        location.reload();
      }
    });
  }

  async function signInWithGoogle() {
    if (!client) return { demo: true, email: "player.google@popcoins.app" };
    const native = isNativeAndroid();
    const redirectTo = native
      ? "com.popcoins.game://login-callback"
      : window.location.origin;

    if (native && window.Capacitor?.Plugins?.Browser) {
      const { data, error } = await client.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo, skipBrowserRedirect: true },
      });
      if (error) throw error;
      if (data?.url) {
        await window.Capacitor.Plugins.Browser.open({ url: data.url });
      }
      return { inAppBrowser: true };
    }

    const { error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });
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

    if (window.location.hash && window.location.hash.includes("access_token")) {
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }

    const pendingRef = localStorage.getItem("pending_ref_code");
    if (pendingRef) {
      try { await client.rpc("apply_referral_code", { p_invite_code: pendingRef }); } catch { /* ignore */ }
      localStorage.removeItem("pending_ref_code");
    }

    const { data } = await client
      .from("profiles")
      .select("email, display_name, popcoins, vault_coins, energy, sparks, streak_days, current_level, invite_code, first_cashout_done, weekly_pop_score, monthly_pop_score, week_key, month_key")
      .eq("id", user.id)
      .single();

    let referCount = 0;
    let referrals = [];
    try {
      const { data: rpcRefs, error: rpcErr } = await client.rpc("get_my_referrals");
      if (!rpcErr && Array.isArray(rpcRefs)) {
        referCount = rpcRefs.length;
        referrals = rpcRefs.map((r) => ({
          name: r.display_name || "Friend",
          email: r.masked_email || "Friend",
          points: 100,
          claimed: true,
          at: r.created_at,
        }));
      } else {
        const { data: refRows, count } = await client
          .from("profiles")
          .select("email, created_at", { count: "exact" })
          .eq("referred_by", user.id)
          .order("created_at", { ascending: false })
          .limit(20);
        referCount = Number(count || (refRows ? refRows.length : 0));
        referrals = (refRows || []).map((r) => ({
          name: (r.email || "Friend").split("@")[0],
          email: r.email || "Friend",
          points: 100,
          claimed: true,
          at: r.created_at,
        }));
      }
    } catch { /* ignore */ }

    return { email: user.email, ...(data || {}), refer_count: referCount, referrals };
  }

  async function fetchReferrals() {
    if (!client) return [];
    try {
      const { data: rpcRefs, error } = await client.rpc("get_my_referrals");
      if (!error && Array.isArray(rpcRefs)) {
        return rpcRefs.map((r) => ({
          name: r.display_name || "Friend",
          email: r.masked_email || "Friend",
          points: 100,
          claimed: true,
          at: r.created_at,
        }));
      }
      return [];
    } catch {
      return [];
    }
  }

  async function applyReferralCode(code) {
    if (!client || !code) return false;
    try {
      const { data } = await client.rpc("apply_referral_code", { p_invite_code: code.trim().toUpperCase() });
      return Boolean(data);
    } catch {
      return false;
    }
  }

  async function fetchCashouts() {
    if (!client) return null;
    const { data: authData } = await client.auth.getUser();
    const user = authData?.user;
    if (!user) return null;
    const { data } = await client
      .from("cashouts")
      .select("network, popcoins_spent, usd_value, status, tx_hash, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(10);
    return data || [];
  }

  async function getDeviceFingerprint() {
    const raw = [
      navigator.userAgent || "",
      `${screen.width}x${screen.height}x${screen.colorDepth || 24}`,
      Intl.DateTimeFormat().resolvedOptions().timeZone || "",
      navigator.language || "",
      navigator.hardwareConcurrency || 0,
      navigator.platform || "",
    ].join("|");
    try {
      if (window.crypto?.subtle) {
        const buf = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
        return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
      }
    } catch { /* fallback */ }
    let h = 2166136261;
    for (let i = 0; i < raw.length; i++) h = Math.imul(h ^ raw.charCodeAt(i), 16777619);
    return `dev_${(h >>> 0).toString(16)}`;
  }

  async function requestCashout(network, walletAddress) {
    if (!client) return { demo: true };
    const deviceId = await getDeviceFingerprint();
    const { data: devCheck, error: devErr } = await client.rpc("check_device_cashout", {
      p_device_id: deviceId,
    });
    if (!devErr && devCheck && devCheck.allowed === false) {
      throw new Error(devCheck.reason || "Only 1 account per device is allowed for Cash Out.");
    }
    const { data, error } = await client.rpc("request_cashout", {
      p_network: network,
      p_wallet_address: walletAddress,
    });
    if (error) throw error;
    return { cashoutId: data };
  }

  async function syncProgress(delta = {}) {
    if (!client) return null;
    try {
      const { data: authData } = await client.auth.getUser();
      if (!authData?.user) return null;
      const { data, error } = await client.rpc("sync_player_progress", {
        p_popcoins_delta: Number(delta.popcoinsDelta || 0),
        p_vault_delta: Number(delta.vaultDelta || 0),
        p_score_delta: Number(delta.scoreDelta || 0),
        p_energy: delta.energy !== undefined ? Number(delta.energy) : null,
        p_sparks_delta: Number(delta.sparksDelta || 0),
        p_level: delta.level !== undefined ? Number(delta.level) : null,
        p_display_name: delta.displayName || null,
        p_week_key: delta.weekKey || null,
        p_month_key: delta.monthKey || null,
      });
      if (error) return null;
      return data || null;
    } catch {
      return null;
    }
  }

  async function redeemPromoCode(code) {
    if (!client || !code) return false;
    try {
      const { data, error } = await client.rpc("redeem_promo_code", {
        p_code: code.trim().toUpperCase(),
      });
      if (error) return false;
      return Boolean(data);
    } catch {
      return false;
    }
  }

  async function claimVaultCoins() {
    if (!client) return null;
    try {
      const { data, error } = await client.rpc("claim_vault_coins");
      if (error) return null;
      return data || null;
    } catch {
      return null;
    }
  }

  async function claimDailySpin(reward) {
    if (!client) return { ok: true };
    try {
      const { data, error } = await client.rpc("claim_daily_spin", { p_reward: Number(reward || 0) });
      if (error) return { ok: false, reason: error.message };
      return data || { ok: false };
    } catch {
      return { ok: false };
    }
  }

  function maskEmail(email) {
    if (!email || !email.includes("@")) return "player";
    const [local, domain] = email.split("@");
    const vis = local.slice(0, Math.min(2, local.length));
    return `${vis}***@${domain}`;
  }

  async function fetchOfferwallTransactions() {
    if (!client) return [];
    try {
      const { data: authData } = await client.auth.getUser();
      const user = authData?.user;
      if (!user) return [];
      const { data } = await client
        .from("offerwall_transactions")
        .select("tx_id, provider, offer_name, amount, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20);
      return data || [];
    } catch {
      return [];
    }
  }

  async function fetchLeaderboard() {
    if (!client) return [];
    try {
      const { data: rpcData, error: rpcErr } = await client.rpc("get_public_scoreboard");
      if (!rpcErr && Array.isArray(rpcData)) return rpcData;

      const { data } = await client
        .from("profiles")
        .select("email, popcoins, current_level")
        .order("popcoins", { ascending: false })
        .limit(20);
      return (data || []).map((r) => ({
        display_name: (r.email || "Player").split("@")[0],
        masked_email: maskEmail(r.email),
        popcoins: r.popcoins,
        current_level: r.current_level,
      }));
    } catch {
      return [];
    }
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
      fetchReferrals,
      syncProgress,
      claimVaultCoins,
      claimDailySpin,
      redeemPromoCode,
      applyReferralCode,
      fetchCashouts,
      fetchOfferwallTransactions,
      fetchLeaderboard,
      requestCashout,
      signOut,
      deleteAccount,
    };
  } else {
    module.exports = { isConfigured };
  }
})();
