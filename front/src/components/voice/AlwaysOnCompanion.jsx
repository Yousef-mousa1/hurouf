import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Ear, Loader2, Mic, MicOff } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { getCharacter, listCharacters, namesOf } from '../../data/characters'
import { useCustomCharacters } from '../../data/customCharacters'
import { chooseCharacter } from '../../lib/chooseCharacter'
import { translate } from '../../i18n/strings'
import { useI18n } from '../../i18n/useI18n'
import { handleUtterance } from '../../../../ai/agents/orchestrator'
import { createWakeListener, normalize, wakeWordSupported } from '../../services/wakeWord'
import { transcriptionConfig } from '../../services/platformRecognition'
import { cloneSpeech, isServerReady, playBlob, useAvatarServer } from '../../services/avatarServer'
import { cn } from '../../lib/utils'
import Character from '../art/Character'
import FaceTalker from '../avatar/FaceTalker'

const HIDDEN_ON = ['onboarding', 'dashboard', 'avatarLive', 'examAdmin']
const TAB_ID = Math.random().toString(36).slice(2)

/**
 * Chrome lets only one page use speech recognition at a time. When the app is open in two
 * tabs, they keep cutting each other off and neither hears the child. So only the tab the
 * child used last listens; it tells the other tabs to stop.
 */
function useOwnsMic() {
  const [owns, setOwns] = useState(() => typeof document === 'undefined' || document.visibilityState === 'visible')
  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const channel = 'BroadcastChannel' in window ? new BroadcastChannel('hurouf-mic') : null
    const claim = () => {
      if (document.visibilityState !== 'visible') return
      setOwns(true)
      channel?.postMessage({ claim: TAB_ID })
    }
    // A tab that is hidden or closed lets go, so a visible tab never stays deaf because of it.
    const release = () => channel?.postMessage({ release: TAB_ID })
    const onVisibility = () => {
      if (document.visibilityState === 'visible') claim()
      else {
        setOwns(false)
        release()
      }
    }
    if (channel) {
      channel.onmessage = (event) => {
        if (event.data?.claim && event.data.claim !== TAB_ID) setOwns(false)
        if (event.data?.release && event.data.release !== TAB_ID && document.visibilityState === 'visible') claim()
      }
    }
    claim()
    window.addEventListener('focus', claim)
    window.addEventListener('pointerdown', claim)
    window.addEventListener('pagehide', release)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('focus', claim)
      window.removeEventListener('pointerdown', claim)
      window.removeEventListener('pagehide', release)
      document.removeEventListener('visibilitychange', onVisibility)
      release()
      channel?.close()
    }
  }, [])
  return owns
}

/**
 * The companion that is always with the child.
 *
 * It floats in a corner of every child screen and listens for "هاي <name>" / "Hey <name>".
 * After the wake phrase, the next sentence goes to the orchestrator, which picks an agent,
 * a reply in the character's voice and an action (open a screen, repeat, slow down...).
 * Every decision is written to the parent's decision log.
 */
export default function AlwaysOnCompanion({ screen, onNavigate }) {
  const app = useApp()
  const { settings, updateSettings, character, avatarName, avatar, clips, say, speaking, videoPlaying, logDecision, progress, nextLesson, sfx } = app
  const customCharacters = useCustomCharacters()
  const server = useAvatarServer()
  const ownsMic = useOwnsMic()
  const { t, lang, language } = useI18n()
  const [listenState, setListenState] = useState('off')
  const [phase, setPhase] = useState('idle') // idle | awake | thinking
  const [heard, setHeard] = useState('')
  const [caption, setCaption] = useState('')
  const [unspoken, setUnspoken] = useState(null)
  const [decoding, setDecoding] = useState(false)
  const [errorCode, setErrorCode] = useState(null)
  const [speechConfig, setSpeechConfig] = useState(null)
  const [hostedConsent, setHostedConsent] = useState(() => sessionStorage.getItem('hurouf.hostedSpeechConsent') === '1')
  const captionTimer = useRef(null)
  const [faceClip, setFaceClip] = useState(null) // realistic talking video shown by the companion
  const [cloudSpeaking, setCloudSpeaking] = useState(false)
  const faceDone = useRef(null)
  const listenerRef = useRef(null)
  const historyRef = useRef([])
  const lastCharacter = useRef(settings.characterId)
  const replyRevision = useRef(0)
  const handlersRef = useRef({})

  const needsHostedConsent = Boolean(speechConfig?.hostedTranscription && !hostedConsent && settings.micEnabled)
  const enabled = Boolean(speechConfig && !needsHostedConsent && settings.wakeWord && settings.micEnabled)
  const hidden = HIDDEN_ON.includes(screen)

  useEffect(() => {
    let active = true
    transcriptionConfig().then(config => { if (active) setSpeechConfig(config) })
    return () => { active = false }
  }, [])

  const allowHostedMic = () => {
    if (!settings.micEnabled) return
    sessionStorage.setItem('hurouf.hostedSpeechConsent', '1')
    setHostedConsent(true)
    updateSettings({ wakeWord: true })
  }

  // Every character answers to its own names: "هاي نورا" wakes Nora even when Sami is on screen.
  const nameToId = useMemo(() => {
    const map = new Map()
    for (const item of listCharacters()) for (const n of namesOf(item)) map.set(normalize(n), item.id)
    if (avatarName) map.set(normalize(avatarName), settings.characterId)
    for (const n of namesOf(getCharacter(settings.characterId))) map.set(normalize(n), settings.characterId)
    return map
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.characterId, avatarName, customCharacters])
  const names = useMemo(() => [...nameToId.keys()], [nameToId])
  // Prefer the selected tutor's practice language, regardless of the interface language.
  const practiceLanguage = getCharacter(settings.characterId).fixedLang || lang
  const speechLangs = useMemo(() => {
    return practiceLanguage === 'en' ? ['en-US', 'ar-EG'] : ['ar-EG', 'en-US']
  }, [practiceLanguage])
  const calledRef = useRef(null) // the character just called by name, before the settings update lands
  const wakeLangRef = useRef(null)

  const context = useCallback(() => {
    const mistakes = progress.profile?.mistakes || {}
    const struggling = Object.entries(mistakes)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([letter]) => letter)
    return {
      screen,
      character: character.name,
      personality: character.personality,
      strugglingLetters: struggling,
      nextLesson: nextLesson?.lesson?.title || null,
      stars: progress.totalStars,
    }
  }, [screen, character, progress, nextLesson])

  // A realistic video (made on the avatar server) for this moment, if the parent made one.
  const momentVideo = useCallback(
    (moment) => {
      const id = avatar?.momentClips?.[moment]
      return id ? clips.find((clip) => clip.id === id && clip.url) : null
    },
    [avatar, clips],
  )

  const finishFace = useCallback(
    (reason) => {
      setFaceClip(null)
      const done = faceDone.current
      faceDone.current = null
      done?.(reason)
      if (reason !== 'ended') say({ text: t('companion.wake'), icons: ['ear'], tone: 'warm' })
    },
    [say, t],
  )

  const playFace = useCallback(
    (clip) =>
      new Promise((resolve) => {
        faceDone.current = resolve
        setFaceClip(clip)
      }),
    [],
  )

  // Replies use the cloned voice when the avatar server is connected; otherwise the normal voice.
  const speakReply = useCallback(
    async (text, characterId, forceSound = false, acknowledgement = false) => {
      const revision = replyRevision.current
      setUnspoken(null)
      const selected = getCharacter(characterId || settings.characterId)
      const muted = !forceSound && !settings.sound
      if (!muted && !acknowledgement && selected.custom && server.useVoice && server.voiceId && isServerReady(server)) {
        try {
          setPhase('thinking')
          const voiceLang = /\p{Script=Arabic}/u.test(text) ? 'ar' : 'en'
          const audio = await cloneSpeech(text, voiceLang, { timeoutMs: 20000 })
          if (revision !== replyRevision.current) return
          setCloudSpeaking(true)
          const result = await playBlob(audio)
          setCloudSpeaking(false)
          if (result === 'ended') return
        } catch {
          setCloudSpeaking(false)
        }
      }
      if (revision !== replyRevision.current) return
      const reason = await say({ text, icons: ['chat', 'heart'], tone: 'warm', characterId: selected.id, companionReply: true, acknowledgement, muted })
      if (revision === replyRevision.current && (reason === 'silent' || (muted && reason !== 'cancelled'))) setUnspoken({ text, characterId: selected.id })
    },
    [server, say, settings.characterId, settings.sound],
  )

  const onUtterance = useCallback(
    async (text, heardLang) => {
      const revision = ++replyRevision.current
      listenerRef.current?.pause({ keepCapture: true })
      setHeard(text)
      setPhase('thinking')
      // Answer in the language the child spoke, whatever the app's language is.
      const characterId = calledRef.current || undefined
      const spoke = /[\u0600-\u06ff]/.test(text) ? 'ar' : /[a-z]/i.test(text) ? 'en' : heardLang?.startsWith('en') ? 'en' : 'ar'
      const replyLang = getCharacter(characterId || settings.characterId).fixedLang || spoke
      console.debug('[companion] heard', { text, heardLang, replyLang, characterId })
      logDecision('perception', lang === 'en' ? `Heard: "${text}"` : `سمع الطفل يقول: «${text}»`, { source: 'wake-word' })
      const result = await handleUtterance({ text, lang: replyLang, context: context(), history: historyRef.current, signal: AbortSignal.timeout(12000) })
      if (revision !== replyRevision.current) return
      console.debug('[companion] reply', { source: result.source, agent: result.agent, reply: result.reply })
      historyRef.current = [...historyRef.current, { child: text, reply: result.reply }].slice(-6)
      logDecision(
        'orchestrator',
        lang === 'en'
          ? `Sent the request to the ${result.agent} agent (${result.source === 'llm' ? 'AI' : 'offline rules'}).`
          : `حوّل الطلب لوكيل ${result.agent} (${result.source === 'llm' ? 'ذكاء اصطناعي' : 'قواعد بدون إنترنت'}).`,
      )
      logDecision(result.agent, result.reason)
      try {
        await speakReply(result.reply, characterId)
      } finally {
        if (revision === replyRevision.current) setPhase('idle')
      }
      if (revision !== replyRevision.current) return
      calledRef.current = null
      setHeard('')
      const action = result.action || {}
      if (action.type === 'navigate' && action.to && action.to !== screen) onNavigate?.(action.to)
      if (action.type === 'command' && action.command) {
        window.dispatchEvent(new CustomEvent('hurouf:voice-command', { detail: { command: action.command, transcript: text } }))
      }
    },
    [lang, context, logDecision, speakReply, onNavigate, screen, settings.characterId],
  )

  handlersRef.current = {
    speechConfig,
    onWake: (name, heardLang) => {
      setPhase('awake')
      setHeard('')
      sfx('pop')
      const id = name ? nameToId.get(name) : null
      console.debug('[companion] wake', { name, heardLang, id })
      if (id && id !== settings.characterId) {
        // Another character was called by name: it becomes the companion and answers.
        chooseCharacter(app, id)
        logDecision('companion', lang === 'en' ? `Switched to ${getCharacter(id).nameEn || getCharacter(id).name}, who was called by name.` : `اتنادى ${getCharacter(id).name} باسمه، فبقى هو الرفيق.`, { source: 'wake-word' })
      }
      calledRef.current = id || null
      wakeLangRef.current = heardLang
    },
    // The name was called on its own: answer out loud so the child knows we heard.
    onAwait: async () => {
      const revision = replyRevision.current
      listenerRef.current?.pause({ keepCapture: true })
      setPhase('acknowledging')
      logDecision('companion', lang === 'en' ? 'Heard its name and answered.' : 'سمع اسمه ورد على الطفل.', { source: 'wake-word' })
      const selected = getCharacter(calledRef.current || settings.characterId)
      const clip = selected.voice.source === 'mentor' ? null : momentVideo('wake')
      const heardLang = wakeLangRef.current
      const answerLang = selected.fixedLang || (heardLang ? (heardLang.startsWith('en') ? 'en' : 'ar') : lang)
      try {
        if (clip) await playFace(clip)
        else await speakReply(translate(answerLang, 'companion.wake'), calledRef.current || undefined, false, true)
      } finally {
        if (revision === replyRevision.current) setPhase('awake')
      }
    },
    onHeard: (text) => {
      setCaption(text)
      setDecoding(false)
      setErrorCode(null)
      if (captionTimer.current) clearTimeout(captionTimer.current)
      captionTimer.current = setTimeout(() => setCaption(''), 5000)
    },
    onSpeechStart: () => setDecoding(true),
    onError: (code) => { setDecoding(false); setErrorCode(code) },
    onUtterance,
  }

  // Create the listener once; it calls through refs so it always sees fresh handlers.
  useEffect(() => {
    const listener = createWakeListener({
      names,
      lang: speechLangs,
      getConfig: () => handlersRef.current.speechConfig,
      onWake: (name, heardLang) => handlersRef.current.onWake?.(name, heardLang),
      onAwait: () => handlersRef.current.onAwait?.(),
      onHeard: (text, isFinal) => handlersRef.current.onHeard?.(text, isFinal),
      onSpeechStart: () => handlersRef.current.onSpeechStart?.(),
      onError: (code) => handlersRef.current.onError?.(code),
      onUtterance: (text, heardLang) => handlersRef.current.onUtterance?.(text, heardLang),
      onState: (next) => {
        setListenState(next)
        if (next === 'paused' || next === 'off') setDecoding(false)
        if (next === 'listening' || next === 'awaiting') setErrorCode(null)
        if (next === 'listening') setPhase((p) => (p === 'awake' ? 'idle' : p))
      },
    })
    listenerRef.current = listener
    return () => {
      listener.stop()
      if (captionTimer.current) clearTimeout(captionTimer.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (lastCharacter.current === settings.characterId) return
    lastCharacter.current = settings.characterId
    historyRef.current = []
    if (calledRef.current !== settings.characterId) {
      replyRevision.current += 1
      setUnspoken(null)
      calledRef.current = null
      listenerRef.current?.resetConversation()
      setPhase('idle')
    }
  }, [settings.characterId])

  useEffect(() => listenerRef.current?.setNames(names), [names])
  useEffect(() => listenerRef.current?.setLang(speechLangs), [speechLangs])

  // Typed transcripts take the same path as speech (used by tests: "هاي باني ازيك").
  useEffect(() => {
    const onSimulate = (event) => listenerRef.current?.simulate(event.detail?.text || '', event.detail?.lang)
    window.addEventListener('hurouf:simulate-heard', onSimulate)
    return () => window.removeEventListener('hurouf:simulate-heard', onSimulate)
  }, [])

  useEffect(() => {
    const listener = listenerRef.current
    if (!listener) return
    if (enabled) listener.start()
    else listener.stop()
  }, [enabled])

  // Do not listen to ourselves: pause while the companion talks or a video plays.
  useEffect(() => {
    const listener = listenerRef.current
    if (!listener || !enabled) return
    if (!ownsMic || hidden) listener.pause()
    else if (speaking || videoPlaying || faceClip || cloudSpeaking || phase === 'thinking' || phase === 'acknowledging') {
      listener.pause({ keepCapture: !videoPlaying })
    } else listener.resume()
  }, [ownsMic, hidden, speaking, videoPlaying, faceClip, cloudSpeaking, phase, enabled])

  if (hidden) return null

  const supported = wakeWordSupported()
  const status =
    needsHostedConsent ? t('companion.hostedSpeechNotice')
      : !supported ? t('companion.unsupported')
      : listenState === 'denied' ? t('companion.denied')
        : !enabled ? t('companion.off')
          : listenState === 'error' && errorCode === 'audio-capture' ? t('companion.noMic')
            : listenState === 'error' && errorCode === 'local-transcription' ? t('companion.localError')
            : listenState === 'error' ? t('companion.network')
          : listenState === 'preparing' ? t('companion.preparing')
          : phase === 'acknowledging' ? t('companion.waitForMic')
          : phase === 'thinking' || decoding ? t('companion.thinking')
            : phase === 'awake' || listenState === 'awaiting' ? t('companion.listening')
              : t('companion.callMe', { name: character.name })

  const live = enabled && supported && listenState !== 'denied' && listenState !== 'error'
  const awake = phase === 'awake' || listenState === 'awaiting'
  const problem = !supported || listenState === 'denied' || listenState === 'error'

  // Tapping the character is the same as calling its name (and turns listening back on).
  const talk = () => {
    if (!supported || needsHostedConsent || !speechConfig) return
    if (!settings.wakeWord) updateSettings({ wakeWord: true })
    if (!settings.micEnabled) {
      say({ text: lang === 'en' ? 'The microphone is off. A parent can turn it on.' : 'الميكروفون مقفول. ولي الأمر يقدر يشغّله.', icons: ['lock', 'mic'] })
      return
    }
    listenerRef.current?.start()
    listenerRef.current?.wake()
  }

  return (
    <div className="pointer-events-none fixed bottom-3 z-[55] flex items-end gap-2 [inset-inline-start:0.75rem] sm:bottom-5 sm:[inset-inline-start:1.25rem]">
      <motion.div
        className="pointer-events-auto relative"
        animate={awake ? { scale: 1.08, y: -4 } : { scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 220, damping: 18 }}
      >
        <span
          className={cn(
            'absolute inset-1 rounded-full blur-md transition-colors duration-500',
            awake ? 'bg-teal/60' : phase === 'thinking' ? 'bg-lilac/60' : 'bg-cream/80',
          )}
          aria-hidden="true"
        />
        <button
          type="button"
          onClick={talk}
          aria-label={t('companion.tapToTalk', { name: character.name })}
          title={status}
          className="focus-ring relative block h-16 w-16 rounded-full border border-ink/[0.06] bg-paper/90 p-1 shadow-lift sm:h-24 sm:w-24"
        >
          {cloudSpeaking && server.photoThumb ? (
            <img src={server.photoThumb} alt="" className="talking h-full w-full rounded-full object-cover" style={{ animation: 'talkBob 0.5s ease-in-out infinite' }} />
          ) : character.face?.type === 'sprite' ? (
            <FaceTalker face={character.face} characterId={character.id} alt={character.name} rounded="rounded-full" className="h-full w-full" />
          ) : (
            <Character character={character} expression={phase === 'thinking' ? 'think' : 'happy'} speaking={speaking || cloudSpeaking} className="h-full w-full" />
          )}
          {live && !awake && <span className="pulse-soft absolute inset-0 rounded-full border border-mintDeep/30" aria-hidden="true" />}
        </button>
        <button
          type="button"
          onClick={() => { if (!needsHostedConsent) updateSettings({ wakeWord: !settings.wakeWord }) }}
          aria-label={settings.wakeWord ? t('companion.pause') : t('companion.resume')}
          aria-pressed={settings.wakeWord}
          className={cn(
            'focus-ring absolute -bottom-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-paper shadow-sm [inset-inline-end:-0.35rem]',
            live ? (awake ? 'bg-tealDeep text-paper' : 'bg-mint text-mintDeep') : problem ? 'bg-coral text-ink' : 'bg-sand text-inkFaint',
          )}
        >
          <span aria-hidden="true">
            {phase === 'thinking' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : live ? (
              awake ? <Ear className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />
            ) : (
              <MicOff className="h-3.5 w-3.5" />
            )}
          </span>
        </button>
      </motion.div>

      {needsHostedConsent && (
        <div className="pointer-events-auto mb-3 max-w-60 rounded-[1.3rem] bg-paper px-3 py-2 text-xs text-inkSoft shadow-soft">
          <p>{t('companion.hostedSpeechNotice')}</p>
          <button type="button" className="focus-ring mt-1 min-h-10 rounded-full bg-teal/30 px-3 font-bold text-ink" onClick={allowHostedMic}>
            {t('companion.enableHostedSpeech')}
          </button>
        </div>
      )}

      <AnimatePresence>
        {faceClip && (
          <motion.div
            key={`face-${faceClip.id}`}
            initial={{ opacity: 0, scale: 0.9, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="pointer-events-auto absolute bottom-full mb-2 w-40 overflow-hidden rounded-[1.6rem] border-4 border-paper bg-ink/10 shadow-lift [inset-inline-start:0] sm:w-56"
          >
            <video
              src={faceClip.url}
              playsInline
              ref={(el) => {
                if (!el || el.dataset.started) return
                el.dataset.started = '1'
                // The browser can block a video with sound; then fall back to the normal voice.
                el.play().catch(() => finishFace('blocked'))
              }}
              className="block aspect-square w-full object-cover"
              onEnded={() => finishFace('ended')}
              onError={() => finishFace('error')}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {!needsHostedConsent && (
          <motion.div
            key={phase + heard + listenState}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            className="pointer-events-auto mb-3 max-w-[15rem] rounded-[1.3rem] border border-ink/[0.06] bg-paper/95 px-3 py-2 text-xs font-semibold text-inkSoft shadow-soft"
            aria-hidden={unspoken ? undefined : true}
          >
              <span className={cn('block', problem && 'text-coralDeep')}>{status}</span>
            {live && !awake && phase === 'idle' && !caption && (
              <span className="mt-0.5 block text-[11px] font-medium text-inkFaint">{t('companion.tapHint')}</span>
            )}
            {heard && phase !== 'awake' ? (
              <span className="mt-1 block text-[11px] font-medium text-inkFaint">«{heard}»</span>
            ) : caption ? (
              <span className="mt-1 block text-[11px] font-medium text-inkFaint" dir="auto">
                {t('companion.heardPrefix')} «{caption}»
              </span>
            ) : null}
            {unspoken && (
              <div className="mt-2 space-y-2 border-t border-ink/10 pt-2">
                <p dir="auto" className="text-xs font-medium leading-relaxed text-ink">{unspoken.text}</p>
                <button type="button" className="focus-ring min-h-11 rounded-xl bg-teal/30 px-3 text-xs font-bold text-ink" onClick={async () => {
                  if (!settings.sound) updateSettings({ sound: true })
                  setPhase('thinking')
                  try { await speakReply(unspoken.text, unspoken.characterId, true) }
                  finally { setPhase('idle') }
                }}>
                  {lang === 'en' ? 'Hear the reply' : 'اسمع الرد'}
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      <span className="sr-only" role="status" aria-live="polite">{status}</span>
    </div>
  )
}
