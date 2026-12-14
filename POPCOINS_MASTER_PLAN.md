# PopCoins — Final Master Plan & Launch Blueprint

**Final App Name:** `PopCoins`  
**In-Game Currency:** `PopCoins` (Glossy `"P"` Coin)  
**Target Platform:** Android (Google Play Store `.aab`)  
**Architecture:** Lightweight 2D WebGL (**Phaser 3**) + **Capacitor** + **Supabase** + **AdMob / Mediation**

---

## 1. Brand, Theme & Home UI (Gen-Z Smooth & Non-Stressable)

- **Visual Vibe:** Bright, calm, airy daytime sky-blue gradient + soft rolling green park hills. Zero visual clutter.
- **Centerpiece:** **Sunlit PopCoin Fountain (`⛲`)** on a peaceful green park hill where softly glowing `"P"` PopCoins gently bubble up and sparkle into the air.
- **Home Screen Layout (Clean Rounded Soft-3D / Glassmorphic Buttons):**
  - **Top Bar:**
    - Left: Glossy `"P"` PopCoin + Balance + Info `(i)` modal (explains ad-funded reward rate)
    - Center: Warm amber-gold `CASH OUT` button
    - Right: `Inbox` icon (cashout status updates, Tx hashes, support email) + `Profile / Settings` avatar (Google/Email info, sound/haptics toggle, **Delete Account** button)
  - **Upper Row:**
    - Top-Left: `CRYPTO VAULT` card (`6d 23h` weekly countdown)
    - Top-Center: `DAILY BONUS` (`Play 3 Games 0/3`)
    - Top-Right: `QUESTS` card (`Turbo Sparks 🔥`)
  - **Left Column:**
    - `2X Multiplier` (`0/5 GAMES`)
    - `MEGA POP` bonus badge
  - **Right Column:**
    - `🔥 0 DAY STREAK | 1X MULTIPLIER`
    - `⚡ 25/25` Daily Energy pill
    - `Refer & Earn` circular button (modern golden gift-envelope with share sparks — **no `"7%"` text on icon**)
    - `Offerwall` circular button (extra high-paying tasks)
  - **Bottom Center:**
    - `MULTIPLIERS` segmented progress bar (`1X` highlighted)
    - Large smooth rounded `Play` button

---

## 2. Core Gameplay & Lightweight Tech Stack

| Layer | Technology | Why |
| :--- | :--- | :--- |
| **2D Game Engine** | **Phaser 3** (WebGL + Canvas) | ~1 MB footprint, 60fps on budget Android phones, built-in Particle Emitters, bouncy Tweens, Screen Shake, and Audio Engine |
| **Mobile Wrapper** | **Capacitor** | Wraps Phaser 3 into a `< 15 MB` native Android `.aab` with `@capacitor/haptics` & native plugins |
| **Backend & Auth** | **Supabase** (Free Tier) | Google Sign-In + Email OTP/Password, PostgreSQL ledger, Edge Functions for SSV & payouts |
| **Ads (Launch)** | **Google AdMob** | Rewarded Video, Interstitial, Banner + built-in **Server-Side Verification (SSV)** |
| **Ads (Scale)** | **AppLovin MAX / AdMob Mediation** + **Offerwalls** | Unity Ads, Mintegral, Liftoff, Meta bidding + BitLabs/Tapjoy Offerwall (5x–10x task payouts) |
| **Crypto Payouts** | **USDT (BEP-20)** / **BTC Lightning** / **FaucetPay** | Sub-cent transaction fees for micro-payouts |

### Gameplay Mechanics
- **8x8 Tile-Blast Grid:** Tap 2+ connected same-color crypto gem tiles to pop.
- **Boosters & Obstacles:** 6+ match spawns a `💥` 3x3 Bomb tile; locked metallic vaults & move-limited levels.
- **Juice & Feel:** Bouncy gravity drops, color-matched particle bursts, flying `"P"` PopCoins into the wallet counter, combo pitch-up Web Audio sounds, and haptic vibration.

---

## 3. Engagement & Retention Systems

1. **Daily Energy (`⚡ 25/25`):**
   - 25 games per day (more generous than competitors' 20/20).
   - At `0/25`, players can watch 1 Rewarded Ad for `+5 Energy`.
2. **Turbo Sparks (`🔥`) Streak Multiplier:**
   - Earned via Daily Quests (`Play 1 Game`, `Play 3 Games`, `Play 7 Games`, `Pop 100 Tiles`).
   - Tiers: `80 Sparks (+15%)` → `200 Sparks (+30%)` → `350 Sparks (+60%)` → `550 Sparks (+110%)`.
   - Missing a day deducts `-15 Sparks`.
3. **Weekly Crypto Vault (`🔐`):**
   - Automatically locks a 10% bonus from every completed game; unlocks for claiming every 7 days.

---

## 4. Zero-Loss Monetization & PopCoin Math

### Revenue-Share Formula (Guaranteed Profit in Every Country)
$$\text{100\% Net Ad Revenue} = 35\%\text{ User PopCoins} + 7\%\text{ Referrer (11 Months)} + 58\%\text{ Net Profit}$$
*(Without a referrer, net profit is **65%**.)*

- **Conversion Rate:** `1,000 PopCoins = $0.01` (`10,000 PopCoins = $0.10 USDT`).
- **Dynamic Per-Ad Award (Never Hardcoded!):**
  - **India / Tier-3** (~`$1.50` eCPM = `$0.0015`/ad) → 35% = **~52 PopCoins / rewarded ad**.
  - **US / UK / Tier-1** (~`$12.00` eCPM = `$0.012`/ad) → 35% = **~420 PopCoins / rewarded ad**.
- **Cashout Thresholds:**
  - **First Cashout:** `5,000 PopCoins ($0.05)` — fast trust-builder.
  - **Regular Cashout:** `10,000 PopCoins ($0.10)` — weekly batch payouts funded directly by cleared ad revenue (**\$0 upfront crypto investment**).

### Refer & Earn (`7% × 11 Months`)
- Signup captures optional Referral Code and sets `referral_expires_at = created_at + 11 months`.
- Every verified SSV ad event credits **7% of `est_revenue_usd`** as PopCoins to the referrer until `referral_expires_at`.

---

## 5. Security, Anti-Cheat & Play Store Compliance (Gaps Addressed)

| Gap / Risk | Solution Implemented |
| :--- | :--- |
| **VPN / Fake US IP & Bots** | AdMob **SSV (Server-Side Verification)** + **Google Play Integrity API** + daily cap (max 30 rewarded ads/day) + IP/country mismatch & duplicate device/wallet checks |
| **Self-Referral Abuse** | Block referral rewards if referrer and referee share a device ID or payout wallet address |
| **Mandatory Account Deletion** | In-app **"Delete My Account"** button in Profile/Settings + hosted web deletion URL (required by Google Play for apps with login) |
| **Misleading Claims Policy** | Clear store & in-app `(i)` disclaimer: *"PopCoins are small ad-funded loyalty rewards; payouts are processed weekly."* (No "mining" or "get rich" wording) |
| **Inbox & Support** | Dedicated **Inbox** modal showing cashout status (`Pending` / `Sent` + Tx Hash) + Support email link |
| **14-Day Closed Testing Rule** | New personal Play Console accounts require **12–20 opted-in testers for 14 continuous days** before Production release |
| **Local Android Build Setup** | Since `Java / Android Studio` is not installed locally yet, use **GitHub Actions (free cloud runner)** or install Android Studio in Phase 3 to compile signed `.aab` |

---

## 6. Step-by-Step Build & Launch Roadmap

- **Step 1 — Home UI + Phaser 3 Game Upgrade:**
  - Build **PopCoins** Sunlit Fountain Home UI (`25/25 ⚡`, `Turbo Sparks`, `Crypto Vault`, `Inbox`, `Profile`) + Phaser 3 60fps puzzle engine + Wallet & Referral modals.
- **Step 2 — Auth & Backend (Supabase):**
  - Integrate **Google Sign-In + Email OTP/Password**, PostgreSQL tables (`users`, `ad_events`, `cashouts`), 7% × 11-month referral trigger, and **Delete Account** endpoint.
- **Step 3 — Capacitor Android + AdMob + Haptics:**
  - Initialize Capacitor Android project, wire `@capacitor-community/admob` (Rewarded + Interstitial + SSV) and `@capacitor/haptics`, configure GitHub Actions / Android Studio `.aab` build.
- **Step 4 — Assets & Store Compliance:**
  - Finalize App Icon, 6 Play Store screenshots, Privacy Policy & Terms pages, and account deletion URL.
- **Step 5 — Closed Testing (14 Days) & Production Launch:**
  - Run 14-day closed test with 15–20 testers, verify test AdMob -> SSV -> weekly USDT/Lightning payout flow, then submit to Production.
- **Step 6 — Scale:**
  - Enable **AppLovin MAX / AdMob Mediation** (Unity Ads, Mintegral, Liftoff, Meta) + add **Offerwall** tab.
