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

  let initialized = false;
  async function initAds() {
    const plugins = getCapacitorPlugins();
    if (!plugins?.AdMob || initialized) return;
    try {
      await plugins.AdMob.initialize({ initializeForTesting: true });
      initialized = true;
    } catch {
      // Ignore in web preview
    }
  }

  let lastAdWatchedFull = false;

  async function showRewardedAd(onReward) {
    const plugins = getCapacitorPlugins();
    if (!plugins?.AdMob) {
      // Browser demo fallback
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

  if (typeof window !== "undefined") {
    window.PopAds = { initAds, showRewardedAd, showInterstitialAd, vibrate, TEST_IDS, lastAdWatchedFull };
  } else {
    module.exports = { TEST_IDS };
  }
})();
