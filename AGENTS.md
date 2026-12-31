MacroSnap is an installable website (PWA) for iPhones, built with Vite and React. Its API runs on Cloudflare Pages Functions.

- `src/` is the site, `functions/api/` holds the API's two routes, and `server/` holds the code behind them.
- Run `bun run check` and `bun run test` before declaring any task done.
- Safari on iPhone comes first. Leave room for the safe areas, and don't rely on vibration, which it doesn't support.
- Animate only `transform` and `opacity`, so motion stays smooth while a photo uploads. Respect reduced motion.
- Never put a secret in `src/` or `public/`. Everything there is public.
- Photos exist only in the phone's IndexedDB. Changing its layout needs an upgrade step that keeps them.
