/* Десять игрушек = десять голосов.
   box      — положение картинки в макете 1440 × 1024 (x, y, ширина, высота)
   hangX    — по какой вертикали проходит нитка, вокруг неё игрушка качается
   bodyTop  — откуда начинается сама игрушка (выше только нитка, она не нажимается)
   octave   — октава голоса
   chord    — голос играет аккорд, а не одну ноту
   density  — насколько густо рандом расставляет шаги
   mix      — начальные настройки голоса, все от 0 до 1, панорама от −1 до 1.
              Панорама повторяет место игрушки на ёлке, низкие голоса ближе к центру. */
const Toys = [
  {
    id: 'bear', name: 'Мишка', voice: 'барабан', key: '1',
    box: [46.07, 0, 224, 510], hangX: 158, bodyTop: 118, octave: 2, density: 0.45,
    mix: { volume: 0.8, pan: -0.25, filter: 0.8, echo: 0, hall: 0.05, chance: 1 },
  },
  {
    id: 'bunny', name: 'Зайчик', voice: 'ксилофон', key: '2',
    box: [291.38, 0, 214, 504], hangX: 399, bodyTop: 160, octave: 4, density: 0.5,
    mix: { volume: 0.7, pan: -0.5, filter: 0.85, echo: 0.2, hall: 0.2, chance: 1 },
  },
  {
    id: 'clock', name: 'Часы', voice: 'куранты', key: '3',
    box: [549, 0, 323, 504], hangX: 710, bodyTop: 76, octave: 4, density: 0.2,
    mix: { volume: 0.65, pan: 0, filter: 0.9, echo: 0.05, hall: 0.55, chance: 1 },
  },
  {
    id: 'cone', name: 'Шишка', voice: 'колокольчики', key: '4',
    box: [937.67, 0, 153, 505], hangX: 1014, bodyTop: 112, octave: 5, density: 0.5,
    mix: { volume: 0.8, pan: 0.3, filter: 1, echo: 0.12, hall: 0.35, chance: 1 },
  },
  {
    id: 'snow-maiden', name: 'Снегурочка', voice: 'хор', key: '5',
    box: [1103.18, 0, 267, 520], hangX: 1249, bodyTop: 124, octave: 4, chord: true, density: 0.2,
    mix: { volume: 0.6, pan: 0.8, filter: 0.7, echo: 0.05, hall: 0.4, chance: 1 },
  },
  {
    id: 'horse', name: 'Лошадка', voice: 'бубенцы', key: '6',
    box: [40.74, 389.87, 268, 502], hangX: 174, bodyTop: 608, octave: 5, density: 0.4,
    mix: { volume: 0.55, pan: -0.7, filter: 1, echo: 0, hall: 0.25, chance: 1 },
  },
  {
    id: 'spinning-top', name: 'Юла', voice: 'шкатулка', key: '7',
    box: [322.28, 372.07, 234, 553], hangX: 439, bodyTop: 670, octave: 4, density: 0.75,
    mix: { volume: 0.55, pan: -0.45, filter: 0.9, echo: 0.15, hall: 0.4, chance: 1 },
  },
  {
    id: 'train', name: 'Паровоз', voice: 'чух-чух и гудок', key: '8',
    box: [568, 463.8, 273, 404], hangX: 706, bodyTop: 600, octave: 4, density: 0.7,
    mix: { volume: 0.6, pan: 0.1, filter: 1, echo: 0, hall: 0.1, chance: 1 },
  },
  {
    id: 'phone', name: 'Телефон', voice: 'звонок', key: '9',
    box: [862.98, 338.02, 256, 592], hangX: 984, bodyTop: 672, octave: 5, density: 0.2,
    mix: { volume: 0.5, pan: 0.5, filter: 0.85, echo: 0.3, hall: 0.2, chance: 1 },
  },
  {
    id: 'mandarins', name: 'Мандарины', voice: 'контрабас', key: '0',
    box: [1152.31, 311.9, 271, 569], hangX: 1288, bodyTop: 608, octave: 2, density: 0.5,
    mix: { volume: 0.7, pan: 0.25, filter: 0.6, echo: 0, hall: 0.05, chance: 1 },
  },
];

const getToy = (toyId) => Toys.find((toy) => toy.id === toyId);
