import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Small MediaRecorder wrapper for the child's own voice.
 * Recordings stay in memory until the parent explicitly saves them with the avatar.
 */
export function useAudioRecorder({ maxSeconds = 12 } = {}) {
  const [status, setStatus] = useState('idle') // idle | requesting | recording | error
  const [error, setError] = useState(null)
  const [clip, setClip] = useState(null) // { url, blob, seconds }
  const recorderRef = useRef(null)
  const streamRef = useRef(null)
  const chunksRef = useRef([])
  const timerRef = useRef(null)
  const startedAtRef = useRef(0)

  const stopTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
  }, [])

  const stop = useCallback(() => {
    const recorder = recorderRef.current
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop()
      } catch {
        /* no-op */
      }
    }
  }, [])

  const start = useCallback(async () => {
    if (status === 'recording' || status === 'requesting') return
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setStatus('error')
      setError('هذا الجهاز لا يدعم تسجيل الصوت.')
      return
    }

    setError(null)
    setStatus('requesting')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const mimeType = MediaRecorder.isTypeSupported?.('audio/webm') ? 'audio/webm' : ''
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      recorderRef.current = recorder
      chunksRef.current = []

      recorder.ondataavailable = (event) => {
        if (event.data?.size) chunksRef.current.push(event.data)
      }
      recorder.onstop = () => {
        if (timerRef.current) clearTimeout(timerRef.current)
        timerRef.current = null
        stopTracks()
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        const seconds = Math.min(maxSeconds, (Date.now() - startedAtRef.current) / 1000)
        if (blob.size > 0) {
          setClip((previous) => {
            if (previous?.url) URL.revokeObjectURL(previous.url)
            return { url: URL.createObjectURL(blob), blob, seconds }
          })
        }
        setStatus('idle')
      }

      startedAtRef.current = Date.now()
      recorder.start()
      setStatus('recording')
      timerRef.current = setTimeout(() => {
        try {
          if (recorder.state !== 'inactive') recorder.stop()
        } catch {
          /* no-op */
        }
      }, maxSeconds * 1000)
    } catch (err) {
      stopTracks()
      setStatus('error')
      setError(
        err?.name === 'NotAllowedError'
          ? 'لم يُسمح باستخدام الميكروفون. يمكنك اختيار صوت جاهز بدلاً منه.'
          : 'تعذّر تشغيل الميكروفون. جرّب مرة أخرى.',
      )
    }
  }, [maxSeconds, status, stopTracks])

  const clear = useCallback(() => {
    setClip((previous) => {
      if (previous?.url) URL.revokeObjectURL(previous.url)
      return null
    })
  }, [])

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      const recorder = recorderRef.current
      if (recorder && recorder.state !== 'inactive') {
        try {
          recorder.stop()
        } catch {
          /* no-op */
        }
      }
      stopTracks()
    }
  }, [stopTracks])

  return { status, error, clip, start, stop, clear }
}

export default useAudioRecorder
