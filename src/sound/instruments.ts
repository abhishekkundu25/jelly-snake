import type { Melody } from "../worlds/world";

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

type Instrument = Melody["instrument"];

// A struck body rings at several frequencies. Rotate and damp each partial one sample
// at a time so that changing worlds costs only a few sines, even for the long glass tails.
function resonate(ctx: BaseAudioContext, hz: number, name: Instrument) {
  const rate = 16000, wide = name === "halo";
  const duration = wide ? 1.65 : name === "gourd" || name === "synth" ? .44 : 1;
  const clip = ctx.createBuffer(wide ? 2 : 1, rate * duration, rate);
  function ring(ratio: number, level: number, decay: number, attack = .003, side = 0, delay = 0) {
    const samples = clip.getChannelData(side);
    const angle = 2 * Math.PI * hz * ratio / rate, damp = Math.exp(-1 / (rate * decay));
    const a = 2 * Math.cos(angle) * damp, b = damp * damp;
    let prev = -level * Math.sin(angle), value = 0;
    const start = Math.round(rate * delay), end = Math.min(samples.length, start + Math.ceil(6 * decay * rate));
    const rise = 1 / (rate * attack);
    for (let i = start; i < end; i++) {
      samples[i] += value * Math.min(1, (i - start) * rise, (end - i) / 240);
      const next = a * value - b * prev;
      prev = value;
      value = next;
    }
  }

  switch (name) {
    case "marimba":
      ring(1, 1, .109, .006);
      ring(3.98, .33, .035);
      ring(1.007, .34, .081, .016, 0, .052);
      break;
    case "zither":
      ring(1, .64, .219);
      ring(2.003, .32, .106);
      ring(3.01, .19, .064);
      ring(5.04, .085, .028);
      break;
    case "gourd":
      ring(1, .87, .109);
      ring(1.52, .29, .074, .009);
      ring(2.72, .20, .024, .003);
      ring(5.1, .14, .013, .002);
      break;
    case "crystal":
      ring(1, .69, .183, .009);
      ring(2.63, .24, .087);
      ring(4.12, .09, .036);
      ring(2.01, .22, .121, .035);
      break;
    case "drum":
      ring(1, 1, .099, .007);
      ring(1.57, .34, .045);
      ring(2.01, .39, .235, .052);
      ring(3, .14, .165, .032);
      break;
    case "felt":
      ring(1, .82, .224, .014);
      ring(2.002, .24, .113, .007);
      ring(3.009, .105, .044);
      ring(1.006, .13, .177, .041);
      break;
    case "synth":
      ring(1, 1.04, .102, .008);
      ring(3, .21, .064);
      ring(5, .065, .027);
      ring(.5, .26, .09, .017);
      break;
    case "harp":
      ring(1, .7, .184);
      ring(2, .32, .128);
      ring(3, .17, .065);
      ring(2.74, .175, .08, .004, 0, .038);
      ring(4.18, .091, .045, .004, 0, .038);
      break;
    case "halo":
      for (const side of [0, 1]) {
        const drift = side ? .006 : -.006;
        ring(1, .21, .27, .018, side);
        ring(1 + drift, .28, .343, .082, side);
        ring(2 - drift, .19, .285, .054, side);
        ring(3.98 + 4 * drift, .09, .098, .008, side);
        ring(1.5 - drift, .18, .29, .138, side, side ? .116 : .06);
      }
      break;
  }
  return clip;
}

export function instrument(ctx: BaseAudioContext, name: Instrument) {
  const base = {
    spring: 294, bowl: 196, candy: 330, marimba: 247, zither: 196, gourd: 220,
    crystal: 330, drum: 147, felt: 247, synth: 220, harp: 262, halo: 196,
  }[name];
  function make(hz: number) {
    if (name === "spring") return rebound(ctx, hz);
    if (name === "bowl" || name === "candy") return mallet(ctx, hz, name === "bowl");
    return resonate(ctx, hz, name);
  }
  return { name, base, low: make(base), high: make(2 * base) };
}
