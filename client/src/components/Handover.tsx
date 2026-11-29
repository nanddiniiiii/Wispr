import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { needText, type Lang, type RankedOption } from "@swarm/shared";
import { conditionText } from "../lib/i18n";

const H = {
  title: { en: "Handover card", hi: "हैंडओवर कार्ड", kn: "ಹಸ್ತಾಂತರ ಕಾರ್ಡ್" },
  show: { en: "Show this at the emergency desk", hi: "यह इमरजेंसी डेस्क पर दिखाएँ", kn: "ಇದನ್ನು ಎಮರ್ಜೆನ್ಸಿ ಡೆಸ್ಕ್‌ನಲ್ಲಿ ತೋರಿಸಿ" },
  patient: { en: "Patient", hi: "मरीज़", kn: "ರೋಗಿ" },
  needs: { en: "Needs", hi: "ज़रूरत", kn: "ಅಗತ್ಯ" },
  askFor: { en: "Ask for", hi: "इनसे मिलें", kn: "ಇವರನ್ನು ಕೇಳಿ" },
  arriving: { en: "Arriving", hi: "पहुँचेंगे", kn: "ಬರುವ ಸಮಯ" },
  ref: { en: "Reference", hi: "संदर्भ", kn: "ಉಲ್ಲೇಖ" },
  years: { en: "years", hi: "साल", kn: "ವರ್ಷ" },
  newborn: { en: "newborn", hi: "नवजात", kn: "ನವಜಾತ" },
  sim: {
    en: "Prototype: this reservation came from a simulated call. Phone the hospital to confirm.",
    hi: "प्रोटोटाइप: यह रिज़र्वेशन सिम्युलेटेड कॉल से है। पुष्टि के लिए अस्पताल को फ़ोन करें।",
    kn: "ಪ್ರೊಟೊಟೈಪ್: ಈ ಕಾಯ್ದಿರಿಸುವಿಕೆ ಸಿಮ್ಯುಲೇಟೆಡ್ ಕರೆಯಿಂದ. ಖಚಿತಪಡಿಸಲು ಆಸ್ಪತ್ರೆಗೆ ಕರೆ ಮಾಡಿ.",
  },
  close: { en: "Close", hi: "बंद करें", kn: "ಮುಚ್ಚಿ" },
};

export interface HandoverInfo {
  option: RankedOption;
  need: Parameters<typeof needText>[0];
  needDetail?: string;
  condition?: string;
  patientAge?: number;
  /** When the reservation was made (ms). */
  at: number;
  ref: string;
}

/**
 * A big, calm card the family shows at reception instead of explaining while panicking:
 * who the patient is, what they need, who to ask for, when they arrive. In English plus the
 * family's language, with a QR code carrying the same text for the hospital's staff.
 */
export function Handover({ info, lang, onClose }: { info: HandoverInfo; lang: Lang; onClose: () => void }) {
  const [qr, setQr] = useState<string>();
  const o = info.option;
  const arrive = new Date(info.at + o.etaMin * 60_000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const age = (l: Lang) => (info.patientAge === 0 ? H.newborn[l] : info.patientAge ? `${info.patientAge} ${H.years[l]}` : "");
  const patient = (l: Lang) => [info.condition ? conditionText(info.condition, l) : "", age(l)].filter(Boolean).join(", ") || "-";
  const needOf = (l: Lang) => needText(info.need, l, info.needDetail);
  const langs: Lang[] = lang === "en" ? ["en"] : [lang, "en"];
  const qrText = [
    `SWARM CALLER HANDOVER ${info.ref}`,
    `Hospital: ${o.place.name}, ${o.place.area}`,
    `Patient: ${patient("en")}`,
    `Needs: ${needOf("en")}`,
    o.contact ? `Ask for: ${o.contact}` : "",
    `Arriving: ~${arrive} (${o.etaMin} min by road)`,
    "Prototype: reservation from a simulated call.",
  ]
    .filter(Boolean)
    .join("\n");

  useEffect(() => {
    QRCode.toDataURL(qrText, { margin: 1, width: 220, errorCorrectionLevel: "M" }).then(setQr, () => setQr(undefined));
  }, [qrText]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[2100] flex items-center justify-center bg-black/60 p-3" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={H.title[lang]} className="fade-in max-h-full w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 text-[#0f1b2d] shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[#0b6e6e]">🪪 {H.title[lang]} · {info.ref}</p>
            <p className="text-sm text-[#4a5568]">{H.show[lang]}</p>
          </div>
          <button onClick={onClose} className="rounded-lg border border-[#e3e8ef] px-3 py-1 text-sm font-semibold">
            {H.close[lang]}
          </button>
        </div>
        <h2 className="mt-3 text-2xl font-bold leading-tight">{o.place.name}</h2>
        <p className="text-sm text-[#4a5568]">{o.place.area}</p>
        {langs.map((l) => (
          <dl key={l} className={`mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 ${l !== langs[0] ? "border-t border-[#e3e8ef] pt-3 text-sm text-[#4a5568]" : "text-lg"}`}>
            <dt className="font-semibold">{H.patient[l]}</dt>
            <dd>{patient(l)}</dd>
            <dt className="font-semibold">{H.needs[l]}</dt>
            <dd className="font-bold">{needOf(l)}</dd>
            {o.contact && (
              <>
                <dt className="font-semibold">{H.askFor[l]}</dt>
                <dd>{o.contact}</dd>
              </>
            )}
            <dt className="font-semibold">{H.arriving[l]}</dt>
            <dd>
              ~{arrive} ({o.etaMin} min)
            </dd>
          </dl>
        ))}
        <div className="mt-4 flex items-center gap-4">
          {qr && <img src={qr} alt="QR code with the same details" className="h-36 w-36 rounded-lg border border-[#e3e8ef]" />}
          <p className="text-xs text-[#4a5568]">{H.sim[lang]}</p>
        </div>
      </div>
    </div>
  );
}
