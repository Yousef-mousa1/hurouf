import { ArrowRight, Camera, FlaskConical, Lightbulb, SlidersHorizontal, Snowflake, Star, Volume2, VolumeX, Wind } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import IconButton from './IconButton'
import CalmTimer from './CalmTimer'
import VoiceAssistant from '../voice/VoiceAssistant'
import { cn } from '../../lib/utils'
import { pick, useI18n } from '../../i18n/useI18n'

/**
 * Shared child-facing header. Every control is icon-only; labels are spoken and available
 * to screen readers. The microphone always sits within reach.
 */
export default function TopBar({
  onBack,
  onOpenSettings,
  onHelp,
  onSimulate,
  onTimerComplete,
  onVoiceCommand,
  showTimer = true,
  minutes = 6,
  sessionKey = 'lesson',
  className,
  compact = false,
}) {
  const { settings, updateSettings, progress, say, sfx } = useApp()
  const { lang } = useI18n()
  const L = (ar, en) => pick(lang, ar, en)

  return (
    <div className={cn('flex w-full items-center justify-between gap-2', className)}>
      <div className="flex items-center gap-2">
        {onBack && (
          <IconButton label={L('رجوع', 'Back')} voice={L('لنعد', 'Let us go back')} icons={['arrow']} size={compact ? 'sm' : 'md'} onClick={onBack} tone="paper">
            <ArrowRight className="h-6 w-6 ltr:rotate-180" strokeWidth={1.9} />
          </IconButton>
        )}
        {showTimer && <CalmTimer minutes={minutes} sessionKey={sessionKey} onComplete={onTimerComplete} size={compact ? 68 : 78} muted={!settings.sound} />}
        <span className="hidden items-center gap-1.5 rounded-full bg-sun/55 px-3 py-2 text-sm font-semibold text-ink sm:flex" aria-label={L(`${progress.totalStars || 0} نجمة`, `${progress.totalStars || 0} stars`)}>
          <Star className="h-5 w-5 text-sunDeep" fill="currentColor" strokeWidth={0} />
          <span className="tabular-nums">{progress.totalStars || 0}</span>
        </span>
      </div>

      <div className="flex items-center justify-end gap-2">
        {onSimulate && (
          <IconButton label={L('محاكاة حالة الطفل — للكبار', 'Simulate the child state (adults)')} voice={L('لوحة محاكاة للكبار فقط', 'A simulation panel for adults only')} icons={['sparkles']} size="sm" onClick={onSimulate} tone="ghost">
            <FlaskConical className="h-5 w-5 text-inkFaint" strokeWidth={1.8} />
          </IconButton>
        )}
        <IconButton
          label={settings.motion ? L('أوقف الحركة', 'Stop motion') : L('شغّل الحركة', 'Turn motion on')}
          icons={['wind']}
          size={compact ? 'sm' : 'md'}
          onClick={() => {
            updateSettings({ motion: !settings.motion })
            sfx('tap')
            say({ text: settings.motion ? L('أوقفنا الحركة. كل شيء ثابت وهادئ.', 'Motion is off. Everything is still and calm.') : L('أعدنا الحركة الهادئة.', 'Calm motion is back.'), icons: ['wind'] })
          }}
          tone={settings.motion ? 'sky' : 'paper'}
          active={!settings.motion}
        >
          {settings.motion ? <Wind className="h-6 w-6" strokeWidth={1.8} /> : <Snowflake className="h-6 w-6" strokeWidth={1.8} />}
        </IconButton>
        <IconButton
          label={settings.sound ? L('أوقف الصوت', 'Sound off') : L('شغّل الصوت', 'Sound on')}
          icons={['ear']}
          size={compact ? 'sm' : 'md'}
          onClick={() => {
            updateSettings({ sound: !settings.sound })
            if (!settings.sound) sfx('chime')
          }}
          tone={settings.sound ? 'mint' : 'paper'}
        >
          {settings.sound ? <Volume2 className="h-6 w-6" strokeWidth={1.8} /> : <VolumeX className="h-6 w-6" strokeWidth={1.8} />}
        </IconButton>
        {onHelp && (
          <IconButton label={L('ساعدني بطريقة أخرى', 'Help me another way')} voice={L('سأشرح بطريقة أخرى', 'I will explain another way')} icons={['lightbulb', 'image']} size={compact ? 'sm' : 'md'} onClick={onHelp} tone="sun">
            <Lightbulb className="h-6 w-6" strokeWidth={1.8} />
          </IconButton>
        )}
        {onOpenSettings && (
          <IconButton label={L('الإعدادات', 'Settings')} icons={['palette']} size={compact ? 'sm' : 'md'} onClick={onOpenSettings} tone="paper">
            <SlidersHorizontal className="h-6 w-6" strokeWidth={1.8} />
          </IconButton>
        )}
        <VoiceAssistant compact={compact} onCommand={onVoiceCommand} />
        {settings.cameraEnabled && (
          <span
            className="flex h-[72px] min-w-[72px] items-center justify-center rounded-[1.4rem] border border-tealDeep/15 bg-teal/30 px-2 text-tealDeep"
            aria-label={L('كاميرا الانتباه مفعلة، المعالجة على الجهاز', 'Attention camera on, processed on this device')}
            title={L('الكاميرا مفعلة — المعالجة على الجهاز فقط', 'Camera on: processed only on this device')}
          >
            <Camera className="h-6 w-6" strokeWidth={1.8} />
          </span>
        )}
      </div>
    </div>
  )
}
