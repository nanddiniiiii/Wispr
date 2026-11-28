# Swarm Caller

**Say one sentence. Swarm Caller phones every nearby hospital at once and tells you where the ICU bed is.**

In a medical emergency in India, families find an ICU bed by phoning hospitals one at a time: busy lines, hold music, a stressed relative in a noisy corridor. India has an estimated 2.3 ICU beds per 100,000 people and no live national record of which ones are free, so the answer only exists on hospital phone lines.

Swarm Caller is voice-first on both sides:

1. **You speak.** "I need an ICU bed with a ventilator near Whitefield, my father had a heart attack." English, Hindi, Kannada, or a mix.
2. **It confirms out loud** and gives you 3 seconds to say "stop" or correct it ("not Whitefield, Marathahalli").
3. **It calls the 12 nearest hospitals at the same time.** An AI agent talks to each front desk, copes with holds, transfers, questions back, bad lines and Hindi/Kannada replies, and works out what each one meant.
4. **It speaks a ranked answer:** who has a bed, who to ask for, how far.
5. **You say "call the first one"** and it calls back to hold the bed. If the bed is gone, it offers the next one.

> Prototype: the 20 hospitals are fictional and their phone calls are simulated (or answered by a real person in **desk mode**). It runs with **no API keys**.

---

## Run it

Requires Node 20+ and **Chrome or Edge** (for the built-in speech recognition).

```bash
npm install
npm run dev
```

Open http://localhost:5173 and tap the mic. No `.env` is needed.

| Command | What it does |
|---|---|
| `npm run dev` | Server (port 3001) + web app (port 5173) with hot reload |
| `npm run eval` | 1,000+ simulated calls, scored against the hidden truth |
| `npm test -w server` | Classifier tests on phrasings the simulator never produces, plus request-understanding tests |
| `npm run demo:cli -- "ICU bed near Hebbal"` | Watch a full swarm in the terminal, no browser |
| `npm run build && npm start` | Production: one server serves the app and the API on port 3001 |

## The three things to try

1. **The swarm.** Say a request and watch 12 calls run in parallel on the map and in the live call cards.
2. **Listen in.** Tap "🎧 Listen" on any card to hear that call read aloud, the AI and the front desk in different voices.
3. **Be the hospital.** Open `/desk` on a second device (Settings → "Open a hospital desk"), pick a hospital, then start a search near it. Your phone rings; answer by voice ("Haan ji, ek ICU bed khaali hai") and watch the card turn green with your answer.

## How it handles things going wrong

| Situation | What the app does |
|---|---|
| Noisy / low confidence speech (< 0.6) | Never guesses: "Sorry, it's noisy. Please say just the area name", plus the top 3 area guesses as buttons |
| Accents and mishearings | Fuzzy matching against area names and spoken variants ("Vaitfield" → Whitefield, "e city" → Electronic City) |
| Mixed languages | Accepted in one sentence; the app replies in the language you mostly used |
| Misheard details | Area and bed type are always read back before calling; say "no" or "not X, Y" to correct |
| Garbled hospital reply | Asks once more ("Is an ICU bed free now, yes or no?"); if still unclear it shows **Maybe**, never **Available** |
| Busy line / no answer | Retries once, then **No answer** |
| Hold, transfer, question back | Waits, re-asks, or answers from your request ("The patient is 70 years old"), else "The family will share that on arrival" |
| Front desk speaks Hindi or Kannada | The calling agent switches language |
| Silence | Repeats the question slowly once, then shows tap buttons |
| "He's not breathing" | First tells you to call 108 (one-tap button), then keeps searching |
| No mic / unsupported browser | The same flow works by typing |

## Is the classifier any good?

`npm run eval` runs 1,008 simulated calls whose outcome is hidden from the app, then compares:

```
Final status correct:          1004/1008  (99.6%)
FALSE "Available" (dangerous): 0
Real bed shown as Full / No answer (wrong miss): 0
Hold-the-bed calls correct:    246/246
```

That number is optimistic, because the simulator's phrase bank and the classifier were written together. `npm test -w server` is the fairer check: **28 hand-written replies the simulator never produces**, including traps like "Available? No, sorry." and "We had one free bed but it just got taken." The rule it is built around: **a bed is only ever marked Available when a clear reply confirmed it.**

## Architecture

```
client/   React + Vite + Tailwind + Leaflet (OpenStreetMap)
  voice/    speech-to-text (Web Speech API), text-to-speech (speechSynthesis), barge-in detector
  flow/     conversation state machine: listen → understand → confirm → swarm → summary → hold
server/   Node + Express + Socket.io
  nlu/      request understanding: bed type, area (fuzzy), corrections, commands, emergencies, language
  calls/    one state machine per call (dial, retry, hold, transfer, questions, re-ask), parallel swarm, ranking
  sim/      simulated receptionists: random outcome + phrasing per call, mixed languages, garbled lines
  classify/ reply classifier (reads only the words and the speech confidence, never the hidden truth)
  desk.ts   human desk mode: a real person's spoken reply goes through the same classifier
shared/   types, hospitals and areas, distance maths
```

**Keyless by design.** Everything above runs without API keys. `.env.example` lists optional keys (an LLM for richer understanding and receptionist role-play, Sarvam AI for Indian-language speech) for future upgrades.

**Test Mode** (Settings) fixes the random seed, so the same search gives the same calls every time.

## Honest limits

- Hospital calls are simulated; real calls would need a telephony provider (Exotel, Twilio) and hospital consent.
- Chrome's speech recogniser controls its own microphone, so the app's noise-suppression settings apply only to the barge-in detector.
- Kannada text-to-speech voices are often missing in browsers, so Kannada replies are read in romanised form by an Indian English voice.
- Distances are straight-line × 1.4, not real road routes.
