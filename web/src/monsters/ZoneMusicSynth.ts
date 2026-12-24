import {
  VOICES,
  type Drum,
  type Instrument,
  type MusicZone,
  type PlayableMusicZone,
  type Step,
  type Voice,
  type ZoneTrackDefinition,
} from "./music/types";
import {
  TRACK_BATTLE,
  TRACK_COAST,
  TRACK_TOWN,
  TRACK_VALLEY,
  TRACK_VICTORY,
} from "./music/tracks/core";
import { TRACK_TOWN_COAST } from "./music/tracks/coastTown";
import { TRACK_CANOPY, TRACK_TOWN_CANOPY } from "./music/tracks/canopy";
import { TRACK_CINDER, TRACK_TOWN_CINDER } from "./music/tracks/cinder";
import { TRACK_FROST, TRACK_TOWN_FROST } from "./music/tracks/frost";
import { TRACK_CITADEL, TRACK_TOWN_CITADEL } from "./music/tracks/citadel";

export type { MusicZone, PlayableMusicZone, ZoneTrackDefinition };

export const MUSIC_TRACK_DEFS: Record<PlayableMusicZone, ZoneTrackDefinition> = {
  town: TRACK_TOWN,
  valley: TRACK_VALLEY,
  town_coast: TRACK_TOWN_COAST,
  coast: TRACK_COAST,
  town_canopy: TRACK_TOWN_CANOPY,
  canopy: TRACK_CANOPY,
  town_cinder: TRACK_TOWN_CINDER,
  cinder: TRACK_CINDER,
  town_frost: TRACK_TOWN_FROST,
  frost: TRACK_FROST,
  town_citadel: TRACK_TOWN_CITADEL,
  citadel: TRACK_CITADEL,
  battle: TRACK_BATTLE,
  victory: TRACK_VICTORY,
};

// Bake the drum skins, filtered noise and flute air once per context.
function makeSamples(ctx: AudioContext) {
  const rate = ctx.sampleRate;
  function sample(
    pitch: number,
    sweep: number,
    body: number,
    noise: number,
    low: number,
    high: number,
    decay: number,
    attack = 0.002,
  ) {
    const buffer = ctx.createBuffer(1, Math.ceil(rate * decay * 8), rate);
    const data = buffer.getChannelData(0);
    const slow = 1 - Math.exp((-2 * Math.PI * low) / rate);
    const fast = 1 - Math.exp((-2 * Math.PI * high) / rate);
    let bass = 0;
    let treble = 0;
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      const white = Math.random() * 2 - 1;
      bass += slow * (white - bass);
      treble += fast * (white - treble);
      phase += (2 * Math.PI * (pitch + sweep * Math.exp(-t / 0.022))) / rate;
      const tone = body * Math.sin(phase) + noise * (treble - bass);
      data[i] = tone * Math.min(1, t / attack) * Math.exp(-t / decay);
    }
    return buffer;
  }

  return {
    kick: sample(50, 112, 0.32, 0.09, 140, 1700, 0.061),
    tom: sample(114, 55, 0.23, 0.12, 250, 2100, 0.065),
    rim: sample(465, 90, 0.1, 0.16, 850, 4200, 0.017),
    snare: sample(178, 70, 0.127, 0.37, 660, 6800, 0.049),
    brush: sample(0, 0, 0, 0.24, 750, 4400, 0.058, 0.014),
    shaker: sample(0, 0, 0, 0.22, 3500, 9600, 0.028, 0.009),
    hat: sample(0, 0, 0, 0.28, 4600, 12500, 0.023),
    air: sample(0, 0, 0, 0.075, 1100, 4400, 0.045, 0.02),
  };
}

// Lightweight zero-FFT damped stereo room (early reflections + warm cross-fed tail + 2 stereo taps).
// Avoids continuous stereo ConvolverNode FFT work that causes audio cutouts on older laptop CPUs.
function makeRoom(ctx: AudioContext, input: AudioNode, mix: AudioNode): AudioNode[] {
  const nodes: AudioNode[] = [];
  const highPass = ctx.createBiquadFilter();
  highPass.type = "highpass";
  highPass.frequency.value = 240;
  const warmth = ctx.createBiquadFilter();
  warmth.type = "lowpass";
  warmth.frequency.value = 3400;
  input.connect(highPass).connect(warmth);
  nodes.push(highPass, warmth);

  const canPan = typeof ctx.createStereoPanner === "function";
  const connectPanned = (src: AudioNode, pan: number, level: number) => {
    const send = ctx.createGain();
    send.gain.value = level;
    nodes.push(send);
    if (canPan) {
      const stereo = ctx.createStereoPanner();
      stereo.pan.value = pan;
      src.connect(send).connect(stereo).connect(mix);
      nodes.push(stereo);
    } else {
      src.connect(send).connect(mix);
    }
  };

  const tapA = ctx.createDelay(0.5);
  tapA.delayTime.value = 0.043;
  const tapB = ctx.createDelay(0.5);
  tapB.delayTime.value = 0.071;
  const tailL = ctx.createDelay(0.5);
  tailL.delayTime.value = 0.113;
  const tailR = ctx.createDelay(0.5);
  tailR.delayTime.value = 0.167;
  const dampL = ctx.createBiquadFilter();
  dampL.type = "lowpass";
  dampL.frequency.value = 2200;
  const dampR = ctx.createBiquadFilter();
  dampR.type = "lowpass";
  dampR.frequency.value = 2100;
  const fbLtoR = ctx.createGain();
  fbLtoR.gain.value = 0.26;
  const fbRtoL = ctx.createGain();
  fbRtoL.gain.value = 0.24;

  warmth.connect(tapA);
  warmth.connect(tapB);
  warmth.connect(tailL);
  warmth.connect(tailR);

  tailL.connect(dampL).connect(fbLtoR).connect(tailR);
  tailR.connect(dampR).connect(fbRtoL).connect(tailL);

  connectPanned(tapA, -0.45, 0.052);
  connectPanned(tapB, 0.45, 0.044);
  connectPanned(dampL, -0.72, 0.056);
  connectPanned(dampR, 0.72, 0.052);
  nodes.push(tapA, tapB, tailL, tailR, dampL, dampR, fbLtoR, fbRtoL);

  for (const [seconds, pan, level] of [
    [0.228, -0.65, 0.078],
    [0.456, 0.65, 0.042],
  ] as const) {
    const delay = ctx.createDelay(0.6);
    delay.delayTime.value = seconds;
    warmth.connect(delay);
    connectPanned(delay, pan, level);
    nodes.push(delay);
  }

  return nodes;
}

class Ensemble {
  readonly input: GainNode;
  private readonly compressor: DynamicsCompressorNode;
  private readonly roomNodes: AudioNode[];
  private readonly waves = new Map<Instrument, PeriodicWave>();
  private readonly samples: ReturnType<typeof makeSamples>;
  private readonly sources = new Set<AudioScheduledSourceNode>();

  constructor(readonly ctx: AudioContext, readonly dest: AudioNode) {
    this.samples = makeSamples(ctx);

    this.input = ctx.createGain();
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -13;
    this.compressor.knee.value = 10;
    this.compressor.ratio.value = 3;
    this.compressor.attack.value = 0.006;
    this.compressor.release.value = 0.19;
    this.input.connect(this.compressor).connect(dest);
    this.roomNodes = makeRoom(ctx, this.input, this.compressor);

    for (const name of Object.keys(VOICES) as Instrument[]) {
      const sine = new Float32Array([0, ...VOICES[name].harmonics]);
      this.waves.set(name, ctx.createPeriodicWave(new Float32Array(sine.length), sine));
    }
  }

  private schedule(
    source: AudioScheduledSourceNode,
    time: number,
    stop: number,
    cleanupNodes?: AudioNode[],
  ) {
    this.sources.add(source);
    source.onended = () => {
      this.sources.delete(source);
      try {
        source.disconnect();
      } catch {
        // ignore already disconnected
      }
      if (cleanupNodes) {
        for (const node of cleanupNodes) {
          try {
            node.disconnect();
          } catch {
            // ignore already disconnected
          }
        }
      }
    };
    source.start(time);
    source.stop(Math.max(time + 0.01, stop));
  }

  private sample(
    name: Drum | "air",
    time: number,
    volume: number,
    rate: number,
    dest: AudioNode,
  ) {
    const source = this.ctx.createBufferSource();
    source.buffer = this.samples[name];
    source.playbackRate.value = rate;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(dest);
    this.schedule(source, time, time + source.buffer.duration / rate, [gain]);
  }

  private note(note: Step["notes"][number], time: number, channel: GainNode) {
    const { ctx } = this;
    const { voice, midi, length, velocity } = note;
    const preset: Voice = VOICES[voice];
    const hz = 440 * 2 ** ((midi - 69) / 12);
    const volume = Math.max(
      0.0005,
      preset.level * (preset.cents ? 0.74 : 1) * velocity * (0.94 + Math.random() * 0.06),
    );
    const peak = time + Math.min(preset.attack, Math.max(0.004, length * 0.32));
    const gate = Math.max(peak + 0.015, time + length * (length < 0.36 ? 0.82 : 0.94));
    const end = gate + preset.release;
    const filter = ctx.createBiquadFilter();
    filter.Q.value = -2;
    filter.frequency.setValueAtTime(
      Math.min(5200, hz * preset.bright * (0.7 + velocity * 0.4)),
      time,
    );
    filter.frequency.setTargetAtTime(
      Math.min(3100, hz * preset.warm),
      peak,
      Math.min(0.14, preset.decay * 0.3),
    );

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(volume, peak);
    const sustain = Math.max(
      0.0001,
      volume * (preset.sustain + (1 - preset.sustain) * Math.exp((peak - gate) / preset.decay)),
    );
    env.gain.exponentialRampToValueAtTime(sustain, gate);
    env.gain.exponentialRampToValueAtTime(0.00001, end);

    filter.connect(env).connect(channel);
    const cleanupNodes: AudioNode[] = [filter, env];

    let depth: GainNode | undefined;
    if (preset.vibrato && length > 0.46) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 4.7 + Math.random() * 0.65;
      depth = ctx.createGain();
      depth.gain.setValueAtTime(0, time + 0.16);
      depth.gain.linearRampToValueAtTime(preset.vibrato, time + 0.41);
      lfo.connect(depth);
      this.schedule(lfo, time + 0.16, end, [depth]);
    }

    const wave = this.waves.get(voice)!;
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(wave);
    osc.frequency.value = hz;
    depth?.connect(osc.detune);
    osc.connect(filter);

    if (preset.cents) {
      const chorus = ctx.createGain();
      chorus.gain.value = 0.43;
      chorus.connect(filter);
      const osc2 = ctx.createOscillator();
      osc2.setPeriodicWave(wave);
      osc2.frequency.value = hz;
      osc2.detune.value = preset.cents;
      depth?.connect(osc2.detune);
      osc2.connect(chorus);
      this.schedule(osc2, time, end, [chorus]);
    }

    this.schedule(osc, time, end, cleanupNodes);
    if (voice === "flute") this.sample("air", time, velocity, 1, channel);
  }

  createZoneChannels(): {
    root: GainNode;
    voices: Map<Instrument, GainNode>;
    drums: Record<"center" | "left" | "right", GainNode>;
    disconnectAll: () => void;
  } {
    const { ctx } = this;
    const root = ctx.createGain();
    root.gain.value = 0;

    const canPan = typeof ctx.createStereoPanner === "function";
    const voices = new Map<Instrument, GainNode>();
    const toDisconnect: AudioNode[] = [root];

    for (const name of Object.keys(VOICES) as Instrument[]) {
      const bus = ctx.createGain();
      bus.gain.value = 1;
      if (canPan && VOICES[name].pan !== 0) {
        const pan = ctx.createStereoPanner();
        pan.pan.value = VOICES[name].pan;
        bus.connect(pan).connect(root);
        toDisconnect.push(bus, pan);
      } else {
        bus.connect(root);
        toDisconnect.push(bus);
      }
      voices.set(name, bus);
    }

    const makeDrumBus = (panVal: number): GainNode => {
      const bus = ctx.createGain();
      bus.gain.value = 1;
      if (canPan && panVal !== 0) {
        const pan = ctx.createStereoPanner();
        pan.pan.value = panVal;
        bus.connect(pan).connect(root);
        toDisconnect.push(bus, pan);
      } else {
        bus.connect(root);
        toDisconnect.push(bus);
      }
      return bus;
    };

    const drums = {
      center: makeDrumBus(0),
      left: makeDrumBus(-0.19),
      right: makeDrumBus(0.32),
    };

    root.connect(this.input);

    return {
      root,
      voices,
      drums,
      disconnectAll: () => {
        for (const node of toDisconnect) {
          try {
            node.disconnect();
          } catch {
            // ignore
          }
        }
      },
    };
  }

  play(
    step: Step,
    time: number,
    zoneChannels: {
      voices: Map<Instrument, GainNode>;
      drums: Record<"center" | "left" | "right", GainNode>;
    },
  ) {
    for (const note of step.notes) {
      const bus = zoneChannels.voices.get(note.voice);
      if (bus) this.note(note, time + Math.random() * 0.009, bus);
    }
    for (const { drum, velocity, rate } of step.hits) {
      const panKey =
        drum === "kick" ? "center" : drum === "hat" || drum === "shaker" ? "right" : "left";
      this.sample(
        drum,
        time,
        velocity,
        rate * (0.98 + Math.random() * 0.04),
        zoneChannels.drums[panKey],
      );
    }
  }

  dispose() {
    for (const source of this.sources) {
      try {
        source.stop();
        source.disconnect();
      } catch {
        // ignore
      }
    }
    this.sources.clear();
    for (const node of this.roomNodes) {
      try {
        node.disconnect();
      } catch {
        // ignore
      }
    }
    try {
      this.input.disconnect();
      this.compressor.disconnect();
    } catch {
      // ignore
    }
  }
}

export class ZoneMusicSynth {
  private ensemble: Ensemble | null = null;
  private zone: MusicZone = "none";
  private paused = false;
  private activeChannels: ReturnType<Ensemble["createZoneChannels"]> | null = null;
  private fadingTimers = new Set<ReturnType<typeof setTimeout>>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private disposed = false;

  attach(ctx: AudioContext, dest: AudioNode): void {
    if (this.disposed || (this.ensemble?.ctx === ctx && this.ensemble.dest === dest)) return;
    this.detach();
    this.ensemble = new Ensemble(ctx, dest);
    this.transition();
  }

  setZone(zone: MusicZone): void {
    if (this.disposed || zone === this.zone) return;
    this.zone = zone;
    this.transition();
  }

  getZone(): MusicZone {
    return this.zone;
  }

  /** Pause scheduling completely when music is muted or the tab is hidden to save laptop CPU. */
  setPaused(paused: boolean): void {
    if (this.disposed || paused === this.paused) return;
    this.paused = paused;
    this.transition();
  }

  private fadeOutActiveChannel(ctx: AudioContext) {
    const prev = this.activeChannels;
    if (!prev) return;
    this.activeChannels = null;
    prev.root.gain.setTargetAtTime(0, ctx.currentTime, 0.095);
    const cleanupTimer = setTimeout(() => {
      this.fadingTimers.delete(cleanupTimer);
      prev.disconnectAll();
    }, 650);
    this.fadingTimers.add(cleanupTimer);
  }

  private transition() {
    const ensemble = this.ensemble;
    if (!ensemble) return;
    const { ctx } = ensemble;
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;

    this.fadeOutActiveChannel(ctx);
    if (this.zone === "none" || this.paused) return;

    const def = MUSIC_TRACK_DEFS[this.zone];
    const track = def.steps;
    const loopStart = def.loopStartStep ?? 0;
    const channels = ensemble.createZoneChannels();
    this.activeChannels = channels;
    channels.root.gain.setTargetAtTime(1, ctx.currentTime, 0.075);

    let step = 0;
    let next = ctx.currentTime + 0.04;
    const LOOKAHEAD_SEC = 0.75;
    const tick = () => {
      if (this.disposed || this.paused || ctx.state !== "running") return;
      const now = ctx.currentTime;
      if (next < now + 0.01) next = now + 0.03;
      while (next < now + LOOKAHEAD_SEC) {
        ensemble.play(track[step], next, channels);
        next += track[step].seconds;
        if (++step === track.length) step = loopStart;
      }
    };
    tick();
    this.timer = setInterval(tick, 100);
  }

  private detach() {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    for (const t of this.fadingTimers) clearTimeout(t);
    this.fadingTimers.clear();
    if (this.activeChannels) {
      this.activeChannels.disconnectAll();
      this.activeChannels = null;
    }
    this.ensemble?.dispose();
    this.ensemble = null;
  }

  dispose(): void {
    this.disposed = true;
    this.detach();
  }
}
