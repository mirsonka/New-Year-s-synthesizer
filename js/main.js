/* Точка входа: собирает модули и включает звук при первом действии. */
Engine.init();
Sequencer.init();
Stage.init();
Panel.init();
Keyboard.init();

/* Браузер разрешает звук только после нажатия */
['pointerdown', 'pointerup', 'keydown'].forEach((name) => {
  addEventListener(name, () => Tone.start(), { capture: true });
});
