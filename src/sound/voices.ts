import type { Melody } from "../worlds/world";
import { HOLD } from "../body/gulp";

// Make the short pull and the two bubbles on either side of the pop before the first bite.
function suction(ctx: BaseAudioContext) {
  const rate = 24000, clip = ctx.createBuffer(1, rate * .32, rate);
  const samples = clip.getChannelData(0);
  let low = 0, band = 0, phase = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const g = 2 * Math.sin(Math.PI * (380 + 1260 * Math.max(0, 1 - t / .04) ** 2) / rate);
    low += g * band;
    band += g * (Math.random() * 2 - 1 - low - .65 * band);
    phase += 2 * Math.PI * (196 + 284 * Math.exp(-t / .017)) / rate;
    const envelope = Math.min(t / .029, Math.exp((.029 - t) / .01));
    const hit = Math.max(0, t - .029);
    const cycles = 153 * hit + 201 * .014 * (1 - Math.exp(-hit / .014));
    const angle = 2 * Math.PI * cycles;
    const body = Math.sin(angle) + .27 * Math.sin(2 * angle) + .18 * Math.sin(3 * angle);
    const weight = .36 * Math.min(1, hit / .009, (.32 - t) / .015) * Math.exp(-hit / .066);
    samples[i] = envelope * (.285 * band + .135 * Math.sin(phase)) + weight * body;
  }
  function bead(at: number, hz: number, gain: number, decay: number) {
    for (let i = Math.round(at * rate); i < samples.length; i++) {
      const t = i / rate - at;
      const cycles = hz * t * (1 + .12 * t / decay);
      samples[i] += gain * Math.min(1, t / .002) * Math.exp(-t / decay) * Math.sin(2 * Math.PI * cycles);
    }
  }
  bead(.029, 625, .1, .011);
  bead(.066, 395, .144, .02);
  return clip;
}

function rebound(ctx: BaseAudioContext, hz: number) {
  const rate = 16000, clip = ctx.createBuffer(1, rate * .6, rate);
  const samples = clip.getChannelData(0);
  let phase = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const wobble = .049 * Math.sin(2 * Math.PI * 11 * t) * Math.exp(-t / .054);
    phase += 2 * Math.PI * hz / rate * (1 - .27 * Math.exp(-t / .009) + wobble);
    const envelope = Math.min(t / .007, 1, (.6 - t) / .012) * Math.exp(-t / .12);
    samples[i] = envelope * (Math.sin(phase) + .29 * Math.exp(-t / .09) * Math.sin(phase * 2.004));
  }
  return clip;
}

type Voice = Melody["voice"];

function mallet(ctx: BaseAudioContext, hz: number, glass: boolean) {
  const rate = 16000, duration = glass ? 1.1 : .45;
  const clip = ctx.createBuffer(glass ? 2 : 1, rate * duration, rate);
  const left = clip.getChannelData(0), right = glass && clip.getChannelData(1);
  for (let i = 0; i < left.length; i++) {
    const t = i / rate, phase = 2 * Math.PI * hz * t;
    const fade = Math.min(1, t / (glass ? .012 : .003), (duration - t) / .018);
    if (right) {
      // The centre holds pitch while two slightly different rims ring out to the sides.
      const body = .385 * Math.sin(phase) * Math.exp(-t / .214);
      const rim = .15 * Math.exp(-t / .132);
      const strike = .105 * Math.sin(phase * 3.96) * Math.exp(-t / .044);
      left[i] = fade * (body + strike + rim * Math.sin(phase * 1.991));
      right[i] = fade * (body + strike + rim * Math.sin(phase * 2.009));
    } else {
      const string = Math.sin(phase + .13 * (1 - Math.exp(-t / .008)));
      const pick = .27 * Math.sin(phase * 2) + .18 * Math.sin(phase * 3.005) + .08 * Math.sin(phase * 5);
      left[i] = fade * (.93 * string * Math.exp(-t / .111) + pick * Math.exp(-t / .031));
    }
  }
  return clip;
}

export function voices(ctx: BaseAudioContext) {
  const ceiling = ctx.createWaveShaper();
  ceiling.curve = Float32Array.from({ length: 1025 }, (_, i) => .65 * Math.tanh((i - 512) / 170));
  ceiling.connect(ctx.destination);

  const pull = suction(ctx);
  const instruments = {
    drop: { base: 294, low: rebound(ctx, 294), high: rebound(ctx, 588) },
    bell: { base: 196, low: mallet(ctx, 196, true), high: mallet(ctx, 392, true) },
    pluck: { base: 330, low: mallet(ctx, 330, false), high: mallet(ctx, 660, false) },
  };
  const air = ctx.createBuffer(1, 16000, 16000);
  const data = air.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  let bus: GainNode | undefined;
  let until = 0;

  function output() {
    if (!bus) {
      bus = ctx.createGain();
      bus.connect(ceiling);
    }
    return bus;
  }

  function pan(x: number) {
    const node = ctx.createStereoPanner();
    node.pan.value = Math.max(-1, Math.min(1, x));
    node.connect(output());
    return node;
  }

  function play(source: AudioScheduledSourceNode, node: AudioNode, out: AudioNode, at: number,
                gain: number, attack: number, decay: number) {
    const amp = ctx.createGain();
    const peak = at + attack, end = peak + 5 * decay;
    amp.gain.setValueAtTime(0, at).linearRampToValueAtTime(gain, peak)
      .exponentialRampToValueAtTime(gain * .0067, end).linearRampToValueAtTime(0, end + .005);
    node.connect(amp).connect(out);
    source.start(at);
    source.stop(end + .006);
    until = Math.max(until, end + .006);
  }

  function tone(out: AudioNode, at: number, f: number, gain: number, attack: number, decay: number,
                from = f, glide = .014) {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(from, at);
    if (from !== f) osc.frequency.setTargetAtTime(f, at, glide);
    play(osc, osc, out, at, gain, attack, decay);
    return osc.frequency;
  }

  function spray(out: AudioNode, at: number, from: number, to: number, gain: number, attack: number, decay: number) {
    const noise = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
    noise.buffer = air;
    noise.loop = true;
    noise.playbackRate.value = .9 + Math.random() * .2;
    filter.type = "bandpass";
    filter.Q.value = 1.6;
    filter.frequency.setValueAtTime(from, at).exponentialRampToValueAtTime(to, at + attack + decay);
    noise.connect(filter);
    play(noise, filter, out, at, gain, attack, decay);
  }

  function bubble(out: AudioNode, at: number, f: number, gain: number) {
    const decay = 1.65 / (.13 * f + .0072 * f ** 1.5);
    tone(out, at, f * 1.55, gain, .002, decay, f, 1.5 * decay);
  }

  function strike(voice: Voice, at: number, x: number, f: number, gain: number, short = false) {
    const note = ctx.createBufferSource(), amp = ctx.createGain();
    const { base, low, high } = instruments[voice];
    const upper = f > base * 1.44;
    const rate = f / (upper ? 2 * base : base);
    note.buffer = upper ? high : low;
    note.playbackRate.value = rate;
    amp.gain.value = gain;
    if (short) amp.gain.setTargetAtTime(0, at + .011, .083);
    note.connect(amp).connect(pan(x));
    note.start(at);
    const end = at + (short ? .4 : note.buffer.duration / rate);
    note.stop(end);
    until = Math.max(until, end);
  }

  return {
    get until() { return until; },
    stop(at: number, immediate: boolean) {
      if (immediate) bus?.disconnect();
      else bus?.gain.setTargetAtTime(0, at, .004);
      bus = undefined;
      until = 0;
    },
    answer(voice: Voice, at: number, x: number, f: number, level: number) {
      strike(voice, at, x, f, level, true);
    },
    bite(voice: Voice, at: number, x: number, f: number, big: boolean) {
      const out = pan(x), size = .89 + Math.random() * .22;
      const pop = at + (big ? HOLD : .029 * size);
      const wet = ctx.createBufferSource();
      wet.buffer = pull;
      wet.playbackRate.value = 1 / size;
      wet.connect(out);
      if (big) wet.start(pop, .029);
      else wet.start(at);
      strike(voice, pop + .004, x, f, .424 * Math.min(1, 530 / f));
      if (big) {
        // Silence the tails already ringing and let the pop land on the crown.
        output().gain.setValueAtTime(1, Math.max(0, at - .004)).linearRampToValueAtTime(0, at)
          .setValueAtTime(0, pop).linearRampToValueAtTime(1, pop + .004);
        tone(out, pop, 86, .505, .009, .16, 354 / size, .033);
        tone(out, pop, 172, .214, .014, .135, 336, .033);
        for (const side of [-1, 1]) {
          const fan = pan(x);
          fan.pan.setValueAtTime(x, pop).linearRampToValueAtTime(side * .91, pop + .23);
          spray(fan, pop + (side < 0 ? .006 : .021), 540, 1950, .435, .049, .13);
          bubble(fan, pop + .102 + .051 * side, 480 + 200 * side, .134);
          bubble(fan, pop + .24 + .039 * side, 740 - 140 * side, .09);
        }
      }
    },
    glint(at: number, x: number, f: number, gain: number) {
      const out = pan(x);
      tone(out, at, f, gain, .021, .069, f * .89, .012);
      tone(out, at + .006, f + 6, gain * .49, .023, .053);
    },
    again(at: number, x: number, root: number, wash: boolean) {
      const out = pan(x);
      tone(out, at, root * 1.5, .087, .043, .051, root * .59, .045);
      bubble(out, at + .072, root * 1.37, .037);
      if (!wash) return;
      const tide = pan(-.75);
      tide.pan.setValueAtTime(-.75, at).linearRampToValueAtTime(.75, at + .26);
      spray(tide, at, 410, 1600, .117, .096, .054);
      bubble(tide, at + .145, root * 1.8, .051);
    },
    travel(at: number, x: number, f: number, gain: number) {
      const out = pan(x);
      tone(out, at, f, gain, .009, .029, f * 1.7);
      bubble(out, at + .017, f * 1.83, gain * .78);
    },
    tail(voice: Voice, at: number, x: number, f: number, big: boolean) {
      strike(voice, at, x, f, big ? .211 : .161, true);
      bubble(pan(x), at + .023, 1.35 * f, .075);
    },
    rub(at: number, x: number, force: number) {
      const out = pan(x);
      spray(out, at, 1140, 360, .09 * force, .013, .03);
      tone(out, at, 138, .039 * force, .008, .041, 285);
      bubble(out, at + .03, 310 + Math.random() * 98, .02 * force);
    },
    press(at: number, x: number, rim: boolean) {
      const gate = ctx.createGain();
      gate.connect(pan(x));
      const f = rim ? 352 : 291;
      tone(gate, at, f * 2, .073, .155, .086, f * .75, .128);
      spray(gate, at, 280, 980, .166, .14, .072);
      return (time: number) => gate.gain.setTargetAtTime(0, time, .006);
    },
    recoil(at: number, x: number, depth: number) {
      const out = pan(x);
      const gain = .135 * depth;
      for (const n of [1, 2]) {
        const pitch = tone(out, at, 122 * n, n === 1 ? gain : gain * .37, .019, .177);
        pitch.exponentialRampToValueAtTime(268 * n, at + .072)
          .exponentialRampToValueAtTime(174 * n, at + .289)
          .exponentialRampToValueAtTime(226 * n, at + .506)
          .exponentialRampToValueAtTime(201 * n, at + .723);
      }
      bubble(out, at + .032, 339, gain * .46);
    },
    slip(at: number, x: number, depth: number) {
      const out = pan(x), gain = .023 + .097 * depth;
      tone(out, at, 201, gain, .009, .055, 528, .034);
      spray(out, at, 1350, 350, gain * 1.6, .01, .04);
      bubble(out, at + .054, 341, gain * .62);
    },
    pop(at: number, x: number, f: number, gain: number) {
      const out = pan(x);
      bubble(out, at, 370 + 330 * Math.random(), gain * .62);
      tone(out, at, f, gain, .004, .044, f * 1.44, .007);
      spray(out, at, 970, 460, gain * 1.4, .008, .024);
    },
    note(at: number, x: number, f: number, gain: number, attack: number, decay: number) {
      const out = pan(x);
      tone(out, at, f, gain, attack, decay, f * .98, .024);
      tone(out, at + .002, f * 2.001, gain * .35, attack * .7, decay * .54);
    },
  };
}
