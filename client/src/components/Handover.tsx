import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { X } from "lucide-react";
import { needText, type Lang, type NeedKind, type RankedOption } from "@swarm/shared";
import { conditionText } from "../lib/i18n";

// The handover card (teammate's feature), printed like a reservation ticket in the chart world.

const H = {
  title: { en: "Handover card", hi: "हैंडओवर कार्ड", kn: "ಹಸ್ತಾಂತರ ಕಾರ್ಡ್" },
  show: { en: "Show this at the emergency desk", hi: "यह इमरजेंसी डेस्क पर दिखाएँ", kn: "ಇದನ್ನು ಎಮರ್ಜೆನ್ಸಿ ಡೆಸ್ಕ್‌ನಲ್ಲಿ ತೋರಿಸಿ" },
  patient: { en: "Patient", hi: "मरीज़", kn: "ರೋಗಿ" },
  needs: { en: "Needs", hi: "ज़रूरत", kn: "ಅಗತ್ಯ" },
  askFor: { en: "Ask for", hi: "इनसे मिलें", kn: "ಇವರನ್ನು ಕೇಳಿ" },
  arriving: { en: "Arriving", hi: "पहुँचेंगे", kn: "ಬರುವ ಸಮಯ" },
  years: { en: "years", hi: "साल", kn: "ವರ್ಷ" },
  newborn: { en: "newborn", hi: "नवजात", kn: "ನವಜಾತ" },
  sim: {
    en: "Prototype: this reservation came from a simulated call. The place is real but was not phoned, so call before you go.",
    hi: "प्रोटोटाइप: यह रिज़र्वेशन सिम्युलेटेड कॉल से है। जगह असली है पर उसे फ़ोन नहीं किया गया, जाने से पहले फ़ोन करें।",
    kn: "ಪ್ರೊಟೊಟೈಪ್: ಈ ಕಾಯ್ದಿರಿಸುವಿಕೆ ಸಿಮ್ಯುಲೇಟೆಡ್ ಕರೆಯಿಂದ. ಸ್ಥಳ ನಿಜವಾದದ್ದು, ಆದರೆ ಅವರಿಗೆ ಕರೆ ಹೋಗಿಲ್ಲ; ಹೋಗುವ ಮೊದಲು ಕರೆ ಮಾಡಿ.",
  },
  close: { en: "Close", hi: "बंद करें", kn: "ಮುಚ್ಚಿ" },
  qr: { en: "QR code with the same details", hi: "यही जानकारी QR कोड में", kn: "ಇದೇ ವಿವರಗಳ QR ಕೋಡ್" },
};

export interface HandoverInfo {
  option: RankedOption;
  need: NeedKind;
  /** Blood group or medicine name. */
  needDetail?: string;
  condition?: string;
  patientAge?: number;
  /** When the reservation was made (ms). */
  at: number;
  ref: string;
}

/**
 * A big, calm card the family shows at reception instead of explaining while panicking:
 * who the patient is, what they need, who to ask for, when they arrive. In the family's language
 * plus English, with a QR code carrying the same text for the hospital's staff.
 */
export function Handover({ info, lang, onClose }: { info: HandoverInfo; lang: Lang; onClose: () => void }) {
  const [qr, setQr] = useState<string>();
  const o = info.option;
  const arrive = new Date(info.at + o.etaMin * 60_000).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });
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
    `Arriving: ~${arrive} (${o.etaMin} min)`,
    "Prototype: reservation from a simulated call.",
  ]
    .filter(Boolean)
    .join("\n");

  useEffect(() => {
    QRCode.toDataURL(qrText, { margin: 1, width: 240, errorCorrectionLevel: "M", color: { dark: "#1f2b4d", light: "#ffffff" } }).then(setQr, () => setQr(undefined));
  }, [qrText]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[2100] flex items-center justify-center bg-[#1f2b4d]/60 p-3" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={H.title[lang]}
        className="t-panel-slide max-h-full w-full max-w-lg overflow-y-auto rounded-2xl border border-[#1f2b4d] bg-white text-[#1f2b4d] shadow-[0_24px_48px_-20px_rgba(31,43,77,0.6)]"
        data-open="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#d9dce5] px-5 pb-3 pt-4">
          <div>
            <p className="num text-xs font-bold uppercase tracking-[0.06em]">
              {H.title[lang]} · {info.ref}
            </p>
            <p className="text-sm text-[#3f4a6b]">{H.show[lang]}</p>
          </div>
          <button onClick={onClose} aria-label={H.close[lang]} className="btn btn-line !h-10 !min-h-10 !w-10 !px-0">
            <X aria-hidden className="h-4 w-4" />
          </button>
        </div>
        <div className="px-5 pb-5 pt-4">
          <h2 className="text-2xl font-semibold leading-tight">{o.place.name}</h2>
          <p className="text-sm text-[#3f4a6b]">{o.place.area}</p>
          {langs.map((l) => (
            <dl key={l} className={`mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 ${l !== langs[0] ? "border-t border-dashed border-[#b9bfcf] pt-3 text-sm text-[#3f4a6b]" : "text-lg"}`}>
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
              <dd className="num">
                ~{arrive} ({o.etaMin} min)
              </dd>
            </dl>
          ))}
          <div className="mt-5 flex items-center gap-4">
            {qr && <img src={qr} alt={H.qr[lang]} className="h-36 w-36 shrink-0 rounded-lg border border-[#d9dce5]" />}
            <p className="text-sm leading-snug text-[#3f4a6b]">{H.sim[lang]}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
