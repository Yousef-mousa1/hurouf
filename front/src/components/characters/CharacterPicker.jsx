import { Check, EyeOff, Volume2 } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { listCharacters, localizeCharacter } from '../../data/characters'
import { hideCustomCharacter, useCustomCharacters } from '../../data/customCharacters'
import { chooseCharacter } from '../../lib/chooseCharacter'
import { pick, useI18n } from '../../i18n/useI18n'
import { cn } from '../../lib/utils'
import Character from '../art/Character'

/**
 * One picker for every character: the drawn ones, Nora and Adam, and every buddy made in
 * the app (family photo, realistic avatar). Choosing one makes it the companion, with its
 * face and its voice. «اسمع صوته» plays its voice without choosing it.
 *
 * size: 'large' (onboarding) | 'medium' (settings) | 'small' (parents' area).
 * canHide: parents can hide a buddy made in the app (it stays on the device).
 */
export default function CharacterPicker({ size = 'medium', canHide = false, onChosen, className }) {
  const app = useApp()
  const { settings, say, sfx } = app
  const { lang } = useI18n()
  useCustomCharacters() // re-render when a buddy is added or hidden
  const L = (ar, en) => pick(lang, ar, en)
  // Names follow the app's language; a character's own lines stay in the language it speaks.
  const all = listCharacters().map((raw) => ({ ...localizeCharacter(raw, lang), name: pick(lang, raw.name, raw.nameEn || raw.name) }))

  const art = size === 'large' ? 'h-20 w-20 sm:h-28 sm:w-28' : size === 'small' ? 'h-12 w-12' : 'h-16 w-16'
  const cols = size === 'small' ? 'grid-cols-3 sm:grid-cols-5' : size === 'large' ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3 sm:grid-cols-4'

  const hear = (item) => {
    sfx?.('pop')
    say({ text: item.lines.pickMe, icons: ['smile'], characterId: item.id })
  }

  const choose = (item) => {
    chooseCharacter(app, item.id)
    sfx?.('pop')
    say({ text: item.lines.pickMe, icons: ['smile'], characterId: item.id })
    onChosen?.(item)
  }

  return (
    <div className={cn('grid gap-2.5', cols, className)} role="radiogroup" aria-label={L('اختر الشخصية', 'Choose a character')}>
      {all.map((item) => {
        const active = settings.characterId === item.id
        return (
          <div
            key={item.id}
            className={cn(
              'relative flex flex-col overflow-hidden rounded-[1.6rem] border transition-all duration-500',
              active ? 'border-mintDeep/25 bg-mint/35 shadow-soft' : 'border-ink/[0.05] bg-paper/70',
            )}
          >
            <button
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={L(`الشخصية ${item.name}`, `Character ${item.name}`)}
              onClick={() => choose(item)}
              className="focus-ring flex min-h-[72px] flex-col items-center gap-1 p-2"
            >
              {item.face?.photo || (item.custom && item.image) ? (
                <img
                  src={item.face?.photo || item.image}
                  alt=""
                  draggable={false}
                  className={cn(art, 'select-none rounded-full object-cover shadow-sm')}
                />
              ) : (
                <Character character={item} expression={active ? 'encourage' : 'happy'} className={art} />
              )}
              <span className="text-xs font-semibold text-inkSoft">{item.name}</span>
              {item.fixedLang && (
                <span className="rounded-full bg-sky/40 px-2 py-0.5 text-[10px] font-bold text-ink" lang={item.fixedLang}>
                  {item.fixedLang === 'en' ? 'English' : 'عربي'}
                </span>
              )}
              {active && (
                <span className="absolute end-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-paper text-mintDeep shadow-sm">
                  <Check className="h-4 w-4" />
                </span>
              )}
            </button>
            <div className="flex border-t border-ink/[0.05]">
              <button
                type="button"
                onClick={() => hear(item)}
                aria-label={L(`اسمع صوت ${item.name}`, `Hear ${item.name}'s voice`)}
                className={cn('focus-ring flex flex-1 items-center justify-center gap-1 text-[11px] font-semibold text-inkSoft hover:bg-cream/70', size === 'small' ? 'min-h-[52px]' : 'min-h-[72px]')}
              >
                <Volume2 className="h-4 w-4" /> {L('اسمع صوته', 'Hear voice')}
              </button>
              {canHide && item.custom && (
                <button
                  type="button"
                  onClick={() => {
                    hideCustomCharacter(item.id)
                    // Hiding the chosen buddy hands the companion back to the first character.
                    if (active) chooseCharacter(app, 'noor')
                  }}
                  aria-label={L(`إخفاء ${item.name}`, `Hide ${item.name}`)}
                  title={L('يختفي من القائمة ويفضل محفوظ على الجهاز', 'Leaves the list, stays saved on this device')}
                  className="focus-ring flex min-h-[52px] w-12 items-center justify-center border-s border-ink/[0.05] text-inkFaint hover:bg-cream/70"
                >
                  <EyeOff className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
