/* Секвенсор: шагает по партиям открытой сцены и меняет их на ходу. */
const Sequencer = {
  step: -1,           // номер шага внутри сцены
  stepOffset: 0,      // сдвиг между шагом сцены и счётчиком Tone.Transport
  sceneIndex: 0,      // 0–3 — пресеты, 4–7 — свои сцены
  queuedScene: null,
  current: null,      // сцена в работе, см. js/library.js
  selectedToyId: 'cone',
  isPlaying: false,
  isRecording: false,
  tempo: 0,           // темп прямо сейчас: при смене сцены он плавно догоняет current.tempo
  masterVolume: 0.7,
  justRecorded: null,
  lastEdit: null,
  cancelTempoTween: () => {},

  init() {
    const { sceneIndex = 0, masterVolume = 0.7 } = Library.load();
    this.current = Library.createPreset(0);
    this.openScene(sceneIndex);
    this.setTempo(this.current.tempo);
    this.setMasterVolume(masterVolume);
    Tone.Transport.scheduleRepeat((time) => this.tick(time), '8n');
  },

  get scene() { return Scenes[this.current.base]; },
  get selectedPattern() { return this.current.patterns[this.selectedToyId]; },
  get selectedMix() { return this.current.mix[this.selectedToyId]; },
  get stepTicks() { return Tone.Transport.PPQ / 2; },

  /* ---------- Воспроизведение ---------- */

  togglePlay() {
    this.isPlaying = !this.isPlaying;
    if (this.isPlaying) {
      Tone.Transport.start('+0.05');
    } else {
      Tone.Transport.stop();
      this.step = -1;
      this.isRecording = false;
      this.applyQueuedScene();
    }
    Bus.emit('step', { step: this.step });
    this.commit();
  },

  /** Один шаг. Звук ставится точно по времени, картинка — вместе с ним. */
  tick(time) {
    this.step += 1;
    const isPageStart = this.step % PAGE_LENGTH === 0;
    if (isPageStart && this.queuedScene !== null) {
      this.applyQueuedScene();
      this.step = 0;
    }
    this.stepOffset = this.step - Math.round(Tone.Transport.getTicksAtTime(time) / this.stepTicks);

    const { step } = this;
    const hits = Toys.filter((toy) => this.shouldPlay(toy.id, step));
    const velocity = step % 4 === 0 ? 0.8 : 0.6;

    hits.forEach((toy) => {
      Engine.play(toy.id, { time, velocity, scene: this.scene, degree: this.getDegree(toy.id, step) });
    });
    this.justRecorded = null;

    Tone.Draw.schedule(() => {
      if (!this.isPlaying) return;
      Bus.emit('step', { step });
      hits.forEach((toy) => Bus.emit('hit', { toyId: toy.id, velocity, isLive: false }));
    }, time);
  },

  /** Короткая партия повторяется, пока длинная идёт до конца. */
  getDegree(toyId, step) {
    const pattern = this.current.patterns[toyId];
    return pattern[step % pattern.length];
  },

  shouldPlay(toyId, step) {
    const degree = this.getDegree(toyId, step);
    const { muted, chance } = this.current.mix[toyId];
    const isJustRecorded = this.justRecorded?.toyId === toyId && this.justRecorded.step === step;
    return degree !== null && !muted && !isJustRecorded && Math.random() < chance;
  },

  /* ---------- Живая игра ---------- */

  /** Удар по игрушке: звучит сразу, а при записи ложится в ближайший шаг. */
  hit(toyId, { degree = this.getRandomSafeDegree(), side = 1 } = {}) {
    this.selectedToyId = toyId;
    Engine.play(toyId, { degree, scene: this.scene, velocity: 0.9 });
    Bus.emit('hit', { toyId, velocity: 1, isLive: true, side });

    if (this.isRecording && this.isPlaying && this.startEdit()) {
      const step = Math.max(0, Math.round(Tone.Transport.ticks / this.stepTicks) + this.stepOffset);
      const pattern = this.current.patterns[toyId];
      pattern[step % pattern.length] = degree;
      this.justRecorded = { toyId, step };
    }
    this.commit();
  },

  getRandomSafeDegree() {
    const { safe } = this.scene;
    return safe[Math.floor(Math.random() * safe.length)];
  },

  toggleRecording() {
    this.isRecording = !this.isRecording;
    if (this.isRecording && !this.isPlaying) this.togglePlay();
    else this.commit();
  },

  /* ---------- Изменение партий ---------- */

  /** Вызывается перед каждой правкой. Пресет не меняется: его копия
      занимает свободную свою сцену, и правка попадает уже в неё.
      Правки с одинаковым именем подряд отменяются одним разом. */
  startEdit(name = null) {
    if (Library.isOwn(this.sceneIndex)) {
      if (name === null || name !== this.lastEdit) Library.remember(this.sceneIndex, this.sceneIndex);
      this.lastEdit = name;
      return true;
    }

    const freeIndex = Library.findFree();
    if (freeIndex === null) {
      Bus.emit('notice', { text: 'Пресет не меняется, а свои сцены заняты. Очистите одну из них' });
      return false;
    }
    Library.remember(freeIndex, this.sceneIndex);
    Library.setOwn(freeIndex, this.current);
    this.sceneIndex = freeIndex;
    this.lastEdit = name;
    Bus.emit('notice', { text: `Пресет цел, правки идут в свою сцену ${SCENE_KEYS[freeIndex]}` });
    return true;
  },

  undo() {
    const edit = Library.history.pop();
    if (!edit) return;
    const { index, sceneIndex, before } = edit;
    const { mix, tempo } = Library.getOwn(index);

    Library.setOwn(index, before && { ...before, mix, tempo });
    this.current = Library.isOwn(sceneIndex)
      ? Library.getOwn(sceneIndex)
      : { ...Library.createPreset(sceneIndex), mix, tempo };
    this.sceneIndex = sceneIndex;
    this.queuedScene = null;
    this.lastEdit = null;
    this.applyCurrent();
  },

  setStep(step, degree) {
    if (!this.startEdit(`${this.sceneIndex} ${this.selectedToyId} ${step}`)) return;
    this.selectedPattern[step] = degree;
    this.commit();
  },

  clear() {
    if (!this.startEdit()) return;
    this.selectedPattern.fill(null);
    this.commit();
  },

  clearAll() {
    if (!this.startEdit()) return;
    Object.values(this.current.patterns).forEach((pattern) => pattern.fill(null));
    this.commit();
  },

  /** Рандом сочиняет мотив, а в длинной партии строит из него фразу:
      мотив, вариация, новый мотив и возвращение, которое приходит к началу лада. */
  randomize() {
    if (!this.startEdit()) return;
    const pattern = this.selectedPattern;
    const motif = this.createMotif();
    const pages = pattern.length === PAGE_LENGTH
      ? [motif]
      : [motif, this.varyMotif(motif), this.createMotif(), this.varyMotif(motif)];

    const phrase = pages.flat();
    const lastNote = phrase.findLastIndex((degree) => degree !== null);
    phrase[lastNote] = this.scene.tonic;

    pattern.splice(0, pattern.length, ...phrase);
    this.commit();
  },

  /** Сильные доли выпадают чаще, мелодия идёт соседними ступенями. */
  createMotif() {
    const { safe } = this.scene;
    const { density } = getToy(this.selectedToyId);
    let position = 1 + Math.floor(Math.random() * 5);

    const motif = Array.from({ length: PAGE_LENGTH }, (_, step) => {
      const accent = step % 4 === 0 ? 1 : step % 2 === 0 ? 0.65 : 0.2;
      const probability = Easing.easeOutCubic(accent) * density;
      if (Math.random() >= probability) return null;
      position += Math.floor(Math.random() * 5) - 2;
      position = Math.min(safe.length - 1, Math.max(0, position));
      return safe[position];
    });
    if (motif.every((degree) => degree === null)) motif[0] = safe[position];
    return motif;
  },

  /** Вариация: начало то же, конец новый. */
  varyMotif(motif) {
    const half = PAGE_LENGTH / 2;
    return [...motif.slice(0, half), ...this.createMotif().slice(half)];
  },

  /* ---------- Сцены и темп ---------- */

  /** На ходу сцена встаёт в очередь и вступает со следующей страницы.
      Повторный выбор пресета возвращает его настройки и темп. */
  requestScene(index) {
    this.queuedScene = index === this.sceneIndex ? null : index;
    if (index === this.sceneIndex && !Library.isOwn(index)) this.openScene(index);
    if (!this.isPlaying) this.applyQueuedScene();
    this.commit();
  },

  applyQueuedScene() {
    if (this.queuedScene === null) return;
    const index = this.queuedScene;
    this.queuedScene = null;
    this.openScene(index);
  },

  openScene(index) {
    this.current = Library.open(index, this.current);
    this.sceneIndex = index;
    this.lastEdit = null;
    this.applyCurrent();
  },

  /** Передаёт движку настройки и темп открытой сцены. */
  applyCurrent() {
    Toys.forEach((toy) => Engine.applyMix(toy.id, this.current.mix[toy.id]));
    this.glideTempo(this.current.tempo);
    this.commit();
  },

  glideTempo(bpm) {
    this.cancelTempoTween();
    this.cancelTempoTween = Easing.tween({
      from: this.tempo, to: bpm, ms: 1800, ease: Easing.easeInOutCubic,
      onUpdate: (value) => this.changeTempo(value),
    });
  },

  setTempo(bpm) {
    this.cancelTempoTween();
    this.current.tempo = bpm;
    this.changeTempo(bpm);
    this.commit();
  },

  changeTempo(bpm) {
    this.tempo = bpm;
    Engine.setTempo(bpm);
    Bus.emit('change');
  },

  /* ---------- Настройки ---------- */

  setMix(name, value) {
    this.selectedMix[name] = value;
    Engine.applyMix(this.selectedToyId, this.selectedMix);
    this.commit();
  },

  toggleMute() {
    this.setMix('muted', !this.selectedMix.muted);
  },

  setMasterVolume(value) {
    this.masterVolume = value;
    Engine.setMasterVolume(value);
    this.commit();
  },

  /** Сообщает панели об изменениях и сохраняет свои сцены. */
  commit() {
    Bus.emit('change');
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      Library.save({ sceneIndex: this.sceneIndex, masterVolume: this.masterVolume });
    }, 400);
  },
};
