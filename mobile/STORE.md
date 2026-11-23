# Store release: iOS App Store + Google Play (v1)

Everything here must stay consistent with the **v1 scope: foreground play only.** Manhunt uses precise
location only while the app is open on screen during a game, and keeps the screen awake. It doesn't
use background location, and no listing text, screenshot, permission string or review note may say
it tracks players while the app is closed or the phone is locked.

## 1. Facts the disclosures are based on

Checked against the code in this repo. Re-check them if the app or server changes.

| Data | Where it goes | How long it's kept |
|---|---|---|
| Nickname, colour, emoji avatar (typed by the player) | Game server; shown to the other players in that game | In server memory until the game is deleted |
| Precise location (only while the app is open and the player is in a game) | Game server, ~1/s. The server applies the game rules and shows other players only what the rules allow (fuzzy circles, exact reveals, "how close" warnings) | In memory for the game: last position, plus a route sampled every ~5 s for the end-screen replay |
| Game session id + token, profile, preferences | Stored on the phone (AsyncStorage) for rejoining after a dropped connection | Until the player leaves the game / deletes the app |
| Place search text (host's zone editor, only when they tap Search) | OpenStreetMap Nominatim | Nominatim's policy |
| Map tile requests (IP address) | OpenFreeMap (`tiles.openfreemap.org`), or the style set in `EXPO_PUBLIC_MAP_STYLE` | The tile provider's policy |

- **No accounts**, no email/phone, no contacts, no photos, no microphone, no advertising, no analytics
  or crash SDKs, no tracking, and no data sold.
- The server (`server/`) keeps games **in memory only**, with no database and no location logging. A game is
  deleted when its last player leaves, 30 minutes after everyone disconnects, or when the server restarts.
- Traffic is encrypted when `EXPO_PUBLIC_WS_URL` is a `wss://` URL. **Production builds must use `wss://`.**

If you add crash reporting, analytics, accounts or saved replays (see ROADMAP "Save finished games"),
update this file, the privacy policy and both store questionnaires **before** releasing.

## 2. Permission purpose strings (in `app.config.ts`)

| Platform | Key / permission | Text / note |
|---|---|---|
| iOS | `NSLocationWhenInUseUsageDescription` | "Manhunt uses your precise location while the app is open during a game, so the game can referee: it checks the play zone, shows hints to chasers, warns runners when a chaser is near, and confirms catches." |
| iOS | `NSLocationTemporaryUsageDescriptionDictionary.ExpoLocationFullAccuracy` | Same text (shown if the player picked "Approximate"). |
| iOS | **Not present (on purpose):** `NSLocationAlwaysAndWhenInUseUsageDescription`, `NSLocationAlwaysUsageDescription`, `UIBackgroundModes: location`, `NSMicrophoneUsageDescription`, `NSMotionUsageDescription` | |
| Android | `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION` | Requested at runtime from the lobby "I'm ready" button |
| Android | `INTERNET`, `VIBRATE`, `MODIFY_AUDIO_SETTINGS` | Normal permissions (no prompt) |
| Android | **Removed (on purpose):** `ACCESS_BACKGROUND_LOCATION`, `FOREGROUND_SERVICE_LOCATION`, `RECORD_AUDIO`, `SYSTEM_ALERT_WINDOW`, `READ/WRITE_EXTERNAL_STORAGE` | via `blockedPermissions` |

Verify after any dependency change: `npx expo prebuild --clean --no-install`, then check
`ios/Manhunt/Info.plist` and `android/app/src/main/AndroidManifest.xml` against this table.

## 3. Apple App Store Connect

**App Privacy ("nutrition label")**
- Data used to track you: **None**.
- Data collected:
  - **Location → Precise Location**: App Functionality. Not linked to the user's identity. Not used for tracking.
  - **Contact Info / User Content → Name** (nickname): App Functionality. Not linked to identity. Not used for tracking.
- The privacy manifest (`PrivacyInfo.xcprivacy`, generated from `ios.privacyManifests`) declares the same,
  plus the UserDefaults API reason `CA92.1` (AsyncStorage).

**Listing (draft)**
- Name: Manhunt · Subtitle: *Real-life tag. After dark.*
- Category: Games → Action (secondary: Sports). Age rating questionnaire: no objectionable content; players
  share their location only with the other players in their own game.
- Description: *Manhunt turns your neighbourhood into a game of tag. Everyone joins with a 4-letter code.
  Your phone is the referee: it picks chasers and runners, gives chasers location hints, warns runners
  when a chaser is near, checks catches and declares a winner. Manhunt uses your location only while
  the app is open during a game, so keep it on screen. It keeps your screen awake while you play.*
- Privacy policy URL: host [PRIVACY.md](PRIVACY.md) (e.g. on the web app's domain) and paste the URL.
- Screenshots: lobby, chaser map with hint circles, runner "a chaser is close" warning, end screen.
  Don't show any lock-screen or background-tracking UI (there is none).

**Review notes (paste into App Review Information)**
> Manhunt is a real-world multiplayer tag game. Location ("While Using the App") is needed to referee the
> game: play-zone checks, location hints for chasers, proximity warnings for runners, and catch distance
> checks. It is only used while the app is open; the app does not request background location.
> To try it alone: tap Create game, tap "I'm ready", tap "Draw zone" and "Save zone". A game needs 2+ players;
> open the app on a second device (or the web app at <WEB_URL>) and join with the 4-letter code shown.

## 4. Google Play Console

**Data safety form**
- Does your app collect or share any of the required user data types? **Yes.**
- Is all user data encrypted in transit? **Yes** (requires the `wss://` server URL).
- Can users request deletion? Data is deleted automatically (no accounts); describe this in the policy.
- Data types:
  - **Location → Precise location**: Collected. Not shared with third parties (other players in the same
    game see it as part of gameplay the user starts). Not processed ephemerally (kept in server memory
    for the game, including the replay route). Required (the game can't be played without it).
    Purpose: **App functionality**.
  - **Personal info → Name** (nickname): Collected, not shared, required, App functionality.
- **Location permissions declaration**: not needed, because the app doesn't request `ACCESS_BACKGROUND_LOCATION`.
- **Foreground service declaration**: not needed (no foreground service).
- Content rating questionnaire: users can interact and share their location with other users in the game. Answer "Yes" to *shares location with other users*.
- Target audience: 13+ (the game is played outdoors after dark; pick what fits your policy).

**Listing**: same name, short description ("Real-life tag after dark. Your phone is the referee.") and
full description as iOS. Feature graphic 1024×500 is still to be made.

## 5. Universal links / App Links (join links)

Set `EXPO_PUBLIC_WEB_URL` for the production build. Then host these on that domain (the web app's
`frontend/public/.well-known/`), filling in your Apple Team ID and the Play app-signing SHA-256:

`/.well-known/apple-app-site-association`
```json
{ "applinks": { "details": [ { "appIDs": ["<TEAMID>.<APP_ID>"], "components": [ { "/": "/join/*" } ] } ] } }
```
`/.well-known/assetlinks.json`
```json
[{ "relation": ["delegate_permission/common.handle_all_urls"],
   "target": { "namespace": "android_app", "package_name": "<APP_ID>",
               "sha256_cert_fingerprints": ["<Play Console → App integrity → app signing key SHA-256>"] } }]
```
Until those are live, `manhunt://join/CODE` links and typing the code both work. Players without the app
can still use the same `https://…/join/CODE` link in the browser.

## 6. Submission checklist

**Both stores**
- [ ] `APP_ID` reserved in App Store Connect and Play Console and set for the production profile
- [ ] `EXPO_PUBLIC_WS_URL` is `wss://…/ws` for production; server deployed and `/health` OK
- [ ] `EXPO_PUBLIC_WEB_URL` set; AASA + assetlinks.json hosted (section 5); join link opens the app
- [ ] Privacy policy hosted; URL entered in both consoles
- [ ] `npm test`, `npm run typecheck`, `npx expo-doctor` pass
- [ ] Prebuild permission check (section 2) matches: no background location anywhere
- [ ] On-device checklist in [TESTING.md](TESTING.md) done on a real iPhone and a real Android phone
- [ ] No listing text, screenshot or review note claims background / locked-screen tracking
- [ ] Final icon and splash art (current ones are placeholders made from the web app's icon)

**iOS**
- [ ] App Privacy answers = section 3; privacy manifest present in the archive
- [ ] Export compliance: `ITSAppUsesNonExemptEncryption = false` (standard HTTPS/WSS only)
- [ ] TestFlight internal test with 2+ phones before submitting for review
- [ ] Review notes include how to test with two devices

**Android**
- [ ] Data safety form = section 4; content rating done; target audience set
- [ ] Internal testing track first (`eas submit` uses `internal`, draft)
- [ ] Target API level meets the current Play requirement (set by the Expo SDK)
