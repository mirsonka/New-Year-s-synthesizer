/* Шина событий: модули не вызывают друг друга напрямую, а сообщают о событиях.
   hit      — игрушка прозвучала   { toyId, velocity, isLive, side }
   step     — секвенсор на шаге    { step }
   change   — изменилось состояние, панели пора перерисоваться
   notice   — короткое сообщение   { text }
   blizzard — сила «Метели»        { amount: 0…1 } */
const Bus = {
  target: new EventTarget(),
  emit(name, detail = {}) {
    this.target.dispatchEvent(new CustomEvent(name, { detail }));
  },
  on(name, handler) {
    this.target.addEventListener(name, (event) => handler(event.detail));
  },
};
