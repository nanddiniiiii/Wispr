# Swarm Caller

**Say one sentence. Swarm Caller phones every nearby hospital, pharmacy or blood bank at once and tells you who has what you need.**

**Demo video (3 min):** https://youtu.be/oXdKU8dvm48 · **Live app:** https://swarm-caller.onrender.com (open in Chrome; on Android tap ⋮ → *Install app*)

In a medical emergency in India, families find an ICU bed, blood or a scarce medicine by phoning places one at a time: busy lines, hold music, a stressed relative in a noisy corridor. India has an estimated 2.3 ICU beds per 100,000 people and no live record of what is free where, so the answer only exists on front-desk phone lines.

Swarm Caller is voice-first on both sides:

1. **You speak** in English, Hindi or Kannada, or a mix: "I need an ICU bed with a ventilator near Malleshwaram, my father had a heart attack", "O negative blood near BTM Layout", "EpiPen near me".
2. **It finds the place you named anywhere in Bangalore** (any area, street or landmark, or your GPS position), confirms out loud, and gives you 3 seconds to say "stop" or correct it.
3. **It calls the 12 nearest real hospitals, pharmacies or blood banks at the same time**, nearest by road. An AI agent talks to each front desk, copes with holds, transfers, questions back, bad lines and Hindi/Kannada replies, and works out what each one meant.
4. **It speaks a ranked answer:** who has it, who to ask for, how many minutes away by road.
5. **You say "call the first one"** and it calls back to reserve it, then shows the real road route. If it's gone, it offers the next one.

### What makes it different

- **📡 Family live-share.** One link and the family (in another city) watches the same 12 calls happen live, read-only.
- **🏛 Government / Ayushman filter.** Say "sarkari hospital" or "I have an Ayushman card" and it calls only government and ESI hospitals.
- **👀 Watch mode.** Nothing free yet? It keeps re-calling the "maybe later" places every minute and speaks up the moment one frees.
- **🧭 Spoken turn-by-turn directions** in English, Hindi or Kannada: live with GPS, or read aloud as a preview, with the current turn on the map.
- **🪪 Handover card** for the emergency desk: patient, need, who to ask for and arrival time, in English and the family's language, with a QR code.
- **🕘 Availability memory.** Answers are shared for 30 minutes, so the next family sees "heard 'available' 8 min ago" and places that just said "full" aren't called again. Desks can also post updates by voice ("two ICU beds free"). This is the start of the live bed registry India doesn't have.
- **🗣 Auto language.** Speak Hindi or Kannada and the screen, the voice and the recogniser all switch.

### What it can find

| Need | Who gets called | Example |
|---|---|---|
| ICU bed, ICU + ventilator, NICU | Hospitals | "ventilator bed near Hebbal" |
| Emergency room bed | Hospitals | "emergency bed near Jayanagar" |
| Oxygen cylinder | Pharmacies + hospitals | "oxygen cylinder near me" |
| Blood, by group | Blood banks + hospitals | "need AB negative blood in Koramangala" |
| Medicines | Pharmacies + hospitals | "EpiPen / antivenom / insulin / rabies vaccine near Yelahanka" |

📄 **For judges:** [How it works, stage by stage (real vs simulated)](docs/HOW_IT_WORKS.md) · [Evaluation report (method, results, failures, reproduce)](docs/EVALUATION.md) · [Pitch deck (PDF)](docs/Swarm-Caller-Deck.pdf)

### What is real and what is simulated

- **Real:** the places (hospitals, pharmacies and blood banks from **OpenStreetMap**, with real phone numbers where OSM has them), place search for any locality or landmark (**Nominatim**), and road distances, drive times and routes (**OSRM**). No API keys.
- **Simulated:** the phone calls themselves. Each call draws a random hidden outcome (available / later / full / something similar / busy / no answer) and random phrasing, with holds, transfers, questions back, Hindi/Kannada and garbled lines. Nothing is scripted: the app must understand every reply, and it's scored against the hidden truth (see below). Real calls would need a telephony provider and the places' consent.
- **Or a real person:** in **desk mode** a teammate's phone answers the nearest place's call by voice.

If the free map services are busy, the app falls back to built-in demo places so the demo never breaks, and the screen says so.

### Optional AI layers (off without keys)

Everything above works with **no API keys**. Two optional layers switch on when the server has a key:

| Key | What it adds | Safety |
|---|---|---|
| `GEMINI_API_KEY` | **Gemini plays the front desks**: one request per search writes every desk's lines for its hidden outcome, in English, Hinglish or Kannada-English, so no two searches sound alike. A **separate** request reads the replies back (batched), without ever seeing the outcome. It also helps understand requests the rules can't settle. | The rules keep a **veto**: Gemini's "available" is dropped if the line was garbled or contains any "no". Slow, failed or rate-limited Gemini falls back to the rules and phrase bank. |
| `SARVAM_API_KEY` | **Sarvam AI speech**: recognition tuned for Indian accents and mixed English / Hindi / Kannada (language auto-detected), and natural Indian voices for the app, the agent and the desk. | The browser's own speech is the fallback. |

Settings (top right) shows which layers are on. With Docker, put the keys in a `.env` file; on Render, add them under *Environment*.

---

## Try it in 60 seconds

- **No mic?** Tap **Watch the guided demo**: it speaks a request, runs a full search on real places and reserves the best one.
- **With a mic** (Chrome or Edge): tap the mic and speak. Pick **English / हिन्दी / ಕನ್ನಡ** on the start screen (or EN / हिं / ಕ at the top) to talk in Hindi or Kannada; the whole interface and the app's voice switch too.
- **📍 Use my location** searches around your phone's GPS position.
- **Be the hospital:** open **Settings** (top right), scan the QR code or open the `/desk/<code>` link on a second phone, then search. The nearest place's call rings that phone; answer out loud and watch the card update. The private code means a desk only rings for your own searches.
- **The chart:** every place called is a row with its distance, arrival time, status and the desk's own words. **Show the call** opens the transcript, **Listen** plays it, **Directions** draws the road route and speaks the turns, and **Phone them yourself** opens your dialer with the real number when it's known.
- **Call to keep it** reserves the best place (simulated) and shows a **handover card with a QR code** for the emergency desk.
- **Dark mode** is on the start screen and in Settings.

## Run it with Docker (recommended)

```bash
docker compose up --build
```

Open http://localhost:3001 in Chrome or Edge. No API keys, no `.env` (optional keys: see above).

## Run it locally without Docker

Requires Node 20+ and Chrome or Edge for speech recognition.

```bash
npm install
npm run dev
```

Open http://localhost:5173. No `.env` is needed.

| Command | What it does |
|---|---|
| `npm run dev` | Server (port 3001) + web app (port 5173) with hot reload |
| `npm run eval` | 1,000+ simulated calls across all 7 needs, scored against the hidden truth (offline) |
| `npm test` | Classifier tests on phrasings the simulator never produces, request understanding in English, Hindi and Kannada script, and the Gemini veto |
| `npm run demo:cli -- "O negative blood near BTM Layout"` | A full real-place search in the terminal |
| `npm run build && npm start` | Production: one server serves the app and the API on port 3001 |

**Deploy:** `render.yaml` deploys the whole app as one free Render web service (New → Blueprint → this repo).

## How it handles things going wrong

| Situation | What the app does |
|---|---|
| Noisy / low-confidence speech (< 0.6) | Never guesses: asks for just the area name and shows the top guesses as buttons |
| Accents and mishearings | Fuzzy matching for common areas ("Vaitfield" → Whitefield); everything else is looked up on the map |
| Place not found | Says so, suggests nearby areas, and offers 📍 Use my location |
| Hindi / Kannada script | Devanagari and Kannada script are transliterated, so "बीटीएम लेआउट" and "ಯಲಹಂಕ" are understood |
| Mixed languages | Accepted in one sentence; the app replies in the language you used, with a native voice when the device has one |
| Misheard details | What and where are read back before calling; "no", "not X, Y" or a new place corrects it |
| Garbled reply from a front desk | Asks once more ("Is it available now, yes or no?"); if still unclear it shows **Maybe**, never **Available** |
| Busy line / no answer | Retries once, then **No answer** |
| Hold, transfer, question back | Waits, re-asks, or answers from your request ("The patient is 70 years old") |
| Front desk speaks Hindi or Kannada | The calling agent switches language |
| Silence | Repeats the question slowly once, then shows tap buttons |
| "He's not breathing" | First tells you to call 108 (one-tap button), then keeps searching |
| Map services down | Falls back to built-in demo places and straight-line distances, and says so |
| No mic / unsupported browser | The same flow works by typing, or via the guided demo |

## Is the classifier any good?

`npm run eval` runs 1,008 simulated calls across ICU, ventilator, NICU, ER, oxygen, blood and medicines, with outcomes hidden from the app:

```
Final status correct:          1007/1008  (99.9%)
FALSE "Available" (dangerous): 0
Hold calls correct:            222/222
```

That number is optimistic, because the simulator's phrase bank and the classifier were written together. `npm test` is the fairer check: hand-written cases the simulator never produces (English, Hindi and Kannada script), including traps like "Available? No, sorry." and "We had one free bed but it just got taken." The rule it's built around: **nothing is marked Available unless a clear reply confirmed it.**

## Architecture

```
client/   React + Vite + Tailwind + Leaflet (OpenStreetMap tiles), installable PWA
  components/ the "reservation chart": a departure-board table of every call, map, desk, live-share
  voice/    speech-to-text (browser, or Sarvam), text-to-speech (device voices, or Sarvam), barge-in
  flow/     conversation state machine: listen → understand → locate → confirm → swarm → summary → reserve
  lib/      interface text (EN/HI/KN), spoken phrases, theme, install prompt
server/   Node + Express + Socket.io
  nlu/      need (bed type, oxygen, blood group, medicine), place phrase, "near me", corrections,
            commands, emergencies, language, Hindi/Kannada transliteration
  geo/      Nominatim place search + nearby hospitals/pharmacies/blood banks, OSRM road table + routes,
            caching and polite rate limiting, demo fallback
  calls/    one state machine per call (dial, retry, hold, transfer, questions, re-ask), parallel swarm, ranking
  sim/      simulated front desks: random outcome + phrasing per call, mixed languages, garbled lines
  classify/ reply classifier (reads only the words and the speech confidence, never the hidden truth);
            optional Gemini reader, batched, with the rules' veto
  llm/      Gemini client (model auto-pick, JSON output, cool-down on rate limits)
  speech/   Sarvam speech-to-text and text-to-speech (optional)
  desk.ts   human desk mode: a real person's spoken reply goes through the same classifier
shared/   types, needs in three languages, demo places, distance maths
docs/     the 48-hour build plan
```

## Honest limits

- The calls are simulated (see above); availability shown is not real, so the app tells users to call before going.
- OpenStreetMap coverage varies: some places lack phone numbers, and a few results may be clinics rather than full hospitals.
- The free Nominatim and OSRM servers are rate-limited; results are cached and requests spaced out, and the app falls back to demo places if they're unavailable.
- Without a Sarvam key, speech recognition uses the browser's built-in recogniser (Chrome / Edge, needs internet) and Hindi / Kannada voices depend on the device.
- The eval and tests run keyless (rules + phrase bank). The Gemini path is guarded by the rules' veto, but its accuracy isn't part of the eval numbers.
- The free Render tier sleeps when idle, so the first load can take ~30 seconds.

## Credits

Built by **Team NSR** for the hackathon. Interface design (the "reservation chart") by Rishabh.

## License

MIT · Map data © OpenStreetMap contributors (ODbL)
