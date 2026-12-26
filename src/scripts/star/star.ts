/** A star of characters between two folded ribbons. It takes in marks all the time, and from time to time a word. */
import { DUST, HIGH, letter, LOW, mark, type Pose, type Put } from './marks.ts';
import { angleTo, bell, clamp, cos, hypot, mix, PI, seed, sin, smooth, TURN } from './shape.ts';
import { HOLE, LEAN, MOST_LETTERS, RADIUS, type Moment, type Point, type Story } from './word.ts';

const [DOT, COLON, DASH, EQUALS, PLUS, STAR, BAR, SLASH, BACKSLASH, HASH] = [...'.:-=+*|/\\#'].map(mark) as [number, number, number, number, number, number, number, number, number, number];

/** The line sign that runs in a direction. */
const lineSign = (x: number, y: number): number => {
  if (Math.abs(y) < 0.5 * Math.abs(x)) return DASH;
  if (Math.abs(x) < 0.45 * Math.abs(y)) return BAR;
  return x * y < 0 ? SLASH : BACKSLASH;
};

/** Keeps the slots of marks that are not there now. */
const skip = (put: Put, count: number): void => {
  for (let index = 0; index < count; index += 1) put(0, 0, DOT, 0);
};

type Vector = readonly [number, number, number];
const across = ([a, b, c]: Vector, [x, y, z]: Vector): Vector => [b * z - c * y, c * x - a * z, a * y - b * x];
const unitOf = ([x, y, z]: Vector): Vector => {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
};

/** The pole of the star at rest: above, and a little toward the reader. */
const REST_POLE = unitOf([0.16, -0.8, 0.58]);
const REST_SIDE = unitOf(across(REST_POLE, [0, 0, 1]));

/** Turns a vector the short way that brings the pole of rest to a new pole. */
const turned = ([x, y, z]: Vector, pole: Vector): Vector => {
  const [a, b, c] = across(REST_POLE, pole);
  const same = REST_POLE[0] * pole[0] + REST_POLE[1] * pole[1] + REST_POLE[2] * pole[2];
  const along = (a * x + b * y + c * z) / (1 + same);
  const [i, j, k] = across([a, b, c], [x, y, z]);
  return [x * same + i + a * along, y * same + j + b * along, z * same + k + c * along];
};

const ROWS = 20;
/** The marks of the surface stand in rows around the pole, like the lines of a globe. */
const surface = Array.from({ length: ROWS }, (_, row) => {
  const down = ((row + 0.5) / ROWS) * PI;
  const count = Math.round(70 * sin(down)) + 2;
  return Array.from({ length: count }, (__, index) => ({ row, down, round: (TURN * (index + seed(row))) / count }));
}).flat();

const LIP = 34;
const LINES = 13;
const LINE = 5;
const RAMP = [DOT, DOT, COLON, DASH, DASH, EQUALS, PLUS, STAR, STAR];
const signOf = (light: number): number => (light > 0.985 ? HASH : (RAMP[Math.floor(clamp(light) * (RAMP.length - 0.01))] ?? DOT));
/** The light of the globe comes from the upper right. */
const LIGHT = -0.5;

const poleOf = ({ angle, gaze, settled }: Moment): Vector => {
  // The star looks past the word a little, and then brings it to the middle.
  const [way, lean] = [angle + 0.2 * (1 - settled), LEAN - 0.1 * (1 - settled)];
  const goal: Vector = [cos(way) * sin(lean), sin(way) * sin(lean), cos(lean)];
  return unitOf([mix(REST_POLE[0], goal[0], gaze), mix(REST_POLE[1], goal[1], gaze), mix(REST_POLE[2], goal[2], gaze)]);
};

const drawSurface = (put: Put, time: number, moment: Moment, size: number): void => {
  const { gaze, heat, gather, pull } = moment;
  const pole = poleOf(moment);
  const side = turned(REST_SIDE, pole);
  const other = across(pole, side);
  const spin = 0.2 * time;
  const open = HOLE * smooth(0.35, 1, gaze);
  /** From the angle to the pole and the angle around it to the place on the ball. */
  const placeOf = (theta: number, phi: number): Vector => {
    const [u, v, axis] = [sin(theta) * cos(phi), sin(theta) * sin(phi), cos(theta)];
    return [side[0] * u + other[0] * v + pole[0] * axis, side[1] * u + other[1] * v + pole[1] * axis, side[2] * u + other[2] * v + pole[2] * axis];
  };
  for (const { row, down, round } of surface) {
    // The hole pushes the rows away from the pole. The nearest ones stand close together.
    const theta = open + (down + 0.05 * (1 - gaze) * sin(4 * round + time + row)) * (1 - open / PI) ** (1 + 0.6 * gaze);
    const [x, y, z] = placeOf(theta, round + spin);
    if (z < -0.02) {
      put(0, 0, DOT, 0);
      continue;
    }
    // Grains of heat run along the rows. They turn with the star, and the band of light stays.
    const grain = sin(5 * round + 2.1 * sin(1.7 * row + 0.3 * time) + 2.4 * row) * sin(11 * round - 1.3 * row + 0.8 * time);
    const band = 0.47 + 0.44 * (0.86 * (x * cos(LIGHT) + y * sin(LIGHT)) + 0.51 * z) + 0.24 * grain;
    // In the gaze, the light goes to the lip of the hole, and the far side is darker.
    const lip = bell((theta - open) / 0.28);
    const look = (0.36 + 0.12 * grain) * (1 - 0.4 * smooth(0.5, 2, theta)) + 0.95 * lip;
    const light = mix(band, look, gaze) + heat * (0.2 + 0.5 * bell((theta - open) / 1.1));
    put(x * size, y * size, signOf(light), clamp(z * 5 + 0.4) * (0.3 + 0.75 * light), light > 0.86 ? HIGH : 0);
  }
  // The lip of the hole.
  for (let index = 0; index < LIP; index += 1) {
    const [x, y, z] = placeOf(open + 0.07 * seed(index), (TURN * (index + 0.6 * seed(index + 60))) / LIP + spin);
    const flicker = 0.75 + 0.25 * sin(2.4 * index - (3 + 6 * pull) * time);
    put(x * size, y * size, [STAR, PLUS, HASH, STAR, EQUALS][index % 5] ?? STAR, smooth(0.5, 1, gaze) * clamp(z * 5 + 0.4) * flicker, HIGH);
  }
  // Heat runs over the surface to the hole. The ray comes out of it.
  for (let index = 0; index < LINES * LINE; index += 1) {
    const line = Math.floor(index / LINE);
    const part = ((index % LINE) / LINE + seed(line) + 0.6 * time) % 1;
    const theta = open + 1.3 * (1 - part);
    const phi = (TURN * (line + 0.5 * seed(line + 30))) / LINES + 0.5 * spin + 0.35 * part;
    const [x, y, z] = placeOf(theta, phi);
    const [nextX, nextY] = placeOf(theta - 0.04, phi + 0.01);
    put(x * size, y * size, part < 0.35 ? COLON : part < 0.8 ? lineSign(nextX - x, nextY - y) : PLUS, gather * smooth(0, 0.6, part) * smooth(1, 0.93, part) * clamp(z * 5), HIGH);
  }
};

const LIMB = 168;
const STROKES = 76;
/** The limb is a band of dense marks with an even light. Short strokes stand on it, and grow when the star takes letters in. */
const drawEdge = (put: Put, time: number, { angle: way, gaze, heat }: Moment, size: number): void => {
  const dim = (angle: number): number => 1 - 0.4 * gaze * (0.5 - 0.5 * cos(angle - way));
  for (let index = 0; index < LIMB; index += 1) {
    const angle = (TURN * index) / LIMB + 0.02 * time;
    const out = size * (1.005 - 0.022 * (index % 3) - 0.012 * seed(index));
    put(out * cos(angle), out * sin(angle), index % 3 === 0 ? COLON : index % 7 === 0 ? PLUS : DOT, (0.66 + 0.16 * cos(angle - LIGHT) + 0.3 * heat) * dim(angle));
  }
  for (let index = 0; index < STROKES; index += 1) {
    const angle = (TURN * (index + 0.5 * seed(index))) / STROKES + 0.02 * time;
    const lick = 0.5 + 0.5 * sin(5 * angle + 1.3 * sin(3 * angle - 0.6 * time) + 0.8 * time);
    const long = 15 * (0.6 + 0.4 * seed(index + 40) + 0.3 * lick) * (1 + 0.9 * heat);
    const ink = (0.24 + 0.16 * lick + 0.5 * heat) * dim(angle);
    const sign = lineSign(cos(angle), sin(angle));
    for (const [step, mark] of [sign, index % 2 === 0 ? COLON : DUST].entries()) {
      const out = size + 5 + long * (0.12 + 0.6 * step);
      put(out * cos(angle), out * sin(angle), mark, ink * (1 - 0.3 * step));
    }
  }
};

const TILT = -0.13;
const [WIDE, HIGH_SIDE] = [1.4, 1.06];
/** Half the size of the ribbons with all their folds. */
export const RIBBONS = { wide: 340, high: 262 };
/** The ribbons are folds of a circle. This makes the circle wide and tilts it. */
const stretch = (x: number, y: number): Point => {
  const [a, b] = [x * WIDE, y * HIGH_SIDE];
  return { x: a * cos(TILT) - b * sin(TILT), y: a * sin(TILT) + b * cos(TILT) };
};
const relax = ({ x, y }: Point): Point => ({ x: (x * cos(TILT) + y * sin(TILT)) / WIDE, y: (y * cos(TILT) - x * sin(TILT)) / HIGH_SIDE });

const WAVE_SPEED = 118;
/** The front of the pulse, as a radius of the circle that the ribbons are made from. */
const frontOf = ({ pulse }: Moment): number => (pulse < 0 ? 0 : 84 + pulse * WAVE_SPEED);

/** `words` are the places where a ribbon shows the word: above and below, in turn with the other ribbon, so that no two words meet. */
const LAYERS = [
  { count: 256, radius: 206, first: 0, words: [-2.12, -1.02, 1.57] },
  { count: 212, radius: 176, first: 1024, words: [-1.57, 1.02, 2.12] },
] as const;
type Layer = (typeof LAYERS)[number];
const motes = Array.from({ length: 1872 }, (_, index) => ({
  side: sin(TURN * seed(index)),
  drift: seed(index + 12) - 0.5,
  along: 9 * (seed(index + 18) - 0.5),
  ink: 0.34 + 0.23 * seed(index + 33),
}));

/** The middle line of a ribbon at an angle. */
const foldAt = ({ radius, first }: Layer, front: number, a: number, time: number): { r: number; fold: number; swell: number; twist: number } => {
  const offset = first / 409.6;
  const u = a + 0.077 * sin(3 * a + 0.24 * time) + offset;
  const [fold, swell, twist] = [7 * u - 0.41 * time, 3 * u + 0.37 * time, 4 * u - 0.31 * time];
  const r = radius + 5 * sin(0.64 * time - offset * 0.28) + 11 * bell((front - radius) / 22) + 9 * sin(fold) + 7 * cos(swell) + 4 * sin(2 * a - offset);
  return { r, fold, swell, twist };
};

/** Behind the front of the pulse, the word stands on the ribbon for a moment. */
const toldAt = (front: number, radius: number): number => smooth(0, 0.2, (front - radius) / WAVE_SPEED) * smooth(1.45, 0.9, (front - radius) / WAVE_SPEED);
const LETTER_STEP = 10.5;
/** The way along a ribbon for one step of its angle. */
const paceAt = (radius: number, a: number): number => hypot(WIDE * radius * sin(a), HIGH_SIDE * radius * cos(a));

const drawRibbon = (put: Put, time: number, moment: Moment, layer: Layer): void => {
  const { count, radius, first, words } = layer;
  const { gaze, reach, pull, text } = moment;
  const front = frontOf(moment);
  const spin = (first === 0 ? 0.026 : -0.038) * time;
  const light = -0.5 + 0.16 * time - first / 409.6;
  // Where the ray goes through the ribbon.
  const crossing = relax(moment.ray(first === 0 ? 0.68 : 0.5));
  const through = Math.atan2(crossing.y, crossing.x);
  const bend = smooth(0.3, 0.6, reach) * mix(13, -17, pull);
  const hush = 1 - 0.3 * gaze;
  const told = toldAt(front, radius);
  for (let index = 0; index < count; index += 1) {
    const a = (TURN * index) / count + spin;
    const { r: middle, fold, swell, twist } = foldAt(layer, front, a, time);
    const width = 13 * sin(twist) + 5 * cos(swell);
    const r = middle + bend * bell(angleTo(a, through) / 0.2);
    const slope = 63 * cos(fold) - 21 * sin(swell);
    const [ca, sa] = [cos(a), sin(a)];
    // The ribbon is dark where a word stands on it.
    const room = told > 0 && words.some((place) => Math.abs(angleTo(a, place)) * paceAt(radius, place) < (text.length / 2 + 0.8) * LETTER_STEP) ? 1 - told : 1;
    const shine = (0.4 + 0.52 * (0.5 + 0.5 * cos(a - light)) + 0.06 * sin(5 * a + 0.59 * time) + 0.06 * cos(swell)) * hush * room;
    for (let strand = 0; strand < 4; strand += 1) {
      const mote = motes[first + index * 4 + strand];
      if (!mote) return;
      const isDust = strand > 1;
      const side = isDust ? mote.side : 2 * strand - 1;
      const d = r + side * width + mote.drift * (isDust ? 9 : 2);
      const along = isDust ? mote.along : strand * 2.6;
      const { x, y } = stretch(d * ca - along * sa, d * sa + along * ca);
      const flash = front > 0 ? bell((d - front) / 13) * room : 0;
      if (isDust) put(x, y, DUST, shine * mote.ink + 0.45 * flash, LOW);
      else {
        const lean = slope + side * 52 * cos(twist);
        const line = stretch(lean * ca - r * sa, lean * sa + r * ca);
        const sign = index % 6 === 0 ? COLON : index % 9 === 1 ? PLUS : lineSign(line.x, line.y);
        put(x, y, flash > 0.5 && index % 2 === 0 ? STAR : sign, shine * (0.88 + 0.14 * side * cos(twist)) + 0.8 * flash, flash > 0.4 ? HIGH : 0);
      }
    }
  }
};

/** The word on a ribbon, always from left to right. */
const drawTold = (put: Put, time: number, moment: Moment, layer: Layer): void => {
  const front = frontOf(moment);
  const told = toldAt(front, layer.radius);
  if (told === 0) return skip(put, layer.words.length * MOST_LETTERS);
  const { text } = moment;
  for (const place of layer.words) {
    const step = (LETTER_STEP / paceAt(layer.radius, place)) * (place < 0 ? 1 : -1);
    const placeOf = (index: number): Point => {
      const a = place + (index - (text.length - 1) / 2) * step;
      const { r } = foldAt(layer, front, a, time);
      return stretch(r * cos(a), r * sin(a));
    };
    // The light of the hero becomes weaker to the right and down.
    const [start, end] = [placeOf(0), placeOf(text.length - 1)];
    const edge = { x: end.x, y: Math.max(start.y, end.y) };
    for (let index = 0; index < MOST_LETTERS; index += 1) {
      const { x, y } = placeOf(index);
      const character = text[index] ?? ' ';
      put(x, y, letter(character), character === ' ' ? 0 : told, HIGH, edge);
    }
  }
};

/** Marks leave the ribbons and fall into the star in a spiral. Some drift outside. */
const drawFall = (put: Put, time: number, { gaze }: Moment, size: number): void => {
  for (let index = 0; index < 44; index += 1) {
    const whole = time * (0.1 + 0.05 * seed(index + 9)) + seed(index);
    const part = whole % 1;
    const angle = TURN * seed(index * 3 + Math.floor(whole)) + 1.9 * part * part;
    const near = part ** 1.9;
    const out = mix(158 + 26 * seed(index + 50), size / 1.2, near);
    const { x, y } = stretch(out * cos(angle), out * sin(angle));
    put(mix(x, out * 1.2 * cos(angle), near), mix(y, out * 1.2 * sin(angle), near), part > 0.8 ? PLUS : index % 3 === 0 ? COLON : DUST, smooth(0, 0.25, part) * smooth(1, 0.94, part) * (0.4 + 0.5 * part) * (1 - 0.5 * gaze));
  }
  for (let index = 0; index < 15; index += 1) {
    const angle = 2.4 * index + 0.023 * time;
    const flight = 0.5 + 0.5 * sin(0.72 * time + index);
    const out = 214 + (12 + 34 * seed(index)) * flight;
    const { x, y } = stretch(out * cos(angle), out * sin(angle));
    put(x, y, index % 4 ? DUST : PLUS, (0.75 - 0.5 * flight) * clamp((RIBBONS.high + 4 - Math.abs(y)) / 16));
  }
};

/** The ray is open around each letter, so that a reader can follow the letter. */
const openAt = (flying: Moment['letters'], x: number, y: number): number => flying.reduce((least, each) => Math.min(least, smooth(7, 18, hypot(x - each.x, y - each.y))), 1);

const STRANDS = 4;
const STEPS = 48;
/** A mark that comes to one end goes back to the other. It does this in a dark part of its way. */
const DARK = 0.04;
/** The ray is one arc of plasma: three strands that turn around each other, and sparks beside them. */
const drawRay = (put: Put, time: number, { ray, reach, flow, pull, heat, letters }: Moment): void => {
  if (reach < 0.02) return skip(put, STRANDS * STEPS);
  const flying = letters.filter(({ isFlying }) => isFlying);
  for (let strand = 0; strand < STRANDS; strand += 1) {
    const isSpark = strand === 3;
    for (let step = 0; step < STEPS; step += 1) {
      const chance = seed(strand * 50 + step);
      const travel = (((step + 0.33 * strand + 0.4 * chance) / STEPS + flow) % 1 + 1) % 1;
      const shown = clamp((travel - DARK) / (1 - 2 * DARK));
      const part = shown ** 1.15;
      const at = part * reach;
      const spot = ray(at);
      const next = ray(at + 0.02);
      const [dx, dy] = [next.x - spot.x, next.y - spot.y];
      const length = hypot(dx, dy) || 1;
      // Three marks wide at the star, one mark at the tip.
      const turn = (TURN * strand) / 3 + 7 * at - 2.6 * time;
      const wave = 4 * at * (1 - part) * sin(13 * at - 5 * time);
      const aside = isSpark ? (chance - 0.5) * (34 - 20 * part) : mix(11, 0.8, part) * sin(turn) + wave;
      const x = spot.x - (dy / length) * aside;
      const y = spot.y + (dx / length) * aside;
      const surge = 0.5 + 0.5 * sin(20 * at + (pull > 0.5 ? 9 : -9) * time);

      const ink = smooth(0, 0.04, shown) * smooth(1, 0.97, shown) * smooth(0.02, 0.1, reach) * (0.95 - 0.4 * part + 0.35 * surge + 0.2 * heat) * openAt(flying, x, y);
      // Hot marks at the root become lines on the way.
      const hot = [HASH, STAR, STAR, PLUS][step % 4] ?? STAR;
      const sign = chance > 0.15 + 2.2 * part ? hot : step % 6 === 0 ? PLUS : lineSign(dx, dy);
      put(x, y, isSpark ? (step % 3 === 0 ? COLON : DUST) : sign, isSpark ? ink * 0.8 : ink, HIGH);
    }
  }
};

const FLARE = 17;
/** The tip of the ray lies open on the near side of the word. */
const drawFlare = (put: Put, time: number, { rim, hold, lit, angle, letters }: Moment): void => {
  if (hold < 0.02) return skip(put, FLARE);
  const flying = letters.filter(({ isFlying }) => isFlying);
  for (let index = 0; index < FLARE; index += 1) {
    const half = index / (FLARE - 1) - 0.5;
    const round = angle + PI + 2.1 * half * hold;
    const [c, s] = [cos(round), sin(round)];
    const [cx, sy] = [Math.sign(c) * Math.abs(c) ** 0.7, Math.sign(s) * Math.abs(s) ** 0.7];
    const wave = 1 + 0.06 * sin(9 * half + 11 * time);
    const [x, y] = [rim.x + cx * rim.wide * wave, rim.y + sy * rim.high * wave];
    put(x, y, Math.abs(half) < 0.16 ? STAR : index % 4 === 0 ? PLUS : lineSign(-s * rim.wide, c * rim.high), hold * (1 + 0.5 * lit) * (1.1 - 1.3 * Math.abs(half)) * openAt(flying, x, y), HIGH);
  }
};

const CORE = 13;
/** A small light in the hole for each letter that arrives. */
const drawCore = (put: Put, { ray, spark }: Moment): void => {
  const { x, y } = ray(0);
  for (let index = 0; index < CORE; index += 1) {
    const out = index === 0 ? 0 : 5 + 14 * spark * (index % 2 === 0 ? 1 : 0.6);
    const angle = (TURN * index) / (CORE - 1);
    put(x + out * cos(angle), y + out * sin(angle), index === 0 ? HASH : index % 2 === 0 ? COLON : STAR, spark, HIGH);
  }
};

/** Letters come out of marks. A second print makes them strong while the ray lights the word up. */
const drawLetters = (put: Put, { letters, lit, edge }: Moment): void => {
  for (const [shift, strength] of [[0, 1], [0.9, lit]] as const)
    for (let index = 0; index < MOST_LETTERS; index += 1) {
      const each = letters[index];
      if (!each || each.character === ' ') put(0, 0, DOT, 0);
      else put(each.x + shift, each.y, [DOT, PLUS, STAR][Math.floor(each.born * 4)] ?? letter(each.character, true), each.shown * strength, HIGH, each.isFlying ? each : edge);
    }
};

const FRONT = 110;
/** The pulse on its way from the star to the ribbons. */
const drawFront = (put: Put, time: number, moment: Moment): void => {
  const front = frontOf(moment);
  if (front < 84 || front > 232) return skip(put, FRONT);
  const wide = smooth(84, 150, front);
  for (let index = 0; index < FRONT; index += 1) {
    const angle = (TURN * index) / FRONT;
    const out = front + 2 * sin(7 * angle - time);
    const { x, y } = stretch(out * cos(angle), out * sin(angle));
    const [cx, cy] = [out * 1.2 * cos(angle), out * 1.2 * sin(angle)];
    put(mix(cx, x, wide), mix(cy, y, wide), index % 5 === 0 ? PLUS : index % 5 === 2 ? COLON : DUST, smooth(84, 96, front) * smooth(232, 185, front) * 0.85, HIGH);
  }
};

export const starPose = (story: Story): Pose => (put, time) => {
  const moment = story.at(time);
  const size = RADIUS * (1 + 0.012 * sin(0.9 * time) + 0.05 * moment.heat);
  drawFront(put, time, moment);
  for (const layer of LAYERS) drawRibbon(put, time, moment, layer);
  for (const layer of LAYERS) drawTold(put, time, moment, layer);
  drawFall(put, time, moment, size);
  drawEdge(put, time, moment, size);
  drawSurface(put, time, moment, size);
  drawRay(put, time, moment);
  drawFlare(put, time, moment);
  drawCore(put, moment);
  drawLetters(put, moment);
};
