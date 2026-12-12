import type { RpgEnvironment } from '@institute/shared';

const between = (min: number, max: number) => min + Math.random() * (max - min);

/** A steady, low coastal wind beneath the occasional swell. Filtered noise has
 * no recognizable landmarks, unlike the surf recording. Match the seam. */
function breeze(c: AudioContext): AudioBufferSourceNode {
  const buffer = c.createBuffer(1, 6 * c.sampleRate, c.sampleRate);
  const samples = buffer.getChannelData(0);
  let air = 0;
  for (let i = 0; i < samples.length; i++) {
    air += .09 * (Math.random() * 2 - 1 - air);
    samples[i] = air * .065;
  }
  for (let i = 0; i < 128; i++) {
    const j = samples.length - 128 + i;
    samples[j] += (samples[0]! - samples[j]!) * (i + 1) / 128;
  }
  const source = c.createBufferSource();
  source.buffer = buffer; source.loop = true;
  return source;
}

/** One short field recording excerpt at a time. Schedule from its actual end
 * so a suspended tab never accumulates a queue of overdue sounds. */
export function soundscape(c: AudioContext, output: AudioNode, environment: RpgEnvironment, buffer: AudioBuffer) {
  const coast = environment === 'coast';
  const gain = c.createGain();
  gain.gain.value = 0;
  gain.connect(output);
  const wind = coast ? breeze(c) : null;
  wind?.connect(gain); wind?.start();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let active: AudioBufferSourceNode | null = null;
  let secondHalf = Math.random() < .5;
  let stopped = false;

  function play() {
    if (stopped) return;
    const source = c.createBufferSource();
    active = source;
    source.buffer = buffer;
    const rate = between(.94, 1.04);
    source.playbackRate.value = rate;
    const length = Math.min(buffer.duration, coast ? between(5, 9) : between(9, 15));
    const half = (buffer.duration - length) / 2;
    const offset = between(0, half) + (secondHalf ? half : 0);
    secondHalf = !secondHalf;
    const envelope = c.createGain();
    const start = c.currentTime, duration = length / rate;
    const level = coast ? between(.10, .17) : between(.20, .32);
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(level, start + duration * .35);
    envelope.gain.setValueAtTime(level, start + duration * .58);
    envelope.gain.linearRampToValueAtTime(0, start + duration);
    source.connect(envelope).connect(gain);
    source.onended = () => {
      source.disconnect(); envelope.disconnect(); active = null;
      if (!stopped) timer = setTimeout(play, coast ? between(9000, 23000) : between(1300, 6500));
    };
    source.start(start, offset, length);
  }
  if (coast) timer = setTimeout(play, between(3500, 9000));
  else play();
  return { environment, gain, stop(fade: number) {
    stopped = true;
    clearTimeout(timer);
    const end = c.currentTime + fade;
    gain.gain.cancelScheduledValues(c.currentTime);
    gain.gain.setTargetAtTime(0, c.currentTime, fade / 6);
    active?.stop(end); wind?.stop(end);
  } };
}
