/**
 * Makes a character the companion: its id for the lines and voice, and its face.
 *
 *  - drawn characters (Sami, Bunny...): the drawing, no photo
 *  - Nora and Adam: their photo, with the mouth placed on it
 *  - characters made in the app: their family photo, mouth spot and own voice settings,
 *    and the realistic video avatar when one was made on the avatar server
 *
 * `app` is what useApp() returns (updateSettings, updateAvatar).
 */
import { findCustomCharacter } from '../data/customCharacters'
import { getCharacter } from '../data/characters'

export function chooseCharacter(app, id) {
  const character = getCharacter(id)
  if (!character || character.id !== id) return null
  app.stopSpeaking?.()
  app.updateSettings({ characterId: character.id })
  const custom = findCustomCharacter(character.id)
  if (custom) {
    app.updateAvatar({
      type: custom.photo ? 'photo' : 'character',
      photo: custom.photo || null,
      relationship: custom.name || '',
      ...(custom.mouth ? { mouth: custom.mouth } : {}),
      ...(custom.ownVoice !== undefined ? { ownVoice: custom.ownVoice } : {}),
      ...(custom.voiceStyle ? { voiceStyle: custom.voiceStyle } : {}),
      videoClipId: custom.clipId || null,
    })
  } else if (character.face?.photo) {
    app.updateAvatar({ type: 'photo', photo: character.face.photo, relationship: '', mouth: character.face.mouth, videoClipId: null, ownVoice: null })
  } else {
    app.updateAvatar({ type: 'character', relationship: '', videoClipId: null, ownVoice: null })
  }
  return character
}

/** The character a picker should show as chosen. */
export function chosenCharacterId(settings) {
  return settings?.characterId || 'noor'
}
