# Luther Insults

A one-page site that shows a random, genuine insult from Martin Luther and reads it aloud in a German accent.

- Insults live in `src/insults.json`. Every one is checked against a public-domain source; see `SOURCES.md`.
- All speaking happens in `src/speak.ts`. To use a recording instead of the browser voice, put an MP3 in `public/audio/` and add `"audio": "/audio/your-file.mp3"` to that insult (or `"audioGerman"` for the German original).

Run locally: `npm install`, then `npm run dev`.
