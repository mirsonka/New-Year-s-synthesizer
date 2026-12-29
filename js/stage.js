/* Сцена: развешивает игрушки и гирлянду, раскачивает и подсвечивает их. */
const Stage = {
  SPRING: 30,       // насколько упруго нитка возвращает игрушку
  DAMPING: 1.7,     // как быстро качание затухает
  MAX_ANGLE: 9,     // предел отклонения в градусах
  LIVE_PUSH: 34,    // толчок от нажатия
  STEP_PUSH: 9,     // лёгкий толчок от секвенсора

  pendulums: {},
  bulbs: [],
  wind: 0,
  frame: 0,
  isCalm: matchMedia('(prefers-reduced-motion: reduce)').matches,

  init() {
    this.renderGarland(document.querySelector('.garland'));
    this.renderToys(document.querySelector('.tree__toys'));

    Bus.on('hit', (hit) => this.push(hit));
    Bus.on('step', ({ step }) => this.lightBulbs(step));
    Bus.on('blizzard', ({ amount }) => {
      this.wind = this.isCalm ? 0 : amount;
      this.startSwinging();
    });
  },

  /* ---------- Разметка ---------- */

  renderToys(container) {
    /* Нижний ряд в макете лежит под верхним, поэтому выводится первым */
    const [upperRow, lowerRow] = [Toys.slice(0, 5), Toys.slice(5)];

    [...lowerRow, ...upperRow].forEach((toy) => {
      const [x, y, width, height] = toy.box;
      const element = document.createElement('div');
      element.className = `toy toy--${toy.id}`;
      Object.entries({ x, y, width, height, 'hang-x': toy.hangX, 'body-top': toy.bodyTop })
        .forEach(([name, value]) => element.style.setProperty(`--${name}`, value));
      element.innerHTML = `
        <div class="toy__swing">
          <img class="toy__image" src="assets/toys/${toy.id}.svg" width="${width}" height="${height}" alt="" draggable="false">
          <button class="toy__button" type="button" aria-label="${toy.name}, ${toy.voice}, клавиша ${toy.key}"></button>
        </div>`;
      container.append(element);

      const button = element.querySelector('.toy__button');
      button.addEventListener('pointerdown', (event) => this.handlePointer(event, toy));
      button.addEventListener('click', (event) => {
        const isFromKeyboard = event.detail === 0;
        if (isFromKeyboard) Sequencer.hit(toy.id);
      });

      this.pendulums[toy.id] = { element: element.firstElementChild, angle: 0, speed: 0 };
    });
  },

  renderGarland(container) {
    const wires = Garland.wires.map((path) => `<path class="garland__wire" d="${path}"/>`).join('');
    const bulbs = Garland.bulbs.map(([x, y, radius, isWarm]) => `
      <i class="garland__bulb${isWarm ? ' garland__bulb--warm' : ''}" style="--x:${x};--y:${y};--radius:${radius}"></i>`).join('');
    container.innerHTML = `
      <svg class="garland__wires" viewBox="0 0 1440 1024" preserveAspectRatio="none">${wires}</svg>${bulbs}`;
    this.bulbs = [...container.querySelectorAll('.garland__bulb')];
  },

  /* ---------- Нажатие ---------- */

  /** Чем выше точка нажатия на игрушке, тем выше нота. */
  handlePointer(event, toy) {
    if (event.button !== 0) return;
    const area = event.currentTarget.getBoundingClientRect();
    const height = 1 - (event.clientY - area.top) / area.height;
    const { safe } = Sequencer.scene;
    const degree = safe[Math.min(safe.length - 1, Math.max(0, Math.floor(height * safe.length)))];
    const side = event.clientX < area.left + area.width / 2 ? 1 : -1; // толкаем от пальца
    Sequencer.hit(toy.id, { degree, side });
  },

  /* ---------- Качание ---------- */

  push({ toyId, velocity, isLive, side }) {
    if (this.isCalm && !isLive) return;
    const pendulum = this.pendulums[toyId];
    const direction = side ?? (Math.sign(pendulum.speed) || (Math.random() < 0.5 ? -1 : 1));
    const strength = isLive ? this.LIVE_PUSH * (this.isCalm ? 0.3 : 1) : this.STEP_PUSH;
    pendulum.speed += direction * strength * velocity;
    this.startSwinging();
  },

  startSwinging() {
    if (this.frame) return;
    let previous = performance.now();

    const swing = (now) => {
      const delta = Math.min(0.032, Math.max(0, (now - previous) / 1000));
      previous = now;
      let isMoving = this.wind > 0;

      Object.values(this.pendulums).forEach((pendulum, index) => {
        const gust = this.wind * (3.2 + 2.2 * Math.sin(now / 170 + index * 1.7));
        const force = -this.SPRING * (pendulum.angle - gust) - this.DAMPING * pendulum.speed;
        pendulum.speed += force * delta;
        pendulum.angle += pendulum.speed * delta;
        if (Math.abs(pendulum.angle) > this.MAX_ANGLE) {
          pendulum.angle = Math.sign(pendulum.angle) * this.MAX_ANGLE;
          pendulum.speed *= 0.5;
        }

        const isAtRest = Math.abs(pendulum.angle) < 0.02 && Math.abs(pendulum.speed) < 0.1;
        if (isAtRest && !this.wind) Object.assign(pendulum, { angle: 0, speed: 0 });
        else isMoving = true;
        pendulum.element.style.transform = `rotate(${(-pendulum.angle).toFixed(3)}deg)`;
      });

      this.frame = isMoving ? requestAnimationFrame(swing) : 0;
    };
    this.frame = requestAnimationFrame(swing);
  },

  /* ---------- Гирлянда ---------- */

  /** Огонёк бежит по гирлянде: на каждом шаге вспыхивает каждая восьмая лампочка. */
  lightBulbs(step) {
    if (step < 0 || this.isCalm) return;
    this.bulbs.filter((_, index) => index % 8 === step % 8).forEach((bulb) => {
      bulb.animate([{ scale: 1 }, { scale: 1.45, offset: 0.15 }, { scale: 1 }], { duration: 420, easing: 'ease-out' });
    });
  },
};
