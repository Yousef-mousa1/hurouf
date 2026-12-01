/**
 * Mock curriculum. The shape mirrors what a real content service could return:
 * a lesson is a list of typed stages; each stage is a reusable activity config.
 */

export const LESSONS = [
  {
    id: 'baa',
    title: 'حرف الباء',
    subtitle: 'بَطَّة تسبح في البركة',
    focus: 'ب',
    visual: { type: 'illustration', key: 'duck' },
    color: 'sky',
    stages: [
      {
        kind: 'phonological',
        word: 'بَطَّة',
        illustration: 'duck',
        instruction: 'استمع إلى الكلمة ببطء. اضغط على كل مقطع مرة واحدة.',
        voice: 'بَطْ... طَة. اضغط على كل مقطع مرة واحدة لتسمعه.',
      },
      {
        kind: 'phonics',
        letter: 'ب',
        sound: 'بَ',
        word: 'بَطَّة',
        illustration: 'duck',
        instruction: 'استمع للصوت، وانظر إلى الحرف، ثم ارسمه بإصبعك.',
        voice: 'هذا حرف الباء. بَ... بَ. ارسمه بإصبعك فوق النقاط.',
      },
      {
        kind: 'decoding',
        word: 'بَاب',
        illustration: 'door',
        instruction: 'اضغط على زر الاستماع، وتابع الضوء وهو يدمج الأصوات.',
        voice: 'بَا... ب. بَاب. استمع كيف تندمج الأصوات لتصنع كلمة باب.',
      },
      {
        kind: 'spelling',
        word: 'بَطَّة',
        illustration: 'duck',
        letters: ['ب', 'ط', 'ة'],
        distractors: ['ت', 'ن', 'ث'],
        instruction: 'اسمع الكلمة. اسحب الحروف إلى مكانها.',
        voice: 'بَطَّة. اسمع جيداً، ثم اسحب الحروف إلى مكانها.',
      },
      {
        kind: 'fluency',
        illustration: 'duck',
        lines: [
          'بَطَّةٌ صَغِيرَةٌ تَسْبَحُ',
          'فِي بِرْكَةٍ زَرْقَاءَ هَادِئَةٍ',
          'وَالشَّمْسُ تَبْتَسِمُ لَهَا',
        ],
        instruction: 'اضغط على الزر، وتابع الكلمة المضيئة. يمكنك تغيير السرعة.',
        voice: 'سأقرأ معك. تابع الكلمة المضيئة. يمكنك جعل القراءة أبطأ إن أردت.',
      },
      {
        kind: 'comprehension',
        question: 'مَنْ يَسْبَحُ فِي البِرْكَة؟',
        options: [
          { id: 'duck', illustration: 'duck', label: 'بَطَّة' },
          { id: 'tree', illustration: 'tree', label: 'شَجَرَة' },
          { id: 'moon', illustration: 'moon', label: 'قَمَر' },
        ],
        correctId: 'duck',
        instruction: 'استمع للسؤال، ثم اضغط على الصورة المناسبة.',
        voice: 'مَنْ يَسْبَحُ فِي البِرْكَة؟ اضغط على الصورة المناسبة.',
      },
    ],
  },
  {
    id: 'taa',
    title: 'حرف التاء',
    subtitle: 'تُفَّاحَة على الشجرة',
    focus: 'ت',
    visual: { type: 'illustration', key: 'apple' },
    color: 'green',
    stages: [
      {
        kind: 'phonological',
        word: 'تُفَّاح',
        illustration: 'apple',
        instruction: 'استمع إلى الكلمة ببطء. اضغط على كل مقطع مرة واحدة.',
        voice: 'تُفْ... فَاح. اضغط على كل مقطع مرة واحدة.',
      },
      {
        kind: 'phonics',
        letter: 'ت',
        sound: 'تَ',
        word: 'تُفَّاحَة',
        illustration: 'apple',
        instruction: 'التاء لها نقطتان. استمع، وانظر، ثم ارسم بإصبعك.',
        voice: 'هذا حرف التاء. له نقطتان فوق. تَ... تَ. ارسمه بإصبعك.',
      },
      {
        kind: 'decoding',
        word: 'تَاج',
        illustration: 'crown',
        instruction: 'اضغط على زر الاستماع، وتابع دمج الأصوات.',
        voice: 'تَا... ج. تَاج. استمع كيف تندمج الأصوات.',
      },
      {
        kind: 'spelling',
        word: 'تُفَّاح',
        illustration: 'apple',
        letters: ['ت', 'ف', 'ا', 'ح'],
        distractors: ['ب', 'ث', 'ة'],
        instruction: 'اسمع الكلمة، ثم اسحب الحروف واحداً واحداً.',
        voice: 'تُفَّاح. اسمع جيداً، ثم اسحب الحروف.',
      },
      {
        kind: 'fluency',
        illustration: 'apple',
        lines: [
          'تُفَّاحَةٌ حَمْرَاءُ لَامِعَةٌ',
          'عَلَى شَجَرَةٍ فِي الحَدِيقَةِ',
          'تَحْتَ شَمْسِ الصَّبَاحِ',
        ],
        instruction: 'اضغط على الزر، وتابع الكلمة المضيئة.',
        voice: 'سأقرأ معك ببطء. تابع الكلمة المضيئة.',
      },
      {
        kind: 'comprehension',
        question: 'أَيْنَ تُفَّاحَةُ الحَدِيقَة؟',
        options: [
          { id: 'water', illustration: 'water', label: 'بِرْكَة' },
          { id: 'tree', illustration: 'tree', label: 'شَجَرَة' },
          { id: 'moon', illustration: 'moon', label: 'قَمَر' },
        ],
        correctId: 'tree',
        instruction: 'استمع للسؤال، ثم اضغط على الصورة.',
        voice: 'أين توجد تفاحة الحديقة؟ اضغط على الصورة المناسبة.',
      },
    ],
  },
  {
    id: 'dots',
    title: 'لعبة النقاط',
    subtitle: 'ب ت ث — النقاط تساعدنا',
    focus: 'ب',
    visual: { type: 'letters', letters: ['ب', 'ت', 'ث'] },
    color: 'lilac',
    stages: [
      {
        kind: 'dots',
        instruction: 'اسحب مجموعة النقاط الصحيحة إلى الحرف.',
        voice: 'هيا نلعب بالنقاط. اسمع العدد، واسحب النقاط إلى الحرف المناسب.',
        rounds: [
          { target: 'ب', count: 1, position: 'below', color: '#EFA58E', hint: 'الباء لها نقطة واحدة تحت.' },
          { target: 'ت', count: 2, position: 'above', color: '#6E9FB8', hint: 'التاء لها نقطتان فوق.' },
          { target: 'ث', count: 3, position: 'above', color: '#8D77A6', hint: 'الثاء لها ثلاث نقاط فوق.' },
        ],
      },
    ],
  },
  {
    id: 'pairs',
    title: 'الحروف المتشابهة',
    subtitle: 'ج ح خ — انظر إلى النقاط',
    focus: 'ح',
    visual: { type: 'letters', letters: ['ج', 'ح', 'خ'] },
    color: 'sky',
    stages: [
      {
        kind: 'pairs',
        instruction: 'اسمع اسم الحرف، ثم اضغط عليه. النقاط هي المفتاح.',
        voice: 'الحروف المتشابهة تتغير بالنقاط. اسمع اسم الحرف، ثم اضغط عليه.',
        rounds: [
          { options: ['ج', 'ح', 'خ'], target: 'ح', prompt: 'أينَ حَرْفُ الحَاء؟' },
          { options: ['د', 'ذ'], target: 'ذ', prompt: 'أينَ حَرْفُ الذَّال؟' },
          { options: ['ر', 'ز'], target: 'ز', prompt: 'أينَ حَرْفُ الزَّاي؟' },
          { options: ['ع', 'غ'], target: 'غ', prompt: 'أينَ حَرْفُ الغَيْن؟' },
        ],
      },
    ],
  },
  {
    id: 'odd',
    title: 'الحرف المختلف',
    subtitle: 'ابحث بعينيك بلطف',
    focus: 'ت',
    visual: { type: 'odd', letter: 'ت' },
    color: 'peach',
    stages: [
      {
        kind: 'odd',
        instruction: 'أربعة حروف تشبه بعضها. اضغط على الحرف المختلف.',
        voice: 'أربعة حروف تشبه بعضها. اضغط على الحرف المختلف فقط.',
        rounds: [
          { letters: ['ب', 'ب', 'ت', 'ب'], target: 'ت' },
          { letters: ['ج', 'ج', 'ح', 'ج'], target: 'ح' },
          { letters: ['د', 'د', 'د', 'ذ'], target: 'ذ' },
          { letters: ['ر', 'ر', 'ز', 'ر'], target: 'ز' },
        ],
      },
    ],
  },
  {
    id: 'bee',
    title: 'النحلة والعسل',
    subtitle: 'درس من كتاب: حكايات النحلة',
    focus: 'ن',
    visual: { type: 'illustration', key: 'bee' },
    color: 'sun',
    fromUpload: true,
    stages: [
      {
        kind: 'phonological',
        word: 'نَحْلَة',
        illustration: 'bee',
        instruction: 'استمع إلى الكلمة ببطء، ثم اضغط على كل مقطع.',
        voice: 'نَحْ... لَة. اضغط على كل مقطع مرة واحدة.',
      },
      {
        kind: 'phonics',
        letter: 'ن',
        sound: 'نَ',
        word: 'نَحْلَة',
        illustration: 'bee',
        instruction: 'النون لها نقطة واحدة فوق. استمع، انظر، ثم ارسم.',
        voice: 'هذا حرف النون. له نقطة واحدة فوق. نَ... نَ. ارسمه بإصبعك.',
      },
      {
        kind: 'decoding',
        word: 'عَسَل',
        illustration: 'honey',
        instruction: 'اضغط على زر الاستماع، وتابع دمج الأصوات.',
        voice: 'عَ... سَل. عَسَل. استمع كيف تندمج الأصوات.',
      },
      {
        kind: 'spelling',
        word: 'نَحْلَة',
        illustration: 'bee',
        letters: ['ن', 'ح', 'ل', 'ة'],
        distractors: ['ب', 'ت', 'ي'],
        instruction: 'اسمع الكلمة، ثم اسحب الحروف إلى مكانها.',
        voice: 'نَحْلَة. اسمع جيداً، ثم اسحب الحروف.',
      },
      {
        kind: 'fluency',
        illustration: 'bee',
        lines: [
          'نَحْلَةٌ صَغِيرَةٌ نَشِيطَةٌ',
          'تَجْمَعُ الرَّحِيقَ مِنَ الزُّهُورِ',
          'وَتَصْنَعُ عَسَلًا لَذِيذًا',
        ],
        instruction: 'اضغط على الزر، وتابع الكلمة المضيئة.',
        voice: 'سأقرأ معك. تابع الكلمة المضيئة.',
      },
      {
        kind: 'comprehension',
        question: 'مَاذَا تَصْنَعُ النَّحْلَة؟',
        options: [
          { id: 'water', illustration: 'water', label: 'مَاء' },
          { id: 'honey', illustration: 'honey', label: 'عَسَل' },
          { id: 'moon', illustration: 'moon', label: 'قَمَر' },
        ],
        correctId: 'honey',
        instruction: 'استمع للسؤال، ثم اضغط على الصورة.',
        voice: 'ماذا تصنع النحلة؟ اضغط على الصورة المناسبة.',
      },
    ],
  },
]

export const getLesson = (id) => LESSONS.find((l) => l.id === id)

/** Used by the mock Content Analyzer after a PDF upload. */
export function buildLessonFromFile(fileName = 'كتاب جديد') {
  return {
    ...LESSONS.find((l) => l.id === 'bee'),
    id: 'uploaded_bee',
    title: 'قصة النحلة',
    subtitle: `مُبسَّطة من: ${fileName}`,
    fromUpload: true,
  }
}

export const JOURNEY = [
  { lessonId: 'baa', label: 'الباء', hint: 'بَطَّة تسبح' },
  { lessonId: 'taa', label: 'التاء', hint: 'تفاحة حمراء' },
  { lessonId: 'dots', label: 'لعبة النقاط', hint: 'ضع النقاط' },
  { lessonId: 'pairs', label: 'الحروف المتشابهة', hint: 'ج ح خ' },
  { lessonId: 'odd', label: 'الحرف المختلف', hint: 'ابحث بعينيك' },
  { lessonId: 'bee', label: 'قصة النحلة', hint: 'من كتابك' },
]

/** Progress is seeded to show a journey already underway. */
export const SEED_COMPLETED = {
  baa: { stars: 2, completedAt: new Date(Date.now() - 86400000).toISOString() },
}

export const SEED_PROFILE = {
  mistakes: { ب: 6, ت: 4, ث: 3, ج: 2, ح: 2, خ: 1, د: 1, ذ: 2, ر: 1, ز: 1, ن: 2, ي: 1 },
  confusions: [
    { pair: ['ب', 'ت'], count: 4 },
    { pair: ['ت', 'ث'], count: 2 },
    { pair: ['ح', 'خ'], count: 2 },
  ],
  recent: [],
}

export const SEED_SESSIONS = [
  { day: 'السبت', date: new Date(Date.now() - 6 * 86400000).toISOString(), minutes: 8, stars: 2 },
  { day: 'الأحد', date: new Date(Date.now() - 5 * 86400000).toISOString(), minutes: 12, stars: 3 },
  { day: 'الاثنين', date: new Date(Date.now() - 4 * 86400000).toISOString(), minutes: 6, stars: 1 },
  { day: 'الثلاثاء', date: new Date(Date.now() - 3 * 86400000).toISOString(), minutes: 14, stars: 4 },
  { day: 'الأربعاء', date: new Date(Date.now() - 2 * 86400000).toISOString(), minutes: 9, stars: 2 },
  { day: 'الخميس', date: new Date(Date.now() - 1 * 86400000).toISOString(), minutes: 7, stars: 2 },
  { day: 'اليوم', date: new Date().toISOString(), minutes: 5, stars: 1 },
]

export const SEED_DECISIONS = [
  {
    id: 'seed_1',
    agent: 'profiler',
    at: new Date(Date.now() - 3 * 3600000).toISOString(),
    text: 'التبس على الطفل حرفا ب/ت ثلاث مرات متتالية في تمرين الإملاء.',
  },
  {
    id: 'seed_2',
    agent: 'planner',
    at: new Date(Date.now() - 3 * 3600000 + 60000).toISOString(),
    text: 'أضاف المخطط لعبة النقاط قبل درس التاء، مع صورة بطة لتثبيت الفرق البصري.',
  },
  {
    id: 'seed_3',
    agent: 'analyzer',
    at: new Date(Date.now() - 26 * 3600000).toISOString(),
    text: 'حلّل ملف «حكايات النحلة.pdf»: 6 جمل طويلة، 3 كلمات تحتاج تبسيطاً، وصفحتان تحتاجان صوراً.',
  },
  {
    id: 'seed_4',
    agent: 'adapter',
    at: new Date(Date.now() - 25 * 3600000).toISOString(),
    text: 'قسّم «نَحْلَة صغيرة نشيطة» إلى مقاطع ورسم صورتين: نحلة وعسل.',
  },
  {
    id: 'seed_5',
    agent: 'wellbeing',
    at: new Date(Date.now() - 2 * 3600000).toISOString(),
    text: 'رصد توقفاً لمدة 40 ثانية ← اقترح المعلم مقطع النقاط الأسهل ثم استراحة تنفّس.',
  },
  {
    id: 'seed_6',
    agent: 'tutor',
    at: new Date(Date.now() - 90 * 60000).toISOString(),
    text: 'كرّر المعلم نطق «بَطَّة» ببطء مرتين، وشجّع الطفل دون ذكر أي خطأ.',
  },
]

export const SEED_ANALYSIS = {
  fileName: 'حكايات النحلة.pdf',
  pages: 4,
  words: 320,
  at: new Date(Date.now() - 26 * 3600000).toISOString(),
  plan: [
    { type: 'image', title: 'رسم صورة نحلة وعسل', reason: 'الكلمات المجردة تُفهم أفضل بصرياً.', illustration: 'bee' },
    { type: 'audio', title: 'تسجيل نطق بطيء للفقرة الثانية', reason: 'جملة طويلة فيها تشكيل كثيف.', illustration: 'ear' },
    { type: 'simplify', title: 'تبسيط 3 جمل طويلة', reason: 'متوسط الكلمات في الجملة أعلى من مستوى الطفل.', before: 'تجمع النحلة الصغيرة الرحيق من الأزهار الملونة في الحديقة الواسعة.', after: 'النحلة تجمع الرحيق. الأزهار ملونة. الحديقة واسعة.' },
    { type: 'syllables', title: 'تقسيم 8 كلمات إلى مقاطع', reason: 'تدريب الوعي الصوتي قبل القراءة.', words: [
      { word: 'نَحْلَة', parts: ['نَحْ', 'لَة'] },
      { word: 'عَسَل', parts: ['عَ', 'سَل'] },
      { word: 'رَحِيق', parts: ['رَ', 'حِيق'] },
      { word: 'زُهُور', parts: ['زُ', 'هُور'] },
    ] },
  ],
}
