# Proposal

## Why

Manhunt is currently a mobile-first web app (Next.js frontend + Node/WebSocket game server). Players install nothing, but store distribution is unavailable and some mobile behaviors (notably reliable app lifecycle handling and iPhone haptics) are limited by the browser. A first-version store app is needed to ship Manhunt on the iOS App Store and Google Play while preserving the core gameplay experience.

## What Changes

- Add a new **native mobile client** for iOS and Android, distributed through the Apple App Store and Google Play.
- Rebuild the client UI using **Expo/EAS with React Native** (development/production builds, **not** Expo Go) so it works well as an actual app, while keeping the UI and gameplay flow close to the current web experience (join/create, lobby, role reveal, head start, chaser/runner views, map, catch flow, end/replay screens).
- Reuse the existing game server and WebSocket message protocol/state model where compatible; the server remains the source of truth for game rules and state.
- Add store-appropriate mobile capabilities for v1: location permissions, foreground location use during active play, keep-screen-awake behavior, audio/haptic feedback, and deep-link/app entry support for joining games.
- **v1 scope constraint:** foreground/app-open gameplay only with screen kept awake. Reliable locked-screen/background location tracking is explicitly out of scope for this first version.
- Provide accurate privacy disclosures and permission rationale for precise location and any other sensitive capabilities used.

## Capabilities

### New Capabilities
- `mobile-store-client`: A store-distributed iOS/Android mobile client that delivers the Manhunt gameplay experience with near-parity to the current web app in foreground play, using native app capabilities appropriate for v1.

### Modified Capabilities
<!-- None. This change introduces a new client capability; existing server/web behavior requirements are not specified as modified main specs in this change. -->

## Impact

- **Affected code/systems:** New mobile client codebase/app configuration (Expo/EAS, React Native). Existing `frontend/` web app remains as reference/current implementation; existing `server/` and WebSocket protocol are reused/adapted as needed for compatibility.
- **Dependencies/tooling:** Expo SDK/EAS build pipeline, Apple Developer and Google Play Console accounts, signing/provisioning, store metadata, icons/splash/privacy policy.
- **APIs/permissions:** Precise location (foreground for v1), network access to the game server (`wss`), audio, haptics, keep-awake/idle behavior, deep links/universal or app links for join flows.
- **Operational/privacy:** Store submissions require accurate privacy disclosures and permission-purpose strings. v1 does not claim background/locked-screen tracking reliability.
- **Risks:** UI parity/rewrite effort, map integration parity with current MapLibre-based experience, iOS permission/review expectations, and maintaining protocol compatibility with the existing in-memory game server.
