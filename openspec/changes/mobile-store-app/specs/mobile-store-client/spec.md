# Spec Delta

## Purpose

Provide a store-distributed iOS and Android Manhunt client that delivers the current game's core real-time, location-based gameplay during foreground play with screen-awake behavior.

## ADDED Requirements

### Requirement: Store-distributed mobile client
The system SHALL provide a Manhunt mobile client build that can be submitted to and distributed through the Apple App Store and Google Play as the same product capability for iOS and Android users.

#### Scenario: iOS distribution target
- **WHEN** a release build is prepared for iOS
- **THEN** the build is packaged as an iOS application suitable for App Store submission with Manhunt branding, app metadata, and required platform configuration

#### Scenario: Android distribution target
- **WHEN** a release build is prepared for Android
- **THEN** the build is packaged as an Android application suitable for Google Play submission with Manhunt branding, app metadata, and required platform configuration

### Requirement: Foreground play scope for v1
The system SHALL scope v1 mobile gameplay to active foreground use with the device screen kept awake. The system MUST NOT represent reliable locked-screen or background location tracking as a v1 capability.

#### Scenario: Active foreground session
- **WHEN** a player is actively using the app during gameplay and has granted required permissions
- **THEN** the client supports gameplay interactions and location updates needed for v1 foreground play

#### Scenario: Background tracking not promised
- **WHEN** the app presents v1 capability, permission, or onboarding information related to gameplay tracking
- **THEN** the information does not claim that location tracking continues reliably while the app is backgrounded or the device is locked

### Requirement: Core gameplay parity in foreground
The system SHALL provide foreground gameplay flows equivalent to the current web app's core experience: create or join a game by code, character setup, lobby, role reveal, head start, active chase play, catch confirmation flow, paused/ended states, and end-game results.

#### Scenario: Player joins an existing game
- **WHEN** a player enters a valid 4-letter join code or opens a supported join link
- **THEN** the client allows the player to join the game and participate in the same lobby/game flow defined by the game server

#### Scenario: Active role-based play
- **WHEN** a game is in an active phase and the player has an assigned role and status
- **THEN** the client presents the role-appropriate view and actions available in the current web gameplay experience for that state

### Requirement: Game server compatibility
The system SHALL use the existing Manhunt game server as the source of truth for game state and rules, communicating over a secure WebSocket connection using a compatible client/server message protocol.

#### Scenario: Real-time state updates
- **WHEN** the server sends game state or event messages during a session
- **THEN** the client updates the displayed game state and presents relevant event feedback without requiring the user to manually refresh

#### Scenario: Session reconnect
- **WHEN** a previously joined player reconnects after a temporary network interruption and the session can be restored by the server
- **THEN** the client attempts to restore the player to the same game session instead of forcing a new game flow

### Requirement: Location permission and foreground location use
The system SHALL request precise location permission with clear purpose text and, when granted, use device location during active foreground gameplay to support game participation.

#### Scenario: Location permission granted
- **WHEN** a player grants the location permission required for gameplay
- **THEN** the client can obtain and send location information needed for active foreground game participation

#### Scenario: Location permission denied
- **WHEN** a player denies or revokes required location permission
- **THEN** the client explains that location is required for gameplay and provides a path for the player to continue only after enabling permission

### Requirement: Screen-awake gameplay support
The system SHALL provide a user-initiated way to keep the device screen awake during active gameplay and SHALL communicate that v1 play expects the app to remain open.

#### Scenario: Player enables screen-awake mode
- **WHEN** a player starts or prepares for active gameplay and confirms the readiness action
- **THEN** the client enables screen-awake behavior for the gameplay session where the platform permits it

#### Scenario: App-open expectation is visible
- **WHEN** a player is in lobby or active gameplay guidance
- **THEN** the client communicates that reliable v1 tracking requires the app to remain open with the screen awake

### Requirement: Mobile feedback and join entry
The system SHALL provide mobile-appropriate player feedback for game events and support a native entry path for joining a game by code.

#### Scenario: Event feedback uses available device capabilities
- **WHEN** a gameplay event occurs that has user-visible or audible feedback in the current experience
- **THEN** the client presents equivalent feedback using supported mobile capabilities such as visual UI, audio, and haptics where available

#### Scenario: Join by deep link or app link
- **WHEN** a player opens a supported Manhunt join link on a device with the app installed
- **THEN** the client opens to a join flow with the game code available for confirmation or completion

### Requirement: Privacy and store compliance disclosures
The system SHALL provide accurate privacy and permission disclosures for data and device capabilities used by the mobile client, including precise location used for foreground gameplay.

#### Scenario: Location purpose disclosure
- **WHEN** the platform requests location permission or the store listing describes data use
- **THEN** the disclosed purpose states that location is used to support real-world Manhunt gameplay during active app use in v1
