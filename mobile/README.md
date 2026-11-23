# Manhunt mobile app (iOS + Android)

The store version of Manhunt: a React Native app built with Expo + EAS. It talks to the same game server
(`../server`) over the same WebSocket protocol as the web app (`../frontend`), and keeps the same screens and
gameplay: create/join by code, lobby, role reveal, head start, chaser/runner/jail/spectator views, catch
confirm, pause, end screen with route replay.

**v1 is foreground-only.** Location is used only while the app is open on screen, and the app keeps the
screen awake during a game. It doesn't track location in the background or with the phone locked, and
nothing in the app or store listing should say it does.

It uses a **development build**, not Expo Go: the app needs native modules (MapLibre maps, location,
haptics, keep-awake, deep links) that Expo Go doesn't include.

## Setup (one time)

| Need | For |
|---|---|
| Node 22.18+ (`node -v`) | everything |
| Xcode + an iOS Simulator, and CocoaPods (`brew install cocoapods`) | local iOS builds |
| Android Studio with an emulator, `ANDROID_HOME` set | local Android builds |
| An Expo account (`npx eas-cli@latest login`) | cloud builds with EAS (no Xcode/Android Studio needed) |

```bash
cd server && npm install          # the game server
cd ../mobile && npm install       # the app
cp .env.example .env              # optional; empty values are fine for local development
```

## Run it locally

1. Start the game server (port 8080):
   ```bash
   cd server && npm run dev
   ```
2. Build and launch the app (first build takes several minutes; later runs are fast):
   ```bash
   cd mobile
   npm run ios       # iOS Simulator   (= npx expo run:ios)
   npm run android   # Android emulator (= npx expo run:android)
   ```
   This creates the native `ios/` / `android/` folders, installs the dev build, and starts Metro.
   After that, `npx expo start` is enough: open the installed **Manhunt** app and it loads your code.

In development the app connects to `ws://<the computer running Metro>:8080/ws` automatically, so it
works on simulators and on real phones on the same Wi-Fi. To fill a lobby with fake players:
`cd server && npm run bots -- --code ABCD --count 5`.

To test GPS in the iOS Simulator: **Features → Location → Custom Location…** (or *City Run*). In the
Android emulator: **⋯ → Location**.

**Point the app at another server while testing:** long-press the big "MANHUNT" title on the home
screen and enter a `ws://` or `wss://` URL (it's remembered on that phone; "Use default" resets it).

## Environment variables

Set them in `mobile/.env` for local builds, or in `eas.json` / the EAS dashboard for cloud builds.
`EXPO_PUBLIC_*` values are baked into the app when it's built.

| Variable | What | Default |
|---|---|---|
| `EXPO_PUBLIC_WS_URL` | Game server WebSocket URL. **Store builds must use `wss://…/ws`.** | dev: `ws://<Metro host>:8080/ws` |
| `EXPO_PUBLIC_WEB_URL` | Hosted web app, e.g. `https://manhunt.example.com`. Share links and QR codes point here (they work for friends without the app), and the app claims `https://<host>/join/*` as universal links / app links. | none: share links use `manhunt://join/CODE` |
| *(note)* | Setting `EXPO_PUBLIC_WEB_URL` adds the Associated Domains entitlement, which needs an Apple team to sign even Simulator builds. Leave it unset for local Simulator builds unless signing is set up. | |
| `EXPO_PUBLIC_MAP_STYLE` | Any MapLibre style URL | OpenFreeMap dark (no API key) |
| `APP_ID` | iOS bundle id + Android package name | `com.manhunt.app` (replace with the one you reserve) |
| `EAS_PROJECT_ID` | Set after `eas init` | none |

## Test

```bash
npm test          # protocol contract, reconnect/rejoin against a real server, screens, map, feedback, deep links
npm run typecheck # app + tests
npm run lint
npx expo-doctor   # dependency/config health
```

`npm test` starts the real game server from `../server` on a random port, so run `npm install` in
`server/` first. See [TESTING.md](TESTING.md) for what is covered automatically and the on-device checklist.

## Build for the stores (EAS)

```bash
npx eas-cli@latest login
npx eas-cli@latest init                                   # once: links the project, prints EAS_PROJECT_ID
npx eas-cli@latest build --profile development --platform all          # dev build for phones
npx eas-cli@latest build --profile development-simulator --platform ios # dev build for the iOS Simulator
npx eas-cli@latest build --profile preview --platform all               # internal testers (TestFlight-free APK / ad hoc)
npx eas-cli@latest build --profile production --platform all            # store builds
npx eas-cli@latest submit --profile production --platform ios           # → App Store Connect / TestFlight
npx eas-cli@latest submit --profile production --platform android       # → Play Console internal track
```

Before the first production build, set `EXPO_PUBLIC_WS_URL`, `EXPO_PUBLIC_WEB_URL` and `APP_ID` for
the `production` profile. Release steps, store listing text, privacy answers and the review checklist
are in [STORE.md](STORE.md).

## How the code is laid out

| Path | What |
|---|---|
| `app.config.ts` | App name, ids, icons, permissions + purpose strings, deep links, plugins. **Native folders are generated from this; never edit `ios/` or `android/` by hand.** |
| `eas.json` | EAS build/submit profiles |
| `src/app/` | Expo Router routes: `index` (the whole game UI) and `join/[code]` (join links) |
| `src/lib/` | Platform-free logic, unit-tested in Node: `protocol` (message types + parsing), `connection` (WebSocket, reconnect, rejoin), `storage` (profile/session/prefs), `view` (which screen), `mapModel` (what's on the map), `feedback` (event → toast/sound/haptic), `deeplink`, `geoStatus` |
| `src/game/GameProvider.tsx` | Ties it together: connection, session, location, keep-awake, app lifecycle, event feedback |
| `src/device/` | Native APIs: sound, haptics, location, keep-awake |
| `src/screens/` | Entry, Lobby (+ settings, zone editor), Play, End, Overlays |
| `src/components/` | UI kit and the MapLibre map |
| `assets/sounds/` | Sound effects, generated by `node scripts/gen-sounds.ts` |

Protocol types are copied from `server/src/protocol.ts` (like the web app does). `npm test` fails if the
server adds or changes a client message, event name or state shape the app doesn't match, so update
`src/lib/protocol.ts` when it does.
