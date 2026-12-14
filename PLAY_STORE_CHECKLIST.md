# PopCoins — Play Store Launch Checklist

1. **Host Legal Pages (Free on GitHub Pages / Vercel / Netlify):**
   - Upload `legal/privacy-policy.html`, `legal/terms.html`, and `legal/delete-account.html`.
   - Paste those live HTTPS URLs into Google Play Console (**App Content → Privacy Policy** & **Account Deletion**).

2. **Swap AdMob Test IDs for Live IDs:**
   - Replace `ca-app-pub-3940256099942544~3347511713` in `android/app/src/main/AndroidManifest.xml` with your real AdMob App ID.
   - Replace `TEST_IDS` in `admob-bridge.js` with your real Rewarded / Interstitial / Banner Ad Unit IDs, then run `npm run sync:android`.

3. **Set Up App Signing & Build `.aab`:**
   - Push this repo to GitHub (`main` branch) to trigger `.github/workflows/android-aab.yml` (or open `android/` in Android Studio → **Build → Generate Signed Bundle / APK**).
   - Enable **Play App Signing** in Google Play Console.

4. **Store Listing Assets (Already in `assets/`):**
   - App Icon: `assets/app_icon_token_pop.jpg` (convert/resize to `512x512` PNG if needed)
   - Screenshots: `assets/screenshot_1_earn_popcoins.jpg` through `assets/screenshot_6_match_clear.jpg` + `assets/home screen ui.png`
   - Feature Graphic (`1024x500`)

5. **14-Day Closed Testing (New Personal Accounts):**
   - Invite **12–20 testers** on Google Play Console Closed Testing track for **14 continuous days** before applying for Production access.
