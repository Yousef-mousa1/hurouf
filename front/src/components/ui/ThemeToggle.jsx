import { Moon, Sun } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { pick, useI18n } from '../../i18n/useI18n'

export default function ThemeToggle() {
  const { settings, updateSettings } = useApp()
  const { lang } = useI18n()
  const dark = settings.appearance === 'dark'
  const label = pick(lang, 'الوضع الداكن', 'Dark mode')
  return (
    <button
      type="button"
      aria-pressed={dark}
      aria-label={label}
      title={label}
      onClick={() => updateSettings({ appearance: dark ? 'light' : 'dark' })}
      className="focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-ink/10 bg-paper px-3 text-xs font-bold text-ink"
    >
      {dark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
      <span className="hidden sm:inline">{label}</span>
    </button>
  )
}
