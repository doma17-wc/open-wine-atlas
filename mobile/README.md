# Open Wine Atlas: the App Store and Google Play apps

One page, three places: the site (`web/`), the iOS app and the Android app. The apps are
[Capacitor](https://capacitorjs.com) shells around the built page `web/index.html`.

* The app carries the page, its scripts, the interface languages, the legal pages, MapLibre and PMTiles (about 4 MB).
* Tiles, place files, map fonts and study data are read from `https://www.openwineatlas.com` (`src/app.js` sets
  `OWA_DATA_BASE` and sends `data/…`, `fonts/…`, `places/…` to the site). A data release on the site reaches the apps
  at once, without a store update. `vercel.json` allows the apps to read `/data` and `/fonts` (CORS).
* Accounts, forum, Passport and study are the same Supabase project as the site.

## What is different in the apps (`src/app.js`)

| | |
|---|---|
| Links | Pages other than the map, terms, privacy and legal open in the in-app browser. |
| Share | The phone's share sheet; shared links point to www.openwineatlas.com. |
| Back (Android) | Closes a dialog, then My atlas or the place sheet, then goes back. |
| Links from mail | `/t/<id>` and `/u/<handle>` open in the app (universal links / app links, see below). |
| Notifications | My atlas › Account › Turn on notifications. Tokens go to `push_tokens` (`register_push()`). |
| Premium | `OWA_APP.store.offer() / buy() / restore() / manage()` through RevenueCat (Apple and Google). The paywall in the page uses these when `window.OWA_APP` is set and never shows web prices or Stripe in the apps. |
| Analytics | No Vercel or Ahrefs analytics in the apps (the store privacy answers say the app does not track). |

## Build

Node 24 or newer (Capacitor 9).

```
python3 web/build_web.py          # when web/index.src.html changed
cd mobile
npm install
npm run sync                      # builds www/ and copies it into ios/ and android/
npm run android                   # opens Android Studio
npm run ios                       # opens Xcode (on a Mac)
```

`npm run assets` makes the icons and splash screens again from `assets/` (dark #0b0b0d, the gold atlas mark).

## Before the first store build

1. **Accounts** (Paolino Grand Cru GmbH, D-U-N-S number): Apple Developer Program, Google Play Console
   (organisation), RevenueCat, Firebase (Android notifications).
2. **iOS in Xcode**: Signing & Capabilities → team; add *Push Notifications*, *Associated Domains* (already in
   `App/App.entitlements`), *In-App Purchase*. Drag `App/PrivacyInfo.xcprivacy` into the App target once.
   Set `aps-environment` to `production` for the store build.
3. **Android**: put `google-services.json` from Firebase in `android/app/`. Create the upload key and keep it safe
   (Play App Signing keeps the app key).
4. **RevenueCat**: products `owa_premium_monthly` (7.90), `owa_premium_annual` (69) and `owa_premium_annual_founding`
   (39, introductory offer 19 the first year) in App Store Connect and Play Console,
   entitlement `premium`, offering `default` (and `founding` for the launch price). Put the public SDK keys in
   `app.config.json`. Webhook → `https://budizvexjzlbzzcmlaey.supabase.co/functions/v1/revenuecat` with an
   Authorization value that is also the function's secret `REVENUECAT_WEBHOOK_AUTH`.
5. **Links from the site**: publish `web/.well-known/apple-app-site-association` (team id) and
   `web/.well-known/assetlinks.json` (SHA-256 of the Play signing key) once both are known.
6. **Review account**: a member account for Apple and Google reviewers with a handle, a few saved places and
   notes, and Premium given in RevenueCat (promotional).

## Store rules this build already follows

* Account deletion inside the app (My atlas › Account).
* Sign-in with an email code only, so Sign in with Apple is not required.
* Member content: Terms accepted at sign-up, Report on every post, Block a member (forum, `member_blocks`), a word
  filter on posts (`moderation_words`), moderation from the admin page, contact hello@openwineatlas.com.
* Digital purchases only through Apple and Google in the apps.
* Native features beyond the site: notifications, share sheet, links from the site into the app.
