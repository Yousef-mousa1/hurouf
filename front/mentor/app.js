import { speechParts, textLanguage } from './speech.js';
import { INTENTS, practice } from './lesson.js';
import { drawClosureFrames, mouthTimeline, preloadMouth, watchMouth } from './live-mouth.js';
import { openLocalMic } from './local-mic.js';
import { prepareBrowserSpeech, transcribeInBrowser } from './browser-transcription.js';
import { findWakePhrase } from './wake-phrase.js';

const el = (id) => document.getElementById(id);
const SpeechRecognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;

const characters = {
  noura: {ar:'نورا',en:'Noura',wake:['Noura','Nora','Noora','Nura','Neura','نورا','نوره','نورة'],video:'./assets/noura-s-final.mp4'},
  adam: {ar:'آدم',en:'Adam',wake:['Adam','Adem','آدم','ادام','اديم'],video:'./assets/adam-s-smooth.mp4'}
};
const mentorVideo = el('mentor-video');
const mouthCanvas = el('live-mouth');
let closureSample;
const characterForLanguage = {ar: 'adam', en: 'noura'};
const initialParams = new URLSearchParams(location.search);
const requestedLanguage = initialParams.get('lang');
let lang = ['ar', 'en'].includes(requestedLanguage) ? requestedLanguage
  : localStorage.getItem('hurouf-language') === 'en' ? 'en' : 'ar';
const requestedCharacter = initialParams.get('character');
let character = Object.hasOwn(characters, requestedCharacter) ? requestedCharacter
  : characterForLanguage[lang];
const profileKey = key => character === 'noura' ? 'hurouf-'+key : 'hurouf-adam-'+key;
const locale = () => lang === 'en' ? 'en-US' : 'ar-EG';
const labels = () => INTENTS[lang];
const prefs = {name: localStorage.getItem(profileKey('name')) || '', aliases: localStorage.getItem(profileKey('aliases')) || '',
  consent: false, online: false, remote: false};
let mode = 'idle';
let config = {localAi: false, voices: {}};
let awaitingRequest = false;
let armed = false;
let recognition;
let localMic;
let resumeTimer;
let idleTimer;
let localSpeech = false;
let textQueue = 0;
let micSetup = 0;
let speakToken = 0;
let outgoing;
let playback;
let history = [];

function note(message) { el('mic-note').textContent = message; }
function mentorName() { return prefs.name || characters[character][lang]; }

function updateState(next = mode) {
  mode = next;
  el('mentor-card').dataset.mode = mode;
  el('voice-status').textContent = labels()[mode];
  el('stop-talk').hidden = !armed && mode === 'idle';
  el('start-talk').querySelector('span').textContent = armed ? labels().micOn : labels().talk;
}

function setLanguage(next) {
  if (next !== lang) {
    passage = '';
    el('read-selection').disabled = true;
    endSession();
    lang = next;
    localSpeech = false;
    localStorage.setItem('hurouf-language', lang);
    history = [];
    el('dialogue').replaceChildren();
    el('practice').hidden = true;
  }
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  for (const node of document.querySelectorAll('[data-i]')) node.textContent = labels()[node.dataset.i];
  if (config.hostedTranscription) el('browser-consent').nextElementSibling.textContent = labels().hostedRecognition;
  for (const [id, key] of [['settings-open','settings'], ['restart','newChat']]) {
    el(id).setAttribute('aria-label', labels()[key]);
    el(id).title = labels()[key];
  }
  el('install-language').hidden = !SpeechRecognition?.install;
  el('language-ar').setAttribute('aria-pressed', String(lang === 'ar'));
  el('language-en').setAttribute('aria-pressed', String(lang === 'en'));
  el('message').placeholder = labels().placeholder;
  showCharacter(character);
  el('reply-mode').textContent = config.localAi ? labels().localAi : labels().offline;
  if (!history.length) addMessage('assistant', labels().hello);
  note(labels().localOnly);
  updateState();
}

function showCharacter(next) {
  if (next !== character) {
    character = next;
    prefs.name = localStorage.getItem(profileKey('name')) || '';
    prefs.aliases = localStorage.getItem(profileKey('aliases')) || '';
  }
  el('character').value = character;
  preloadMouth(character);
  el('portrait').src='./assets/'+character+'.webp';
  if (mentorVideo.getAttribute('src') !== characters[character].video) {
    mentorVideo.src = characters[character].video;
  }
  el('compare-character').href='./comparison.html?character='+character;
  el('mentor-name').textContent = mentorName();
  el('intro').textContent = labels().introName(mentorName(),character);
  el('wake-cue').textContent = labels().cue(mentorName());
}

function addMessage(role, content) {
  const row = document.createElement('li');
  row.className = 'message ' + role;
  row.textContent = content;
  el('dialogue').append(row);
  el('chat-scroll').scrollTop = el('chat-scroll').scrollHeight;
  history.push({role, content});
  if (history.length > 10) history.shift();
}

function stopRecognition() {
  localMic?.pause();
  clearTimeout(resumeTimer);
  resumeTimer = undefined;
  if (recognition) {
    const old = recognition;
    recognition = undefined;
    old.onend = null;
    old.onresult = null;
    old.onerror = null;
    try { old.abort(); } catch {}
  }
}

function hearTranscript(transcript) {
  const raw = transcript?.trim();
  if (!raw) return false;
  const names = prefs.name ? [prefs.name, ...prefs.aliases.split(/[,،]/)] : characters[character].wake;
  const call = findWakePhrase(raw, names);
  if (!call.matched && !awaitingRequest) return false;
  clearTimeout(idleTimer);
  awaitingRequest = call.matched && !call.rest;
  if (awaitingRequest) void speak(labels().hello);
  else void send(call.matched ? call.rest : raw);
  return true;
}

function syncMic() {
  stopRecognition();
  if (!armed || !prefs.consent || ['speaking','thinking'].includes(mode)) return;
  if (localMic) {
    localMic.listen(lang, hearTranscript, () => {
      endSession();
      note(labels().unavailable);
    });
    updateState(awaitingRequest ? 'awake' : 'waitingName');
    return;
  }
  if (!SpeechRecognition) return;
  if (!localSpeech && !prefs.online) return;
  const current = new SpeechRecognition();
  recognition = current;
  current.lang = locale();
  current.continuous = true;
  current.interimResults = false;
  if (localSpeech) current.processLocally = true;
  current.onresult = (event) => {
    if (recognition !== current) return;
    for (let i = event.resultIndex; i < event.results.length; i++) {
      if (!event.results[i].isFinal) continue;
      if (hearTranscript(event.results[i][0].transcript)) break;
    }
  };
  current.onerror = (event) => {
    if (recognition !== current || ['aborted','no-speech'].includes(event.error)) return;
    endSession();
    const denied = ['not-allowed','service-not-allowed','audio-capture'].includes(event.error);
    note(denied ? labels().denied : labels().unavailable);
  };
  current.onend = () => {
    if (recognition !== current) return;
    recognition = null;
    clearTimeout(resumeTimer);
    resumeTimer = setTimeout(syncMic, 260);
  };
  current.onstart = () => {
    if (recognition !== current) return;
    updateState(awaitingRequest ? 'awake' : 'waitingName');
  };
  try { current.start(); } catch { endSession(); note(labels().denied); }
}

async function detectLocal(install = false) {
  if (!SpeechRecognition?.available || !('processLocally' in SpeechRecognition.prototype)) return false;
  const options = { langs: [locale()], processLocally: true };
  try {
    let state = await SpeechRecognition.available(options);
    if (state === 'available') return true;
    if (install && SpeechRecognition.install && state === 'downloadable') {
      if (!await SpeechRecognition.install(options)) return false;
      state = await SpeechRecognition.available(options);
    }
    return state === 'available';
  } catch { return false; }
}

function finishTalking(token) {
  if (token !== speakToken) return;
  if (armed && localMic && mode === 'speaking') {
    // Leave time for the speaker's last sound to decay before opening capture again.
    resumeTimer = setTimeout(() => {
      if (token !== speakToken) return;
      updateState(awaitingRequest ? 'awake' : armed ? 'waitingName' : 'idle');
      resetIdle();
      syncMic();
    }, 230);
    return;
  }
  updateState(awaitingRequest ? 'awake' : armed ? 'waitingName' : 'idle');
  resetIdle();
  syncMic();
}

function cancelVoice() {
  speakToken++;
  outgoing?.abort();
  outgoing = null;
  mentorVideo.pause();
  mentorVideo.hidden = true;
  el('arabic-demo').disabled = false;

  if (playback) {
    playback.stopMouth?.();
    playback.audio.pause();
    URL.revokeObjectURL(playback.url);
    playback = null;
  }
}

async function playReadingVideo() {
  // A new sample replaces any pending reply, just like a new turn.
  textQueue++;
  cancelVoice();
  const token = speakToken;
  clearTimeout(idleTimer);
  stopRecognition();
  updateState('speaking');
  el('arabic-demo').disabled = true;
  mentorVideo.currentTime = 0;
  try {
    await mentorVideo.play();
    if (token === speakToken) mentorVideo.hidden = false;
  } catch {
    if (token !== speakToken) return;
    el('arabic-demo').disabled = false;
    note(labels().voiceError);
    finishTalking(token);
  }
}

function finishReadingVideo() {
  if (!el('arabic-demo').disabled) return;
  mentorVideo.hidden = true;
  el('arabic-demo').disabled = false;
  if (mentorVideo.error) note(labels().voiceError);
  finishTalking(speakToken);
}

el('arabic-demo').addEventListener('click', playReadingVideo);
mentorVideo.addEventListener('ended', finishReadingVideo);
mentorVideo.addEventListener('error', finishReadingVideo);

async function playVoice(blob, timeline, controller, token, options = {}) {
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  playback = {audio, url};
  try {
    await new Promise((resolve, reject) => {
      audio.currentTime = options.seek ?? 0;
      audio.playbackRate = options.rate ?? 1;
      audio.onended = resolve;
      audio.onerror = () => reject(Error('playback'));
      audio.ontimeupdate = () => {
        if (options.end && audio.currentTime >= options.end) {
          audio.pause();
          resolve();
        }
      };
      controller.signal.addEventListener('abort', resolve, {once: true});
      audio.play().then(() => {
        if (token !== speakToken) return;
        if (timeline.length) playback.stopMouth = watchMouth(character, mouthCanvas, audio, timeline);
        updateState('speaking');
        options.onPlaying?.(performance.now());
      }, reject);
    });
  } finally {
    URL.revokeObjectURL(url);
    if (playback?.audio === audio) {
      playback.stopMouth?.();
      playback = null;
    }
  }
}

async function speak(message, fallback = lang, test) {
  cancelVoice();
  const token = speakToken;
  clearTimeout(idleTimer);
  stopRecognition();
  updateState('thinking');
  const controller = new AbortController();
  outgoing = controller;
  try {
    if (!prefs.remote) throw Error('consent');
    for (const part of speechParts(message, fallback)) {
      const speaker = test ? characterForLanguage[part.lang] : character;
      if (!config.voices[speaker === 'adam' ? 'ar' : 'en']) throw Error('config');
      if (test) showCharacter(speaker);
      const request = timing => fetch('./api/voice', {method: 'POST', signal: controller.signal,
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({...part, speaker: speaker === 'noura' ? 'nora' : 'adam', approved: true, timing})});
      let response = await request(true);
      if (response.status === 502 && !test) {
        const failure = await response.clone().json().catch(() => ({}));
        if ([404, 405, 422].includes(failure.providerStatus)) response = await request(false);
      }
      if (!response.ok) {
        const failure = await response.json().catch(() => ({}));
        throw Error(failure.providerStatus === 402 ? 'plan' : 'provider');
      }
      let timeline = [];
      let blob;
      if (response.headers.get('content-type')?.startsWith('application/json')) {
        const result = await response.json();
        blob = new Blob([Uint8Array.from(atob(result.audio), ch => ch.charCodeAt(0))], {type: 'audio/mpeg'});
        timeline = mouthTimeline(result.alignment);
      } else {
        blob = await response.blob();
      }
      if (token !== speakToken) return;
      const closure = test && timeline.findLast(cue => cue.letter === test.letter);
      await playVoice(blob, timeline, controller, token, {
        onPlaying: test && (now => {
          const elapsed = (now - test.started) / 1000;
          const timing = el('adam-timing');
          timing.dataset.elapsed = elapsed.toFixed(3);
          timing.dataset.closure = closure?.start.toFixed(3) ?? '';
          timing.textContent = labels().replyTime(elapsed.toFixed(2),
            closure ? labels().closureTime(closure.letter.toUpperCase(), closure.start.toFixed(2)) : '');
          closureSample = closure ? {blob, timeline, closure, speaker} : null;
          el('adam-review').hidden = !closureSample;
          el('adam-closure-frames').hidden = !closure ||
            !drawClosureFrames(speaker, el('adam-before'), el('adam-closed'), timeline, closure);
        }),
      });
      if (token !== speakToken) return;
    }
  } catch (error) {
    if (token !== speakToken) return;
    const reason = error.message === 'consent' ? 'voiceConsent' : error.message === 'config' ? 'voiceConfig' : error.message === 'plan' ? 'voicePlan' : 'voiceError';
    note(labels()[reason]);
  } finally {
    finishTalking(token);
  }
}

function resetIdle() {
  clearTimeout(idleTimer);
  if (!awaitingRequest) return;
  idleTimer = setTimeout(() => {
    awaitingRequest = false;
    if (armed) updateState('waitingName');
  }, 30_000);
}

function endSession() {
  textQueue++;
  micSetup++;
  clearTimeout(idleTimer);
  stopRecognition();
  localMic?.close();
  localMic = undefined;
  cancelVoice();
  awaitingRequest = false;
  armed = false;
  updateState('idle');
}

function handleAction(action, lessonLang) {
  el('practice').hidden = !['quiz','read','lesson'].includes(action);
  if (el('practice').hidden) return;
  const opts = el('practice-options');
  opts.replaceChildren();
  if (action !== 'quiz') {
    el('practice-prompt').textContent = lessonLang === 'ar' ? 'بَـ  +  بْ ← بَاب' : 'D  →  door';
    el('chat-scroll').scrollTop = el('chat-scroll').scrollHeight;
    return;
  }
  const quiz = practice[lessonLang];
  el('practice-prompt').textContent = quiz.prompt;
  for (const letter of quiz.choices) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = letter;
    button.addEventListener('click', () => {
      const good = letter === quiz.answer;
      const message = good ? INTENTS[lessonLang].correct : INTENTS[lessonLang].tryAgain;
      if (good) el('practice').hidden = true;
      addMessage('assistant', message);
      void speak(message);
    });
    opts.append(button);
  }
  el('chat-scroll').scrollTop = el('chat-scroll').scrollHeight;
}

async function send(raw, test) {
  const text = raw.trim().slice(0, 500);
  if (!text) return;
  const id = ++textQueue;
  clearTimeout(idleTimer);
  cancelVoice();
  stopRecognition();
  awaitingRequest = false;
  updateState('thinking');
  const previous = history.slice(-8);
  addMessage('user', text);
  try {
    const response = await fetch('./api/chat', {method: 'POST', headers: {'content-type': 'application/json'},
      signal: AbortSignal.timeout(30_000), body: JSON.stringify({message: text, lang: textLanguage(text, lang), history: previous})});
    if (!response.ok) throw Error('Reply');
    const output = await response.json();
    if (id !== textQueue) return;
    addMessage('assistant', output.reply);
    handleAction(output.action, textLanguage(text, lang));
    await speak(output.reply, textLanguage(text, lang), test);
  } catch {
    if (id !== textQueue) return;
    addMessage('assistant', labels().failure);
    updateState(armed ? 'waitingName' : 'idle');
    syncMic();
  }
}

for (const [language, prefix, letter] of [['ar', 'قول', 'ب'], ['en', 'Say', 'p']]) {
  const button = el('adam-test-' + language);
  button.addEventListener('click', () => {
    const started = performance.now();
    closureSample = null;
    el('adam-review').hidden = true;
    el('adam-closure-frames').hidden = true;
    el('adam-timing').textContent = '';
    void send(prefix + ' «' + button.textContent + '»', {started, letter});
  });
}

el('adam-review').addEventListener('click', async () => {
  if (!closureSample) return;
  const {blob, timeline, closure, speaker} = closureSample;
  cancelVoice();
  showCharacter(speaker);
  const token = speakToken;
  clearTimeout(idleTimer);
  stopRecognition();
  const controller = new AbortController();
  outgoing = controller;
  try {
    await playVoice(blob, timeline, controller, token, {
      seek: Math.max(0, closure.start - .31), end: closure.end + .29, rate: .5,
    });
  } catch {
    note(labels().voiceError);
  } finally {
    finishTalking(token);
  }
});

function openSettings() {
  el('name').value = prefs.name;
  el('aliases').value = prefs.aliases;
  el('mic-consent').checked = prefs.consent;
  el('browser-consent').checked = prefs.online;
  el('voice-consent').checked = prefs.remote;
  el('settings-dialog').showModal();
}

let passage = '';
document.addEventListener('selectionchange', () => {
  const selected = document.getSelection();
  if (selected?.toString().trim() && selected.anchorNode?.parentElement?.closest('main, header, dialog')) {
    passage = selected.toString().trim().slice(0, 450);
    el('read-selection').disabled = false;
  }
});
el('read-selection').addEventListener('click', () => { if (passage) void speak(passage); });

el('character').addEventListener('change', () => {
  endSession();
  showCharacter(el('character').value);
  history=[];
  el('dialogue').replaceChildren();
  el('practice').hidden=true;
  setLanguage(lang);
});
el('settings-open').addEventListener('click', openSettings);
el('settings-close').addEventListener('click', () => el('settings-dialog').close());
el('install-language').addEventListener('click', async () => {
  const selected = lang;
  el('install-language').disabled = true;
  const available = await detectLocal(true);
  if (selected === lang) {
    localSpeech = available;
    note(localSpeech ? labels().localOnly : labels().unavailable);
  }
  el('install-language').disabled = false;
});
el('settings-form').addEventListener('submit', (event) => {
  event.preventDefault();
  endSession();
  prefs.name = el('name').value.trim();
  prefs.aliases = el('aliases').value.trim();
  prefs.consent = el('mic-consent').checked;
  prefs.online = el('browser-consent').checked && prefs.consent;
  prefs.remote = el('voice-consent').checked;
  localStorage.setItem(profileKey('name'), prefs.name);
  localStorage.setItem(profileKey('aliases'), prefs.aliases);
  el('settings-dialog').close();
  setLanguage(lang);
});
el('start-talk').addEventListener('click', async () => {
  if (!prefs.consent || (config.hostedTranscription && !prefs.online)) { openSettings(); return; }
  if (armed) return;
  const setup = ++micSetup;
  const selected = lang;
  note(labels().micWait);
  const useCapture = config.localTranscription || config.browserTranscription || config.hostedTranscription;
  const available = useCapture ? false : await detectLocal();
  if (setup !== micSetup || selected !== lang || !prefs.consent) return;
  localSpeech = available;
  if (useCapture) {
    try {
      const useBrowserModel = !config.localTranscription && config.browserTranscription;
      if (useBrowserModel) {
        note(labels().preparingSpeech);
        await prepareBrowserSpeech();
      }
      if (setup !== micSetup || selected !== lang || !prefs.consent) return;
      const input = await openLocalMic({transcribe: useBrowserModel ? transcribeInBrowser : undefined});
      if (setup !== micSetup || selected !== lang || !prefs.consent) {
        input.close();
        return;
      }
      localMic = input;
    } catch (error) {
      if (setup !== micSetup) return;
      note(error.name === 'NotAllowedError' ? labels().denied : labels().unavailable);
      return;
    }
  }
  armed = Boolean(localMic || (SpeechRecognition && (localSpeech || prefs.online)));
  if (!armed) { note(labels().unavailable); el('message').focus(); return; }
  awaitingRequest = false;
  note(labels().cue(mentorName()));
  updateState('waitingName');
  syncMic();
});
el('stop-talk').addEventListener('click', endSession);
el('restart').addEventListener('click', () => {
  endSession();
  history = [];
  passage = '';
  el('read-selection').disabled = true;
  el('dialogue').replaceChildren();
  el('practice').hidden = true;
  addMessage('assistant', labels().hello);
});
for (const code of ['ar','en']) el('language-' + code).addEventListener('click', () => setLanguage(code));
el('message-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const input = el('message');
  const value = input.value;
  input.value = '';
  void send(value);
});
for (const button of document.querySelectorAll('[data-example]')) {
  button.addEventListener('click', () => void send(labels()[button.dataset.example]));
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) endSession();
});
setLanguage(lang);
fetch('./api/config').then(res => res.json()).then(value => {
  config = value;
  prefs.remote = Boolean(config.enableVoice);
  el('reply-mode').textContent = config.localAi ? labels().localAi : labels().offline;
}).catch(() => {});
