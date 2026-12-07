function wav(frames, rate) {
  const sampleCount = frames.reduce((count, frame) => count + frame.length, 0);
  const buffer = new ArrayBuffer(44 + 2 * sampleCount);
  const view = new DataView(buffer);
  const tag = (offset, value) => [...value].forEach((char, i) => view.setUint8(offset + i, char.charCodeAt(0)));
  tag(0, 'RIFF'); view.setUint32(4, buffer.byteLength - 8, true);
  tag(8, 'WAVE'); tag(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  tag(36, 'data'); view.setUint32(40, sampleCount * 2, true);
  let offset = 44;
  for (const frame of frames) {
    for (const sample of frame) {
      view.setInt16(offset, Math.max(-1, Math.min(1, sample)) * 32767, true);
      offset += 2;
    }
  }
  return buffer;
}

export async function openLocalMic({ worklet = './mic-worklet.js', endpoint = './api/transcribe', transcribe } = {}) {
  // The avatar pauses capture while speaking. Keep preprocessing in the local recognizer.
  const stream = await navigator.mediaDevices.getUserMedia({audio: {
    channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false,
  }});
  const context = new AudioContext();
  try {
    await context.audioWorklet.addModule(worklet);
    await context.resume();
  } catch (error) {
    stream.getTracks().forEach(track => track.stop());
    void context.close();
    throw error;
  }
  const source = context.createMediaStreamSource(stream);
  const capture = new AudioWorkletNode(context, 'mic-frames');
  // The processor's output is silent. Connect it so the audio graph keeps pulling frames.
  source.connect(capture).connect(context.destination);
  let pending;
  let noiseFloor = .001;
  function pause() {
    capture.port.onmessage = null;
    capture.port.postMessage(false);
    pending?.abort();
    pending = null;
  }
  const transcribeWav = transcribe ?? (async (audio, language, signal) => {
    const response = await fetch(endpoint + '?lang=' + encodeURIComponent(language), {
      body: audio, method: 'POST', signal: AbortSignal.any([signal, AbortSignal.timeout(45000)]), headers: {'content-type': 'audio/wav'},
    });
    if (!response.ok) throw Error('Transcription failed');
    return (await response.json()).text;
  });
  function listen(language, hear, unavailable, speechStarted = () => {}) {
    pause();
    let preRoll = [];
    let utterance = [];
    let voiced = 0;
    let quiet = 0;
    const rate = context.sampleRate;
    capture.port.onmessage = async ({data: frame}) => {
      const rms = Math.sqrt(frame.reduce((total, sample) => total + sample * sample, 0) / frame.length);
      const seconds = frame.length / rate;
      const audible = rms > Math.max(.0025, noiseFloor * 2.8);
      if (!utterance.length && !audible) {
        noiseFloor = noiseFloor * .95 + Math.min(rms, .01) * .05;
      }
      if (audible) voiced += seconds;
      quiet = audible ? 0 : quiet + seconds;
      if (utterance.length || voiced >= .11) {
        if (!utterance.length) {
          utterance = preRoll;
          speechStarted();
        }
        utterance.push(frame);
      } else {
        preRoll.push(frame);
        if (preRoll.length > Math.ceil(.36 / seconds)) preRoll.shift();
        if (quiet > .15) voiced = 0;
        return;
      }
      if (quiet < .66 && utterance.length * seconds < 9) return;

      const request = new AbortController();
      pending = request;
      capture.port.onmessage = null;
      capture.port.postMessage(false);
      try {
        const text = await transcribeWav(wav(utterance, rate), language, request.signal);
        if (!request.signal.aborted && !hear(text)) listen(language, hear, unavailable, speechStarted);
      } catch (error) {
        if (!request.signal.aborted) unavailable(error);
      }
    };
    capture.port.postMessage(true);
  }
  return {
    listen, pause,
    close() {
      pause();
      stream.getTracks().forEach(track => track.stop());
      void context.close();
    },
  };
}
