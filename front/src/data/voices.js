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
    tagline: 'صوت الشخصية المختارة',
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
    name: 'صوت الرفيق',
    tagline: 'اختار الشخصية عشان تسمع صوتها',
    taglineEn: 'Choose a character to hear their voice',
    note: 'الشخصيات الجاهزة لها أصوات مختلفة. لو خدمة الصوت مش متاحة، ممكن الجهاز يقرأ الرد بصوت بديل.',
    noteEn: 'Built-in characters have distinct voices. If the voice service is unavailable, the device may read the reply with a fallback voice.',
    icon: 'sparkles',
    engine: 'chatterbox',
  },
]

export const getVoiceEngine = () => VOICE_ENGINES[0]

export const VOICE_PREVIEW_LINE = 'مرحبًا يا صديقي! أنا رفيقك، هيا نتعلّم الحروف معًا بهدوء.'
export const VOICE_PREVIEW_LINE_EN = 'Hello, my friend! I am your buddy. Let us learn the letters together, calmly.'

export default VOICE_STYLES
