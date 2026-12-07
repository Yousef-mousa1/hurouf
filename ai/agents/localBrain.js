/**
 * Local brain — the offline fallback for the orchestrator.
 *
 * When no LLM is configured (or the network is down) the companion still works: intents are
 * matched with simple bilingual keyword rules and routed to the same agents the LLM would
 * pick. The return shape is identical to the server agent, so the UI never knows which ran.
 */
import { normalize } from '../../front/src/services/wakePhrase.js'

const SCREENS = ['home', 'lesson', 'exam', 'writing', 'focus', 'break', 'avatar', 'upload']

const RULES = [
  { agent: 'wellbeing', action: { type: 'navigate', to: 'break' }, words: ['تعبت', 'تعبان', 'تعبانه', 'زهقت', 'زهقان', 'زهقانه', 'استراحه', 'ارتاح', 'نعسان', 'tired', 'break', 'rest', 'bored'],
    reply: { ar: 'خلّينا ناخد استراحة صغيرة ونتنفس سوا.', en: "Let's take a small break and breathe together." },
    reason: { ar: 'الطفل قال إنه تعبان، فاقترحت استراحة.', en: 'The child said they were tired, so I suggested a break.' } },
  { agent: 'planner', action: { type: 'navigate', to: 'focus' }, words: ['العب', 'نلعب', 'لعبه', 'العاب', 'play', 'game', 'games'],
    reply: { ar: 'يلا نلعب لعبة تركيز! أنا جاهز.', en: "Let's play a focus game! I'm ready." },
    reason: { ar: 'الطفل طلب يلعب، ففتحت ألعاب التركيز.', en: 'The child asked to play, so I opened the focus games.' } },
  { agent: 'planner', action: { type: 'navigate', to: 'exam' }, words: ['امتحان', 'اختبار', 'اسئله', 'exam', 'test', 'quiz'],
    reply: { ar: 'تمام، نبدأ الامتحان بهدوء. كل سؤال أقدر أقراه لك.', en: "Okay, let's start the quiz calmly. I can read every question to you." },
    reason: { ar: 'الطفل طلب امتحان.', en: 'The child asked for a quiz.' } },
  { agent: 'planner', action: { type: 'navigate', to: 'writing' }, words: ['اكتب', 'ارسم', 'كتابه', 'رسم', 'write', 'draw', 'trace'],
    reply: { ar: 'هيا نرسم الحروف بصوابعنا!', en: "Let's draw letters with our fingers!" },
    reason: { ar: 'الطفل عايز يكتب أو يرسم.', en: 'The child wants to write or draw.' } },
  { agent: 'planner', action: { type: 'navigate', to: 'lesson' }, words: ['درس', 'اتعلم', 'نتعلم', 'حروف', 'اقرا', 'lesson', 'learn', 'read', 'letters'],
    reply: { ar: 'يلا نكمل درسنا خطوة خطوة.', en: "Let's continue our lesson step by step." },
    reason: { ar: 'الطفل عايز يتعلم، فاخترت الدرس الجاي.', en: 'The child wants to learn, so I picked the next lesson.' } },
  { agent: 'planner', action: { type: 'navigate', to: 'home' }, words: ['البيت', 'الرئيسيه', 'ارجع', 'home', 'back', 'menu'],
    reply: { ar: 'رجعنا للخريطة.', en: "We're back on the map." },
    reason: { ar: 'الطفل طلب الرجوع.', en: 'The child asked to go back.' } },
  { agent: 'tutor', action: { type: 'command', command: 'slower' }, words: ['بالراحه', 'ببطء', 'بشويش', 'slower', 'slow'],
    reply: { ar: 'هتكلم أبطأ. خد وقتك.', en: "I'll speak slower. Take your time." },
    reason: { ar: 'الطفل طلب كلام أبطأ.', en: 'The child asked for slower speech.' } },
  { agent: 'tutor', action: { type: 'command', command: 'repeat' }, words: ['تاني', 'اعيد', 'اعد', 'كرر', 'again', 'repeat'],
    reply: { ar: 'أعيد لك بهدوء.', en: "I'll say it again calmly." },
    reason: { ar: 'الطفل طلب الإعادة.', en: 'The child asked to repeat.' } },
  { agent: 'tutor', action: { type: 'command', command: 'simpler' }, words: ['مش فاهم', 'مفهمتش', 'صعب', 'ساعدني', 'صوره', "don't understand", 'hard', 'help', 'picture'],
    reply: { ar: 'ولا يهمك، هشرحها بالصورة والمقاطع.', en: "No problem, I'll explain with a picture and syllables." },
    reason: { ar: 'الطفل مش فاهم، فغيّرت طريقة الشرح.', en: "The child didn't understand, so I changed how I explain." } },
  { agent: 'companion', action: { type: 'none' }, words: ['بحبك', 'شكرا', 'love', 'thank'],
    reply: { ar: 'وأنا بحبك! إنت بطل.', en: "I love you too! You're a hero." },
    reason: { ar: 'رد ودود على الطفل.', en: 'A warm reply to the child.' } },
  { agent: 'companion', action: { type: 'none' }, words: ['ازيك', 'عامل ايه', 'how are you', 'hello', 'مرحبا'],
    reply: { ar: 'أنا كويس جدًا لما بشوفك! نعمل إيه النهارده؟', en: "I'm great when I see you! What shall we do today?" },
    reason: { ar: 'تحية.', en: 'A greeting.' } },
]

// Use the vocabulary in the introductory reading activities for short spoken practice.
const READING_WORDS = {
  'باب': { word: 'بَاب', next: 'بَطَّة' },
  'بطه': { word: 'بَطَّة', next: 'بَاب' },
  door: { word: 'door', next: 'duck' },
  duck: { word: 'duck', next: 'door' },
  book: { word: 'book', next: 'bag' },
  bag: { word: 'bag', next: 'book' },
}

export function readingPractice(text, lang, history = []) {
  const clean = normalize(text)
  const wordAskedFor = (value) => {
    const match = normalize(value).match(/^(?:(?:please )?read (?:the word )?|اقرا (?:لي )?كلمه )([\p{L}]+)(?: please)?$/u)
    return match && READING_WORDS[match[1]]
  }
  const example = /(?:^| )(?:another example|مثال (?:تانيه?|اخر))(?: |$)/u.test(clean)
  const exercise = example ? history.map(turn => wordAskedFor(turn.child || '')).findLast(Boolean) : wordAskedFor(text)
  if (!exercise) return null
  const word = example ? exercise.next : exercise.word
  return {
    agent: 'tutor',
    reply: lang === 'en' ? `${word}. Say it with me: ${word}.` : `${word}. قولها معايا: ${word}.`,
    action: { type: 'none' },
    reason: lang === 'en' ? 'We practised a word aloud.' : 'اتدرّبنا على نطق كلمة.',
    source: 'local',
  }
}

export function localBrain({ text = '', lang = 'ar' }) {
  const clean = normalize(text)
  for (const rule of RULES) {
    if (rule.words.some((w) => clean.includes(normalize(w)))) {
      return {
        agent: rule.agent,
        reply: rule.reply[lang] || rule.reply.ar,
        action: rule.action,
        reason: rule.reason[lang] || rule.reason.ar,
        source: 'local',
      }
    }
  }
  return {
    agent: 'companion',
    reply: lang === 'en'
      ? "I heard you! Do you want to learn, play, or take a break?"
      : 'سمعتك! تحب نتعلم، ولا نلعب، ولا نستريح شوية؟',
    action: { type: 'none' },
    reason: lang === 'en' ? 'Not sure what the child wanted, so I offered three choices.' : 'مش متأكد الطفل عايز إيه، فعرضت عليه 3 اختيارات.',
    source: 'local',
  }
}

export const KNOWN_SCREENS = SCREENS
