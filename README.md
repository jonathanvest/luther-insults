# Luther Insults

A one-page site that shows a random, genuine insult from Martin Luther and reads it aloud in a German accent.

- Insults live in `src/insults.json`. Every one is checked against a public-domain source; see `SOURCES.md`.
- Every insult has a recording in `public/audio/` (made on a Mac with the German voice "Grandpa" reading the English, so it sounds the same on every device). `src/speak.ts` plays the recording and only falls back to the browser voice if an insult has none.

Run locally: `npm install`, then `npm run dev`.
