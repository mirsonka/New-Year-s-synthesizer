/* Управление с клавиатуры. Берётся физическая клавиша (event.code),
   поэтому раскладка — русская или английская — не важна. */
const Keyboard = {
  shortcuts: {
    Space: () => Sequencer.togglePlay(),
    KeyZ: () => Sequencer.toggleRecording(),
    KeyX: () => Sequencer.randomize(),
    KeyC: (event) => (event.shiftKey ? Sequencer.clearAll() : Sequencer.clear()),
    Backspace: () => Sequencer.undo(),
    KeyV: () => Sequencer.toggleMute(),
    KeyB: () => Blizzard.start(),
  },

  init() {
    Toys.forEach((toy) => {
      this.shortcuts[`Digit${toy.key}`] = () => Sequencer.hit(toy.id);
    });

    SCENE_KEYS.forEach((key, index) => {
      this.shortcuts[`Key${key}`] = () => Sequencer.requestScene(index);
    });

    addEventListener('keydown', (event) => {
      const shortcut = this.shortcuts[event.code];
      if (!shortcut || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      if (!event.repeat) shortcut(event);
    });

    addEventListener('keyup', (event) => {
      if (event.code === 'Space') event.preventDefault();
      if (event.code === 'KeyB') Blizzard.stop();
    });

    addEventListener('blur', () => Blizzard.stop());

    /* После мыши фокус не застревает на кнопке: клавиши снова управляют инструментом */
    addEventListener('pointerup', () => document.activeElement?.blur());
  },
};
