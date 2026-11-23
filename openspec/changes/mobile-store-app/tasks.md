# Tasks

## 1. Mobile project foundation

- [ ] 1.1 Create an Expo React Native app workspace/configuration for iOS and Android (EAS-ready, not Expo Go) and verify a development build starts on both platform targets or configured simulators.
- [x] 1.2 Add project documentation for local mobile setup, environment variables (server WebSocket URL), and build commands, and verify a new developer can follow the steps to launch the app.
- [x] 1.3 Configure app identifiers, display name, icons/splash placeholders, and baseline permission declarations for foreground location/network/audio as applicable, and verify the native config/build preflight passes.

## 2. Protocol and session core

- [x] 2.1 Port or share Manhunt client/server protocol types and message handling used by the current frontend, and verify unit/contract tests cover serialization/parsing for join, rejoin, state, event, and error messages.
- [x] 2.2 Implement WebSocket connection management with reconnect and session restore (join/rejoin) against the existing server, and verify integration tests or scripted runs reconnect a player to the same session after a temporary disconnect.
- [x] 2.3 Implement local session/profile persistence (player identity/session token and basic preferences) and verify app restart restores the expected rejoin/home behavior.

## 3. Core screens and gameplay parity

- [ ] 3.1 Implement entry, character setup, join-by-code, and lobby flows with parity to current web behavior, and verify manual or automated UI checks cover create/join, validation errors, player list updates, and host/player role-appropriate controls.
- [ ] 3.2 Implement role reveal, head start, paused, ended, and results/replay UI states driven by server state/events, and verify state-transition tests or scripted gameplay scenarios render the correct view for each phase.
- [ ] 3.3 Implement chaser/runner active-play interactions (including catch request/response UX and visible timers/warnings) for foreground play, and verify gameplay scenarios against the existing server confirm core actions and event feedback work.

## 4. Map, location, and foreground device behavior

- [ ] 4.1 Integrate a React Native map implementation for zone/jail, player/self markers, chaser/runner hints, and route replay with dark styling, and verify map acceptance checks cover fuzzy circles, exact markers, aging/fading behavior, and replay rendering.
- [ ] 4.2 Implement foreground location permission/readiness flow and location sending during active gameplay, and verify permission-granted, permission-denied, and weak-GPS states produce the required user guidance/behavior.
- [ ] 4.3 Implement keep-awake/screen-on gameplay behavior and v1 open-app guidance, and verify active gameplay enables keep-awake where supported and does not present background/locked tracking claims.
- [ ] 4.4 Implement mobile event feedback (visual plus audio/haptics where supported) and verify key events (join/start/reveal/catch/end) produce equivalent user-noticeable feedback on supported devices.

## 5. Deep links, compliance, and release readiness

- [ ] 5.1 Implement join-by-code deep/app link handling and verify a supported Manhunt join link opens the app to the join flow with the code available.
- [ ] 5.2 Prepare privacy disclosures, permission purpose strings, and store metadata/checklists for iOS App Store and Google Play foreground-location use, and verify submission preflight/review checklists are complete and consistent with v1 scope.
- [ ] 5.3 Run end-to-end foreground gameplay validation on iOS and Android (create, join, play, catch, reconnect, end) against a compatible server and verify results are documented with any known non-blocking issues.

## Workflow follow-up

- Review the change artifacts and implementation results against `specs/mobile-store-client/spec.md` before archive.
- Archive the change after the project's review requirements are satisfied.
- Verify the archived result if archive is performed.
