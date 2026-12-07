/**
 * PhotoTalker: a real photo that talks, in the browser, with no GPU server.
 *
 * One still photo (base.jpg) plus patches cut from expression photos of the same person
 * (public/avatars/<id>/: mouth_open.png with real teeth, eyes_closed.png with the full
 * eyelid) placed by face.json. While the app speaks, the mouth follows the loudness of the
 * voice (Web Audio analyser on the speaking <audio>), the eyes blink with the whole lid, and
 * the head moves a little. The freeze-motion setting stops the blink and the head motion;
 * the mouth still follows speech.
 *
 * Patches are made by matching the expression crops to the photo and colour-matching them,
 * so the open mouth and the closed eyes line up with the face.
 */
import { useEffect, useRef, useState } from 'react'
import { subscribeSpeechAudio, subscribeTts } from '../../services/tts'
import { cn } from '../../lib/utils'

let audioContext = null
const analysers = new WeakMap()

function analyserFor(audio) {
  if (analysers.has(audio)) return analysers.get(audio)
  let result = null
  try {
    // captureStream taps the sound without rerouting it, so speech plays even if the
    // AudioContext is still suspended. Safari has no captureStream: the mouth then flaps.
    const capture = audio.captureStream || audio.mozCaptureStream
    if (capture) {
      audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)()
      if (audioContext.state === 'suspended') audioContext.resume().catch(() => {})
      const source = audioContext.createMediaStreamSource(capture.call(audio))
      const analyser = audioContext.createAnalyser()
      analyser.fftSize = 512
      analyser.smoothingTimeConstant = 0.35
      source.connect(analyser)
      result = analyser
    }
  } catch {
    result = null
  }
  analysers.set(audio, result)
  return result
}

export default function PhotoTalker({ face = '/avatars/nora/', still = false, className, alt = '' }) {
  const [layout, setLayout] = useState(null)
  const mouthRef = useRef(null)
  const eyesRef = useRef(null)
  const headRef = useRef(null)
  const audioRef = useRef(null)
  const speakingRef = useRef(false)
  const stillRef = useRef(still)
  stillRef.current = still

  useEffect(() => {
    let alive = true
    fetch(`${face}face.json`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => alive && setLayout(data))
      .catch(() => alive && setLayout(null))
    return () => {
      alive = false
    }
  }, [face])

  useEffect(() => {
    const offAudio = subscribeSpeechAudio((audio) => {
      audioRef.current = audio
      analyserFor(audio)
    })
    const offTts = subscribeTts((state) => {
      speakingRef.current = state.speaking
      if (!state.speaking) audioRef.current = null
    })
    return () => {
      offAudio()
      offTts()
    }
  }, [])

  useEffect(() => {
    if (!layout) return undefined
    let frame = 0
    let open = 0
    let nextBlink = performance.now() + 1500 + Math.random() * 2500
    let blinkStart = -1
    const data = new Uint8Array(256)
    const tick = (now) => {
      // Mouth: loudness of the voice → how open. Fast to open, a bit slower to close.
      let target = 0
      const audio = audioRef.current
      if (speakingRef.current && audio && !audio.paused) {
        const analyser = analysers.get(audio)
        if (analyser) {
          analyser.getByteTimeDomainData(data)
          let sum = 0
          for (let i = 0; i < data.length; i++) {
            const v = (data[i] - 128) / 128
            sum += v * v
          }
          const rms = Math.sqrt(sum / data.length)
          target = Math.min(1, Math.max(0, (rms - 0.025) * 4.5))
        } else {
          target = 0.35 + 0.35 * Math.abs(Math.sin(now / 95)) * Math.abs(Math.sin(now / 230))
        }
      }
      open += (target - open) * (target > open ? 0.55 : 0.3)
      if (mouthRef.current) {
        const shown = open < 0.04 ? 0 : Math.min(1, open * 1.15)
        mouthRef.current.style.opacity = String(shown)
        mouthRef.current.style.transform = `scaleY(${0.72 + 0.28 * open})`
      }

      // Blink: the whole lid closes for ~140 ms every 2.5–6 s.
      const moving = !stillRef.current
      if (moving && blinkStart < 0 && now >= nextBlink) blinkStart = now
      let lid = 0
      if (blinkStart >= 0) {
        const t = (now - blinkStart) / 140
        lid = t < 0.5 ? t * 2 : t < 1 ? 1 : t < 1.6 ? 1 - (t - 1) / 0.6 : 0
        if (t >= 1.6) {
          blinkStart = -1
          nextBlink = now + 2500 + Math.random() * 3500
        }
      }
      if (eyesRef.current) eyesRef.current.style.opacity = String(lid)

      // Head: slow small sway, a little livelier while speaking.
      if (headRef.current) {
        if (moving) {
          const amp = speakingRef.current ? 1 : 0.5
          const rot = Math.sin(now / 1700) * 1.1 * amp + Math.sin(now / 610) * 0.35 * open
          const dy = Math.sin(now / 2300) * 1.2 * amp - open * 0.8
          headRef.current.style.transform = `translateY(${dy.toFixed(2)}px) rotate(${rot.toFixed(2)}deg)`
        } else headRef.current.style.transform = 'none'
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [layout])

  const part = (name) => {
    const p = layout?.parts?.[name]
    if (!p) return { display: 'none' }
    return { left: `${p.x * 100}%`, top: `${p.y * 100}%`, width: `${p.w * 100}%`, height: `${p.h * 100}%` }
  }

  return (
    <div className={cn('relative aspect-square overflow-hidden rounded-[2rem] bg-cream', className)}>
      <div ref={headRef} className="absolute inset-0 origin-[50%_85%] will-change-transform">
        <img src={`${face}base.jpg`} alt={alt} draggable={false} className="absolute inset-0 h-full w-full select-none object-cover" />
        <img
          ref={mouthRef}
          src={`${face}mouth_open.png`}
          alt=""
          aria-hidden
          draggable={false}
          className="pointer-events-none absolute select-none"
          style={{ ...part('mouth_open'), opacity: 0, transformOrigin: '50% 28%' }}
        />
        <img
          ref={eyesRef}
          src={`${face}eyes_closed.png`}
          alt=""
          aria-hidden
          draggable={false}
          className="pointer-events-none absolute select-none"
          style={{ ...part('eyes_closed'), opacity: 0 }}
        />
      </div>
    </div>
  )
}
