# Design

## Context

See `proposal.md` (Why/What Changes) and `specs/mobile-store-client/spec.md` for motivation and requirements. Manhunt today is a mobile-first web client (`frontend/`, Next.js 15 + React 19 + MapLibre GL) talking to a separate Node/WebSocket game server (`server/`, Render). The web app already handles join/create flows, lobby/settings, real-time state rendering, GPS sharing, wake lock, audio cues, and map-based play. v1 store distribution targets iOS and Android with foreground/app-open gameplay only.

Constraints shaping the approach:
- Game rules/state authority remain on the existing server; the client renders server state and sends player actions/location.
- v1 must not claim reliable locked/background location tracking.
- UI should feel close to the current web experience while behaving as a real mobile app.
- Location, network, and audio/haptics behavior must meet App Store/Google Play permission and disclosure expectations.

## Goals / Non-Goals

**Goals:**
- Deliver a store-submittable iOS and Android client using Expo/EAS with React Native (dev/prod builds, not Expo Go).
- Preserve core gameplay parity with the current web app for foreground play.
- Reuse the existing WebSocket protocol/server contract where compatible; isolate protocol/types so server changes are manageable.
- Provide native-app improvements that matter on mobile: reliable foreground location permission flow, keep-awake support, haptics, and native join-link handling.
- Keep v1 scope explicit: app open, screen awake.

**Non-Goals:**
- Reliable locked-screen/background location tracking in v1.
- Rewriting the game server or changing core game rules as part of this change.
- Pixel-perfect reproduction of the web DOM/CSS implementation; parity is behavioral/experiential.
- Offline multiplayer gameplay (server connectivity remains required).
- Adding accounts, chat, or unrelated new game modes.

## Decisions

### 1. Client platform: Expo/EAS + React Native (not Expo Go)
- **Decision:** Build the store app as a React Native client managed through Expo with EAS development/production builds.
- **Rationale:** Supports both stores, gives access to native modules/config needed for maps, location, haptics, keep-awake, and deep links, and produces branded binaries suitable for submission. It fits the goal of a real app while allowing a JS/TS codebase.
- **Alternatives considered:**
  - **Capacitor wrapper around existing Next.js UI:** faster reuse of web UI, but higher wrapper/review risk and less natural native UI behavior; rejected because the requested direction is a remake that works well as an actual app while keeping UI close.
  - **Expo Go only:** cannot ship as the Manhunt app and cannot rely on required custom/native capabilities; rejected.
  - **Bare React Native / fully native rewrite:** maximum control, but higher setup/maintenance cost than needed for v1; deferred unless Expo constraints block required capabilities.

### 2. UI strategy: remake, keep close to current experience
- **Decision:** Reimplement screens and interactions in React Native, matching current information architecture, visual tone, role flows, and gameplay behavior rather than reusing DOM components.
- **Rationale:** The current frontend (`components/App.tsx`, `Entry.tsx`, `Lobby.tsx`, `Play.tsx`, `Map.tsx`, `End.tsx`, etc.) encodes the product behavior; RN primitives enable proper mobile ergonomics. “Close to current UI” is treated as behavioral/visual parity, not code reuse.
- **Alternatives considered:**
  - **WebView of the existing site:** minimal rewrite but weak native-app value and poor fit for requested outcome; rejected.
  - **Complete visual redesign:** unnecessary risk for v1; rejected.

### 3. Server/protocol reuse
- **Decision:** Keep `server/` as the authoritative backend and reuse the existing WebSocket message shapes/state semantics. Port or share protocol types carefully (current TS types live in frontend/server protocol files) and add compatibility tests where practical.
- **Rationale:** Minimizes scope and preserves proven game logic. The server already models lobby, timers, roles, hints, catches, zones, and results.
- **Alternatives considered:**
  - **New mobile-specific backend/protocol:** unnecessary for v1 and increases divergence; rejected.

### 4. Maps: native mobile map implementation with functional parity
- **Decision:** Use a React Native-compatible map solution capable of dark styling, user location, circles/radii, markers, polylines (route replay), and smooth updates; implement parity for zone, hints, chasers/runners, jail, and replay visuals.
- **Rationale:** Current web map behavior (MapLibre-based) is central to gameplay. RN needs a native map stack; exact library choice is an implementation detail, but it must satisfy gameplay requirements.
- **Alternatives considered:**
  - **Embed web MapLibre in a WebView:** possible but complicates gestures/performance/native integration; avoid unless native map options fail parity needs.

### 5. Location and lifecycle: foreground-only v1
- **Decision:** Request and use precise location only for active foreground gameplay. Provide a readiness flow that enables keep-awake/screen-on behavior and explains the open-app requirement. Do not enable background location modes/claims for v1.
- **Rationale:** Matches current product reality and user decision; reduces iOS background-location complexity and review risk.
- **Alternatives considered:**
  - **Background/locked tracking in v1:** valuable for gameplay but requires stricter permissions, battery/lifecycle handling, and stronger review justification; deferred.

### 6. Mobile feedback and entry
- **Decision:** Implement visual event feedback parity, audio cues where appropriate, and native haptics where supported (important for iPhone relative to web limitations). Support join-code entry and native deep/app links for join flows.
- **Rationale:** Improves “actual app” feel and addresses known web limitations noted in project docs.

## Risks / Trade-offs

- **[UI rewrite effort larger than expected] →** Prioritize gameplay-critical screens first (join/lobby/active play/catch/end), reuse protocol/domain logic, and validate parity against current web flows.
- **[Map parity gaps (hints, fading, replay, performance)] →** Define map acceptance criteria from current behavior; prototype the hardest overlays early (fuzzy circles, aging markers, replay timeline).
- **[Protocol drift between web and mobile clients] →** Centralize/shared typed protocol definitions where feasible; add contract/integration checks against server messages.
- **[Location permission denial or weak GPS] →** Keep explicit UX states (“location required”, “GPS weak”, “reconnecting”) consistent with current guidance; do not silently degrade core gameplay.
- **[Store review/privacy friction around precise location] →** Use clear foreground-only purpose strings, accurate privacy disclosures, and avoid background-location entitlements/claims in v1.
- **[Foreground-only scope hurts gameplay when phones lock] →** Communicate expectation clearly in lobby/readiness UI; treat background reliability as a future change with its own design/spec.

## Migration Plan

1. Create the mobile client project/configuration (Expo/EAS) alongside existing `frontend/` and `server/`; do not disrupt current web deployment.
2. Implement protocol client, session persistence/rejoin, and core screens behind v1 foreground scope.
3. Validate against the existing local/staging server and current gameplay scenarios (create/join, head start, chaser/runner hints, catches, pause/end, reconnect).
4. Configure iOS/Android identifiers, signing, permissions, icons, privacy disclosures, and deep/app links.
5. Submit store builds (TestFlight/internal testing first), then production releases.

**Rollback:** The web app and server remain operational; mobile store releases can be paused or rolled back via store release controls without changing server game rules. Protocol changes, if any, must remain backward-compatible with supported clients.

## Open Questions

- Which React Native map library best matches current MapLibre gameplay visuals/performance on both platforms? (Deferable implementation choice if it meets spec behavior.)
- What hosted join-link domains/schemes will be used for universal/app links at release? (Deferable if join-by-code works and link configuration is finalized before store submission.)
