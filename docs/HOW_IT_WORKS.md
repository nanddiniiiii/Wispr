# How Swarm Caller works (for judges)

One request, end to end. Each stage says **where it runs** and whether it is **real** or **simulated**.

| # | Stage | Where it runs | Real or simulated | Code |
|---|---|---|---|---|
| 1 | **Speech → text.** The user taps the mic and speaks English, Hindi, Kannada or a mix. | The user's browser (Chrome / Edge Web Speech API), or Sarvam AI when `SARVAM_API_KEY` is set | Real | [`client/src/voice/stt.ts`](../client/src/voice/stt.ts) |
| 2 | **Understanding.** Hindi/Kannada script is transliterated; rules extract the need (bed type, oxygen, blood group, medicine name), the place phrase or "near me", corrections, commands, emergencies and the reply language. Vague requests ("I need help") get a question, not a guess; "medicine" gets "which one?"; a baby needing ICU becomes NICU. | Our server | Real | [`server/src/nlu/`](../server/src/nlu) |
| 3 | **Locating.** A known area, any place name (Nominatim search, bounded to Bangalore) or the phone's GPS position. | Our server → OpenStreetMap Nominatim; the browser for GPS | Real | [`server/src/geo/osm.ts`](../server/src/geo/osm.ts) |
| 4 | **Finding providers.** Nearby hospitals, pharmacies and blood banks from OpenStreetMap, filtered to the service (no dental / eye / diagnostic centres for beds; pharmacies only for medicines and oxygen; blood banks for blood), then ranked by **road** time. Falls back to demo places if the free services are busy. | Our server → Nominatim + OSRM | Real | [`server/src/geo/places.ts`](../server/src/geo/places.ts) |
| 5 | **Calling.** 12 calls run in parallel. Each is its own state machine: dial, retry a busy line once, wait on hold, follow a transfer, answer questions back from the request, re-ask on a bad line, ask for a contact name, thank and hang up. The agent switches to Hindi or Kannada if the desk does. | Our server (Socket.io streams every line to the app live) | **The front desks are simulated** (random hidden outcome per call; lines from the phrase bank, or written by Gemini when `GEMINI_API_KEY` is set). In **desk mode** a real person answers by voice. | [`server/src/calls/`](../server/src/calls), [`server/src/sim/`](../server/src/sim), [`server/src/desk.ts`](../server/src/desk.ts) |
| 6 | **Reading replies.** The classifier sees only the words and the speech confidence (never the simulator's hidden truth) and returns available / maybe / full / similar / hold / transfer / question / unclear. A shaky "yes" is asked again and never shown as Available. | Our server (rules; plus a batched Gemini reader when a key is set, which the rules can veto) | Real | [`server/src/classify/`](../server/src/classify) |
| 7 | **Answering.** Ranked top 3 (available first, then by road time), spoken in the user's language; "call the first one" makes a second call to reserve it (simulated), then shows the OSRM road route and directions. | Server (ranking, route) + browser (speech, map) | Ranking and route real; the reservation is simulated and labelled "Demo reservation completed" | [`client/src/flow/controller.ts`](../client/src/flow/controller.ts) |
| 8 | **Speaking.** The app's replies in English, Hindi or Kannada; native voices when the device has them. | The user's device text-to-speech | Real | [`client/src/voice/tts.ts`](../client/src/voice/tts.ts) |

## Beyond one search

| Feature | How it works | Code |
|---|---|---|
| **Family live-share** | Every search has its own Socket.io room keyed by an unguessable id; `/live/<id>` joins it read-only and gets a snapshot, then live updates. | [`server/src/index.ts`](../server/src/index.ts), [`client/src/components/Watch.tsx`](../client/src/components/Watch.tsx) |
| **Government / Ayushman** | "sarkari", "government", "Ayushman", "free treatment" set a flag; only government, ESI and public hospitals (and blood banks) are called. | [`server/src/geo/places.ts`](../server/src/geo/places.ts) |
| **Watch mode** | When nothing is free, the app re-calls the "maybe later" places every minute (up to 5 rounds) in the background and speaks up when one frees. | [`client/src/flow/controller.ts`](../client/src/flow/controller.ts) |
| **Spoken directions** | OSRM route steps → instructions in English / Hindi / Kannada. Live mode follows GPS and announces each turn within 40 m; preview mode reads the route aloud. | [`client/src/lib/directions.ts`](../client/src/lib/directions.ts) |
| **Handover card** | Patient, need, contact and arrival time, in English plus the family's language, with a QR code of the same text. | [`client/src/components/Handover.tsx`](../client/src/components/Handover.tsx) |
| **Availability memory** | Answers are kept for 30 minutes and shared across searches; places that said "full" in the last 10 minutes aren't called again. Desks can post updates by voice. Every remembered answer shows its age and source. | [`server/src/memory.ts`](../server/src/memory.ts) |

## Why the calls are simulated

Phoning real hospitals with an automated caller, without their agreement, would be spam and could tie up an emergency line. A real deployment would use a telephony provider (Exotel / Twilio) with partner hospitals that opt in. Everything around the call is real, so swapping the simulated front desk for a phone line changes one component: the `Receptionist` interface in [`server/src/sim/receptionist.ts`](../server/src/sim/receptionist.ts), which desk mode already implements with a real human.

## Reliability choices

- **No API keys needed.** Every external service used is free and keyless; `docker compose up` is enough. Gemini and Sarvam are optional extras; any failure (no key, timeout, rate limit) falls back to the keyless path.
- **Polite use of free services.** Nominatim requests are queued at most one per second with a clear User-Agent, and all lookups are cached for 6 hours.
- **Never stuck.** Map services down → demo places; no mic → typing or the guided demo; a hold call that never returns → "couldn't confirm" after 45 s.
- **Safety first in wording.** Every result card says "Simulated result"; reservations say "Demo reservation completed"; the 108 ambulance prompt comes before anything else when someone isn't breathing.

## Privacy

- **Speech** is turned into text by the user's browser (Chrome / Edge send audio to their speech service).
- **The text** goes to our server to be understood. It is not stored or logged.
- **The place name** the user says (or their GPS position, only if they tap 📍 or say "near me") is sent to OpenStreetMap's Nominatim to find the location and nearby providers. Road routes come from the public OSRM server.
- **With optional keys only:** the request text and the simulated desk lines go to Google Gemini, and recorded speech / reply text goes to Sarvam AI. Without keys nothing leaves for an AI service.
- **Desk mode** is paired by a private code, so a desk only ever hears calls from its own caller's searches.

## Safety and robustness

- Every incoming message is validated; a malformed request is ignored, and one failing call is marked "call them directly" instead of crashing the search or the server.
- One active search per user and at most 6 searches a minute, to protect the free map services.
- Outside the area the map can cover, the app says it found nothing rather than offering far-away places.
- "Ambulance" → the app tells you to call 108 at once (it doesn't dispatch ambulances), then helps find a bed.

## Accuracy

See [EVALUATION.md](EVALUATION.md): method, results, the one failure, the limits, and how to reproduce.
