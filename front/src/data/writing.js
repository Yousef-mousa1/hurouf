/**
 * Writing studio data.
 *
 * Arabic letters change shape depending on where they sit in a word. This file keeps the
 * four forms in one place, plus simplified pen paths for the "stroke order" animation and
 * the confusable-letter groups used by the "similar letters" tab.
 *
 * The student never sees code: every string here is spoken or rendered as a glyph.
 */

import { LETTER_NAMES, getDotInfo } from './letters'

export const WRITING_LETTERS = [
  'ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص',
  'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي',
]

export const FORM_KEYS = [
  { id: 'isolated', label: 'منفصل', hint: 'الحرف وحده', labelEn: 'Alone', hintEn: 'The letter by itself' },
  { id: 'initial', label: 'في البداية', hint: 'أول الكلمة', labelEn: 'Start', hintEn: 'Start of a word' },
  { id: 'medial', label: 'في الوسط', hint: 'بين حرفين', labelEn: 'Middle', hintEn: 'Between two letters' },
  { id: 'final', label: 'في النهاية', hint: 'آخر الكلمة', labelEn: 'End', hintEn: 'End of a word' },
]

/** Letters that never connect to the letter after them (ا د ذ ر ز و). */
export const NON_CONNECTING = new Set(['ا', 'د', 'ذ', 'ر', 'ز', 'و'])

/**
 * Isolated / initial / medial / final shapes. The connecting tail is drawn with the
 * Arabic tatweel so a child sees exactly how the letter joins the next one.
 */
export const LETTER_FORMS = {
  ا: { isolated: 'ا', initial: 'ا', medial: 'ـا', final: 'ـا' },
  ب: { isolated: 'ب', initial: 'بـ', medial: 'ـبـ', final: 'ـب' },
  ت: { isolated: 'ت', initial: 'تـ', medial: 'ـتـ', final: 'ـت' },
  ث: { isolated: 'ث', initial: 'ثـ', medial: 'ـثـ', final: 'ـث' },
  ج: { isolated: 'ج', initial: 'جـ', medial: 'ـجـ', final: 'ـج' },
  ح: { isolated: 'ح', initial: 'حـ', medial: 'ـحـ', final: 'ـح' },
  خ: { isolated: 'خ', initial: 'خـ', medial: 'ـخـ', final: 'ـخ' },
  د: { isolated: 'د', initial: 'د', medial: 'ـد', final: 'ـد' },
  ذ: { isolated: 'ذ', initial: 'ذ', medial: 'ـذ', final: 'ـذ' },
  ر: { isolated: 'ر', initial: 'ر', medial: 'ـر', final: 'ـر' },
  ز: { isolated: 'ز', initial: 'ز', medial: 'ـز', final: 'ـز' },
  س: { isolated: 'س', initial: 'سـ', medial: 'ـسـ', final: 'ـس' },
  ش: { isolated: 'ش', initial: 'شـ', medial: 'ـشـ', final: 'ـش' },
  ص: { isolated: 'ص', initial: 'صـ', medial: 'ـصـ', final: 'ـص' },
  ض: { isolated: 'ض', initial: 'ضـ', medial: 'ـضـ', final: 'ـض' },
  ط: { isolated: 'ط', initial: 'طـ', medial: 'ـطـ', final: 'ـط' },
  ظ: { isolated: 'ظ', initial: 'ظـ', medial: 'ـظـ', final: 'ـظ' },
  ع: { isolated: 'ع', initial: 'عـ', medial: 'ـعـ', final: 'ـع' },
  غ: { isolated: 'غ', initial: 'غـ', medial: 'ـغـ', final: 'ـغ' },
  ف: { isolated: 'ف', initial: 'فـ', medial: 'ـفـ', final: 'ـف' },
  ق: { isolated: 'ق', initial: 'قـ', medial: 'ـقـ', final: 'ـق' },
  ك: { isolated: 'ك', initial: 'كـ', medial: 'ـكـ', final: 'ـك' },
  ل: { isolated: 'ل', initial: 'لـ', medial: 'ـلـ', final: 'ـل' },
  م: { isolated: 'م', initial: 'مـ', medial: 'ـمـ', final: 'ـم' },
  ن: { isolated: 'ن', initial: 'نـ', medial: 'ـنـ', final: 'ـن' },
  ه: { isolated: 'ه', initial: 'هـ', medial: 'ـهـ', final: 'ـه' },
  و: { isolated: 'و', initial: 'و', medial: 'ـو', final: 'ـو' },
  ي: { isolated: 'ي', initial: 'يـ', medial: 'ـيـ', final: 'ـي' },
}

export function getLetterForms(letter) {
  return LETTER_FORMS[letter] || {
    isolated: letter,
    initial: letter,
    medial: `ـ${letter}`,
    final: `ـ${letter}`,
  }
}

export function getLetterName(letter) {
  return LETTER_NAMES[letter] || letter
}

/** True when the letter keeps its isolated shape at the start of a word. */
export function isNonConnecting(letter) {
  return NON_CONNECTING.has(letter)
}

// Arabic is written right to left, so every body starts on the right.
const B_BODY = 'M 174 116 C 160 168 60 168 46 116'
const N_BODY = 'M 174 116 C 168 174 56 174 46 118'
const HOOK_BODY = 'M 170 54 C 170 124 138 172 74 160'
const DAL_BODY = 'M 60 82 C 132 82 168 112 126 152'
const RAA_BODY = 'M 66 86 C 140 86 166 116 126 150'
const SEEN_BODY = 'M 186 96 C 186 124 168 124 164 100 C 160 124 144 124 142 100 C 138 124 122 124 120 104 C 116 168 36 172 34 112'
const SAAD_BODY = 'M 120 118 C 146 82 196 88 188 116 C 180 132 142 130 120 118 C 116 172 36 172 34 116'
const TAA_LOOP = 'M 70 140 C 100 96 190 100 176 134 C 168 150 110 146 70 140'
const AIN_BODY = 'M 150 70 C 120 50 84 72 104 100 C 74 108 66 150 98 172 C 120 186 156 178 168 168'
const FAA_BODY = 'M 160 118 C 136 112 140 80 162 80 C 184 80 184 112 168 120 C 140 134 70 136 40 118'
const QAAF_BODY = 'M 150 104 C 126 98 130 66 152 66 C 174 66 174 98 160 108 C 166 170 70 186 56 120'

/**
 * Simplified handwriting paths (viewBox 0 0 220 220). Each letter is a list of pen moves:
 * draw the body first, then lift the pen and place the dots — the real Arabic stroke order.
 * Every letter of WRITING_LETTERS has an entry; anything else falls back to an animated
 * outline of the glyph.
 */
export const LETTER_STROKES = {
  ا: [
    { type: 'path', d: 'M 112 28 C 110 80 108 132 106 188' },
  ],
  ب: [
    { type: 'path', d: B_BODY },
    { type: 'dot', cx: 110, cy: 190 },
  ],
  ت: [
    { type: 'path', d: B_BODY },
    { type: 'dot', cx: 95, cy: 78 },
    { type: 'dot', cx: 125, cy: 78 },
  ],
  ث: [
    { type: 'path', d: B_BODY },
    { type: 'dot', cx: 86, cy: 76 },
    { type: 'dot', cx: 110, cy: 66 },
    { type: 'dot', cx: 134, cy: 76 },
  ],
  ن: [
    { type: 'path', d: N_BODY },
    { type: 'dot', cx: 110, cy: 80 },
  ],
  ي: [
    { type: 'path', d: B_BODY },
    { type: 'dot', cx: 96, cy: 190 },
    { type: 'dot', cx: 124, cy: 190 },
  ],
  ج: [
    { type: 'path', d: HOOK_BODY },
    { type: 'dot', cx: 104, cy: 190 },
  ],
  ح: [
    { type: 'path', d: HOOK_BODY },
  ],
  خ: [
    { type: 'path', d: HOOK_BODY },
    { type: 'dot', cx: 104, cy: 50 },
  ],
  د: [
    { type: 'path', d: DAL_BODY },
  ],
  ذ: [
    { type: 'path', d: DAL_BODY },
    { type: 'dot', cx: 100, cy: 52 },
  ],
  ر: [
    { type: 'path', d: RAA_BODY },
  ],
  ز: [
    { type: 'path', d: RAA_BODY },
    { type: 'dot', cx: 100, cy: 50 },
  ],
  س: [{ type: 'path', d: SEEN_BODY }],
  ش: [
    { type: 'path', d: SEEN_BODY },
    { type: 'dot', cx: 140, cy: 66 },
    { type: 'dot', cx: 153, cy: 50 },
    { type: 'dot', cx: 166, cy: 66 },
  ],
  ص: [{ type: 'path', d: SAAD_BODY }],
  ض: [
    { type: 'path', d: SAAD_BODY },
    { type: 'dot', cx: 156, cy: 62 },
  ],
  // ط and ظ: the loop first, then the upright stroke from the top.
  ط: [
    { type: 'path', d: TAA_LOOP },
    { type: 'path', d: 'M 98 40 C 97 80 96 110 95 140' },
  ],
  ظ: [
    { type: 'path', d: TAA_LOOP },
    { type: 'path', d: 'M 98 40 C 97 80 96 110 95 140' },
    { type: 'dot', cx: 140, cy: 80 },
  ],
  ع: [{ type: 'path', d: AIN_BODY }],
  غ: [
    { type: 'path', d: AIN_BODY },
    { type: 'dot', cx: 124, cy: 36 },
  ],
  ف: [
    { type: 'path', d: FAA_BODY },
    { type: 'dot', cx: 162, cy: 50 },
  ],
  ق: [
    { type: 'path', d: QAAF_BODY },
    { type: 'dot', cx: 140, cy: 38 },
    { type: 'dot', cx: 166, cy: 38 },
  ],
  ك: [
    { type: 'path', d: 'M 168 40 C 168 80 168 120 168 150 C 168 168 150 170 60 170 C 46 170 44 158 50 146' },
    { type: 'path', d: 'M 104 102 C 118 92 128 100 116 108 C 128 114 120 126 106 124' },
  ],
  ل: [{ type: 'path', d: 'M 150 34 C 150 70 150 110 150 140 C 150 196 60 196 58 132' }],
  م: [{ type: 'path', d: 'M 130 132 C 100 132 100 96 128 96 C 156 96 160 132 130 132 C 108 132 100 150 98 196' }],
  ه: [{ type: 'path', d: 'M 112 66 C 66 86 62 160 112 162 C 162 160 160 86 112 66' }],
  و: [{ type: 'path', d: 'M 140 110 C 114 108 112 72 138 72 C 164 72 166 108 140 116 C 140 158 112 182 70 180' }],
}

export function getLetterStrokes(letter) {
  return LETTER_STROKES[letter] || null
}

/** Pull the start point out of an SVG path so we can place a numbered start dot. */
export function getPathStart(d) {
  const match = /M\s*([\d.]+)[\s,]+([\d.]+)/i.exec(d || '')
  return match ? { x: Number(match[1]), y: Number(match[2]) } : { x: 110, y: 60 }
}

/** Similar-looking letters, grouped by the dots that tell them apart. */
export const CONFUSABLE_GROUPS = {
  ب: ['ب', 'ت', 'ث', 'ن', 'ي'],
  ت: ['ب', 'ت', 'ث', 'ن', 'ي'],
  ث: ['ب', 'ت', 'ث', 'ن', 'ي'],
  ن: ['ب', 'ت', 'ث', 'ن', 'ي'],
  ي: ['ب', 'ت', 'ث', 'ن', 'ي'],
  ج: ['ج', 'ح', 'خ'],
  ح: ['ج', 'ح', 'خ'],
  خ: ['ج', 'ح', 'خ'],
  د: ['د', 'ذ'],
  ذ: ['د', 'ذ'],
  ر: ['ر', 'ز'],
  ز: ['ر', 'ز'],
  ع: ['ع', 'غ'],
  غ: ['ع', 'غ'],
  س: ['س', 'ش'],
  ش: ['س', 'ش'],
  ص: ['ص', 'ض'],
  ض: ['ص', 'ض'],
  ط: ['ط', 'ظ'],
  ظ: ['ط', 'ظ'],
  ف: ['ف', 'ق'],
  ق: ['ف', 'ق'],
}

export function getConfusableGroup(letter) {
  return CONFUSABLE_GROUPS[letter] || [letter]
}

/** A short spoken description of the dots, e.g. "نقطتان فوق الحرف". */
export function dotsSentence(letter) {
  const info = getDotInfo(letter)
  if (!info.count) return 'بلا نقاط'
  const word = info.count === 1 ? 'نقطة واحدة' : info.count === 2 ? 'نقطتان' : `${info.count} نقاط`
  return `${word} ${info.position === 'below' ? 'تحت الحرف' : 'فوق الحرف'}`
}
