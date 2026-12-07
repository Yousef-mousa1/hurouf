/**
 * Letter chants: a short, calm three-line chant for each Arabic letter, in Arabic and in English.
 *
 * Every chant follows the same pattern, so a child knows what comes next:
 *   1. the letter's name twice,
 *   2. two simple words that start with the letter,
 *   3. an invitation to draw it.
 * The lines are spoken one at a time through the app's voice (bank → Colab → local), and the
 * words are shown big with the letter coloured. Original text, written for Hurouf.
 */
import { LETTER_NAMES } from './letters.js' // with .js so scripts/record_bank.mjs can import it in Node

// English names as they sound, so the English voice says them close to Arabic.
export const EN_NAMES = {
  ا: 'Alif', ب: 'Baa', ت: 'Taa', ث: 'Thaa', ج: 'Jeem', ح: 'Haa', خ: 'Khaa', د: 'Daal',
  ذ: 'Thaal', ر: 'Raa', ز: 'Zay', س: 'Seen', ش: 'Sheen', ص: 'Saad', ض: 'Daad', ط: 'Tah',
  ظ: 'Dhah', ع: 'Ain', غ: 'Ghain', ف: 'Faa', ق: 'Qaaf', ك: 'Kaaf', ل: 'Laam', م: 'Meem',
  ن: 'Noon', ه: 'Hah', و: 'Waw', ي: 'Yaa',
}

// Two words per letter: Arabic, how it sounds, and what it means.
const WORDS = {
  ا: [['أرنب', 'arnab', 'a rabbit'], ['أسد', 'asad', 'a lion']],
  ب: [['بطة', 'batta', 'a duck'], ['باب', 'baab', 'a door']],
  ت: [['تفاحة', 'tuffaha', 'an apple'], ['تمر', 'tamr', 'dates']],
  ث: [['ثعلب', "tha'lab", 'a fox'], ['ثلج', 'thalj', 'snow']],
  ج: [['جمل', 'jamal', 'a camel'], ['جبل', 'jabal', 'a mountain']],
  ح: [['حصان', 'hisaan', 'a horse'], ['حليب', 'haleeb', 'milk']],
  خ: [['خروف', 'kharoof', 'a sheep'], ['خبز', 'khubz', 'bread']],
  د: [['دب', 'dubb', 'a bear'], ['دجاجة', 'dajaaja', 'a hen']],
  ذ: [['ذئب', "dhi'b", 'a wolf'], ['ذرة', 'dhura', 'corn']],
  ر: [['رمان', 'rummaan', 'a pomegranate'], ['ريشة', 'reesha', 'a feather']],
  ز: [['زرافة', 'zaraafa', 'a giraffe'], ['زهرة', 'zahra', 'a flower']],
  س: [['سمكة', 'samaka', 'a fish'], ['سماء', 'samaa', 'the sky']],
  ش: [['شمس', 'shams', 'the sun'], ['شجرة', 'shajara', 'a tree']],
  ص: [['صقر', 'saqr', 'a falcon'], ['صابون', 'saaboon', 'soap']],
  ض: [['ضفدع', 'difda', 'a frog'], ['ضوء', 'daw', 'light']],
  ط: [['طائرة', "taa'ira", 'a plane'], ['طماطم', 'tamaatim', 'tomatoes']],
  ظ: [['ظرف', 'dharf', 'an envelope'], ['ظل', 'dhill', 'a shadow']],
  ع: [['عصفور', 'usfoor', 'a little bird'], ['عنب', 'inab', 'grapes']],
  غ: [['غزال', 'ghazaal', 'a gazelle'], ['غيمة', 'ghayma', 'a cloud']],
  ف: [['فيل', 'feel', 'an elephant'], ['فراشة', 'faraasha', 'a butterfly']],
  ق: [['قمر', 'qamar', 'the moon'], ['قطة', 'qitta', 'a cat']],
  ك: [['كتاب', 'kitaab', 'a book'], ['كرة', 'kura', 'a ball']],
  ل: [['ليمون', 'laymoon', 'lemons'], ['لعبة', "lu'ba", 'a toy']],
  م: [['موز', 'mawz', 'bananas'], ['مفتاح', 'miftaah', 'a key']],
  ن: [['نحلة', 'nahla', 'a bee'], ['نجمة', 'najma', 'a star']],
  ه: [['هدية', 'hadiyya', 'a present'], ['هلال', 'hilaal', 'a crescent moon']],
  و: [['وردة', 'warda', 'a rose'], ['ولد', 'walad', 'a boy']],
  ي: [['يد', 'yad', 'a hand'], ['يمامة', 'yamaama', 'a dove']],
}

const cap = (text) => text.charAt(0).toUpperCase() + text.slice(1)

/** The chant for one letter: { letter, words, lines: [{ ar, en }] }. */
export function getLetterSong(letter) {
  const words = WORDS[letter]
  if (!words) return null
  const ar = LETTER_NAMES[letter] || letter
  const en = EN_NAMES[letter] || letter
  const [first, second] = words
  return {
    letter,
    words: words.map(([word, sound, meaning]) => ({ word, sound, meaning })),
    lines: [
      { ar: `${ar}، ${ar}، هذا حرف ${ar}.`, en: `${en}, ${en}, this is the letter ${en}.` },
      {
        ar: `${ar} في ${first[0]}، ${ar} في ${second[0]}.`,
        en: `${cap(first[1])} is ${first[2]}, ${second[1]} is ${second[2]}.`,
      },
      { ar: `هيا نرسم ${ar} معًا!`, en: `Let's draw ${en} together!` },
    ],
  }
}

export const SONG_LETTERS = Object.keys(WORDS)
