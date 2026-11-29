# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Stressed relatives of critically ill patients in Bangalore. They are standing in noisy hospital corridors, in autos or on the street, usually holding a phone in one hand. They speak Indian English, Hindi or Kannada, often mixing two in one sentence, with regional accents. Their one job: find a free ICU bed (ICU, ICU with ventilator, or NICU) near them, right now, and get it held until they arrive.

Second audience: hackathon judges, who open the live link on a laptop or phone and test the flow against the written problem statement.

## Product Purpose

Swarm Caller is a voice-first web prototype. The relative says one sentence ("I need an ICU bed with a ventilator near Whitefield, my father had a heart attack"). The app reads the request back, then phones every hospital within 10 km at the same time, and speaks back a ranked answer: who has a bed, how far, who to ask for. "Call the first one" calls that hospital back to keep the bed. Success means a family hears a usable answer in under three minutes without typing.

## Positioning

The mechanism is the swarm: many calls in parallel instead of one relative dialling hospitals one by one, with every status coming from an actual (simulated) conversation, never a database lookup. The answer only exists on front-desk phone lines; Swarm Caller goes and gets it.

## Operating Context

- One-handed phone use, bad network, background noise, often while moving. Laptop use by judges.
- The app talks back; captions must carry every spoken line so it works with sound off.
- The calls are simulated: each one is a text conversation between the calling agent and an LLM (Gemini) playing a receptionist, with a random hidden outcome (25% available, 15% later, 45% full, 15% busy or no answer). The app must never show "Available" unless a clear reply confirmed it.
- Emergency words (not breathing, unconscious) put "Call 108 now" first, with a one-tap 108 button, while the search continues.

## Capabilities and Constraints

- Bed types: ICU, ICU with ventilator, NICU. No oxygen, blood or medicine search.
- Hospitals are fictional, eight of them, one per area: Sunrise (Whitefield), Lakeview (Marathahalli), Green Cross (Indiranagar), Unity (Koramangala), CarePoint (HSR Layout), Metro Heart (Jayanagar), Northside (Hebbal), TechCity (Electronic City). These eight areas are the area list. Distances come from map coordinates. Real hospitals are never called or dialled.
- Statuses and colours are fixed by the brief: Calling, Available (green), Maybe (amber), Full (grey), No answer (red), plus a counter.
- Voice commands: stop, a correction ("not Whitefield, Marathahalli"), "call the first one", "directions", "search a bigger area" (all 8 hospitals).
- Speech: Sarvam AI speech-to-text (mixed language), Hindi and Kannada voices; browser speech as a fallback. Test Mode fixes the random seed.
- Stack: React 18 + Vite + Tailwind v4 + Leaflet client; Node + Express + Socket.io server; one Render web service.

## Brand Commitments

- Name: Swarm Caller (repository name Wispr).
- Every spoken line in the brief is quoted exactly ("Which area are you in?", "Found one bed already, still checking others.", "Call 108 now for an ambulance").
- Three interface languages: English, Hindi, Kannada.

## Evidence on Hand

- The written problem statement (the brief) and docs/PLAN.md.
- No real hospital data, no testimonials, no usage figures. Nothing may claim real availability.

## Product Principles

1. Never guess in an emergency: low-confidence speech asks again, unclear replies stay Maybe, never Available.
2. Voice first, taps always possible: every voice step has a large tap fallback.
3. One glance tells the state: how many called, how many answered, where the bed is.
4. Honest about simulation: it is a demo, and the screen says so without getting in the way.

## Accessibility & Inclusion

Large tap targets (one-handed, moving), high contrast for daylight and corridor lighting, captions for every spoken line, Devanagari and Kannada script rendered properly, reduced-motion respected.
