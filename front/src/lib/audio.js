/**
 * Tiny, soft, optional sound effects. No assets required — WebAudio only.
 * Volume is intentionally low; the app never uses startling or sharp sounds.
 */
let ctx = null

function getCtx() {
  if (typeof window === 'undefined') return null
  const AudioCtx = window.AudioContext || window.webkitAudioContext
  if (!AudioCtx) return null
  if (!ctx) ctx = new AudioCtx()
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}

const RECIPES = {
  tap: { notes: [523.25], duration: 0.09, gain: 0.028, type: 'sine' },
  pop: { notes: [659.25, 783.99], duration: 0.12, gain: 0.03, type: 'sine' },
  chime: { notes: [523.25, 659.25, 783.99], duration: 0.22, gain: 0.035, type: 'sine' },
  stars: { notes: [659.25, 783.99, 1046.5], duration: 0.26, gain: 0.032, type: 'sine' },
  soft: { notes: [392, 523.25], duration: 0.2, gain: 0.022, type: 'triangle' },
}

export function playSfx(name = 'tap', enabled = true) {
  if (!enabled) return
  const recipe = RECIPES[name] || RECIPES.tap
  const audio = getCtx()
  if (!audio) return
  const now = audio.currentTime
  recipe.notes.forEach((freq, index) => {
    const osc = audio.createOscillator()
    const gain = audio.createGain()
    osc.type = recipe.type
    osc.frequency.setValueAtTime(freq, now + index * 0.055)
    gain.gain.setValueAtTime(0.0001, now + index * 0.055)
    gain.gain.exponentialRampToValueAtTime(recipe.gain, now + index * 0.055 + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.055 + recipe.duration)
    osc.connect(gain).connect(audio.destination)
    osc.start(now + index * 0.055)
    osc.stop(now + index * 0.055 + recipe.duration + 0.02)
  })
}
