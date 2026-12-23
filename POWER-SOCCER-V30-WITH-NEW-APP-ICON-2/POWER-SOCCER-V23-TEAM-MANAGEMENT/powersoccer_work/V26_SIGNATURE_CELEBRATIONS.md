# Power Soccer V26 — Signature Celebrations

V26 adds a central player-name-to-celebration profile map in `src/game/data.ts`. It overrides generic defaults for recognised players such as Cristiano Ronaldo, Lionel Messi, Kylian Mbappé, Jude Bellingham, Vinícius Júnior, Neymar, Cole Palmer, Erling Haaland, Mohamed Salah, Lamine Yamal, Paulo Dybala, Heung-min Son, Antoine Griezmann, Bukayo Saka and Victor Osimhen.

The existing 3D celebration animator in `src/game/playerRig.ts` and goal sequence in `src/components/MatchCanvas.tsx` remain in use. These are stylised gameplay-inspired animations, not exact motion-capture reproductions. Player names and celebrations may change over time; verify current player identity and permissions before commercial publication.

## Build
Use the existing GitHub Actions workflow. This package has not been built or performance-tested in this environment.
