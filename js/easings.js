/* Функции плавности и твин. Используются в смене темпа, «Метели» и рандоме. */
const Easing = {
  easeInCubic: (t) => t ** 3,
  easeOutCubic: (t) => 1 - (1 - t) ** 3,
  easeInOutCubic: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),

  /** Плавно ведёт число от from к to. Возвращает функцию отмены. */
  tween({ from, to, ms, ease = Easing.easeInOutCubic, onUpdate }) {
    const startedAt = performance.now();
    let frame = 0;
    const tick = (now) => {
      const t = Math.min(1, Math.max(0, (now - startedAt) / ms));
      onUpdate(from + (to - from) * ease(t));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  },
};
