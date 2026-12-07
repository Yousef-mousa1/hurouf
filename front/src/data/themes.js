/**
 * Calm, low-saturation palettes. `aura` colours are used for soft background blooms.
 */
export const THEMES = [
  {
    id: 'meadow',
    name: 'مرج',
    nameEn: 'Meadow',
    auraA: '#D5E8CB',
    auraB: '#C9E1EE',
    auraC: '#F8D9B8',
    base: '#FAF3E6',
    ink: '#34443E',
    accent: '#6D9E78',
    soft: '#EAF3E2',
  },
  {
    id: 'sky',
    name: 'سماء',
    nameEn: 'Sky',
    auraA: '#C9E1EE',
    auraB: '#DED0EC',
    auraC: '#F6E4A4',
    base: '#F7F3E8',
    ink: '#34434C',
    accent: '#6E9FB8',
    soft: '#E8F1F6',
  },
  {
    id: 'mint',
    name: 'نعناع',
    nameEn: 'Mint',
    auraA: '#CDE8DB',
    auraB: '#F6E4A4',
    auraC: '#C9E1EE',
    base: '#F8F4E8',
    ink: '#35453F',
    accent: '#4F8C80',
    soft: '#E9F3EE',
  },
  {
    id: 'dawn',
    name: 'فجر',
    nameEn: 'Dawn',
    auraA: '#F8D9B8',
    auraB: '#DED0EC',
    auraC: '#D5E8CB',
    base: '#FBF4E8',
    ink: '#463F48',
    accent: '#A98BA8',
    soft: '#F5EAF0',
  },
]

export const getTheme = (id) => THEMES.find((t) => t.id === id) || THEMES[0]

export const TEXT_SCALES = [0.95, 1.05, 1.18, 1.32]

export const READING_MODES = [
  { id: 'normal', label: 'قراءة عادية', labelEn: 'Normal reading', icon: 'lines' },
  { id: 'word', label: 'كلمة واحدة في كل مرة', labelEn: 'One word at a time', icon: 'oneWord' },
  { id: 'line', label: 'سطر واحد فقط', labelEn: 'One line only', icon: 'oneLine' },
  { id: 'none', label: 'بلا نص، بالصوت والصورة', labelEn: 'No text: sound and pictures', icon: 'noText' },
]
