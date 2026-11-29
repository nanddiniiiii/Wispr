> **Historical document.** This is the original 48-hour plan, kept for reference. The product has since grown: real places from OpenStreetMap, any Bangalore location or GPS, road routes, oxygen / blood / medicines, Hindi & Kannada script, dark mode, Docker. See the [README](../README.md) and [HOW_IT_WORKS](HOW_IT_WORKS.md) for what is built now.

# Swarm Caller: 48-hour build plan

**Deadline:** 30 Nov, 11:59 pm. **Our target:** submitted by **30 Nov, 9:00 pm**, leaving a 3-hour buffer.
**Theme:** Healthcare access.
**One core flow, end to end:** a relative speaks one sentence → the app phones every nearby hospital at once → it speaks back a ranked answer → it calls the chosen hospital to hold the bed.

---

## 1. What "the best" means here

The submission is judged on four things. Every feature below must strengthen at least one of them.

| Deliverable | What makes it win |
|---|---|
| Code on GitHub | Starts with `npm install && npm run dev` and **no keys**. Clean README with screenshots. |
| YouTube demo, max 3 min | One unbroken flow that works live, in a noisy place, plus a real person answering as a hospital. |
| Pitch deck PDF | Real data on the problem, clear users, honest dependencies, a believable launch plan. |
| Live link (bonus) | A public HTTPS link that works on a phone in Chrome. |

**Non-negotiables**
1. Voice is the main way to use the app. Every step can be done by speaking; tapping is only a fallback.
2. Nothing is hard-coded. Every hospital reply is generated fresh, and every status comes from actually classifying that reply.
3. It runs with zero API keys. Keys only improve quality.
4. It never shows "Available" unless a reply clearly confirmed the requested bed.

---

## 2. The three wow moments

1. **The swarm.** One sentence, then 12 hospitals light up on a live Bangalore map at once. Lines pulse out from the user's location, each card types its call transcript live, chips change colour, and a counter climbs ("7 of 12 replied").
2. **Listen in.** Tap any card to hear that call aloud: the AI agent and the receptionist in two different voices, including "please hold", a transfer, and a crackly garbled line.
3. **A real human answers.** A teammate opens `/desk/<hospital>` on their phone. When the swarm starts, their phone rings on screen. The AI asks out loud; the teammate answers by voice, mixing languages. The AI understands, and that hospital's card updates live. This proves the AI isn't just talking to itself.

**Bonus credibility moment:** `npm run eval` runs 1,000 simulated calls and prints the classifier's accuracy against the hidden truth, including how many times it wrongly said "Available" (the target is 0). This number goes in the deck and the README.

---

## 3. Scope

### Must have (the core flow)
- Mic button, speech-to-text, extraction of bed type, area and condition.
- Spoken confirmation with a 3-second window to say "stop" or correct.
- Parallel simulated calls to the 12 nearest hospitals that have the requested bed type.
- Hospital replies that are varied, mixed-language, sometimes vague, sometimes garbled, with holds, transfers and questions back.
- Classification into AVAILABLE / MAYBE / FULL / NO ANSWER, plus contact name.
- Spoken ranked summary of the top 3.
- Voice commands: "call the first one", "directions", "search a bigger area", "stop".
- The "hold the bed" call, with fallback to the next option if the bed is gone.
- All 7 error-handling rules (section 7).
- Test Mode with a fixed random seed.

### Should have (the wow)
- Live map with pulsing call lines.
- Listen-in playback.
- Human desk mode.
- `npm run eval` accuracy report.
- Optional LLM and Sarvam AI adapters, used automatically when keys are present.

### Won't do in 48 hours
- Real phone calls. These go in the deck as the next step (Exotel or a voice-agent platform).
- User accounts, a database, or hospital admin features.

---

## 4. Architecture

```
Browser (React + Vite + TypeScript + Tailwind + Leaflet/OpenStreetMap)
  ├─ voice/     speech-to-text and text-to-speech adapters, barge-in detector
  ├─ flow/      conversation state machine for the user's side
  ├─ ui/        mic button, swarm map, hospital cards, summary, desk page
  └─ Socket.io client  ◄──── live call events ────┐
                                                  │
Node server (Express + Socket.io + TypeScript)    │
  ├─ nlu/       request extraction (rules + fuzzy match | LLM)
  ├─ calls/     orchestrator + one state machine per call ──┘
  ├─ sim/       receptionist: phrase generator | LLM | human desk
  ├─ classify/  reply classifier (rules | LLM)
  ├─ rank/      availability first, then distance
  ├─ data/      hospitals, areas, coordinates
  └─ eval/      1,000-call accuracy run
```

- **One repo, one command.** npm workspaces (`client`, `server`, `shared`); `npm run dev` starts both with `concurrently`.
- **One deploy.** In production, Express serves the built client and the Socket.io server from the same Render web service, which gives one HTTPS URL and no CORS problems. Mic access needs HTTPS, and Render provides it.
- **Keys stay on the server.** They live in an optional `.env`; `.env.example` lists them, all optional. The browser never sees a key.

### Keyless vs keyed

| Part | No keys (default) | With keys |
|---|---|---|
| Speech-to-text | Chrome Web Speech API (`en-IN`, `hi-IN`, `kn-IN`) | Sarvam AI speech-to-text, with automatic language detection |
| Text-to-speech | Browser `speechSynthesis` (Indian English and Hindi voices) | Sarvam AI text-to-speech, including Kannada |
| Request extraction | Rules + fuzzy matching | LLM returning JSON |
| Receptionist | Phrase generator | LLM role-play |
| Reply classifier | Keyword and rule classifier | LLM returning JSON, with rules as a safety check |

The **generator and classifier never share code or labels.** The classifier only sees the reply text, exactly as it would on a real call.

---

## 5. Data

- **20 fictional hospitals across 10 Bangalore areas:** Whitefield, Marathahalli, Bellandur, KR Puram, Indiranagar, Koramangala, HSR Layout, Jayanagar, Hebbal, Electronic City.
- Each hospital has a name, area, coordinates, phone label, a receptionist persona (patient / brisk / chatty / mostly speaks Kannada / mostly speaks Hindi), and capabilities (ICU, ICU with ventilator, NICU).
- **Search set:** the 12 nearest hospitals that offer the requested bed type. "Search a bigger area" means all 20. This guarantees a full swarm from any area.
- **Distance:** straight-line distance from area coordinates × 1.4 as a road estimate. ETA = road km ÷ 20 km/h city speed, minimum 5 minutes.
- **Area aliases** for fuzzy matching, e.g. "white field", "vaitfield", "marathalli", "electronics city", "e city", "hsr".

---

## 6. The voice flow (user side)

A state machine in `client/src/flow/`. Each state says exactly what the app speaks and what it listens for.

| # | State | App says / does | User can say |
|---|---|---|---|
| 1 | IDLE | Big mic button, hint: "Tell me what bed you need and where." | Anything |
| 2 | LISTENING | Live captions as the user speaks | "I need an ICU bed with a ventilator near Whitefield, my father had a heart attack." |
| 3 | EXTRACT | Pulls out bed type, area, condition | — |
| 4 | ASK_MISSING | Only if something is missing: "Which area are you in?" | "Koramangala" |
| 5 | CONFIRM | "Searching for an ICU bed with ventilator near Whitefield. Starting calls now." 3-second ring countdown | "Stop" / "Not Whitefield, Marathahalli" |
| 6 | SWARMING | Map and cards go live. On the first bed found: "Found one bed already, still checking others." | "Stop" cancels all calls |
| 7 | SUMMARY | Top 3, ranked: "Sunrise, Whitefield, 2 km, has a bed, ask for Dr. Shah…" | "Call the first one" / "Directions" / "Search a bigger area" / "Share" |
| 8 | HOLDING | Calls the chosen hospital: "A heart patient is on the way, arriving in about 9 minutes. Please keep the bed." | — |
| 9 | DONE / NEXT | "Sunrise is keeping the bed. Directions are open." If the bed is gone: "That bed was just taken. Lakeview may have one in an hour. Should I call them?" | "Yes" / "No" |

**Barge-in:** if the user starts talking while the app is speaking, the app stops speaking and listens. This uses a Web Audio energy detector on the mic. Record the demo with earphones so the app doesn't hear itself.

**Language:** a small language chip (EN / HI / KN) sets the speech recognition language; with a Sarvam key it switches automatically. The app replies in the language the user mostly used, from a translation table of about 30 app phrases.

---

## 7. When things go wrong

| Situation | Detection | What the app does |
|---|---|---|
| Noise / low confidence | Speech confidence below 0.6, or the area matches nothing well | "Sorry, it's noisy. Please say just the area name." Shows the top 3 area guesses as buttons. |
| Accent or variant spelling | Fuzzy match (Levenshtein + alias list) | "Vaitfield" → Whitefield. If nothing matches, show all areas as buttons. |
| Mixed languages | Mixed tokens in one sentence | Accepted as normal. Reply in the main language. |
| Misheard key detail | Always | Area and bed type are read back before calling. "No" or "wrong" plus a correction works at any time. |
| Garbled or unclear hospital reply | Classifier confidence low | Ask once more: "Is [bed type] free now, yes or no?" Still unclear → MAYBE with a note, never AVAILABLE. |
| Busy line / no answer | Call outcome | Retry once after 30 seconds (shortened to 8 seconds in Test Mode for the demo), then NO ANSWER. |
| Hold / transfer / question back | Classifier intent | Wait, continue, or answer from the request ("68-year-old heart patient"); otherwise "The family will share that on arrival." |
| Silence | 8 seconds with no speech | Repeat the question once, slowly, then show tap buttons. |
| Emergency words | "not breathing", "unconscious", "no pulse" | First: "Call 108 now for an ambulance," with a one-tap 108 button. The search continues in the background. |
| Mic blocked / not Chrome | Permission error / no Web Speech support | Explain why, and offer a text box running the same flow. |

**Honest limit:** with the Web Speech API, Chrome controls the microphone, so our own `noiseSuppression` setting only applies on the Sarvam path, where we record audio ourselves. The README says so.

---

## 8. Call simulation (hospital side)

Each call is its own state machine: `DIALING → RINGING → (BUSY | NO_ANSWER | TALKING) → [HOLD | TRANSFER | QUESTION_BACK] → FOLLOW_UP → DONE`, with one retry for busy or no answer.

**Generator (keyless):**
1. Draw the hidden outcome from the hospital's base occupancy plus randomness: available about 25%, maybe later about 15%, full about 45%, busy or no answer about 15%.
2. Build the reply from independent random pieces: greeting style × persona × language mix × the outcome phrase × extras (a different bed type offered, a contact name, a time window).
3. Add events: about 1 in 6 calls put on hold, about 1 in 10 transferred, about 1 in 8 asking a question back.
4. Garble about 1 in 8 replies: drop 30–50% of words and insert "…" or "[static]".
5. Delay each turn by 1–4 seconds so calls finish at different times.

**LLM receptionist (with a key):** a short system prompt per persona and the hidden outcome; the LLM writes free-form replies. The same classifier reads them.

**Human desk:** if `/desk/<hospital>` is open, that hospital's call goes to the human. The desk rings, the AI question is spoken aloud, the human answers by voice, and the transcript goes to the classifier. With no answer within 20 seconds, it's marked NO ANSWER.

**Test Mode:** a seeded random number generator (mulberry32) makes the same seed produce the same run, for demos and judges.

---

## 9. Screens

1. **Home:** large mic, one-line hint, language chip, Test Mode toggle, a small "How it works".
2. **Swarm:** map on top (user location pin, hospital pins, animated call lines), a grid of hospital cards below. Each card has name, area, distance, live transcript (typing effect), status chip and a "🎧 Listen" button.
3. **Summary:** top 3 big cards with Call / Directions (Google Maps link) / Share (WhatsApp link). The spoken summary plays automatically.
4. **Desk** (`/desk/:id`): looks like an incoming call. Ring animation, Answer button, the AI's question in captions, a mic for the receptionist's answer.

Look and feel: calm, clinical, high contrast. Status colours: green (available), amber (maybe), grey (full), red (no answer). Works at phone width. Live captions everywhere, so the demo can be followed with the sound off.

---

## 10. Timeline (IST)

| Block | When | Goal | Done when |
|---|---|---|---|
| **A. Foundation** | Fri 28 Nov, 7 pm – 12 am | Monorepo, shared types, hospital data, seeded randomness, generator, classifier, orchestrator, `npm run eval` | `npm run eval` prints accuracy; a test script runs a full swarm in the terminal |
| **B. Core UI + voice** | Sat 29 Nov, 8 am – 2 pm | Mic, speech-to-text, text-to-speech, flow states 1–7, live cards over Socket.io | The full flow works by voice in Chrome with no keys |
| **C. Wow layer** | Sat 29 Nov, 2 pm – 8 pm | Map with pulse lines, listen-in, hold-the-bed call (states 8–9), human desk mode | A phone acting as a desk answers a live swarm |
| **D. Hardening** | Sat 29 Nov, 8 pm – 12 am | All error-handling rules, barge-in, language chip, optional LLM and Sarvam adapters | Every row of the test checklist passes |
| **E. Ship** | Sun 30 Nov, 8 am – 12 pm | Deploy to Render, README with screenshots and GIF, phone testing. **Feature freeze at 12 pm.** | Live link works on two phones |
| **F. Demo + deck** | Sun 30 Nov, 12 pm – 6 pm | Record and edit the video, build the deck, export the PDF | Video uploaded (unlisted); deck PDF ready |
| **G. Submit** | Sun 30 Nov, 6 pm – 9 pm | Final checks and submission | Submitted, with a 3-hour buffer |

**Cut order if time runs short:** Sarvam adapter → LLM adapter → listen-in → map animation. **Never cut:** the core flow, error handling, or human desk mode.

---

## 11. Test checklist (run before recording)

- [ ] Fresh clone → `npm install && npm run dev` works with no `.env`.
- [ ] A full request in one sentence → swarm → summary → hold call.
- [ ] Request without an area → asks "Which area are you in?"
- [ ] "Vaitfield" and "e city" match the right areas.
- [ ] Correction during the 3-second countdown changes the area.
- [ ] "Stop" during the swarm cancels every call.
- [ ] A garbled reply is re-asked and never marked AVAILABLE.
- [ ] Hold, transfer and question back appear and are handled.
- [ ] Busy hospital is retried once, then shows NO ANSWER.
- [ ] 8 seconds of silence → question repeated, then buttons.
- [ ] "He's not breathing" → 108 prompt first, search continues.
- [ ] "Call the first one" → bed gone → next option offered.
- [ ] Desk mode on a second phone answers in mixed language.
- [ ] Test Mode gives the same run twice.
- [ ] Works at phone width in Chrome on Android.
- [ ] `npm run eval`: zero false "Available".

---

## 12. Demo video (3 minutes)

| Time | Scene |
|---|---|
| 0:00–0:20 | The problem: 2021 Bangalore headlines about families calling hospitals for ICU beds; "2.3 ICU beds per 100,000 people". |
| 0:20–1:20 | Recorded on a noisy street: one sentence → confirmation → the swarm on the map → the spoken summary. |
| 1:20–1:55 | A teammate's phone rings as "Sunrise Hospital"; they answer out loud, mixing languages; the card turns green. |
| 1:55–2:30 | Things going wrong: a misheard area fixed by voice, a garbled reply re-asked, "he's not breathing" → 108. |
| 2:30–2:45 | "Call the first one" → the bed is held, directions open. |
| 2:45–3:00 | Eval result (zero false "Available" in 1,000 calls), the pilot plan, the GitHub link. |

---

## 13. Pitch deck (8 slides)

1. **Problem:** families phone hospitals one by one in an emergency; India has no live ICU bed registry.
2. **Users:** relatives of critically ill patients, in noisy places, mixing languages.
3. **How it works:** one sentence → parallel calls → ranked answer → bed held.
4. **Why voice:** the information only exists on hospital phone lines, and the user is panicking and on the move.
5. **Demo screenshots** and the eval result.
6. **What it depends on:** speech recognition quality for Indian accents, hospitals answering AI calls, telephony costs, trust.
7. **Launch plan:** a 20-hospital Bangalore pilot → partnerships with 108 services, ambulance operators and insurers → real telephony.
8. **Impact targets:** a bed found in under 5 minutes, at least 95% accuracy, at least 70% of calls answered.

---

## 14. Submission checklist

- [ ] Repo is public; README covers setup, how it works, keyless vs keyed mode and screenshots.
- [ ] No secrets committed (`.env` is in `.gitignore`).
- [ ] YouTube video is public or unlisted and at most 3:00.
- [ ] Deck exported as PDF.
- [ ] Live link tested in an incognito window on a phone.
- [ ] Submitted by 9 pm, 30 Nov.

---

## 15. Risks

| Risk | Plan |
|---|---|
| Web Speech API only works properly in Chrome | Demo in Chrome; the README says so; the text box fallback covers others. |
| Kannada text-to-speech voices missing in the browser | Fall back to English or Hindi voices; Sarvam covers it when a key is present. |
| Render's free tier sleeps after inactivity | Open the live link a few minutes before judging; the README notes a cold start of about 30 seconds. |
| The app hears its own voice (echo) | Earphones in the demo; pause recognition while speaking unless barge-in triggers. |
| Running out of time | Strict feature freeze at 12 pm on 30 Nov; the cut order in section 10. |
