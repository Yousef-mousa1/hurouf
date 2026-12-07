/**
 * The app's voice: ElevenLabs default voices, Jessica (English) and Roger (Arabic), through
 * the dev server (scripts/elevenlabsPlugin.js). Without a key it falls back to Chatterbox
 * Multilingual (MIT, by Resemble AI).
 *
 * Lines rendered ahead of time live in public/audio/bank and play offline. Any other line is
 * rendered by the Chatterbox server (server/avatar_server.py) when it is connected, in its
 * default voice or in a voice a parent recorded with consent. Nothing clones a real
 * celebrity or a protected character.
 *
 * VOICE_STYLES and VOICE_ENGINES stay as lists (with one entry each) because the settings
 * and the avatar studio render them as pickers.
 */
export const VOICE_STYLES = [
  {
    id: 'natural',
    name: 'طبيعي',
    tagline: 'Roger بالعربي و Jessica بالإنجليزي',
    note: 'صوت عربي واضح ومريح، مناسب للشرح والقراءة.',
    rate: null,
    pitch: null,
    icon: 'smile',
  },
]

export const getVoiceStyle = () => VOICE_STYLES[0]

export const VOICE_ENGINES = [
  {
    id: 'chatterbox',
    name: 'ElevenLabs',
    tagline: 'Roger بالعربي · Jessica بالإنجليزي',
    taglineEn: 'Roger in Arabic · Jessica in English',
    note: 'الجمل المسجَّلة تعمل بدون إنترنت. أي جملة جديدة تُقرأ بصوت ElevenLabs، وإن لم يتوفر فبصوت شاتربوكس، وإلا تظهر مكتوبة فقط.',
    noteEn: 'Recorded lines work offline. A new line is read with ElevenLabs, or Chatterbox when that is not available, or is shown as text only.',
    icon: 'sparkles',
    engine: 'chatterbox',
  },
]

export const getVoiceEngine = () => VOICE_ENGINES[0]

export const VOICE_PREVIEW_LINE = 'مرحبًا يا صديقي! أنا رفيقك، هيا نتعلّم الحروف معًا بهدوء.'
export const VOICE_PREVIEW_LINE_EN = 'Hello, my friend! I am your buddy. Let us learn the letters together, calmly.'

export default VOICE_STYLES
