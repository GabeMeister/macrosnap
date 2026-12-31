# MacroSnap

Take a photo of your food. Four bars fill in: calories, carbs, protein and fat.

It's a website you can add to your iPhone's home screen. It opens on the camera. Swipe up, or tap the last photo, for a calendar of past meals.

Photos and meals stay on the phone. Each photo goes to the server once, to be counted, and the server doesn't keep it.

## Set it up

    bun install
    bun run setup        # makes the passcode that unlocks the site, and prints it

Then create an API key at https://platform.claude.com, add some credit, and put the key in `.dev.vars` after `ANTHROPIC_API_KEY=`.

    bun run dev          # http://localhost:8788

Phones only allow the camera over https, so to use it on a phone, put it online.

## Put it online

It runs on Cloudflare Pages. The first time:

    npx wrangler d1 create macrosnap                                      # put the id it prints in wrangler.jsonc
    npx wrangler pages project create macrosnap-app --production-branch master
    npx wrangler pages secret bulk .dev.vars --project-name macrosnap-app     # the passcode and the API key

Every time:

    bun run deploy

## Put it on your iPhone

Open the site in Safari, tap Share, then Add to Home Screen. Open it from there and type the passcode.

Install it before taking photos. The iPhone keeps the installed app's photos apart from Safari's. Deleting the app deletes its photos.

## Where the numbers come from

1. A nutrition label in the photo, if it's readable.
2. The USDA's records: real product labels for packaged food, and its food tables for everything else.
3. The AI's own estimate, when no record is close enough.

The AI judges the weight of each food from the photo, so treat the numbers as estimates.

A full bar is the FDA's Daily Value. Change that in `src/goals.ts`.

## Limits

- `MAX_SCANS_PER_DAY` (200, in `wrangler.jsonc`) caps the bill. It covers everyone together.
- Everyone shares one passcode. To sign everyone out, change `PASSCODE` in `.dev.vars` and upload the secrets again.
- Get a free USDA key and add `FDC_API_KEY` to `.dev.vars`. The shared demo key allows very few lookups.
