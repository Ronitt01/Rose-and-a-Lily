import { gsap } from 'gsap';

/**
 * Where the subject (rose, falling petal, lily) sits across the width of the film, as a 0–1 fraction,
 * at a given film second. Measured from the footage; used to keep the flowers in frame when the
 * landscape film is cropped to a narrower screen.
 */
export type SubjectPath = ReadonlyArray<readonly [seconds: number, x: number]>;

/** The homepage film (rose, petal, lily). */
export const HOME_SUBJECT_X: SubjectPath = [
  [0, 0.44], // a touch right of centre at the start, leaving room for the title
  [0.8, 0.47],
  [2.1, 0.47],
  [2.7, 0.62],
  [3.5, 0.61],
  [4, 0.58],
  [4.5, 0.55],
  [5, 0.5],
  [5.4, 0.46],
  [6, 0.48],
  [6.5, 0.52],
  [7, 0.5],
  [10, 0.5],
];

export function subjectXAt(seconds: number, SUBJECT_X: SubjectPath = HOME_SUBJECT_X): number {
  const next = SUBJECT_X.findIndex(([t]) => t >= seconds);
  if (next === 0) return SUBJECT_X[0][1];
  if (next === -1) return SUBJECT_X[SUBJECT_X.length - 1][1];
  const [t0, x0] = SUBJECT_X[next - 1];
  const [t1, x1] = SUBJECT_X[next];
  return gsap.utils.interpolate(x0, x1, (seconds - t0) / (t1 - t0));
}

/**
 * Returns a function that pans the cropped film (via the `--frame-x` object-position on `stage`)
 * so the subject at that film second stays centred. A no-op when the screen is as wide as the film.
 */
export function createFraming(stage: HTMLElement, filmAspect: () => number, subject: SubjectPath = HOME_SUBJECT_X) {
  let width = 0;
  let height = 0;
  let applied = '';
  const measure = () => {
    width = stage.clientWidth;
    height = stage.clientHeight;
  };
  measure();
  window.addEventListener('resize', measure);

  /** Applies the crop for `seconds` and returns it (0–1), for renderers that crop the film themselves. */
  return (seconds: number) => {
    const rendered = height * filmAspect(); // film width under object-fit: cover
    const overflow = rendered - width;
    const x = overflow > 1 ? gsap.utils.clamp(0, 1, (subjectXAt(seconds, subject) * rendered - width / 2) / overflow) : 0.5;
    const value = `${(x * 100).toFixed(1)}%`;
    if (value !== applied) stage.style.setProperty('--frame-x', (applied = value));
    return x;
  };
}

/** Width of the portrait cut, as a fraction of the 16:9 film: a 2:3 window, so phones up to 2:3 never see past it. */
export const PORTRAIT_WIDTH = 2 / 3 / (16 / 9);

/**
 * Left edge (0–1 of the landscape film) of the portrait cut at a film second: centred on the subject,
 * held inside the frame. The portrait films are baked with this same rule.
 */
export const portraitLeftAt = (seconds: number, subject: SubjectPath = HOME_SUBJECT_X) =>
  gsap.utils.clamp(0, 1 - PORTRAIT_WIDTH, subjectXAt(seconds, subject) - PORTRAIT_WIDTH / 2);
