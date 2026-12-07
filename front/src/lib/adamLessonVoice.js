// The mouth atlas and phoneme timing match Adam's interactive avatar.
const tile = { x: 298, y: 276, width: 160, height: 100, columns: 11 }
const size = 720

const smooth = (n) => {
  const x = Math.max(0, Math.min(1, n));
  return x * x * (3 - 2 * x);
};

export function mouthTimeline(alignment) {
  const {characters, character_start_times_seconds: starts, character_end_times_seconds: ends} = alignment ?? {};
  if (![characters, starts, ends].every(Array.isArray)) return [];
  return characters.flatMap((value, index) => {
    if (typeof value !== 'string' || !Number.isFinite(starts[index]) || !Number.isFinite(ends[index])) return [];
    const letter = value.normalize('NFKC').toLowerCase();
    const vowel = /[ًَ]/u.test(letter) ? 'a' : /[ٌُ]/u.test(letter) ? 'u' : /[ٍِ]/u.test(letter) ? 'i' : '';
    if (!vowel && !/\p{L}/u.test(letter)) return [];
    const sound = vowel || letter;
    const start = starts[index];
    const end = Math.max(start, ends[index]);
    const seal = /[bmpبم]/u.test(letter) && !(letter === 'p' && characters[index + 1]?.toLowerCase() === 'h');
    const round = /[ouqwوؤ]/u.test(sound);
    const opening = /[aاأآعح]/u.test(sound) ? .9 : round ? .43 : /[eiيىةه]/u.test(sound) ? .55 : .3;
    return [{letter, start, end, opening, round, seal}];
  });
}

function mouthPose(timeline, time) {
  let opening = 0;
  let round = 0;
  let seal = 0;
  for (const cue of timeline) {
    if (cue.start - time > .12) break;
    if (cue.end < time - .12) continue;
    if (cue.seal) {
      // Start bringing the lips together before the stop. Sustain the seal, then release.
      const until = Math.max(cue.start + .023, cue.end - .028);
      const press = smooth((time - cue.start + .070) / .070) * smooth((until + .055 - time) / .055);
      seal = Math.max(seal, press);
    } else {
      const strength = smooth((time - cue.start + .075) / .10) * smooth((cue.end + .095 - time) / .11);
      opening = Math.max(opening, strength * cue.opening);
      if (cue.round) round = Math.max(round, strength);
    }
  }
  return {opening: opening * (1 - seal), round: round * (1 - seal), seal};
}

function tileIndex(pose) {
  return Math.round(pose.round * 4) * 33 + Math.round(pose.opening * 32);
}

export function drawTimedMouth(ctx, atlas, timeline, time, x, y, w, h) {
  return drawMouthTile(ctx, atlas, tileIndex(mouthPose(timeline, time)), x, y, w, h)
}

export function drawMouthLevel(ctx, atlas, level, x, y, w, h) {
  return drawMouthTile(ctx, atlas, Math.round(23 * level), x, y, w, h)
}

function drawMouthTile(ctx, atlas, index, x, y, w, h) {
  if (index % 33 === 0) return 0
  ctx.drawImage(
    atlas, (index % tile.columns) * tile.width, Math.floor(index / tile.columns) * tile.height,
    tile.width, tile.height, x + tile.x * w / size, y + tile.y * h / size,
    tile.width * w / size, tile.height * h / size,
  )
  return index
}

function wordTiming(alignment) {
  const starts = alignment.character_start_times_seconds
  const ends = alignment.character_end_times_seconds
  const words = []
  let word = null
  for (const [index, character] of alignment.characters.entries()) {
    if (/\s/u.test(character)) {
      word = null
      continue
    }
    if (!word) {
      word = { start: starts[index], end: ends[index] }
      words.push(word)
    }
    word.end = ends[index]
  }
  return words
}

export async function fetchTimedMentorSpeech(text, lang, signal, speaker) {
  const response = await fetch('/adam-lesson-voice', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, lang, speaker, approved: true, timing: true }),
    signal,
  })
  if (!response.ok) {
    const detail = await response.json().catch(() => null)
    if (detail?.error === 'quota_exceeded') throw new Error('mentor-quota')
    if (response.status === 400 && detail?.error === 'Speech unavailable') throw new Error('mentor-content')
    throw new Error('adam-voice')
  }
  const { audio, alignment } = await response.json()
  if (!audio) throw new Error('mentor-voice')
  const bytes = Uint8Array.from(atob(audio), char => char.charCodeAt(0))
  return { bytes, alignment, timeline: mouthTimeline(alignment) }
}

export async function getMentorLessonSpeech(ctx, text, lang, signal, speaker) {
  const { bytes, alignment, timeline } = await fetchTimedMentorSpeech(text, lang, signal, speaker)
  if (!timeline.length) throw new Error('adam-voice')
  const buffer = await ctx.decodeAudioData(bytes.buffer)
  return { buffer, timeline, words: wordTiming(alignment) }
}
