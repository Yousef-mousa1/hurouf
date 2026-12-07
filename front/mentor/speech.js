const arabic = /\p{Script=Arabic}/u;
const latin = /\p{Script=Latin}/u;

export function textLanguage(text, fallback) {
  const letters = [...text].filter(c => /\p{L}/u.test(c));
  const ar = letters.filter(c => arabic.test(c)).length;
  const en = letters.filter(c => latin.test(c)).length;
  return ar === en ? fallback : ar > en ? 'ar' : 'en';
}

export function speechParts(text, fallback) {
  const parts = [];
  let prefix = '';
  for (const c of text) {
    const lang = /\p{L}/u.test(c) && (arabic.test(c) ? 'ar' : latin.test(c) ? 'en' : null);
    const last = parts.at(-1);
    if (lang && last?.lang !== lang) {
      parts.push({lang, text: prefix + c});
      prefix = '';
    } else if (last) last.text += c;
    else prefix += c;
  }
  return parts.length ? parts : [{lang: fallback, text}];
}
