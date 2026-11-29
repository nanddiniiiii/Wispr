import type { RouteStep } from "@swarm/shared";
import type { Phrase } from "./phrases";

// Turn-by-turn instructions in English, Hindi and Kannada (native script + romanised for voices that need it).

type Five = [en: string, hi: string, kn: string, hiR: string, knR: string];
const P = ([en, hi, kn, hiR, knR]: Five): Phrase => ({ en, hi, kn, hiR, knR });

const TURN: Record<string, Five> = {
  left: ["Turn left", "बाएँ मुड़ें", "ಎಡಕ್ಕೆ ತಿರುಗಿ", "Baayen mudiye", "Edakke tirugi"],
  right: ["Turn right", "दाएँ मुड़ें", "ಬಲಕ್ಕೆ ತಿರುಗಿ", "Daayen mudiye", "Balakke tirugi"],
  "slight left": ["Keep slightly left", "हल्का बाएँ रहें", "ಸ್ವಲ್ಪ ಎಡಕ್ಕೆ ಇರಿ", "Halka baayen rahiye", "Swalpa edakke iri"],
  "slight right": ["Keep slightly right", "हल्का दाएँ रहें", "ಸ್ವಲ್ಪ ಬಲಕ್ಕೆ ಇರಿ", "Halka daayen rahiye", "Swalpa balakke iri"],
  "sharp left": ["Turn sharp left", "तेज़ी से बाएँ मुड़ें", "ತೀಕ್ಷ್ಣವಾಗಿ ಎಡಕ್ಕೆ ತಿರುಗಿ", "Tezi se baayen mudiye", "Teekshnavaagi edakke tirugi"],
  "sharp right": ["Turn sharp right", "तेज़ी से दाएँ मुड़ें", "ತೀಕ್ಷ್ಣವಾಗಿ ಬಲಕ್ಕೆ ತಿರುಗಿ", "Tezi se daayen mudiye", "Teekshnavaagi balakke tirugi"],
  straight: ["Go straight", "सीधे चलें", "ನೇರವಾಗಿ ಹೋಗಿ", "Seedhe chaliye", "Neravaagi hogi"],
  uturn: ["Make a U-turn", "यू-टर्न लें", "ಯು-ಟರ್ನ್ ತೆಗೆದುಕೊಳ್ಳಿ", "U-turn lijiye", "U-turn tegedukolli"],
};

function dist(m: number): Five {
  if (m < 1000) {
    const n = Math.max(50, Math.round(m / 50) * 50);
    return [`${n} metres`, `${n} मीटर`, `${n} ಮೀಟರ್`, `${n} metre`, `${n} metre`];
  }
  const k = (m / 1000).toFixed(1).replace(/\.0$/, "");
  return [`${k} kilometres`, `${k} किलोमीटर`, `${k} ಕಿಲೋಮೀಟರ್`, `${k} kilometre`, `${k} kilometre`];
}

/** One spoken instruction for a step. `dest` is the hospital's name. */
export function stepPhrase(step: RouteStep, dest: string): Phrase {
  const road = step.name.trim();
  const onto = (f: Five): Five =>
    road ? [`${f[0]} onto ${road}`, `${f[1]}, ${road} पर`, `${f[2]}, ${road} ಕಡೆಗೆ`, `${f[3]}, ${road} par`, `${f[4]}, ${road} kadege`] : f;
  const then = (f: Five): Five => {
    if (step.distance < 30) return f;
    const d = dist(step.distance);
    return [`${f[0]}, then go ${d[0]}.`, `${f[1]}, फिर ${d[1]} चलें।`, `${f[2]}, ನಂತರ ${d[2]} ಹೋಗಿ.`, `${f[3]}, phir ${d[3]} chaliye.`, `${f[4]}, nantara ${d[4]} hogi.`];
  };

  if (step.type === "arrive") {
    return P([`You have arrived at ${dest}.`, `आप ${dest} पहुँच गए हैं।`, `ನೀವು ${dest} ತಲುಪಿದ್ದೀರಿ.`, `Aap ${dest} pahunch gaye hain.`, `Neevu ${dest} talupiddiri.`]);
  }
  if (step.type === "depart") {
    const start: Five = road ? [`Start on ${road}`, `${road} से शुरू करें`, `${road} ಇಂದ ಶುರು ಮಾಡಿ`, `${road} se shuru kijiye`, `${road} inda shuru maadi`] : ["Start driving", "चलना शुरू करें", "ಹೊರಡಿ", "Chalna shuru kijiye", "Horadi"];
    return P(then(start));
  }
  if (step.type === "roundabout" || step.type === "rotary" || step.type === "roundabout turn") {
    const n = step.exit ?? 1;
    return P(then(onto([`At the roundabout, take exit ${n}`, `गोल चक्कर पर ${n} नंबर निकास लें`, `ವೃತ್ತದಲ್ಲಿ ${n}ನೇ ನಿರ್ಗಮನ ತೆಗೆದುಕೊಳ್ಳಿ`, `Gol chakkar par ${n} number exit lijiye`, `Vruttadalli ${n}ne exit tegedukolli`])));
  }
  const turn = TURN[step.modifier ?? "straight"] ?? TURN.straight;
  return P(then(onto(turn)));
}
