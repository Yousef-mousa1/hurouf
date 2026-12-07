/**
 * The on-device engines (Piper, macOS Majed, XTTS) were removed: Chatterbox is the app's only
 * voice (see tts.js). These stubs keep older screens working; they always report
 * "unavailable".
 */
export const localTtsAvailable = () => Promise.resolve(false)
export const synthesizeLocal = async () => null
export const downloadLocalWav = async () => null

export default { localTtsAvailable, synthesizeLocal, downloadLocalWav }
