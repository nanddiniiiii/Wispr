/**
 * Chrome's Hindi and Kannada speech recognition returns Devanagari / Kannada script.
 * The rules work on Latin text (English and romanised "Hinglish"/"Kanglish"), so we:
 *   1. swap known words (area names, medical words) for their English form, then
 *   2. transliterate everything else to simple Latin ("हाँ" -> "haan", "ಇಲ್ಲ" -> "illa").
 */

// Longest first so "इलेक्ट्रॉनिक सिटी" wins over "सिटी".
const WORDS: [string, string][] = [
  // Areas: Hindi
  ["व्हाइटफील्ड", "Whitefield"], ["वाइटफील्ड", "Whitefield"], ["व्हाइट फील्ड", "Whitefield"],
  ["मराठाहल्ली", "Marathahalli"], ["मराठहल्ली", "Marathahalli"], ["मारथहल्ली", "Marathahalli"], ["मारतहल्ली", "Marathahalli"],
  ["बेलंदूर", "Bellandur"], ["बेलंडूर", "Bellandur"], ["बेल्लंदूर", "Bellandur"],
  ["केआर पुरम", "KR Puram"], ["के आर पुरम", "KR Puram"], ["केआरपुरम", "KR Puram"],
  ["इंदिरानगर", "Indiranagar"], ["इंदिरा नगर", "Indiranagar"],
  ["कोरमंगला", "Koramangala"], ["कोरामंगला", "Koramangala"], ["कोरमंगल", "Koramangala"],
  ["एचएसआर लेआउट", "HSR Layout"], ["एचएसआर", "HSR Layout"], ["एच एस आर", "HSR Layout"],
  ["जयनगर", "Jayanagar"], ["जय नगर", "Jayanagar"],
  ["हेब्बल", "Hebbal"], ["हेबल", "Hebbal"], ["हेब्बाल", "Hebbal"],
  ["इलेक्ट्रॉनिक सिटी", "Electronic City"], ["इलेक्ट्रॉनिक्स सिटी", "Electronic City"], ["इलेक्ट्रानिक सिटी", "Electronic City"], ["ई सिटी", "Electronic City"],
  // Areas: Kannada
  ["ವೈಟ್ಫೀಲ್ಡ್", "Whitefield"], ["ವೈಟ್ ಫೀಲ್ಡ್", "Whitefield"],
  ["ಮಾರತಹಳ್ಳಿ", "Marathahalli"], ["ಮಾರತ್ತಹಳ್ಳಿ", "Marathahalli"],
  ["ಬೆಳ್ಳಂದೂರು", "Bellandur"], ["ಬೆಳ್ಳಂದೂರ್", "Bellandur"], ["ಬೆಳಂದೂರು", "Bellandur"],
  ["ಕೆ ಆರ್ ಪುರಂ", "KR Puram"], ["ಕೆಆರ್ ಪುರಂ", "KR Puram"], ["ಕೆ.ಆರ್. ಪುರಂ", "KR Puram"], ["ಕೃಷ್ಣರಾಜಪುರಂ", "KR Puram"],
  ["ಇಂದಿರಾನಗರ", "Indiranagar"], ["ಇಂದಿರಾ ನಗರ", "Indiranagar"],
  ["ಕೋರಮಂಗಲ", "Koramangala"], ["ಕೋರಮಂಗಲಾ", "Koramangala"],
  ["ಎಚ್ಎಸ್ಆರ್ ಲೇಔಟ್", "HSR Layout"], ["ಎಚ್ಎಸ್ಆರ್", "HSR Layout"], ["ಎಚ್ ಎಸ್ ಆರ್", "HSR Layout"],
  ["ಜಯನಗರ", "Jayanagar"],
  ["ಹೆಬ್ಬಾಳ", "Hebbal"], ["ಹೆಬ್ಬಾಳ್", "Hebbal"],
  ["ಎಲೆಕ್ಟ್ರಾನಿಕ್ ಸಿಟಿ", "Electronic City"], ["ಎಲೆಕ್ಟ್ರಾನಿಕ್ಸ್ ಸಿಟಿ", "Electronic City"],
  // More Bangalore localities people often name (others go through transliteration + map search)
  ["मल्लेश्वरम", "Malleshwaram"], ["मल्लेश्वरम्", "Malleshwaram"], ["ಮಲ್ಲೇಶ್ವರಂ", "Malleshwaram"], ["ಮಲ್ಲೇಶ್ವರ", "Malleshwaram"],
  ["बीटीएम लेआउट", "BTM Layout"], ["बीटीएम", "BTM Layout"], ["ಬಿಟಿಎಂ ಲೇಔಟ್", "BTM Layout"], ["ಬಿಟಿಎಂ", "BTM Layout"],
  ["येलहंका", "Yelahanka"], ["यलहंका", "Yelahanka"], ["ಯಲಹಂಕ", "Yelahanka"],
  ["बसवनगुडी", "Basavanagudi"], ["ಬಸವನಗುಡಿ", "Basavanagudi"], ["राजाजीनगर", "Rajajinagar"], ["ರಾಜಾಜಿನಗರ", "Rajajinagar"],
  ["बनशंकरी", "Banashankari"], ["ಬನಶಂಕರಿ", "Banashankari"], ["जेपी नगर", "JP Nagar"], ["ಜೆಪಿ ನಗರ", "JP Nagar"],
  ["शिवाजीनगर", "Shivajinagar"], ["ಶಿವಾಜಿನಗರ", "Shivajinagar"], ["सदाशिवनगर", "Sadashivanagar"], ["ಸದಾಶಿವನಗರ", "Sadashivanagar"],
  ["विजयनगर", "Vijayanagar"], ["ವಿಜಯನಗರ", "Vijayanagar"], ["येशवंतपुर", "Yeshwanthpur"], ["ಯಶವಂತಪುರ", "Yeshwanthpur"],
  ["सरजापुर", "Sarjapur"], ["ಸರ್ಜಾಪುರ", "Sarjapur"], ["मैजेस्टिक", "Majestic"], ["ಮೆಜೆಸ್ಟಿಕ್", "Majestic"],
  // Medical and common English loanwords
  ["एनआईसीयू", "NICU"], ["एन आई सी यू", "NICU"], ["आईसीयू", "ICU"], ["आई सी यू", "ICU"],
  ["ಎನ್ಐಸಿಯು", "NICU"], ["ಐಸಿಯು", "ICU"], ["ಐ ಸಿ ಯು", "ICU"],
  ["वेंटिलेटर", "ventilator"], ["वेन्टिलेटर", "ventilator"], ["ವೆಂಟಿಲೇಟರ್", "ventilator"], ["ವೆಂಟಿಲೆಟರ್", "ventilator"],
  ["बेड", "bed"], ["ಬೆಡ್", "bed"],
  ["हार्ट अटैक", "heart attack"], ["हार्ट", "heart"], ["ಹಾರ್ಟ್ ಅಟ್ಯಾಕ್", "heart attack"], ["ಹೃದಯಾಘಾತ", "heart attack"], ["दिल का दौरा", "heart attack"],
  ["स्ट्रोक", "stroke"], ["ಸ್ಟ್ರೋಕ್", "stroke"], ["एक्सीडेंट", "accident"], ["ಆಕ್ಸಿಡೆಂಟ್", "accident"], ["डेंगू", "dengue"], ["ಡೆಂಗ್ಯೂ", "dengue"],
  ["फुल", "full"], ["ಫುಲ್", "full"], ["फ्री", "free"], ["ಫ್ರೀ", "free"], ["अवेलेबल", "available"], ["ಅವೈಲಬಲ್", "available"], ["उपलब्ध", "available"], ["ಲಭ್ಯ", "available"],
  ["होल्ड", "hold"], ["ಹೋಲ್ಡ್", "hold"], ["मिनट", "minute"], ["ಮಿನಿಟ್", "minute"], ["इमरजेंसी", "emergency"], ["ಎಮರ್ಜೆನ್ಸಿ", "emergency"],
  ["डॉक्टर", "Doctor"], ["डाक्टर", "Doctor"], ["ಡಾಕ್ಟರ್", "Doctor"], ["सिस्टर", "Sister"], ["ಸಿಸ್ಟರ್", "Sister"],
  ["कॉल", "call"], ["ಕಾಲ್", "call"], ["व्हाट्सएप", "whatsapp"], ["ವಾಟ್ಸಾಪ್", "whatsapp"], ["शेयर", "share"], ["ಶೇರ್", "share"],
  ["इंश्योरेंस", "insurance"], ["ಇನ್ಶೂರೆನ್ಸ್", "insurance"], ["ट्रांसफर", "transfer"], ["ಟ್ರಾನ್ಸ್ಫರ್", "transfer"],
  ["ऑक्सीजन", "oxygen"], ["आक्सीजन", "oxygen"], ["ಆಕ್ಸಿಜನ್", "oxygen"], ["सिलेंडर", "cylinder"], ["सिलिंडर", "cylinder"], ["ಸಿಲಿಂಡರ್", "cylinder"],
  ["खून", "blood"], ["रक्त", "blood"], ["ಬ್ಲಡ್", "blood"], ["ರಕ್ತ", "blood"], ["ब्लड", "blood"], ["प्लेटलेट्स", "platelets"],
  ["पॉजिटिव", "positive"], ["पॉज़िटिव", "positive"], ["नेगेटिव", "negative"], ["ಪಾಸಿಟಿವ್", "positive"], ["ನೆಗೆಟಿವ್", "negative"],
  ["दवाई", "medicine"], ["दवा", "medicine"], ["ಔಷಧಿ", "medicine"], ["ಔಷಧ", "medicine"], ["इंजेक्शन", "injection"], ["ಇಂಜೆಕ್ಷನ್", "injection"],
  ["एपिपेन", "epipen"], ["एड्रेनालाईन", "adrenaline"], ["ಅಡ್ರಿನಾಲಿನ್", "adrenaline"], ["एंटीवेनम", "antivenom"], ["ಆಂಟಿವೆನಮ್", "antivenom"], ["इंसुलिन", "insulin"], ["ಇನ್ಸುಲಿನ್", "insulin"],
  ["सांप", "snake"], ["साँप", "snake"], ["ಹಾವು", "snake"], ["अस्पताल", "hospital"], ["ಆಸ್ಪತ್ರೆ", "hospital"],
  ["सरकारी", "sarkari"], ["ಸರ್ಕಾರಿ", "sarkari"], ["आयुष्मान", "ayushman"], ["ಆಯುಷ್ಮಾನ್", "ayushman"], ["मुफ़्त", "muft"], ["मुफ्त", "muft"], ["ಉಚಿತ", "free"],
  ["साल", "saal"], ["ಘಂಟೆ", "ghante"], ["ಗಂಟೆ", "ghante"], ["घंटे", "ghante"], ["घंटा", "ghanta"],
].sort((a, b) => b[0].length - a[0].length) as [string, string][];

const DEV_V: Record<string, string> = { "अ": "a", "आ": "aa", "इ": "i", "ई": "ii", "उ": "u", "ऊ": "uu", "ऋ": "ri", "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au", "ऑ": "o", "ऍ": "e" };
const DEV_M: Record<string, string> = { "ा": "aa", "ि": "i", "ी": "ii", "ु": "u", "ू": "uu", "ृ": "ri", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ॉ": "o", "ॅ": "e" };
const DEV_C: Record<string, string> = {
  "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "n", "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ञ": "n",
  "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n", "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
  "प": "p", "फ": "f", "ब": "b", "भ": "bh", "म": "m", "य": "y", "र": "r", "ल": "l", "व": "v", "श": "sh", "ष": "sh", "स": "s", "ह": "h", "ळ": "l",
};
const DEV_NUKTA: Record<string, string> = { "क": "q", "ख": "kh", "ग": "g", "ज": "z", "ड": "r", "ढ": "rh", "फ": "f" };

const KN_V: Record<string, string> = { "ಅ": "a", "ಆ": "aa", "ಇ": "i", "ಈ": "ii", "ಉ": "u", "ಊ": "uu", "ಋ": "ri", "ಎ": "e", "ಏ": "ee", "ಐ": "ai", "ಒ": "o", "ಓ": "oo", "ಔ": "au" };
const KN_M: Record<string, string> = { "ಾ": "aa", "ಿ": "i", "ೀ": "ii", "ು": "u", "ೂ": "uu", "ೃ": "ri", "ೆ": "e", "ೇ": "ee", "ೈ": "ai", "ೊ": "o", "ೋ": "oo", "ೌ": "au" };
const KN_C: Record<string, string> = {
  "ಕ": "k", "ಖ": "kh", "ಗ": "g", "ಘ": "gh", "ಙ": "n", "ಚ": "ch", "ಛ": "chh", "ಜ": "j", "ಝ": "jh", "ಞ": "n",
  "ಟ": "t", "ಠ": "th", "ಡ": "d", "ಢ": "dh", "ಣ": "n", "ತ": "t", "ಥ": "th", "ದ": "d", "ಧ": "dh", "ನ": "n",
  "ಪ": "p", "ಫ": "ph", "ಬ": "b", "ಭ": "bh", "ಮ": "m", "ಯ": "y", "ರ": "r", "ಲ": "l", "ವ": "v", "ಶ": "sh", "ಷ": "sh", "ಸ": "s", "ಹ": "h", "ಳ": "l",
};

function translitWord(w: string): string {
  let out = "";
  const isDev = /[ऀ-ॿ]/.test(w);
  const V = isDev ? DEV_V : KN_V;
  const M = isDev ? DEV_M : KN_M;
  const C = isDev ? DEV_C : KN_C;
  const chars = [...w];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const next = chars[i + 1];
    if (C[ch]) {
      let cons = C[ch];
      let j = i + 1;
      if (next === "़") {
        cons = DEV_NUKTA[ch] ?? cons;
        j++;
      }
      const after = chars[j];
      if (after === "्" || after === "್") {
        out += cons;
        i = j;
      } else if (after && M[after]) {
        out += cons + M[after];
        i = j;
      } else {
        out += cons + "a"; // inherent vowel
        i = j - 1;
      }
    } else if (V[ch]) out += V[ch];
    else if (ch === "ं" || ch === "ँ" || ch === "ಂ") out += "n";
    else if (ch === "ः" || ch === "ಃ") out += "h";
    else if (ch === "़" || ch === "्" || ch === "್") continue;
    else out += ch;
  }
  // Hindi drops the final inherent vowel ("बेड" -> "bed"); Kannada keeps it ("ಜಯನಗರ" -> "jayanagara").
  if (isDev && out.length > 2 && out.endsWith("a") && !out.endsWith("aa")) out = out.slice(0, -1);
  return out
    .replace(/aa\b/g, "a") // "pahalaa" -> "pahala", "raastaa" -> "raasta"
    .replace(/ii/g, "i")
    .replace(/uu/g, "u")
    .replace(/ee/g, "e")
    .replace(/oo/g, "o");
}

const NATIVE = /[ऀ-ॿಀ-೿]/;

/** Latin-only text for the rules. Leaves Latin text untouched. */
export function toLatin(text: string): string {
  if (!NATIVE.test(text)) return text;
  let t = text.replace(/[‌‍]/g, "").replace(/।/g, ".");
  for (const [native, latin] of WORDS) t = t.split(native).join(` ${latin} `);
  t = t.replace(/[ऀ-ॿಀ-೿]+/g, (w) => translitWord(w));
  // "Doctor rao" -> "Doctor Rao" so contact names are recognised
  t = t.replace(/\b(Doctor|Sister|Dr\.?)\s+([a-z])/g, (_m, title: string, c: string) => `${title} ${c.toUpperCase()}`);
  return t.replace(/\s+/g, " ").trim();
}

export const hasNativeScript = (text: string) => NATIVE.test(text);
