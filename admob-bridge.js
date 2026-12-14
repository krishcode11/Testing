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

  async function showRewardedAd(onReward) {
    const plugins = getCapacitorPlugins();
    if (!plugins?.AdMob) {
      // Browser demo fallback
      if (typeof onReward === "function") onReward({ demo: true });
      return true;
    }
    await initAds();
    await plugins.AdMob.prepareRewardVideoAd({ adId: TEST_IDS.rewarded });
    const reward = await plugins.AdMob.showRewardVideoAd();
    if (typeof onReward === "function") onReward(reward);
    return true;
  }

  async function showInterstitialAd() {
    const plugins = getCapacitorPlugins();
    if (!plugins?.AdMob) return false;
    try {
      await initAds();
      await plugins.AdMob.prepareInterstitial({ adId: TEST_IDS.interstitial });
      await plugins.AdMob.showInterstitial();
      return true;
    } catch {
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
    window.PopAds = { initAds, showRewardedAd, showInterstitialAd, vibrate, TEST_IDS };
  } else {
    module.exports = { TEST_IDS };
  }
})();
