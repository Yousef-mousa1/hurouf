import { useCallback, useEffect } from 'react'
import { useApp } from '../context/AppContext'
import { getLanguage, translate } from './strings'

/**
 * useI18n() — the current language, a translator, and a setter.
 * The language lives in settings (localStorage), so it survives reloads.
 */
export function useI18n() {
  const { settings, updateSettings } = useApp()
  const lang = settings.language || 'ar'
  const language = getLanguage(lang)
  const t = useCallback((key, vars) => translate(lang, key, vars), [lang])
  const setLang = useCallback((id) => updateSettings({ language: id }), [updateSettings])
  return { lang, language, dir: language.dir, t, setLang }
}

/** Keeps <html lang dir> in step with the chosen language. Mount once at the root. */
export function useDocumentLanguage() {
  const { lang, dir } = useI18n()
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = dir
  }, [lang, dir])
}

/** Pick the right field from an object that has Arabic and English variants. */
export const pick = (lang, ar, en) => (lang === 'en' && en ? en : ar)
