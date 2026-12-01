import { ArrowRight, Camera, FlaskConical, Lightbulb, SlidersHorizontal, Snowflake, Star, Volume2, VolumeX, Wind } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import IconButton from './IconButton'
import CalmTimer from './CalmTimer'
import VoiceAssistant from '../voice/VoiceAssistant'
import { cn } from '../../lib/utils'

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

  return (
    <div className={cn('flex w-full items-center justify-between gap-2', className)}>
      <div className="flex items-center gap-2">
        {onBack && (
          <IconButton label="رجوع" voice="لنعد" icons={['arrow']} size={compact ? 'sm' : 'md'} onClick={onBack} tone="paper">
            <ArrowRight className="h-6 w-6" strokeWidth={1.9} />
          </IconButton>
        )}
        {showTimer && <CalmTimer minutes={minutes} sessionKey={sessionKey} onComplete={onTimerComplete} size={compact ? 68 : 78} muted={!settings.sound} />}
        <span className="hidden items-center gap-1.5 rounded-full bg-sun/55 px-3 py-2 text-sm font-semibold text-ink sm:flex" aria-label={`${progress.totalStars || 0} نجمة`}>
          <Star className="h-5 w-5 text-sunDeep" fill="currentColor" strokeWidth={0} />
          <span className="tabular-nums">{progress.totalStars || 0}</span>
        </span>
      </div>

      <div className="flex items-center justify-end gap-2">
        {onSimulate && (
          <IconButton label="محاكاة حالة الطفل — للكبار" voice="لوحة محاكاة للكبار فقط" icons={['sparkles']} size="sm" onClick={onSimulate} tone="ghost">
            <FlaskConical className="h-5 w-5 text-inkFaint" strokeWidth={1.8} />
          </IconButton>
        )}
        <IconButton
          label={settings.motion ? 'أوقف الحركة' : 'شغّل الحركة'}
          icons={['wind']}
          size={compact ? 'sm' : 'md'}
          onClick={() => {
            updateSettings({ motion: !settings.motion })
            sfx('tap')
            say({ text: settings.motion ? 'أوقفنا الحركة. كل شيء ثابت وهادئ.' : 'أعدنا الحركة الهادئة.', icons: ['wind'] })
          }}
          tone={settings.motion ? 'sky' : 'paper'}
          active={!settings.motion}
        >
          {settings.motion ? <Wind className="h-6 w-6" strokeWidth={1.8} /> : <Snowflake className="h-6 w-6" strokeWidth={1.8} />}
        </IconButton>
        <IconButton
          label={settings.sound ? 'أوقف الصوت' : 'شغّل الصوت'}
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
          <IconButton label="ساعدني بطريقة أخرى" voice="سأشرح بطريقة أخرى" icons={['lightbulb', 'image']} size={compact ? 'sm' : 'md'} onClick={onHelp} tone="sun">
            <Lightbulb className="h-6 w-6" strokeWidth={1.8} />
          </IconButton>
        )}
        {onOpenSettings && (
          <IconButton label="الإعدادات" icons={['palette']} size={compact ? 'sm' : 'md'} onClick={onOpenSettings} tone="paper">
            <SlidersHorizontal className="h-6 w-6" strokeWidth={1.8} />
          </IconButton>
        )}
        <VoiceAssistant compact={compact} onCommand={onVoiceCommand} />
        {settings.cameraEnabled && (
          <span
            className="flex h-[72px] min-w-[72px] items-center justify-center rounded-[1.4rem] border border-tealDeep/15 bg-teal/30 px-2 text-tealDeep"
            aria-label="كاميرا الانتباه مفعلة، المعالجة على الجهاز"
            title="الكاميرا مفعلة — المعالجة على الجهاز فقط"
          >
            <Camera className="h-6 w-6" strokeWidth={1.8} />
          </span>
        )}
      </div>
    </div>
  )
}
