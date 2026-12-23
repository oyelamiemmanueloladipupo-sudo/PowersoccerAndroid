# POWER SOCCER V30 — Integrated testing candidate

This is a consolidated testing package based on the supplied V23 project and the V24–V26 changes present in the supplied archive. It is **not certified as crash-free or publication-ready**.

## Preserved systems
- Existing React / Three.js match and menu project
- Existing career, quick match, leagues, team planning and management screens
- Existing player rig and celebration animation system
- V26 player-name-to-signature-celebration mapping
- Coach rating and coach-weighted club-strength calculations
- Existing local image assets and player portrait lookup
- Capacitor Android wrapper configuration
- GitHub Actions workflow for APK creation

## Android launch
The workflow applies `android:screenOrientation="landscape"` to the Capacitor MainActivity after Android project generation and before Gradle builds the APK.

## Photo status — do not misrepresent
The archive contains only two `card_*_face_*.jpg` files (Pedri and Neymar stylised card artwork) plus menu artwork. It does not contain a complete, verified, licensed real-photograph collection for players or coaches. The portrait lookup uses local assets where available and may return no portrait for other players. Add only images whose reuse rights and attribution have been checked.

## Celebration status
The current project maps several named players to stylised celebration animation profiles. These are game animations, not exact motion-capture recreations. Player-name matching is based on the names used in the game data, so alternate spellings and aliases may need additional mappings.

## Required verification before calling this stable
1. Run `npm install` and `npm run build` in GitHub Actions.
2. Run `npm run lint` and resolve all TypeScript errors.
3. Build the Android APK and install it on multiple Android devices.
4. Test startup, menus, match start/end, goals and celebrations, substitutions, saving/loading, audio, orientation and Android back navigation.
5. Test long sessions and low-memory devices; inspect logs for crashes and WebGL/context-loss errors.
6. Fix every reproducible critical or high-severity issue and repeat the tests.

A successful compilation alone does not prove that the game is crash-free or that every feature works in play.
