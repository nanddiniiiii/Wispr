---
version: 1
slug: "src-components-caller-tsx"
primary_target: "src/components/Caller.tsx"
related_targets: ["src/components/Desk.tsx"]
---

# Swarm Caller: main caller screen

Scope: the caller screen (`/`), which is the whole product for the relative; the desk page (`/desk`) inherits the same world. Visitor mode: Operate.

Audience and job: a stressed relative, one hand on a phone, in a corridor, auto or street, finds a free ICU bed nearby and gets it held. Judges test the same flow against the brief. Task states that must read at a glance: listening, confirming (3-second window), calling (live), answered per hospital, summary (top 3), holding, emergency (108).

Constraints: brief-fixed status words and colours (Calling, Available green, Maybe amber, Full grey, No answer red), a counter, Call and Directions on every option, captions for every spoken line, EN / हिं / ಕ, tap fallback for every voice step.

Chosen direction: the railway reservation chart (Impeccable's pick, chosen by the user).

## Direction contract

THESIS: The search is a reservation chart being prepared. Every hospital within 10 km is a row on one chart, and families already know how to read a chart: find your row, read your status. It refuses the category default of a grid of same-size white cards with a teal accent.

OWN-WORLD: White chart paper (#ffffff, surface #f4f4f2) printed in blue-black navy ink (#1f2b4d) with hairline navy rules; the railway's orange (#f7941d family) only for the one primary action (the mic) and the live "now printing" mark. Data columns (km, minutes, seconds, counts, row numbers) set in JetBrains Mono with tabular figures; everything a person reads in sentences set in Host Grotesk, with Noto Sans Devanagari and Noto Sans Kannada for हिं and ಕ. Status words are printed caps in the chart's mono, on tinted cells: green, amber, grey, red, exactly the brief's words. Night theme inverts to a navy chart with paper-white ink.

STORY: The relative speaks once and sees their request as the chart's header ("ICU + ventilator · from Whitefield · heart patient"). Rows appear for every hospital in range, nearest first. Each row's status cell prints in as its call resolves, with the line from the call that proves it. When the last call lands, the chart is "prepared": the top three rows are ranked 1, 2, 3, read aloud, and each has Call and Directions. "Call the first one" holds the bed and the row shows "Held for you".

FIRST VIEWPORT: Phone (390): a slim paper header with the wordmark and EN / हिं / ಕ; the app's spoken line as a large caption with the user's words beneath; the request header strip; a large orange mic centred below it with its state label; then the chart's column header and first rows begin above the fold once a search runs. Before a search, the chart area shows the eight hospitals as an unprinted chart (names, areas, no status) so the mechanism is visible before speaking. Desktop (1440): conversation column left (420px), chart centre, map right of the chart above 1280px, map below the chart under it. The primary action is the mic, always reachable (fixed bottom bar on phone).

FORM: Railway reservation chart, my ranked grounded list position 1 (Impeccable's pick card; the roll assigned position 4, city direction board, which the user declined). seed:67ce4d5b6ccb6f96. Signature move: the print-head sweep, each status cell printing left to right in mono caps as its call resolves, and the "Chart prepared 14:02" stamp that ranks the top three when the swarm ends. Raises kept from declined challengers: Datamatics: no mid-grey body ink, every non-state text is navy ink or a navy tint at 4.5:1 or better. Saville catalog: the row numbers 1, 2, 3 are the index the voice uses ("call the first one"), set large in the ranked rows. Monochrome product marketing: every status is paired with its proof, the decisive quote from that call. Labanotation: one direction of time, transcript lines in strict order with mm:ss stamps. Botanical folio: fixed row scale, every row the same height and columns, the transcript opens in an expansion instead of growing the row. Zoo guide map: one geometry, each map pin carries its row number and its row's state colour.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
