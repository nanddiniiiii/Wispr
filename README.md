# Swarm Caller

**Say one sentence. Swarm Caller phones every hospital within 10 km at once and tells you, out loud, where the ICU bed is.**

A voice-first web prototype for a hackathon brief. In an emergency in India, families find an ICU bed by phoning hospitals one at a time: busy lines, hold music, a stressed relative in a noisy corridor. Swarm Caller makes all the calls in parallel and speaks back a ranked answer.

> **Prototype.** The 8 hospitals are fictional and every call is simulated: an LLM plays each receptionist. Nothing here dials a real hospital.

## The flow

1. **Tap the mic and speak**, in Indian English, Hindi or Kannada, mixed is fine: "I need an ICU bed with a ventilator near Whitefield, my father had a heart attack." Talk over the app and it stops to listen.
2. It pulls out the **bed type** (ICU, ICU with ventilator, NICU), the **area** and the **condition**. No area? "Which area are you in?"
3. It reads it back, "Searching for an ICU bed with ventilator near Whitefield. Starting calls now.", and gives you **3 seconds** to say "stop" or correct it ("not Whitefield, Marathahalli").
4. **Every hospital within 10 km is called in parallel.** Each call is a conversation: holds, transfers, questions back (patient age, insurance), garbled lines, receptionists who only speak Hindi or Kannada (the agent switches language).
5. Each call ends **Available / Maybe / Full / No answer**, with the contact name and the line that proved it. "Found one bed already, still checking others."
6. After all calls, or 3 minutes, it speaks the top 3: "Sunrise, Whitefield, 1 km, has a bed, ask for Dr. Shah. Lakeview, Marathahalli, 5.9 km, may have one in two hours."
7. Say **"call the first one"**, **"directions"** or **"search a bigger area"** (all 8 hospitals). Calling back asks them to keep the bed; if it's gone, it offers the next one.

## Run it

Needs Node 20+ and Chrome or Edge.

```bash
npm install
npm run dev
```

Open http://localhost:5173. Without keys it still runs end to end (offline receptionist generator, browser speech). For the full experience add keys to `.env` in the repo root (it is git-ignored):

```
GEMINI_API_KEY=...   # LLM receptionists + JSON understanding
SARVAM_API_KEY=...   # mixed-language speech-to-text, Hindi/Kannada/English voices
```

Restart `npm run dev` after editing `.env`. Settings (top right) shows which engines are active.

| Command | What it does |
|---|---|
| `npm run dev` | Server (3001) + web app (5173) with hot reload |
| `npm test -w server` | 84 hand-written checks: held-out reply phrasings, requests in English / Hindi / Kannada script, never-guess-below-0.6, LLM safety veto |
| `npm run eval` | 1,000 simulated calls offline, scored against each call's hidden truth |
| `npm run eval -- --llm --n=40` | The same with Gemini playing the receptionists and reading the replies (uses API quota) |
| `npm run demo:cli -- "ICU bed near Whitefield"` | One search in the terminal |
| `npm run build && npm start` | Production: one server on port 3001 |

No mic? Tap **Watch the guided demo**: it speaks the brief's example request and runs the whole flow in Test Mode.

## How the calls work

- **Hidden outcome first.** Before each call the server draws the outcome, exactly the brief's mix: available 25%, maybe later 15% (later with a time, a different bed type, or unsure), full 45%, busy or no answer 15%. Measured over 1,000 calls: 25.3 / 15.8 / 44.7 / 14.2.
- **The receptionist is an LLM.** One Gemini request per search writes every hospital's side of its call for its hidden outcome, language style (English, Hinglish, Kannada-English, Hindi only, Kannada only), mood and events (hold 1 in 6, transfer 1 in 10, question back 1 in 8). About 1 in 8 lines arrive garbled with words missing and low confidence.
- **The agent never sees the outcome.** A separate Gemini request reads every line back as JSON using only the words and the line's confidence. Keyword rules act as a safety veto: nothing becomes **Available** if the line was shaky or contains a "no". Unclear twice is **Maybe**, never Available.
- **Busy or no answer** is retried once after 30 seconds, then **No answer**.
- **Test Mode** fixes the seed (same outcomes every run) and replays the LLM's lines from a local cache, so a demo repeats exactly.
- Free-tier Gemini keys allow few requests, so a search costs about three. If Gemini is missing, slow or out of quota, the offline phrase generator and the rules take over, and the chart says so.

## Speech

- **Speech-to-text:** Sarvam AI (Saaras, language auto-detected) on audio recorded from the microphone with **noise suppression and echo cancellation on**; the browser's recogniser runs alongside for live captions and is the fallback. Sarvam has no word confidence, so its language probability is used as the confidence in the brief's rule.
- **Below 0.6 confidence it never guesses:** "Sorry, it is noisy. Please say just the area name," with the top 3 area guesses as buttons.
- **Accents:** fuzzy matching on the area list ("White field", "Vaitfield" → Whitefield); a place not on the list shows the 8 areas as buttons.
- **Text-to-speech:** Sarvam voices in Indian English, Hindi and Kannada; the device's voices as fallback. Replies come in the language the user mostly used.
- **Silence:** after 8 seconds it repeats once, slowly, then points at tap buttons.
- **Emergency:** "not breathing" / "unconscious" → "Call 108 now for an ambulance," a one-tap 108 button, and the search continues.
- **Human desk:** Settings → *Open a hospital desk* on a second phone; the nearest hospital's call rings it and a person answers by voice.

## Design

Railway reservation chart: every hospital is a row on one chart, each status prints in as its call resolves, and "Chart prepared" stamps the ranked answer. Built with the design tools from *7 web design skills for Claude Code*: Taste Skill (palette and fonts), Impeccable (direction, craft rules, detector), React Bits (status print), GSAP (the chart-prepared moment), transitions.dev (counters, panels, tabs, toggles), Playwright CLI (screenshot checks), designlang (accessibility and reference extraction). See `client/DESIGN.md` and `client/PRODUCT.md`.

## Architecture

```
client/  React + Vite + Tailwind + Leaflet
  voice/   shared mic (noise suppression + echo cancellation), Sarvam / browser speech-to-text, speech, barge-in
  flow/    conversation state machine: listen → understand → confirm (3 s) → swarm → summary → keep the bed
server/  Node + Express + Socket.io
  llm/      Gemini JSON calls (model picked automatically, cool-down on quota errors)
  nlu/      rules + Gemini request understanding, Hindi/Kannada transliteration, fuzzy areas
  sim/      hidden outcomes, LLM receptionist script, offline phrase generator (fallback)
  classify/ Gemini batch reading + rules safety veto
  calls/    one state machine per call, parallel swarm, ranking, 3-minute limit
  speech/   Sarvam speech-to-text and text-to-speech
shared/  types, the 8 hospitals and 8 areas, distances from map coordinates
```

## Honest limits

- Calls are simulated and hospitals fictional; nothing shown is real availability.
- Gemini writes each hospital's lines at the start of the call for its hidden outcome (one request for all hospitals, to fit free-tier quotas), rather than one request per turn.
- Sarvam gives no word-level confidence; its language probability stands in for the 0.6 rule. Without Sarvam, Chrome's own confidence is used (Chrome on Android sometimes reports none).
- Barge-in works best with earphones; on loud speakers the app measures its own echo first, but it can still miss or mis-trigger.
- The free Render tier sleeps when idle; the first load can take ~30 seconds.

MIT · Map data © OpenStreetMap contributors (ODbL)
