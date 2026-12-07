/**
 * Visual dot metadata for confusable letters. Dot colour always encodes the count:
 *   one dot  -> coral, two dots -> blue, three dots -> lilac.
 * This is intentionally consistent across every letter and mini-game.
 */
export const DOT_INFO = {
  ب: { count: 1, position: 'below', color: '#EFA58E', name: 'الباء' },
  ت: { count: 2, position: 'above', color: '#6E9FB8', name: 'التاء' },
  ث: { count: 3, position: 'above', color: '#8D77A6', name: 'الثاء' },
  ن: { count: 1, position: 'above', color: '#EFA58E', name: 'النون' },
  ي: { count: 2, position: 'below', color: '#6E9FB8', name: 'الياء' },
  ج: { count: 1, position: 'below', color: '#EFA58E', name: 'الجيم' },
  ح: { count: 0, position: 'none', color: '#8D9A93', name: 'الحاء' },
  خ: { count: 1, position: 'above', color: '#EFA58E', name: 'الخاء' },
  د: { count: 0, position: 'none', color: '#8D9A93', name: 'الدال' },
  ذ: { count: 1, position: 'above', color: '#EFA58E', name: 'الذال' },
  ر: { count: 0, position: 'none', color: '#8D9A93', name: 'الراء' },
  ز: { count: 1, position: 'above', color: '#EFA58E', name: 'الزاي' },
  ع: { count: 0, position: 'none', color: '#8D9A93', name: 'العين' },
  غ: { count: 1, position: 'above', color: '#EFA58E', name: 'الغين' },
}

export function getDotInfo(letter) {
  return DOT_INFO[letter] || { count: 0, position: 'none', color: '#8D9A93', name: letter }
}

export const LETTER_NAMES = {
  ا: 'ألف',
  أ: 'ألف',
  إ: 'ألف',
  آ: 'ألف',
  ب: 'باء',
  ت: 'تاء',
  ث: 'ثاء',
  ج: 'جيم',
  ح: 'حاء',
  خ: 'خاء',
  د: 'دال',
  ذ: 'ذال',
  ر: 'راء',
  ز: 'زاي',
  س: 'سين',
  ش: 'شين',
  ص: 'صاد',
  ض: 'ضاد',
  ط: 'طاء',
  ظ: 'ظاء',
  ع: 'عين',
  غ: 'غين',
  ف: 'فاء',
  ق: 'قاف',
  ك: 'كاف',
  ل: 'لام',
  م: 'ميم',
  ن: 'نون',
  ه: 'هاء',
  و: 'واو',
  ي: 'ياء',
  ة: 'تاء مربوطة',
  ى: 'ألف مقصورة',
  ء: 'همزة',
}

export const letterName = (letter) => LETTER_NAMES[letter] || letter
