export function voices(ctx: BaseAudioContext) {
  const ceiling = ctx.createWaveShaper();
  ceiling.curve = Float32Array.from({ length: 1025 }, (_, i) => .56 * Math.tanh((i - 512) / 220));
  ceiling.connect(ctx.destination);

  const air = ctx.createBuffer(1, 16000, 16000);
  const data = air.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  let bus: GainNode | undefined;
  let until = 0;

  function pan(x: number) {
    if (!bus) {
      bus = ctx.createGain();
      bus.connect(ceiling);
    }
    const node = ctx.createStereoPanner();
    node.pan.value = Math.max(-1, Math.min(1, x));
    node.connect(bus);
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
    return osc.detune;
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

  function spring(out: AudioNode, at: number, f: number, gain: number, decay: number) {
    const bend = tone(out, at, f, gain, .007, decay, f * .73, .009);
    bend.setValueAtTime(0, at).linearRampToValueAtTime(49, at + .031)
      .linearRampToValueAtTime(-21, at + .068).linearRampToValueAtTime(9, at + .113)
      .linearRampToValueAtTime(0, at + .165);
    tone(out, at + .002, f * 2.004, gain * .29, .004, decay * .44, f * 1.55, .009);
  }

  return {
    get until() { return until; },
    stop(at: number, immediate: boolean) {
      if (immediate) bus?.disconnect();
      else bus?.gain.setTargetAtTime(0, at, .004);
      bus = undefined;
      until = 0;
    },
    bite(at: number, x: number, f: number, big: boolean) {
      const out = pan(x), size = .89 + Math.random() * .22;
      const pop = at + .029 * size;
      spray(out, at, 1640 * size, 380, .3, pop - at, .011);
      tone(out, at, 196, .085, pop - at, .009, 480 * size, .017);
      bubble(out, pop, 625 / size, .14);
      tone(out, pop, big ? 86 : 153 * size, big ? .38 : .205, .005, big ? .14 : .046, 354 / size, big ? .033 : .014);
      spring(out, pop + .004, f, .255 * Math.min(1, 465 / f), .12 * size);
      bubble(out, pop + .037 * size, 395 * size, .075);
      if (big) {
        tone(out, pop, 172, .16, .014, .12, 336, .033);
        for (const side of [-1, 1]) {
          const fan = pan(x);
          fan.pan.setValueAtTime(x, pop).linearRampToValueAtTime(side * .91, pop + .23);
          spray(fan, pop + (side < 0 ? .006 : .021), 540, 1950, .35, .049, .13);
          bubble(fan, pop + .102 + .051 * side, 480 + 200 * side, .134);
          bubble(fan, pop + .24 + .039 * side, 740 - 140 * side, .09);
        }
      }
    },
    travel(at: number, x: number, f: number, gain: number) {
      const out = pan(x);
      tone(out, at, f, gain, .009, .029, f * 1.7);
      bubble(out, at + .017, f * 1.83, gain * .78);
    },
    tail(at: number, x: number, f: number, big: boolean) {
      const out = pan(x);
      spring(out, at, f, big ? .157 : .115, .061);
      bubble(out, at + .023, 1.35 * f, .051);
    },
    rub(at: number, x: number, force: number) {
      const out = pan(x);
      spray(out, at, 1140, 360, .131 * force, .013, .03);
      tone(out, at, 138, .055 * force, .008, .041, 285);
      bubble(out, at + .03, 310 + Math.random() * 98, .028 * force);
    },
    press(at: number, x: number, rim: boolean) {
      const gate = ctx.createGain();
      gate.connect(pan(x));
      const f = rim ? 352 : 291;
      tone(gate, at, f * 2, .073, .155, .086, f * .75, .128);
      spray(gate, at, 280, 980, .166, .14, .072);
      return (time: number) => gate.gain.setTargetAtTime(0, time, .006);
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
