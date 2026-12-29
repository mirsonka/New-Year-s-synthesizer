/* Нижняя панель: шаги выбранной игрушки, настройки, сцены. */
const Panel = {
  steps: [],
  sliders: [],
  pages: [],
  pinnedPage: null, // страница, которую открыли вручную; null — следуем за музыкой

  init() {
    this.root = document.querySelector('.panel');
    this.find = (name) => this.root.querySelector(`[data-panel="${name}"]`);

    this.renderSteps();
    this.renderPages();
    this.renderScenes();
    this.bindActions();
    this.bindSliders();
    this.watchHeight();
    Bus.on('notice', ({ text }) => this.showNotice(text));

    Bus.on('change', () => this.requestUpdate());
    Bus.on('step', ({ step }) => this.showStep(step));
    Bus.on('hit', ({ isLive }) => { if (isLive) this.pinnedPage = null; });
    this.update();
  },

  /** Сцена сверху подстраивает размер игрушек под высоту панели. */
  watchHeight() {
    new ResizeObserver(() => {
      document.documentElement.style.setProperty('--panel-height', `${this.root.offsetHeight}px`);
    }).observe(this.root);
  },

  /* ---------- Действия ---------- */

  actions: {
    play: () => Sequencer.togglePlay(),
    record: () => Sequencer.toggleRecording(),
    mute: () => Sequencer.toggleMute(),
    random: () => Sequencer.randomize(),
    clear: () => Sequencer.clear(),
    'clear-all': () => Sequencer.clearAll(),
    undo: () => Sequencer.undo(),
  },

  bindActions() {
    Object.entries(this.actions).forEach(([name, action]) => {
      this.find(name).addEventListener('click', action);
    });

    const blizzard = this.find('blizzard');
    blizzard.addEventListener('pointerdown', (event) => {
      blizzard.setPointerCapture(event.pointerId);
      Blizzard.start();
    });
    ['pointerup', 'pointercancel', 'blur'].forEach((name) => blizzard.addEventListener(name, () => Blizzard.stop()));
    blizzard.addEventListener('contextmenu', (event) => event.preventDefault());
  },

  bindSliders() {
    this.sliders = [...this.root.querySelectorAll('.slider__input')];
    this.sliders.forEach((input) => {
      input.addEventListener('input', () => {
        const value = Number(input.value);
        if (input.name === 'tempo') Sequencer.setTempo(value);
        else if (input.name === 'master') Sequencer.setMasterVolume(value);
        else Sequencer.setMix(input.name, value);
      });
    });
  },

  /* ---------- Шаги ---------- */

  renderSteps() {
    const container = this.find('steps');
    this.steps = Array.from({ length: PAGE_LENGTH }, (_, cell) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'step';
      button.innerHTML = '<span class="step__bar"></span>';
      this.bindStep(button, cell);
      container.append(button);
      return button;
    });
  },

  /** Нажатие включает и выключает шаг, движение вверх-вниз меняет высоту ноты. */
  bindStep(button, cell) {
    const getStep = () => this.page * PAGE_LENGTH + cell;
    let drag = null;

    button.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      const step = getStep();
      const degree = Sequencer.selectedPattern[step];
      this.pinnedPage = this.page;
      drag = { step, y: event.clientY, degree: degree ?? this.getNearDegree(step), wasOn: degree !== null, hasMoved: false };
      button.setPointerCapture(event.pointerId);
      if (!drag.wasOn) this.writeStep(step, drag.degree);
    });

    button.addEventListener('pointermove', (event) => {
      if (!drag) return;
      const { step } = drag;
      const shift = Math.round((drag.y - event.clientY) / 6);
      if (shift !== 0) drag.hasMoved = true;
      if (!drag.hasMoved) return;
      const degree = Math.min(MAX_DEGREE, Math.max(0, drag.degree + shift));
      if (degree !== Sequencer.selectedPattern[step]) this.writeStep(step, degree);
    });

    button.addEventListener('pointerup', () => {
      if (drag?.wasOn && !drag.hasMoved) Sequencer.setStep(drag.step, null);
      drag = null;
    });
    button.addEventListener('pointercancel', () => { drag = null; });

    button.addEventListener('keydown', (event) => {
      const step = getStep();
      const degree = Sequencer.selectedPattern[step];
      if (event.key === 'Enter') {
        if (degree === null) this.writeStep(step, this.getNearDegree(step));
        else Sequencer.setStep(step, null);
      } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        const shift = event.key === 'ArrowUp' ? 1 : -1;
        this.writeStep(step, Math.min(MAX_DEGREE, Math.max(0, (degree ?? 2) + shift)));
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        const shift = event.key === 'ArrowRight' ? 1 : PAGE_LENGTH - 1;
        this.steps[(cell + shift) % PAGE_LENGTH].focus();
      } else return;
      event.preventDefault();
    });
  },

  /** Новая нота берёт высоту у ближайшей предыдущей. */
  getNearDegree(step) {
    const previous = Sequencer.selectedPattern.slice(0, step).filter((degree) => degree !== null);
    return previous.at(-1) ?? Sequencer.scene.tonic;
  },

  /** Пока секвенсор стоит, новую ноту сразу слышно. */
  writeStep(step, degree) {
    Sequencer.setStep(step, degree);
    if (!Sequencer.isPlaying) {
      Engine.play(Sequencer.selectedToyId, { degree, scene: Sequencer.scene, velocity: 0.7 });
      Bus.emit('hit', { toyId: Sequencer.selectedToyId, velocity: 1, isLive: false });
    }
  },

  showStep(current) {
    const { length } = Sequencer.selectedPattern;
    const position = current < 0 ? -1 : current % length;
    if (position % PAGE_LENGTH === 0) this.update();
    this.steps.forEach((button, cell) => {
      button.classList.toggle('step--current', position === this.page * PAGE_LENGTH + cell);
    });
  },

  /* ---------- Страницы длинной партии ---------- */

  /** Открытая страница: закреплённая вручную или та, что сейчас звучит. */
  get page() {
    const count = Sequencer.selectedPattern.length / PAGE_LENGTH;
    const playing = Math.floor(Math.max(0, Sequencer.step) / PAGE_LENGTH);
    return (this.pinnedPage ?? playing) % count;
  },

  /** Повторное нажатие на закреплённую страницу снова отпускает её за музыкой. */
  renderPages() {
    this.pages = Array.from({ length: 4 }, (_, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'page';
      button.setAttribute('aria-label', `Страница ${index + 1}`);
      button.addEventListener('click', () => {
        this.pinnedPage = this.pinnedPage === index ? null : index;
        this.update();
      });
      this.find('pages').append(button);
      return button;
    });
  },

  /* ---------- Сцены ---------- */

  renderScenes() {
    this.scenes = SCENE_KEYS.map((key, index) => {
      const isOwn = Library.isOwn(index);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'button';
      if (isOwn) {
        button.textContent = key;
        button.setAttribute('aria-label', `Своя сцена ${key}`);
      } else {
        button.innerHTML = `${Scenes[index].name}<kbd class="button__key">${key}</kbd>`;
      }
      button.addEventListener('click', () => Sequencer.requestScene(index));
      this.find(isOwn ? 'own-scenes' : 'presets').append(button);
      return button;
    });
  },

  /* ---------- Отрисовка ---------- */

  /** Сколько бы изменений ни пришло за кадр, панель рисуется один раз. */
  requestUpdate() {
    if (this.updateFrame) return;
    this.updateFrame = requestAnimationFrame(() => {
      this.updateFrame = 0;
      this.update();
    });
  },

  update() {
    const toy = getToy(Sequencer.selectedToyId);
    const mix = Sequencer.selectedMix;

    this.find('toy-key').textContent = toy.key;
    this.find('toy-name').textContent = toy.name;
    this.find('toy-voice').textContent = toy.voice;

    this.setPressed('play', Sequencer.isPlaying);
    this.find('play').setAttribute('aria-label', Sequencer.isPlaying ? 'Стоп' : 'Играть');
    this.setPressed('record', Sequencer.isRecording);
    this.setPressed('mute', mix.muted);
    this.find('blizzard').classList.toggle('button--active', Blizzard.isActive);

    this.scenes.forEach((button, index) => {
      button.setAttribute('aria-pressed', index === Sequencer.sceneIndex);
      button.classList.toggle('button--queued', index === Sequencer.queuedScene);
      button.classList.toggle('button--empty', Library.isOwn(index) && Library.isEmpty(Library.getOwn(index)));
    });

    const { page } = this;
    const isLong = Sequencer.selectedPattern.length > PAGE_LENGTH;
    this.find('pages').classList.toggle('pages--hidden', !isLong);
    this.pages.forEach((button, index) => {
      button.setAttribute('aria-pressed', index === page);
      button.classList.toggle('page--pinned', index === this.pinnedPage);
    });

    this.steps.forEach((button, cell) => {
      const degree = Sequencer.selectedPattern[page * PAGE_LENGTH + cell];
      const isOn = degree !== null;
      button.classList.toggle('step--on', isOn);
      button.style.setProperty('--level', isOn ? 0.2 + (degree / MAX_DEGREE) * 0.8 : 0);
      button.setAttribute('aria-pressed', isOn);
      button.setAttribute('aria-label', `Шаг ${cell + 1}${isOn ? `, высота ${degree + 1}` : ''}`);
    });
    this.find('steps').classList.toggle('steps--muted', mix.muted);

    this.sliders.forEach((input) => this.updateSlider(input, mix));
  },

  updateSlider(input, mix) {
    const values = { tempo: Sequencer.tempo, master: Sequencer.masterVolume, ...mix };
    const value = values[input.name];
    const min = Number(input.min);
    const max = Number(input.max);
    const position = (value - min) / (max - min);
    const isCentered = input.name === 'pan';

    input.value = value;
    input.style.setProperty('--from', `${(isCentered ? Math.min(0.5, position) : 0) * 100}%`);
    input.style.setProperty('--to', `${(isCentered ? Math.max(0.5, position) : position) * 100}%`);
    const text = this.formatValue(input.name, value);
    input.setAttribute('aria-valuetext', text);
    input.closest('.slider').querySelector('.slider__value').textContent = text;
  },

  formatValue(name, value) {
    if (name === 'tempo') return String(Math.round(value));
    const percent = Math.round(value * 100);
    if (name !== 'pan') return String(percent);
    if (percent === 0) return 'центр';
    return `${percent < 0 ? 'Л' : 'П'} ${Math.abs(percent)}`;
  },

  /** Сообщение над панелью само исчезает через несколько секунд. */
  showNotice(text) {
    const notice = this.find('notice');
    notice.textContent = text;
    notice.classList.add('panel__notice--visible');
    clearTimeout(this.noticeTimer);
    this.noticeTimer = setTimeout(() => notice.classList.remove('panel__notice--visible'), 4000);
  },

  setPressed(name, isPressed) {
    this.find(name).setAttribute('aria-pressed', isPressed);
  },
};
