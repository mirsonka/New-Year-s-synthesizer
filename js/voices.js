/* Синтез голосов: ни одного сэмпла, всё звучит на Tone.js.
   Каждая функция возвращает
   source  — синтезатор или выход нескольких синтезаторов
   effects — собственная цепочка эффектов, по порядку
   level   — выравнивание громкости относительно других голосов
   play    — как сыграть: { time, notes, velocity, degree }, notes — частоты
   span    — сколько секунд занимает удар, если он составной */

/** Колокольный FM-синтез: на нём построены все звенящие игрушки. */
const createBell = ({ harmonicity, brightness, ring, polyphony = 20 }) => {
  const bell = new Tone.PolySynth(Tone.FMSynth, {
    harmonicity, modulationIndex: brightness,
    envelope: { attack: 0.001, decay: ring, sustain: 0, release: ring / 2 },
    modulationEnvelope: { attack: 0.001, decay: ring / 3, sustain: 0, release: 0.2 },
  });
  bell.maxPolyphony = polyphony;
  return bell;
};

const Voices = {
  /* Барабан: мягкая праздничная литавра → эквалайзер → лёгкий перегруз */
  'bear': () => {
    const source = new Tone.MembraneSynth({
      pitchDecay: 0.03, octaves: 3,
      envelope: { attack: 0.002, decay: 0.5, sustain: 0, release: 0.2 },
    });
    return {
      source,
      level: 0.6,
      effects: [new Tone.EQ3(2, 0, -8), new Tone.Distortion({ distortion: 0.08, wet: 0.3 })],
      play: ({ time, notes, velocity }) => source.triggerAttackRelease(notes[0], 0.3, time, velocity),
    };
  },

  /* Ксилофон: деревянный щелчок с маленьким подскоком → гармоники → короткое эхо */
  'bunny': () => {
    const source = new Tone.Synth({
      oscillator: { type: 'custom', partials: [1, 0, 0, 0.3, 0, 0, 0, 0, 0, 0.08] },
      envelope: { attack: 0.001, decay: 0.28, sustain: 0, release: 0.1 },
    });
    return {
      source,
      level: 0.8,
      effects: [
        new Tone.Chebyshev({ order: 2, wet: 0.1 }),
        new Tone.FeedbackDelay({ delayTime: 0.14, feedback: 0.15, wet: 0.15 }),
      ],
      play: ({ time, notes, velocity }) => {
        source.triggerAttackRelease(notes[0], 0.25, time, velocity);
        source.frequency.setValueAtTime(notes[0] * 0.8, time);
        source.frequency.exponentialRampToValueAtTime(notes[0], time + 0.025);
      },
    };
  },

  /* Куранты: большой трубчатый колокол → хорус → срез низа */
  'clock': () => {
    const source = createBell({ harmonicity: 3.5, brightness: 5, ring: 4 });
    return {
      source,
      level: 1,
      effects: [
        new Tone.Chorus({ frequency: 0.6, delayTime: 4, depth: 0.3, wet: 0.3 }).start(),
        new Tone.Filter({ type: 'highpass', frequency: 90 }),
      ],
      play: ({ time, notes, velocity }) => source.triggerAttackRelease([notes[0], notes[0] / 2], 3.5, time, velocity),
    };
  },

  /* Колокольчики, ведут мелодию: чистый звон → срез низа → эхо между каналами */
  'cone': () => {
    const body = createBell({ harmonicity: 4, brightness: 1.6, ring: 1.3 });
    const sparkle = createBell({ harmonicity: 7, brightness: 1, ring: 0.4 });
    const source = new Tone.Gain();
    body.connect(source);
    sparkle.connect(source);
    return {
      source,
      level: 1.8,
      effects: [
        new Tone.Filter({ type: 'highpass', frequency: 200 }),
        new Tone.PingPongDelay({ delayTime: 0.24, feedback: 0.2, wet: 0.14 }),
      ],
      play: ({ time, notes, velocity }) => {
        body.triggerAttackRelease(notes[0], 0.9, time, velocity);
        sparkle.triggerAttackRelease(notes[0] * 2, 0.3, time, velocity * 0.35);
      },
    };
  },

  /* Хор поёт аккорд на «а»: пила через три форманты голоса → вибрато → хорус */
  'snow-maiden': () => {
    const singers = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'fatsawtooth', count: 3, spread: 22 },
      envelope: { attack: 0.09, decay: 0.3, sustain: 0.7, release: 0.45 },
    });
    singers.maxPolyphony = 18;
    const source = new Tone.Gain();
    [[750, 5, 1], [1150, 7, 0.6], [2800, 8, 0.25]].forEach(([frequency, Q, gain]) => {
      const formant = new Tone.Filter({ type: 'bandpass', frequency, Q });
      singers.chain(formant, new Tone.Gain(gain), source);
    });
    return {
      source,
      level: 0.75,
      effects: [
        new Tone.Vibrato({ frequency: 5, depth: 0.06 }),
        new Tone.Chorus({ frequency: 0.5, delayTime: 6, depth: 0.6, wet: 0.5 }).start(),
      ],
      play: ({ time, notes, velocity }) => singers.triggerAttackRelease(notes, 0.55, time, velocity),
    };
  },

  /* Бубенцы на упряжке: два встряхивания → срез низа → шлейф */
  'horse': () => {
    const jingle = new Tone.MetalSynth({
      harmonicity: 5.1, modulationIndex: 14, resonance: 6500, octaves: 0.6,
      envelope: { attack: 0.002, decay: 0.16, release: 0.08 },
    });
    const shake = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.003, decay: 0.07, sustain: 0, release: 0.03 },
    });
    const source = new Tone.Gain();
    jingle.connect(source);
    shake.connect(source);
    return {
      source,
      level: 0.22,
      effects: [
        new Tone.Filter({ type: 'highpass', frequency: 5200 }),
        new Tone.FeedbackDelay({ delayTime: 0.045, feedback: 0.25, wet: 0.25 }),
      ],
      span: 0.08,
      play: ({ time, velocity, degree }) => {
        [[0, 1], [0.07, 0.55]].forEach(([delay, strength]) => {
          jingle.triggerAttackRelease(320 + degree * 25, 0.05, time + delay, velocity * strength);
          shake.triggerAttackRelease(0.04, time + delay, velocity * strength * 0.5);
        });
      },
    };
  },

  /* Музыкальная шкатулка: тонкий звон → фазер → вращение по каналам, как у юлы */
  'spinning-top': () => {
    const source = createBell({ harmonicity: 2, brightness: 1.2, ring: 0.6 });
    return {
      source,
      level: 2.4,
      effects: [
        new Tone.Phaser({ frequency: 0.4, octaves: 2, baseFrequency: 700, wet: 0.25 }),
        new Tone.AutoPanner({ frequency: 0.8, depth: 0.5 }).start(),
      ],
      play: ({ time, notes, velocity }) => source.triggerAttackRelease(notes[0], 0.5, time, velocity),
    };
  },

  /* Паровоз: внизу «чух-чух», вверху гудок «ту-ту» → фильтр → автофильтр */
  'train': () => {
    const steam = new Tone.NoiseSynth({
      noise: { type: 'pink' },
      envelope: { attack: 0.006, decay: 0.08, sustain: 0, release: 0.04 },
    });
    const whistle = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.03, decay: 0.05, sustain: 0.8, release: 0.12 },
    });
    whistle.maxPolyphony = 9;
    const steamLevel = new Tone.Gain(2.4);
    const source = new Tone.Gain();
    steam.chain(steamLevel, source);
    whistle.chain(new Tone.Gain(0.3), source);
    return {
      source,
      level: 1,
      effects: [
        new Tone.Filter({ type: 'highpass', frequency: 450 }),
        new Tone.AutoFilter({ frequency: 2, baseFrequency: 1200, octaves: 2.5, wet: 0.3 }).start(),
      ],
      play: ({ time, notes, velocity, degree }) => {
        if (degree < 5) {
          steam.triggerAttackRelease(0.05, time, velocity);
          return;
        }
        const chord = [notes[0], notes[0] * 1.25, notes[0] * 1.5];
        whistle.triggerAttackRelease(chord, 0.1, time, velocity);
        whistle.triggerAttackRelease(chord, 0.3, time + 0.2, velocity);
      },
    };
  },

  /* Звонок: металлическая трель «дзынь» → тремоло → срез низа */
  'phone': () => {
    const source = createBell({ harmonicity: 3, brightness: 2.5, ring: 0.9 });
    return {
      source,
      level: 2.4,
      effects: [
        new Tone.Tremolo({ frequency: 15, depth: 0.75 }).start(),
        new Tone.Filter({ type: 'highpass', frequency: 300 }),
      ],
      play: ({ time, notes, velocity }) =>
        source.triggerAttackRelease([notes[0], notes[0] * 1.5], 0.6, time, velocity),
    };
  },

  /* Контрабас: круглый щипок → лёгкий перегруз → эквалайзер */
  'mandarins': () => {
    const source = new Tone.MonoSynth({
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.006, decay: 0.45, sustain: 0.15, release: 0.2 },
      filter: { type: 'lowpass', Q: 1 },
      filterEnvelope: { attack: 0.004, decay: 0.2, sustain: 0.2, release: 0.2, baseFrequency: 160, octaves: 3 },
    });
    return {
      source,
      level: 0.65,
      effects: [new Tone.Distortion({ distortion: 0.12, wet: 0.35 }), new Tone.EQ3(1, 1, -4)],
      play: ({ time, notes, velocity }) => source.triggerAttackRelease(notes[0], 0.35, time, velocity),
    };
  },
};
