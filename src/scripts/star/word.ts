/** The life of one word: it appears, the star looks at it, a ray takes hold of it, its letters go in, and a pulse goes out. */
import { bell, clamp, cos, hypot, mix, seed, sin, smooth } from './shape.ts';

/** Seconds after the word appears. Between the gaze and the ray, the star only looks. */
const TIMES = {
  gaze: [0.4, 1.25],
  reach: [1.95, 2.75],
  touch: 2.7,
  pull: 3.1,
  flight: 1.15,
  /** The last letter leaves this long after the first one, or later: each letter waits until the one before it is out of its way. */
  spread: 1,
  gap: 0.16,
  /** A letter fades in the hole. */
  sink: 0.15,
  pulse: 5.5,
  close: [5.8, 7],
  end: 8.1,
} as const;
const FIRST = 1.5;
const REST = 4;
/** The width of a letter with its space, as a part of its size. */
const LETTER = 0.64;
/** How far the word moves to the star when the ray has it, in units. */
const TUG = 5;
export const MOST_LETTERS = 12;
/** The star and the hole in it, in units of the figure. */
export const RADIUS = 103;
export const LEAN = 0.72;
export const HOLE = 0.44;

/** The hero in CSS pixels. The figure has its origin in the middle of the star. */
export interface Room {
  width: number;
  intro: number;
  x: number;
  y: number;
  unit: number;
  /** The size of the letters of a word, in CSS pixels. */
  letter: number;
  /** Half the size of the ribbons, in units. */
  wide: number;
  high: number;
}

export interface Point {
  x: number;
  y: number;
}
interface Letter extends Point {
  character: string;
  /** When it leaves the word. */
  leaves: number;
}
interface Word {
  text: string;
  start: number;
  /** How much longer than usual its letters need. All that comes after them waits. */
  late: number;
  middle: Point;
  /** The end where the light of the hero is weakest. */
  edge: Point;
  letters: Letter[];
  angle: number;
  bow: Point;
}

/** What the star needs to know at one moment. */
export interface Moment {
  text: string;
  edge: Point;
  letters: (Point & { character: string; shown: number; born: number; isFlying: boolean })[];
  /** 0 at rest, 1 when the star looks at the word. */
  gaze: number;
  /** 0 when the gaze arrives, 1 when the word is in its middle. */
  settled: number;
  /** How strongly lines of the surface run to the hole. */
  gather: number;
  angle: number;
  /** How far the ray is out, how wide its tip is open on the word, and how hard the ray pulls. */
  reach: number;
  hold: number;
  pull: number;
  /** The light on the word when the ray touches it. */
  lit: number;
  /** The letters that still wait, as an ellipse. The tip of the ray lies on its near side. */
  rim: Point & { wide: number; high: number };
  /** The place on the ray, from 0 at the hole to 1 at the word. */
  ray: (part: number) => Point;
  /** How far the marks of the ray have moved along it. */
  flow: number;
  /** The light in the core: a short one for each letter. */
  spark: number;
  heat: number;
  /** Seconds since the pulse left the star. Below zero before it. */
  pulse: number;
}

const SMALL_WORDS = new Set(['with', 'what', 'and', 'my', 'own', 'as', 'the', 'a', 'of', 'in', 'to', 'for']);
/** Single words, or two short ones that stand together. */
export const cutWords = (texts: readonly string[]): string[] => {
  const cut = texts.flatMap((text) => {
    const parts = text.toLowerCase().match(/[a-z-]+/g) ?? [];
    return parts.reduce<string[]>((words, part, index) => {
      if (SMALL_WORDS.has(part) || part.length > MOST_LETTERS) return words;
      const last = words.at(-1);
      const isPair = last !== undefined && parts[index - 1] === last && last.length + part.length < MOST_LETTERS;
      return isPair ? [...words.slice(0, -1), `${last} ${part}`] : [...words, part];
    }, []);
  });
  return [...new Set(cut)];
};

/** A free place for the middle of a word: outside of the ribbons, not on the dock, the text or the button. */
const findPlace = (room: Room, turn: number, half: number): Point => {
  const { width, intro, x: cx, y: cy, unit } = room;
  const side = turn % 2 === 0 ? -1 : 1;
  const level = [-0.75, 0.55, 0.2, -0.45, 0.8, -0.15][turn % 6] ?? 0;
  const reach = Math.min(width / 2 - half - 22, room.wide * unit + half + 90);
  const candidates = Array.from({ length: 160 }, (_, index) => ({
    x: cx + side * seed(index + turn * 31) * reach,
    y: mix(96, intro - 34, seed(index * 7 + turn * 17 + 3)),
  }));
  const cost = ({ x, y }: Point): number => {
    const [dx, dy] = [(x - cx) / unit, (y - cy) / unit];
    const gap = hypot(Math.max(0, Math.abs(dx) - half / unit) / (room.wide + 30), dy / (room.high + 26));
    const onButton = x + half > width - 130 && y > intro - 76 ? 5 : 0;
    const far = Math.max(0, gap - 1.2);
    return Math.max(0, 1 - gap) * 12 + onButton + far * 2 + Math.abs(dy / room.high - level) * 0.8;
  };
  return candidates.reduce((best, each) => (cost(each) < cost(best) ? each : best));
};

const makeWord = (room: Room, text: string, turn: number, start: number): Word => {
  const { unit } = room;
  const step = room.letter * LETTER;
  const place = findPlace(room, turn, (text.length * step) / 2);
  const middle = { x: (place.x - room.x) / unit, y: (place.y - room.y) / unit };
  const angle = Math.atan2(middle.y, middle.x);
  const half = (text.length * step) / 2 / unit;
  const steps = Math.max(1, text.length - 1);
  const spread = Math.max(TIMES.spread, steps * TIMES.gap);
  // The letter that is nearest to the star leaves first.
  const letters = [...text].map((character, index) => {
    const order = middle.x > 0 ? index : text.length - 1 - index;
    return { character, x: middle.x + ((index + 0.5) * step) / unit - half, y: middle.y, leaves: TIMES.pull + (order / steps) * spread };
  });
  // The arc of the ray lies on the side of the horizon.
  const side = middle.y > 0 === middle.x > 0 ? 1 : -1;
  return { text, start, late: spread - TIMES.spread, middle, edge: { x: middle.x + half, y: middle.y }, letters, angle, bow: { x: sin(angle) * side, y: -cos(angle) * side } };
};

/** Slow at first, then fast. */
const fall = (part: number): number => part ** 2.6;

const momentOf = ({ text, start, late, middle, edge, letters, angle, bow }: Word, now: number, { unit, letter }: Room): Moment => {
  const time = now - start;
  const lastLeaves = TIMES.pull + TIMES.spread + late;
  const lastFlight = clamp((time - lastLeaves) / TIMES.flight);
  const hold = smooth(TIMES.touch, TIMES.touch + 0.12, time);
  const tug = TUG * smooth(TIMES.touch + 0.08, TIMES.pull, time);
  const flown = letters.map(({ leaves }) => clamp((time - leaves) / TIMES.flight));
  const waiting = letters.filter((_, index) => (flown[index] ?? 0) < 0.04).map(({ x }) => x);
  const [left, right] = waiting.length > 0 ? [Math.min(...waiting), Math.max(...waiting)] : [middle.x, middle.x];
  const around = {
    x: (left + right) / 2 - cos(angle) * tug,
    y: middle.y - sin(angle) * tug,
    wide: (right - left) / 2 + (0.72 * letter) / unit,
    high: (0.85 * letter) / unit,
  };
  const out = 1 / hypot(cos(angle) / around.wide, sin(angle) / around.high);
  const end = { x: around.x - cos(angle) * out, y: around.y - sin(angle) * out };

  const root = { x: cos(angle) * RADIUS * sin(LEAN) * 0.94, y: sin(angle) * RADIUS * sin(LEAN) * 0.94 };
  const length = hypot(end.x - root.x, end.y - root.y);
  const sway = length * (0.17 + 0.03 * sin(now * 1.7));
  const ray = (part: number): Point => {
    // It leaves the star on the axis of the gaze, and bends on its way.
    const lift = 5.4 * Math.max(0, part) ** 1.5 * (1 - part) * sway;
    return { x: mix(root.x, end.x, part) + bow.x * lift, y: mix(root.y, end.y, part) + bow.y * lift };
  };
  const pull = smooth(TIMES.touch + 0.1, TIMES.pull, time) * smooth(1, 0.9, lastFlight);
  // The ray comes back with the last letter.
  const reach = time < TIMES.pull ? smooth(TIMES.reach[0], TIMES.reach[1], time) : 1 - fall(lastFlight);

  const moved = letters.map((each, index) => {
    const part = flown[index] ?? 0;
    const sunk = clamp((time - each.leaves - TIMES.flight) / TIMES.sink);
    // It goes over the edge into the hole, and a little deeper while it fades.
    const on = ray(1 - fall(part) - 0.05 * sunk);
    // It first leaves the line of the word, and then goes along below or above it. So it does not touch the letters that wait.
    const [aside, along] = [smooth(0, 0.3, part), smooth(0.15, 0.5, part)];
    return {
      character: each.character,
      x: mix(each.x - cos(angle) * tug, on.x, along),
      y: mix(each.y - sin(angle) * tug, on.y, aside),
      born: clamp((time - index * 0.05) / 0.42),
      shown: smooth(0, 0.35, time - index * 0.05) * (1 - sunk),
      isFlying: part > 0 && sunk < 1,
    };
  });

  // The tip of the ray goes in with the last letter.
  const last = moved.find((_, index) => (letters[index]?.leaves ?? 0) >= lastLeaves - 0.001) ?? middle;
  const rim = waiting.length > 0 ? around : { ...around, x: last.x, y: last.y };
  const spark = letters.reduce((most, { leaves }) => Math.max(most, bell((time - leaves - TIMES.flight - 0.08) / 0.1)), 0);
  const pulse = time - TIMES.pulse - late;
  const heat = 0.4 * spark + smooth(TIMES.pull + TIMES.flight - TIMES.pulse, 0, pulse) * smooth(0.7, 0, pulse);
  const outward = Math.max(0, Math.min(time, TIMES.touch) - TIMES.reach[0]) * 0.55;
  const inward = Math.max(0, time - TIMES.touch);
  return {
    text, edge, letters: moved, angle, ray, rim, pull, reach, spark, pulse,
    gaze: smooth(TIMES.gaze[0], TIMES.gaze[1], time) * smooth(TIMES.close[1], TIMES.close[0], time - late),
    settled: smooth(TIMES.gaze[1] + 0.05, TIMES.gaze[1] + 0.5, time),
    gather: smooth(TIMES.gaze[1] - 0.1, TIMES.gaze[1] + 0.3, time) * smooth(1, 0, lastFlight),
    hold: hold * smooth(1, 0.85, lastFlight),
    lit: smooth(TIMES.touch, TIMES.touch + 0.08, time) * smooth(TIMES.touch + 0.3, TIMES.touch + 0.16, time),
    flow: outward - inward * 0.6,
    heat: Math.min(1, heat),
  };
};

export interface Story {
  /** Puts the present word on its place in a new room. Its time goes on. */
  fit: (room: Room) => void;
  /** Time only goes forward here. */
  at: (time: number) => Moment;
  /** True from the first mark of a word until the star is at rest again. */
  isBusy: (time: number) => boolean;
}

export const makeStory = (first: Room, words: readonly string[]): Story => {
  let room = first;
  let turn = 0;
  const wordAt = (start: number): Word => makeWord(room, words[turn % words.length] ?? 'tokens', turn, start);
  let word = wordAt(FIRST);
  const endOf = ({ start, late }: Word): number => start + late + TIMES.end;
  return {
    fit: (next) => {
      room = next;
      word = wordAt(word.start);
    },
    at: (time) => {
      if (time > endOf(word) + REST) {
        turn += 1;
        word = wordAt(time);
      }
      return momentOf(word, time, room);
    },
    isBusy: (time) => time > word.start - 0.2 && time < endOf(word),
  };
};
