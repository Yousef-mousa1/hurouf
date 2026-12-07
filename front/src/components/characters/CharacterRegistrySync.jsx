import { useEffect } from 'react'
import { useApp } from '../../context/AppContext'
import { CHARACTERS } from '../../data/characters'
import { findCustomCharacter, getCustomCharacters, photoKey, saveCustomCharacter } from '../../data/customCharacters'

const BUILTIN_PHOTOS = new Set(CHARACTERS.map((c) => c.face?.photo).filter(Boolean))

/**
 * Keeps the character list in step with what the parent makes in the buddy studio:
 * a family photo (with its mouth spot, name and voice) or a realistic video avatar becomes a
 * character of its own, so it shows up in every picker at once and stays there even after
 * another character is chosen. Renders nothing.
 */
export default function CharacterRegistrySync() {
  const { avatar, settings, updateSettings } = useApp()

  useEffect(() => {
    if (!avatar) return
    const photo = avatar.type === 'photo' && avatar.photo && !BUILTIN_PHOTOS.has(avatar.photo) ? avatar.photo : null
    const clipId = avatar.videoClipId || null
    if (!photo && !clipId) return
    // The same buddy keeps one entry: matched by its photo, else by its video.
    const id = photo ? `photo-${photoKey(photo)}` : `video-${clipId}`
    const existing = findCustomCharacter(id) || (clipId && getCustomCharacters({ hidden: true }).find((c) => c.clipId === clipId))
    // A buddy the parent hid stays hidden.
    if (existing?.hidden) return
    const name = avatar.relationship || existing?.name || ''
    const entry = {
      id: existing?.id || id,
      kind: clipId ? 'server' : 'photo',
      name: name || 'رفيقي',
      nameEn: existing?.nameEn || name || 'My buddy',
      photo: photo || existing?.photo || null,
      mouth: avatar.mouth,
      clipId,
      ownVoice: avatar.ownVoice || null,
      voiceStyle: avatar.voiceStyle,
      source: clipId ? 'avatar-server' : 'family-photo',
    }
    const same =
      existing &&
      existing.name === entry.name &&
      existing.photo === entry.photo &&
      existing.clipId === entry.clipId &&
      existing.mouth?.x === entry.mouth?.x &&
      existing.mouth?.y === entry.mouth?.y &&
      existing.mouth?.size === entry.mouth?.size &&
      existing.ownVoice?.dataUrl === entry.ownVoice?.dataUrl &&
      existing.voiceStyle === entry.voiceStyle &&
      !existing.hidden
    if (!same) saveCustomCharacter({ ...entry, hidden: false })
    // The buddy that is on screen is the chosen character (its name, lines and wake word).
    if (settings.characterId !== entry.id) updateSettings({ characterId: entry.id })
  }, [avatar, settings.characterId, updateSettings])

  return null
}
