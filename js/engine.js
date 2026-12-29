/* Звуковой движок. Путь сигнала:
   голос → его эффекты → фильтр → панорама и громкость ─┬→ мастер
                                                        ├→ эхо ──→ мастер
                                                        └→ зал ──→ мастер
   мастер → «Метель» (срез низа) → компрессор → мягкое насыщение → выход */
const Engine = {
  strips: {},

  /* Перевод положения ручки 0…1 в физические единицы */
  toGain: (value) => value ** 2 * 1.6,
  toCutoff: (value) => 120 * (16000 / 120) ** value,

  init() {
    this.buildMaster();
    Toys.forEach((toy) => {
      this.strips[toy.id] = this.buildStrip(toy);
    });
  },

  buildMaster() {
    /* Насыщение скругляет пики, поэтому громкий микс не хрипит */
    const saturation = new Tone.WaveShaper((x) => Math.tanh(1.5 * x)).toDestination();
    const headroom = new Tone.Gain(0.5).connect(saturation);
    const compressor = new Tone.Compressor({ threshold: -16, ratio: 3, attack: 0.01, release: 0.2 }).connect(headroom);
    this.blizzardFilter = new Tone.Filter({ type: 'highpass', frequency: 20 }).connect(compressor);
    this.master = new Tone.Gain(this.toGain(0.7)).connect(this.blizzardFilter);

    this.echo = new Tone.FeedbackDelay({ delayTime: 0.36, feedback: 0.4, wet: 1 }).connect(this.master);
    this.hall = new Tone.Reverb({ decay: 3.6, preDelay: 0.02, wet: 1 }).connect(this.master);

    /* Браузер не обрабатывает молчащие узлы и пропускает изменения их громкости.
       Неслышимый сигнал (−120 дБ) держит каналы в работе. */
    this.awake = new Tone.Signal(1e-6);

    /* Ветер для «Метели» идёт мимо среза низа */
    this.windGain = new Tone.Gain(0).connect(compressor);
    this.windFilter = new Tone.Filter({ type: 'bandpass', frequency: 400, Q: 1.4 }).connect(this.windGain);
    this.wind = new Tone.Noise('pink').connect(this.windFilter);
  },

  buildStrip(toy) {
    const { source, level, effects, play, span = 0.01 } = Voices[toy.id]();
    const trim = new Tone.Gain(level);
    const filter = new Tone.Filter({ type: 'lowpass', frequency: 16000, Q: 1 });
    const channel = new Tone.Panner({ pan: toy.mix.pan, channelCount: 2 });
    const volume = new Tone.Gain(0);
    const echoSend = new Tone.Gain(0).connect(this.echo);
    const hallSend = new Tone.Gain(0).connect(this.hall);

    this.awake.connect(filter);
    source.chain(...effects, trim, filter, channel, volume, this.master);
    volume.connect(echoSend);
    volume.connect(hallSend);

    return { play, span, filter, channel, volume, echoSend, hallSend, lastTime: 0 };
  },

  /** Меняет параметр плавно, чтобы не было щелчков. Пока браузер не разрешил звук,
      время стоит и плавный переход потерялся бы, поэтому значение ставится сразу. */
  setParam(param, value, smooth = 0.05) {
    if (Tone.context.state === 'running') param.rampTo(value, smooth);
    else param.value = value;
  },

  /** Применяет настройки голоса. */
  applyMix(toyId, mix) {
    const strip = this.strips[toyId];
    this.setParam(strip.volume.gain, mix.muted ? 0 : this.toGain(mix.volume));
    this.setParam(strip.channel.pan, mix.pan);
    this.setParam(strip.filter.frequency, this.toCutoff(mix.filter));
    this.setParam(strip.echoSend.gain, mix.echo);
    this.setParam(strip.hallSend.gain, mix.hall);
  },

  setMasterVolume(value) {
    this.setParam(this.master.gain, this.toGain(value));
  },

  /** Эхо держится в темпе: восьмая с точкой. */
  setTempo(bpm) {
    Tone.Transport.bpm.value = bpm;
    this.setParam(this.echo.delayTime, (60 / bpm) * 0.75, 0.1);
  },

  /** amount 0…1: срезает низ, поднимает ветер. */
  setBlizzard(amount) {
    if (amount > 0 && this.wind.state !== 'started') this.wind.start();
    if (amount === 0 && this.wind.state === 'started') this.wind.stop('+0.1');
    this.setParam(this.blizzardFilter.frequency, 20 * 70 ** amount, 0.04);
    this.setParam(this.windFilter.frequency, 350 + 1900 * amount, 0.04);
    this.setParam(this.windGain.gain, amount * 0.4, 0.04);
  },

  /** Время для живого удара: чуть впереди, иначе браузер проскочит короткую атаку и нота пропадёт. */
  getLiveTime: () => Tone.immediate() + 0.02,

  /** Два удара по одному голосу не могут начаться раньше предыдущего. */
  play(toyId, { time = this.getLiveTime(), degree, scene, velocity }) {
    const strip = this.strips[toyId];
    const startAt = Math.max(time, strip.lastTime + strip.span);
    const isTooLate = startAt - time > 0.12;
    if (isTooLate) return;
    strip.lastTime = startAt;

    const { octave, chord } = getToy(toyId);
    const degrees = chord ? getChord(degree) : [degree];
    const notes = degrees.map((tone) => degreeToFrequency(scene, octave, tone));
    strip.play({ time: startAt, notes, velocity, degree });
  },
};
