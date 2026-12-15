// PopCoins Native AdMob + Haptics Bridge (Capacitor Android)
// Uses official Google AdMob Test IDs by default; replace with live IDs before Play Store release.
(() => {
  const TEST_IDS = {
    rewarded: "ca-app-pub-3940256099942544/5224354917",
    interstitial: "ca-app-pub-3940256099942544/1033173712",
    banner: "ca-app-pub-3940256099942544/6300978111",
  };

  function getCapacitorPlugins() {
    const cap = typeof window !== "undefined" ? window.Capacitor : null;
    if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return null;
    return cap.Plugins || null;
  }

  function isCrazyGames() {
    if (typeof window === "undefined") return false;
    const h = (window.location?.hostname || "").toLowerCase();
    return Boolean(window.CrazyGames?.SDK) || h.includes("crazygames") || h.includes("1001juegos");
  }

  let initialized = false;
  let bannerShown = false;
  async function showBanner() {
    const plugins = getCapacitorPlugins();
    if (!plugins?.AdMob || bannerShown) return;
    try {
      await plugins.AdMob.showBanner({
        adId: TEST_IDS.banner,
        adSize: "ADAPTIVE_BANNER",
        position: "BOTTOM_CENTER",
        margin: 0,
        isTesting: true,
      });
      bannerShown = true;
    } catch {
      // Ignore unsupported devices
    }
  }

  async function initAds() {
    if (isCrazyGames() && window.CrazyGames?.SDK?.init && !initialized) {
      try {
        await window.CrazyGames.SDK.init();
        initialized = true;
      } catch { /* ignore */ }
      return;
    }
    const plugins = getCapacitorPlugins();
    if (!plugins?.AdMob || initialized) return;
    try {
      await plugins.AdMob.initialize({ initializeForTesting: true });
      initialized = true;
      showBanner();
    } catch {
      // Ignore in web preview
    }
  }

  let lastAdWatchedFull = false;

  const WEB_AD_COOLDOWN_MS = 30000;
  const WEB_AD_DAILY_CAP = 5;

  function canWatchWebDemoAd() {
    try {
      const today = new Date().toISOString().slice(0, 10);
      const savedDay = localStorage.getItem("pop_web_ad_day");
      let count = Number(localStorage.getItem("pop_web_ad_count") || 0);
      if (savedDay !== today) {
        count = 0;
        localStorage.setItem("pop_web_ad_day", today);
        localStorage.setItem("pop_web_ad_count", "0");
      }
      if (count >= WEB_AD_DAILY_CAP) {
        return { ok: false, reason: `Daily web test ad limit (${WEB_AD_DAILY_CAP}/day) reached. Use the Android app for unlimited ads!` };
      }
      const lastTs = Number(localStorage.getItem("pop_web_ad_last") || 0);
      const waitSec = Math.ceil((WEB_AD_COOLDOWN_MS - (Date.now() - lastTs)) / 1000);
      if (waitSec > 0) {
        return { ok: false, reason: `Please wait ${waitSec}s before watching another ad.` };
      }
      localStorage.setItem("pop_web_ad_last", String(Date.now()));
      localStorage.setItem("pop_web_ad_count", String(count + 1));
      return { ok: true };
    } catch {
      return { ok: true };
    }
  }

  async function showRewardedAd(onReward) {
    if (isCrazyGames() && window.CrazyGames?.SDK?.ad?.requestAd) {
      return new Promise((resolve) => {
        window.CrazyGames.SDK.ad.requestAd("rewarded", {
          adFinished: () => {
            lastAdWatchedFull = true;
            if (window.PopAds) window.PopAds.lastAdWatchedFull = true;
            if (typeof onReward === "function") onReward({ crazygames: true });
            resolve(true);
          },
          adError: () => resolve(false),
        });
      });
    }
    const plugins = getCapacitorPlugins();
    if (!plugins?.AdMob) {
      const check = canWatchWebDemoAd();
      if (!check.ok) {
        if (typeof window !== "undefined" && window.alert) window.alert(check.reason);
        return false;
      }
      lastAdWatchedFull = true;
      if (window.PopAds) window.PopAds.lastAdWatchedFull = true;
      if (typeof onReward === "function") onReward({ demo: true });
      return true;
    }
    await initAds();
    await plugins.AdMob.prepareRewardVideoAd({ adId: TEST_IDS.rewarded });
    const reward = await plugins.AdMob.showRewardVideoAd();
    lastAdWatchedFull = Boolean(reward);
    if (window.PopAds) window.PopAds.lastAdWatchedFull = lastAdWatchedFull;
    if (typeof onReward === "function") onReward(reward);
    return true;
  }

  async function showInterstitialAd() {
    if (isCrazyGames() && window.CrazyGames?.SDK?.ad?.requestAd) {
      return new Promise((resolve) => {
        window.CrazyGames.SDK.ad.requestAd("midgame", {
          adFinished: () => {
            lastAdWatchedFull = true;
            if (window.PopAds) window.PopAds.lastAdWatchedFull = true;
            resolve(true);
          },
          adError: () => resolve(false),
        });
      });
    }
    const plugins = getCapacitorPlugins();
    if (!plugins?.AdMob) {
      lastAdWatchedFull = false;
      if (window.PopAds) window.PopAds.lastAdWatchedFull = false;
      return false;
    }
    try {
      await initAds();
      await plugins.AdMob.prepareInterstitial({ adId: TEST_IDS.interstitial });
      const t0 = Date.now();
      await plugins.AdMob.showInterstitial();
      // Full ad watch if user stayed at least 3.5s before closing
      lastAdWatchedFull = (Date.now() - t0) >= 3500;
      if (window.PopAds) window.PopAds.lastAdWatchedFull = lastAdWatchedFull;
      return lastAdWatchedFull;
    } catch {
      lastAdWatchedFull = false;
      if (window.PopAds) window.PopAds.lastAdWatchedFull = false;
      return false;
    }
  }

  async function vibrate(style = "Medium") {
    const plugins = getCapacitorPlugins();
    if (!plugins?.Haptics) return;
    try {
      await plugins.Haptics.impact({ style });
    } catch {
      // Ignore unsupported devices
    }
  }

  function gameplayStart() {
    try { window.CrazyGames?.SDK?.game?.gameplayStart?.(); } catch { /* ignore */ }
  }
  function gameplayStop() {
    try { window.CrazyGames?.SDK?.game?.gameplayStop?.(); } catch { /* ignore */ }
  }
  function happytime() {
    try { window.CrazyGames?.SDK?.game?.happytime?.(); } catch { /* ignore */ }
  }

  function saveCloudData(key, val) {
    try {
      if (isCrazyGames() && window.CrazyGames?.SDK?.data?.setItem) {
        window.CrazyGames.SDK.data.setItem(key, val);
      }
    } catch { /* ignore */ }
  }
  function loadCloudData(key) {
    try {
      if (isCrazyGames() && window.CrazyGames?.SDK?.data?.getItem) {
        return window.CrazyGames.SDK.data.getItem(key) || null;
      }
    } catch { /* ignore */ }
    return null;
  }

  if (typeof window !== "undefined") {
    window.PopAds = { initAds, showBanner, showRewardedAd, showInterstitialAd, vibrate, isCrazyGames, gameplayStart, gameplayStop, happytime, saveCloudData, loadCloudData, TEST_IDS, lastAdWatchedFull };
  } else {
    module.exports = { TEST_IDS };
  }
})();
