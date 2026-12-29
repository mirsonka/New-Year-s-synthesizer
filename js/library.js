/* Библиотека сцен: четыре пресета и четыре свои сцены.
   Пресеты каждый раз собираются заново из js/scenes.js, поэтому испортить их нельзя.
   Сцена в работе: { base, patterns, mix, tempo }, base — номер пресета, чей лад она берёт. */
const Library = {
  STORAGE_KEY: 'elochka-synth-library',
  PREVIOUS_KEY: 'elochka-synth-melodies', // прошлая версия хранила правки прямо в пресетах
  HISTORY_LIMIT: 50,

  own: [null, null, null, null],
  history: [],

  isOwn: (index) => index >= Scenes.length,
  isEmpty: (scene) => !scene || Object.values(scene.patterns).flat().every((degree) => degree === null),
  getOwn(index) { return this.own[index - Scenes.length]; },
  setOwn(index, scene) { this.own[index - Scenes.length] = scene; },

  createMix: () => Object.fromEntries(Toys.map((toy) => [toy.id, { ...toy.mix, muted: false }])),

  createPreset(index) {
    const { parts, tempo } = Scenes[index];
    const patterns = Object.fromEntries(Object.entries(parts).map(([toyId, part]) => [toyId, parsePart(part)]));
    return { base: index, patterns, mix: this.createMix(), tempo };
  },

  /** Открывает сцену. Пустая своя начинается с чистых партий в ладу текущей. */
  open(index, current) {
    if (!this.isOwn(index)) return this.createPreset(index);
    if (this.isEmpty(this.getOwn(index))) {
      const blank = structuredClone(current);
      Object.values(blank.patterns).forEach((pattern) => pattern.fill(null));
      this.setOwn(index, blank);
    }
    return this.getOwn(index);
  },

  /** Номер первой свободной своей сцены или null, если все заняты. */
  findFree() {
    const free = this.own.findIndex((scene) => this.isEmpty(scene));
    return free < 0 ? null : Scenes.length + free;
  },

  /** Запоминает, какой была своя сцена и где мы находились до правки. */
  remember(index, sceneIndex) {
    this.history.push({ index, sceneIndex, before: structuredClone(this.getOwn(index)) });
    if (this.history.length > this.HISTORY_LIMIT) this.history.shift();
  },

  /* ---------- Сохранение в браузере ---------- */

  save(extra) {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify({ own: this.own, ...extra }));
    } catch { /* хранилище недоступно — инструмент работает и без него */ }
  },

  load() {
    try {
      const saved = JSON.parse(localStorage.getItem(this.STORAGE_KEY));
      if (!saved) {
        this.importPrevious();
        return {};
      }
      this.own = saved.own;
      return saved;
    } catch {
      return {}; // сохранения нет или оно повреждено — остаются пресеты
    }
  },

  /** Изменённые пресеты прошлой версии становятся своими сценами. */
  importPrevious() {
    const { patterns } = JSON.parse(localStorage.getItem(this.PREVIOUS_KEY)) ?? {};
    patterns?.forEach((previous, base) => {
      const preset = this.createPreset(base);
      const isChanged = Toys.some(({ id }) => previous[id].join() !== preset.patterns[id].join());
      const scene = { ...preset, patterns: previous };
      if (isChanged && !this.isEmpty(scene)) this.setOwn(this.findFree(), scene);
    });
  },
};
