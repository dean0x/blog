/** Draws characters by the thousand: from one sheet of glyphs with WebGL 2, or with a 2D canvas where there is no WebGL 2. */
const MARKS = '.:-=+*|/\\~#%';
const LETTERS = 'abcdefghijklmnopqrstuvwxyz-';
const SMALL = MARKS.length;
const LARGE = SMALL + LETTERS.length;

/** A dot in its own small size. */
export const DUST = LARGE + LETTERS.length;
/** Place, sign, tint and strength of one mark. */
const FIELDS = 5;
const MOST_MARKS = 4352;
const FAINT = 0.07;

export const mark = (character: string): number => MARKS.indexOf(character);
export const letter = (character: string, large = false): number => (large ? LARGE : SMALL) + Math.max(0, LETTERS.indexOf(character));
/** The character of a sign, for a still picture. */
export const characterOf = (sign: number): string => (sign === DUST ? '.' : ((MARKS + LETTERS + LETTERS)[sign] ?? '.'));

/** The rows of the sheet: the main color, the brightest, the faint one, and those for marks and for words where the light does not reach. */
export const MAIN = 0;
export const HIGH = 1;
export const LOW = 2;
const OFF = 3;
const WORD_OFF = 4;

/**
 * Places one mark. Each call takes the next slot, so a pose always makes the same calls in the same order.
 * All letters of a word give the same `edge`: the light at that place decides the color for the whole word.
 */
export type Put = (x: number, y: number, sign: number, strength: number, tint?: number, edge?: { x: number; y: number }) => void;
export type Pose = (put: Put, time: number) => void;

export interface Scene {
  pose: Pose;
  /** Where the origin of the pose is, and how large its unit is, in CSS pixels. */
  x: number;
  y: number;
  unit: number;
  /** The size of the marks and of the letters of a word, in CSS pixels. */
  size: number;
  letter: number;
  /** Tells if the light of the page does not reach a place, in CSS pixels. */
  isOff: (x: number, y: number) => boolean;
}

export interface Painter {
  /** `span` is the time between two poses. The marks move in a straight line from one pose to the next. */
  paint: (time: number, span: number) => void;
}

interface Sheet {
  picture: HTMLCanvasElement;
  /** The square of a letter, and the smaller one in its middle that is enough for a mark. */
  cell: number;
  core: number;
}

/** The letters of a word are larger than marks, and dust is smaller. */
const makeSheet = (canvas: HTMLCanvasElement, size: number, letterSize: number, ratio: number): Sheet | undefined => {
  const picture = document.createElement('canvas');
  const context = picture.getContext('2d');
  if (!context) return undefined;
  const fonts = [...Array.from(MARKS, () => `${size * ratio}px monospace`), ...Array.from(LETTERS, () => `600 ${size * 1.1 * ratio}px monospace`), ...Array.from(LETTERS, () => `600 ${letterSize * ratio}px monospace`), `${size * 0.6 * ratio}px monospace`];
  const signs = [...MARKS, ...LETTERS, ...LETTERS, '.'];
  const { color, borderTopColor, borderRightColor, borderBottomColor, borderLeftColor } = getComputedStyle(canvas);
  const colors = [color, borderTopColor, borderRightColor, borderBottomColor, borderLeftColor];
  const cell = 2 * Math.ceil(letterSize * 0.6 * ratio);
  const core = Math.min(cell, 2 * Math.ceil(size * 0.62 * ratio));
  picture.width = cell * signs.length;
  picture.height = cell * colors.length;
  context.textAlign = 'center';
  signs.forEach((sign, column) => {
    context.font = fonts[column] ?? '';
    // A mark stands with its own middle on its place. A letter keeps its line.
    const isLetter = column >= SMALL && column < DUST;
    const { actualBoundingBoxAscent: up, actualBoundingBoxDescent: down } = context.measureText(isLetter ? 'x' : sign);
    colors.forEach((ink, row) => {
      context.fillStyle = ink;
      context.fillText(sign, (column + 0.5) * cell, Math.round((row + 0.5) * cell + (up - down) / 2));
    });
  });
  return { picture, cell, core };
};

/** A mark that is not there in one of the two poses comes or goes at its place in the other. */
const VERTEX = `
  attribute vec4 mark;
  attribute float strength;
  attribute vec4 nextMark;
  attribute float nextStrength;
  uniform float progress;
  uniform vec4 size;
  varying highp vec4 stamp;
  void main() {
    vec4 from = strength > 0. ? mark : nextMark;
    vec4 to = nextStrength > 0. ? nextMark : mark;
    gl_Position = vec4((floor(mix(from.xy, to.xy, progress) + 0.5) / size.xy - 0.5) * vec2(2., -2.), 0., 1.);
    vec2 sign = progress < 0.5 ? from.zw : to.zw;
    float wide = sign.x >= ${LARGE}. && sign.x < ${DUST}. ? size.z : size.w;
    stamp = vec4(sign + 0.5, mix(strength, nextStrength, progress), wide / size.z);
    gl_PointSize = stamp.z == 0. ? 0. : wide;
  }`;
const FRAGMENT = `
  precision highp float;
  uniform sampler2D sheet;
  uniform vec2 cells;
  varying highp vec4 stamp;
  void main() {
    gl_FragColor = texture2D(sheet, (stamp.xy + (gl_PointCoord - 0.5) * stamp.w) / cells) * stamp.z;
  }`;

interface Graphics {
  reset: (sheet: Sheet) => void;
  draw: (data: Float32Array, isNew: boolean, count: number, progress: number) => void;
}

const makeGraphics = (canvas: OffscreenCanvas | HTMLCanvasElement): Graphics | undefined => {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, powerPreference: 'low-power' }) as WebGL2RenderingContext | null;
  if (!gl) return undefined;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return undefined;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return undefined;
  gl.useProgram(program);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, MOST_MARKS * FIELDS * 2 * 4, gl.DYNAMIC_DRAW);
  [['mark', 4], ['strength', 1], ['nextMark', 4], ['nextStrength', 1]].reduce((offset, [name, length]) => {
    const place = gl.getAttribLocation(program, String(name));
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, Number(length), gl.FLOAT, false, FIELDS * 2 * 4, offset);
    return offset + Number(length) * 4;
  }, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, name, gl.NEAREST);
  for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE);
  const progressPlace = gl.getUniformLocation(program, 'progress');
  return {
    reset: ({ picture, cell, core }) => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform4f(gl.getUniformLocation(program, 'size'), canvas.width, canvas.height, cell, core);
      gl.uniform2f(gl.getUniformLocation(program, 'cells'), picture.width / cell, picture.height / cell);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    },
    draw: (data, isNew, count, progress) => {
      if (isNew) gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * FIELDS * 2);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(progressPlace, progress);
      gl.drawArrays(gl.POINTS, 0, count);
    },
  };
};

export interface Surface {
  /** With false, there is no WebGL 2, and each draw costs more. */
  isFast: boolean;
  /** Fits the canvas to its box and to the colors of the page. */
  prepare: (scene: Scene) => Painter | undefined;
}

export const makeSurface = (canvas: HTMLCanvasElement): Surface | undefined => {
  // The browser shows an offscreen canvas without a full frame of the page.
  const target = 'transferControlToOffscreen' in canvas ? canvas.transferControlToOffscreen() : canvas;
  const graphics = makeGraphics(target);
  const context = graphics ? null : (target.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null);
  if (!graphics && !context) return undefined;

  const prepare = ({ pose, x: left, y: top, unit, size, letter: letterSize, isOff }: Scene): Painter | undefined => {
    const { clientWidth: width, clientHeight: height } = canvas;
    const ratio = Math.min(2, devicePixelRatio);
    const sheet = width > 0 && height > 0 ? makeSheet(canvas, size, letterSize, ratio) : undefined;
    if (!sheet) return undefined;
    target.width = Math.round(width * ratio);
    target.height = Math.round(height * ratio);
    const rowOf = (x: number, y: number, tint: number, edge?: { x: number; y: number }): number => {
      const place = edge ?? { x, y };
      if (!isOff(left + place.x * unit, top + place.y * unit)) return tint;
      return edge ? WORD_OFF : OFF;
    };

    if (context) {
      const { picture, cell } = sheet;
      const put: Put = (x, y, sign, strength, tint = MAIN, edge) => {
        if (strength < FAINT) return;
        const px = left + x * unit;
        const py = top + y * unit;
        context.globalAlpha = Math.min(1, strength);
        context.drawImage(picture, sign * cell, rowOf(x, y, tint, edge) * cell, cell, cell, Math.round(px * ratio - cell / 2), Math.round(py * ratio - cell / 2), cell, cell);
      };
      return {
        paint: (time) => {
          context.clearRect(0, 0, target.width, target.height);
          pose(put, time);
        },
      };
    }

    graphics?.reset(sheet);
    const data = new Float32Array(MOST_MARKS * FIELDS * 2);
    let at = 0;
    const put: Put = (x, y, sign, strength, tint = MAIN, edge) => {
      if (at >= data.length) return;
      if (strength < FAINT) data[at + 4] = 0;
      else {
        const px = left + x * unit;
        const py = top + y * unit;
        data[at] = px * ratio;
        data[at + 1] = py * ratio;
        data[at + 2] = sign;
        data[at + 3] = rowOf(x, y, tint, edge);
        data[at + 4] = Math.min(1, strength);
      }
      at += FIELDS * 2;
    };
    /** Writes one pose: the present one at 0, the next one behind it. */
    const write = (time: number, offset: number): void => {
      at = offset;
      pose(put, time);
    };
    let [from, to] = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];
    return {
      paint: (time, span) => {
        const isNew = time >= to;
        if (isNew) {
          if (time < to + span) data.copyWithin(0, FIELDS);
          else {
            write(time, 0);
            to = time;
          }
          from = to;
          to = from + span;
          write(to, FIELDS);
        }
        graphics?.draw(data, isNew, Math.floor(at / (FIELDS * 2)), Math.min(1, (time - from) / (to - from)));
      },
    };
  };
  return { isFast: Boolean(graphics), prepare };
};
