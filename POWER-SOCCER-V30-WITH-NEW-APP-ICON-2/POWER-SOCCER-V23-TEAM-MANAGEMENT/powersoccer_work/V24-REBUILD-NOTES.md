# POWER SOCCER V24 — gameplay and management rebuild

This update is based on the supplied V23 source project and preserves its existing React/Three.js game systems and save model.

## Included in this rebuild
- Expanded match pitch simulation dimensions from 64 x 40 to 84 x 56 units.
- Reworked the default broadcast camera to a higher, wider, smoother ball-following view.
- Added weighted coach attributes (overall, attack, defence, tactics, development).
- Added a coach overall calculation and coach-adjusted club strength calculation.
- Reworked the manager marketplace cards to show coach rating, attribute bars, boosts and a portrait slot.
- Updated league and quick-match team rating displays to include the manager's capabilities.

## Asset note
The supplied V23 archive contains only a small number of player face photographs. Existing portrait lookup is retained and supports additional locally licensed player images placed in `src/assets/images` using the `card_<playername>_face_*.jpg` naming convention. Coach cards include a portrait slot (`portraitUrl`), but the V23 archive did not contain a complete licensed coach-photo library. Add authorised image assets before representing every coach with a real photograph.

## Build
The existing GitHub Actions workflow can continue to run from the same project directory. The APK is still built through Capacitor and GitHub Actions.
