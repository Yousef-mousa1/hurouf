/**
 * Characters made in the app: a family photo with its mouth spot and voice, or a realistic
 * video avatar from the avatar server. They join the built-in characters in every picker.
 *
 * Kept on this device only (localStorage). Removing one hides it (soft delete) so it can be
 * brought back; nothing is erased.
 *
 * Entry: { id, name, nameEn, kind: 'photo' | 'server', photo, mouth, clipId, ownVoice,
 *          voiceStyle, voiceEngine, source, createdAt, hidden }
 */
import { useEffect, useState } from 'react'

const KEY = 'hurouf.customCharacters.v1'
const MAX = 24

function read() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(list) ? list.filter((item) => item && typeof item.id === 'string') : []
  } catch {
    return []
  }
}

let items = typeof localStorage === 'undefined' ? [] : read()
const listeners = new Set()

function write(next) {
  items = next.slice(0, MAX)
  try {
    localStorage.setItem(KEY, JSON.stringify(items))
  } catch {
    // A full store (big photos): keep the list for this visit.
  }
  for (const listener of listeners) listener(items)
}

export const getCustomCharacters = ({ hidden = false } = {}) => (hidden ? items : items.filter((item) => !item.hidden))

export const findCustomCharacter = (id) => items.find((item) => item.id === id) || null

/** A short stable id for a photo, so the same photo is not added twice. */
export function photoKey(photo = '') {
  let hash = 0
  const text = String(photo)
  const step = Math.max(1, Math.floor(text.length / 4000))
  for (let i = 0; i < text.length; i += step) hash = (hash * 31 + text.charCodeAt(i)) | 0
  return `${text.length.toString(36)}${(hash >>> 0).toString(36)}`
}

/** Adds or updates a character (matched by id). Returns the saved entry. */
export function saveCustomCharacter(entry) {
  const existing = items.find((item) => item.id === entry.id)
  const next = { createdAt: Date.now(), hidden: false, ...existing, ...entry }
  write(existing ? items.map((item) => (item.id === entry.id ? next : item)) : [next, ...items])
  return next
}

/** Soft delete: the character leaves the pickers but stays on the device. */
export function hideCustomCharacter(id, hidden = true) {
  write(items.map((item) => (item.id === id ? { ...item, hidden } : item)))
}

export function useCustomCharacters(options) {
  const [value, setValue] = useState(() => getCustomCharacters(options))
  useEffect(() => {
    const update = () => setValue(getCustomCharacters(options))
    listeners.add(update)
    update()
    return () => listeners.delete(update)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options?.hidden])
  return value
}

export function subscribeCustomCharacters(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
