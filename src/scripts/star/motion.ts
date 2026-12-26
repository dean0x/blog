/** Moves a figure only while a reader can see it, and stops it with the button of the page. */
import { makeSurface, type Painter, type Scene } from './marks.ts';

export interface Figure {
  /** The box with the still picture. The canvas goes into it. */
  stage: HTMLElement;
  scene: (canvas: HTMLCanvasElement) => Scene;
  isInView: (box: DOMRect) => boolean;
  /** While true, the figure moves with more frames and more poses. */
  isBusy: (time: number) => boolean;
}

/** Milliseconds between two draws, and seconds between two poses. */
const QUIET = { draw: 120, pose: 0.5 };
const BUSY = { draw: 41, pose: 0.12 };
/** Without WebGL 2, a draw costs more. */
const SLOW = { quiet: 205, busy: 90 };
const LONGEST_STEP = 0.22;

const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

export const animate = ({ stage, scene, isInView, isBusy }: Figure): void => {
  const canvas = document.createElement('canvas');
  const surface = makeSurface(canvas);
  if (!surface) return;
  stage.append(canvas);
  let painter: Painter | undefined;
  let timer = 0;
  let clock = 0;
  let last = 0;
  let due = 0;
  let look = '';
  let isPaused = false;

  const stop = (): void => {
    clearTimeout(timer);
    timer = 0;
  };
  const paint = (): boolean => {
    const busy = isBusy(clock);
    painter?.paint(clock, busy ? BUSY.pose : QUIET.pose);
    return busy;
  };
  const step = (): void => {
    const now = performance.now();
    clock += Math.min(LONGEST_STEP, (now - last) / 1000);
    last = now;
    const busy = paint();
    const wait = surface.isFast ? (busy ? BUSY : QUIET).draw : busy ? SLOW.busy : SLOW.quiet;
    due = Math.max(now - 5, due) + wait;
    timer = window.setTimeout(step, Math.max(0, due - performance.now()));
  };
  const sync = (): void => {
    const canMove = painter && !isPaused && !calm.matches && !document.hidden && isInView(canvas.getBoundingClientRect());
    if (!canMove) stop();
    else if (timer === 0) {
      last = performance.now();
      due = last;
      step();
    }
  };
  /** Draws again after a change of size or color. */
  const update = (): void => {
    const next = [stage.clientWidth, canvas.clientWidth, canvas.clientHeight, devicePixelRatio, root.dataset['tone'], root.dataset['theme'], calm.matches].join();
    if (next === look) return;
    look = next;
    stop();
    painter = calm.matches ? undefined : surface.prepare(scene(canvas));
    paint();
    stage.toggleAttribute('data-moves', Boolean(painter));
    sync();
  };

  const sizes = new ResizeObserver(update);
  sizes.observe(canvas);
  sizes.observe(stage);
  new MutationObserver(update).observe(root, { attributes: true, attributeFilter: ['data-tone', 'data-theme'] });
  calm.addEventListener('change', update);
  document.addEventListener('visibilitychange', sync);
  addEventListener('scroll', sync, { passive: true });
  addEventListener('resize', update);
  const button = document.querySelector('[data-toggle-motion]');
  button?.addEventListener('click', () => {
    isPaused = !isPaused;
    button.textContent = isPaused ? 'Play motion' : 'Pause motion';
    sync();
  });
  update();
};
