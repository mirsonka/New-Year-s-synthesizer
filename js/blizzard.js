/* «Метель»: пока кнопка зажата, ветер нарастает, низ уходит, игрушки сносит.
   Отпустили — всё возвращается, и бит вступает с новой силой. */
const Blizzard = {
  amount: 0,
  isActive: false,
  cancelTween: () => {},

  start() {
    if (this.isActive) return;
    this.isActive = true;
    this.glide(1, 2600, Easing.easeInCubic);
  },

  stop() {
    if (!this.isActive) return;
    this.isActive = false;
    this.glide(0, 350, Easing.easeOutCubic);
  },

  glide(to, ms, ease) {
    this.cancelTween();
    this.cancelTween = Easing.tween({
      from: this.amount, to, ms, ease,
      onUpdate: (amount) => {
        this.amount = amount;
        Engine.setBlizzard(amount);
        Bus.emit('blizzard', { amount });
      },
    });
    Bus.emit('change');
  },
};
