# Swarm Caller v2: work in progress (29 Nov 2026)

Local branch `swarm-caller-v2` in `C:\Users\risha\Wispr` (clone of github.com/nanddiniiiii/Wispr). Nothing committed or pushed yet.

## Decisions (made with the user)
- Only the brief's 8 fictional hospitals and 8 areas; never call or dial real hospitals. Oxygen/blood/medicine/ER and OpenStreetMap place search removed.
- Gemini plays the receptionists and returns JSON; Sarvam does speech-to-text and Hindi/Kannada/English voices. Keys go in `Wispr/.env` (git-ignored).
- UI look: "railway reservation chart" (Impeccable pick; Taste Skill palette navy #1f2b4d on white, orange #f7941d; Host Grotesk + JetBrains Mono). Contract: `client/.impeccable/surfaces/src-components-caller-tsx.md`. Product facts: `client/PRODUCT.md`.

## Status (29 Nov 2026, evening): built and verified, NOT committed or pushed
- Server: `npm test -w server` 84/84, `npm run eval` 996/1000 correct, 0 false Available, outcome mix 25.3/15.8/44.7/14.2. Both type checks and `npm run build` pass.
- UI rebuilt in the reservation-chart world; checked in a real browser (Playwright CLI) at 1440/1280/1024/390, night theme, Kannada/Hindi. Impeccable detector: 0 issues at 1440, 1280 and 390. designlang: 96/100, WCAG 100%.
- Flows tested in the browser: brief example request -> summary in the brief's words; "call the first one" -> held + directions; emergency -> 108 first, search continues; area not on the list -> 8 buttons; "not Whitefield, Marathahalli" correction; Hindi script request -> Hindi reply; guided demo.
- Taste Skill gate: FAIL (its rules are for marketing pages: one .wrap per section, a visual per section); reported, not forced.

## Still to do
- Keys: `.env` GEMINI_API_KEY / SARVAM_API_KEY were empty, so the Gemini receptionist, Gemini reading, Sarvam speech-to-text and voices are written but NOT yet tested against the live APIs. With keys: restart `npm run dev`, run `npm run eval -- --llm --n=40`, try the mic.
- Real-mic test of barge-in and the 3-second window (the test browser had no mic).
- PWA PNG icons (icon-192/512) still show the old teal design.
- Commit to a branch / PR to the teammate's repo when the user says so (Render deploys `main`; add the two keys in Render's dashboard).
