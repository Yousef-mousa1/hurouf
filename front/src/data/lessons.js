/**
 * Mock curriculum. The shape mirrors what a real content service could return:
 * a lesson is a list of typed stages; each stage is a reusable activity config.
 */

export const LESSONS = [
  {
    id: 'baa',
    title: 'حرف الباء',
    subtitle: 'بَطَّة تسبح في البركة',
    titleEn: 'Letter Baa',
    subtitleEn: 'A duck swims in the pond',
    focus: 'ب',
    visual: { type: 'illustration', key: 'duck' },
    color: 'sky',
    stages: [
      {
        kind: 'phonological',
        word: 'بَطَّة',
        illustration: 'duck',
        instruction: 'استمع إلى الكلمة ببطء. اضغط على كل مقطع مرة واحدة.',
        instructionEn: 'Listen to the word slowly. Tap each syllable once.',
        voice: 'بَطْ... طَة. اضغط على كل مقطع مرة واحدة لتسمعه.',
        voiceEn: 'بَطْ... طَة. Tap each syllable once to hear it.',
      },
      {
        kind: 'phonics',
        letter: 'ب',
        sound: 'بَ',
        word: 'بَطَّة',
        illustration: 'duck',
        instruction: 'استمع للصوت، وانظر إلى الحرف، ثم ارسمه بإصبعك.',
        instructionEn: 'Listen to the sound, look at the letter, then draw it with your finger.',
        voice: 'هذا حرف الباء. بَ... بَ. ارسمه بإصبعك فوق النقاط.',
        voiceEn: 'This is Baa. بَ... بَ. Draw it with your finger over the dots.',
      },
      {
        kind: 'decoding',
        word: 'بَاب',
        illustration: 'door',
        instruction: 'اضغط على زر الاستماع، وتابع الضوء وهو يدمج الأصوات.',
        instructionEn: 'Tap listen, and follow the light as it blends the sounds.',
        voice: 'بَا... ب. بَاب. استمع كيف تندمج الأصوات لتصنع كلمة باب.',
        voiceEn: 'بَا... ب. بَاب. Listen to the sounds blend into a word.',
      },
      {
        kind: 'spelling',
        word: 'بَطَّة',
        illustration: 'duck',
        letters: ['ب', 'ط', 'ة'],
        distractors: ['ت', 'ن', 'ث'],
        instruction: 'اسمع الكلمة. اسحب الحروف إلى مكانها.',
        instructionEn: 'Hear the word. Drag the letters into place.',
        voice: 'بَطَّة. اسمع جيداً، ثم اسحب الحروف إلى مكانها.',
        voiceEn: 'بَطَّة. Listen well, then drag the letters into place.',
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
        instructionEn: 'Tap the button and follow the glowing word. You can change the speed.',
        voice: 'سأقرأ معك. تابع الكلمة المضيئة. يمكنك جعل القراءة أبطأ إن أردت.',
        voiceEn: 'I will read with you. Follow the glowing word. You can make it slower if you like.',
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
        instructionEn: 'Listen to the question, then tap the matching picture.',
        voice: 'مَنْ يَسْبَحُ فِي البِرْكَة؟ اضغط على الصورة المناسبة.',
        voiceEn: 'Who swims in the pond? Tap the matching picture.',
      },
    ],
  },
  {
    id: 'taa',
    title: 'حرف التاء',
    subtitle: 'تُفَّاحَة على الشجرة',
    titleEn: 'Letter Taa',
    subtitleEn: 'An apple on the tree',
    focus: 'ت',
    visual: { type: 'illustration', key: 'apple' },
    color: 'green',
    stages: [
      {
        kind: 'phonological',
        word: 'تُفَّاح',
        illustration: 'apple',
        instruction: 'استمع إلى الكلمة ببطء. اضغط على كل مقطع مرة واحدة.',
        instructionEn: 'Listen to the word slowly. Tap each syllable once.',
        voice: 'تُفْ... فَاح. اضغط على كل مقطع مرة واحدة.',
        voiceEn: 'تُفْ... فَاح. Tap each syllable once.',
      },
      {
        kind: 'phonics',
        letter: 'ت',
        sound: 'تَ',
        word: 'تُفَّاحَة',
        illustration: 'apple',
        instruction: 'التاء لها نقطتان. استمع، وانظر، ثم ارسم بإصبعك.',
        instructionEn: 'Taa has two dots. Listen, look, then draw with your finger.',
        voice: 'هذا حرف التاء. له نقطتان فوق. تَ... تَ. ارسمه بإصبعك.',
        voiceEn: 'This is Taa. It has two dots above. تَ... تَ. Draw it with your finger.',
      },
      {
        kind: 'decoding',
        word: 'تَاج',
        illustration: 'crown',
        instruction: 'اضغط على زر الاستماع، وتابع دمج الأصوات.',
        instructionEn: 'Tap listen, and follow the sounds blending.',
        voice: 'تَا... ج. تَاج. استمع كيف تندمج الأصوات.',
        voiceEn: 'تَا... ج. تَاج. Listen to the sounds blend.',
      },
      {
        kind: 'spelling',
        word: 'تُفَّاح',
        illustration: 'apple',
        letters: ['ت', 'ف', 'ا', 'ح'],
        distractors: ['ب', 'ث', 'ة'],
        instruction: 'اسمع الكلمة، ثم اسحب الحروف واحداً واحداً.',
        instructionEn: 'Hear the word, then drag the letters one by one.',
        voice: 'تُفَّاح. اسمع جيداً، ثم اسحب الحروف.',
        voiceEn: 'تُفَّاح. Listen well, then drag the letters.',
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
        instructionEn: 'Tap the button and follow the glowing word.',
        voice: 'سأقرأ معك ببطء. تابع الكلمة المضيئة.',
        voiceEn: 'I will read with you slowly. Follow the glowing word.',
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
        instructionEn: 'Listen to the question, then tap the picture.',
        voice: 'أين توجد تفاحة الحديقة؟ اضغط على الصورة المناسبة.',
        voiceEn: 'Where is the garden apple? Tap the matching picture.',
      },
    ],
  },
  {
    id: 'dots',
    title: 'لعبة النقاط',
    subtitle: 'ب ت ث — النقاط تساعدنا',
    titleEn: 'The dots game',
    subtitleEn: 'ب ت ث: the dots help us',
    focus: 'ب',
    visual: { type: 'letters', letters: ['ب', 'ت', 'ث'] },
    color: 'lilac',
    stages: [
      {
        kind: 'dots',
        instruction: 'اسحب مجموعة النقاط الصحيحة إلى الحرف.',
        instructionEn: 'Drag the right group of dots onto the letter.',
        voice: 'هيا نلعب بالنقاط. اسمع العدد، واسحب النقاط إلى الحرف المناسب.',
        voiceEn: 'Let us play with dots. Hear the number, and drag the dots to the right letter.',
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
    titleEn: 'Letters that look alike',
    subtitleEn: 'ج ح خ: look at the dots',
    focus: 'ح',
    visual: { type: 'letters', letters: ['ج', 'ح', 'خ'] },
    color: 'sky',
    stages: [
      {
        kind: 'pairs',
        instruction: 'اسمع اسم الحرف، ثم اضغط عليه. النقاط هي المفتاح.',
        instructionEn: 'Hear the letter name, then tap it. The dots are the key.',
        voice: 'الحروف المتشابهة تتغير بالنقاط. اسمع اسم الحرف، ثم اضغط عليه.',
        voiceEn: 'Lookalike letters change with their dots. Hear the letter name, then tap it.',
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
    titleEn: 'The odd letter',
    subtitleEn: 'Search gently with your eyes',
    focus: 'ت',
    visual: { type: 'odd', letter: 'ت' },
    color: 'peach',
    stages: [
      {
        kind: 'odd',
        instruction: 'أربعة حروف تشبه بعضها. اضغط على الحرف المختلف.',
        instructionEn: 'Four letters look alike. Tap the one that is different.',
        voice: 'أربعة حروف تشبه بعضها. اضغط على الحرف المختلف فقط.',
        voiceEn: 'Four letters look alike. Tap only the different one.',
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
    titleEn: 'The bee and the honey',
    subtitleEn: 'A lesson from a book: Bee stories',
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
        instructionEn: 'Listen to the word slowly, then tap each syllable.',
        voice: 'نَحْ... لَة. اضغط على كل مقطع مرة واحدة.',
        voiceEn: 'نَحْ... لَة. Tap each syllable once.',
      },
      {
        kind: 'phonics',
        letter: 'ن',
        sound: 'نَ',
        word: 'نَحْلَة',
        illustration: 'bee',
        instruction: 'النون لها نقطة واحدة فوق. استمع، انظر، ثم ارسم.',
        instructionEn: 'Noon has one dot above. Listen, look, then draw.',
        voice: 'هذا حرف النون. له نقطة واحدة فوق. نَ... نَ. ارسمه بإصبعك.',
        voiceEn: 'This is Noon. It has one dot above. نَ... نَ. Draw it with your finger.',
      },
      {
        kind: 'decoding',
        word: 'عَسَل',
        illustration: 'honey',
        instruction: 'اضغط على زر الاستماع، وتابع دمج الأصوات.',
        instructionEn: 'Tap listen, and follow the sounds blending.',
        voice: 'عَ... سَل. عَسَل. استمع كيف تندمج الأصوات.',
        voiceEn: 'عَ... سَل. عَسَل. Listen to the sounds blend.',
      },
      {
        kind: 'spelling',
        word: 'نَحْلَة',
        illustration: 'bee',
        letters: ['ن', 'ح', 'ل', 'ة'],
        distractors: ['ب', 'ت', 'ي'],
        instruction: 'اسمع الكلمة، ثم اسحب الحروف إلى مكانها.',
        instructionEn: 'Hear the word, then drag the letters into place.',
        voice: 'نَحْلَة. اسمع جيداً، ثم اسحب الحروف.',
        voiceEn: 'نَحْلَة. Listen well, then drag the letters.',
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
        instructionEn: 'Tap the button and follow the glowing word.',
        voice: 'سأقرأ معك. تابع الكلمة المضيئة.',
        voiceEn: 'I will read with you. Follow the glowing word.',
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
        instructionEn: 'Listen to the question, then tap the picture.',
        voice: 'ماذا تصنع النحلة؟ اضغط على الصورة المناسبة.',
        voiceEn: 'What does the bee make? Tap the matching picture.',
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
  { lessonId: 'baa', label: 'الباء', hint: 'بَطَّة تسبح', labelEn: 'Baa', hintEn: 'A swimming duck' },
  { lessonId: 'taa', label: 'التاء', hint: 'تفاحة حمراء', labelEn: 'Taa', hintEn: 'A red apple' },
  { lessonId: 'dots', label: 'لعبة النقاط', hint: 'ضع النقاط', labelEn: 'Dots game', hintEn: 'Place the dots' },
  { lessonId: 'pairs', label: 'الحروف المتشابهة', hint: 'ج ح خ', labelEn: 'Lookalike letters', hintEn: 'ج ح خ' },
  { lessonId: 'odd', label: 'الحرف المختلف', hint: 'ابحث بعينيك', labelEn: 'Odd letter', hintEn: 'Search with your eyes' },
  { lessonId: 'bee', label: 'قصة النحلة', hint: 'من كتابك', labelEn: 'Bee story', hintEn: 'From your book' },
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

/** English mode: swap a stage's spoken and written instructions (the Arabic words stay). */
export const localizeStage = (stage, lang) =>
  stage && lang === 'en' ? { ...stage, instruction: stage.instructionEn || stage.instruction, voice: stage.voiceEn || stage.voice } : stage

/**
 * English for the seeded decision log and the sample content plan. Stored copies only carry the
 * Arabic text, so English mode looks the line up by that text (unknown lines stay as written).
 */
export const SEED_TEXT_EN = {
  'التبس على الطفل حرفا ب/ت ثلاث مرات متتالية في تمرين الإملاء.': 'The child mixed up ب/ت three times in a row in spelling.',
  'أضاف المخطط لعبة النقاط قبل درس التاء، مع صورة بطة لتثبيت الفرق البصري.': 'The planner added the dots game before the Taa lesson, with a duck picture to fix the visual difference.',
  'حلّل ملف «حكايات النحلة.pdf»: 6 جمل طويلة، 3 كلمات تحتاج تبسيطاً، وصفحتان تحتاجان صوراً.': 'Analysed «حكايات النحلة.pdf»: 6 long sentences, 3 words to simplify, and 2 pages that need pictures.',
  'قسّم «نَحْلَة صغيرة نشيطة» إلى مقاطع ورسم صورتين: نحلة وعسل.': 'Split «نَحْلَة صغيرة نشيطة» into syllables and drew two pictures: a bee and honey.',
  'رصد توقفاً لمدة 40 ثانية ← اقترح المعلم مقطع النقاط الأسهل ثم استراحة تنفّس.': 'Noticed a 40-second pause → the tutor suggested the easier dots part, then a breathing break.',
  'كرّر المعلم نطق «بَطَّة» ببطء مرتين، وشجّع الطفل دون ذكر أي خطأ.': 'The tutor said «بَطَّة» slowly twice and encouraged the child without mentioning any mistake.',
  'رسم صورة نحلة وعسل': 'Draw a bee and honey',
  'تسجيل نطق بطيء للفقرة الثانية': 'Record a slow reading of the second paragraph',
  'تبسيط 3 جمل طويلة': 'Simplify 3 long sentences',
  'تقسيم 8 كلمات إلى مقاطع': 'Split 8 words into syllables',
  'الكلمات المجردة تُفهم أفضل بصرياً.': 'Abstract words are understood better with pictures.',
  'الكلمات المجردة تُفهم أفضل بصرياً، والصورة تسبق النص.': 'Abstract words are understood better with pictures; the picture comes before the text.',
  'جملة طويلة فيها تشكيل كثيف.': 'A long sentence with heavy harakat.',
  'جملة طويلة فيها تشكيل كثيف؛ الصوت يسبق القراءة.': 'A long sentence with heavy harakat; the sound comes before reading.',
  'متوسط الكلمات في الجملة أعلى من مستوى الطفل.': 'Average sentence length is above the child’s level.',
  'متوسط الكلمات في الجملة أعلى من مستوى الطفل الحالي.': 'Average sentence length is above the child’s current level.',
  'تدريب الوعي الصوتي قبل القراءة.': 'Sound-awareness practice before reading.',
  'تدريب الوعي الصوتي قبل القراءة، مع ألوان للمقاطع.': 'Sound-awareness practice before reading, with coloured syllables.',
}
export const seedTextEn = (text) => SEED_TEXT_EN[text] || text
