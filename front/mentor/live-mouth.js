const size = 720;
const tile = {x: 298, y: 276, width: 160, height: 100, columns: 11};
const atlases = new Map();

export function preloadMouth(character) {
  if (!atlases.has(character)) {
    const atlas = new Image();
    atlas.src = './assets/' + character + '-mouth.webp';
    atlases.set(character, atlas);
  }
  return atlases.get(character);
}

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
    if (!/\p{L}/u.test(letter)) return [];
    const start = starts[index];
    const end = Math.max(start, ends[index]);
    const seal = /[bmpبم]/u.test(letter) && !(letter === 'p' && characters[index + 1]?.toLowerCase() === 'h');
    const round = /[ouqwوؤ]/u.test(letter);
    const opening = /[aاأآعح]/u.test(letter) ? .9 : round ? .43 : /[eiيىةه]/u.test(letter) ? .55 : .3;
    return [{letter, start, end, opening, round, seal}];
  });
}

export function mouthPose(timeline, time) {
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

function drawTile(atlas, context, index, x, y) {
  context.drawImage(atlas, index % tile.columns * tile.width,
    Math.floor(index / tile.columns) * tile.height, tile.width, tile.height,
    x, y, tile.width, tile.height);
}

export function drawClosureFrames(character, before, closed, timeline, closure) {
  const atlas = preloadMouth(character);
  if (!atlas.complete || !atlas.naturalWidth) return false;
  const times = Array.from({length: 12}, (_, i) => Math.max(0, closure.start - .28 + i * .018));
  const prior = times.reduce((best, t) =>
    mouthPose(timeline, t).opening > mouthPose(timeline, best).opening ? t : best);
  for (const [canvas, time] of [[before, prior], [closed, closure.start]]) {
    const index = tileIndex(mouthPose(timeline, time));
    drawTile(atlas, canvas.getContext('2d'), index, 0, 0);
    canvas.dataset.audioTime = time.toFixed(3);
    canvas.dataset.mouthLevel = String(index % 33);
  }
  return true;
}

export function watchMouth(character, canvas, audio, timeline) {
  if (!timeline.length) return () => {};
  const atlas = preloadMouth(character);
  const context = canvas.getContext('2d');
  let request;
  let lastTile = -1;
  canvas.width = canvas.height = size;
  const draw = () => {
    if (atlas.complete && atlas.naturalWidth) {
      const pose = mouthPose(timeline, audio.currentTime);
      const index = tileIndex(pose);
      const level = index % 33;
      if (index !== lastTile) {
        context.clearRect(tile.x, tile.y, tile.width, tile.height);
        if (level) drawTile(atlas, context, index, tile.x, tile.y);
        lastTile = index;
      }
      canvas.hidden = false;
      canvas.dataset.mouthLevel = String(level);
      canvas.dataset.mouthTile = String(index);
      canvas.dataset.audioTime = audio.currentTime.toFixed(3);
    }
    request = requestAnimationFrame(draw);
  };
  draw();
  return () => {
    cancelAnimationFrame(request);
    canvas.hidden = true;
  };
}
