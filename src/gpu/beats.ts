import { gsap } from 'gsap';

type Vec2 = readonly [number, number];
type Key4 = readonly [seconds: number, value: readonly [number, number, number, number]];

/** Story beats a chapter adds on top of the film. Every value is a pure function of the film second on screen. */
export interface FilmFx {
  /** One impact shockwave: film second, impact point (video uv), strength 0–1. */
  shock?: { t: number; at: Vec2; strength: number };
  /**
   * Gold roots: fade window [in0, in1, out0, out1]; a fuse front that runs from reach[0] to reach[1]
   * video heights over the `fuse` seconds; glow only below `ground` (video uv y) and outside `hole` of the origin.
   */
  roots?: { origin: Vec2; window: readonly [number, number, number, number]; fuse: Vec2; reach: Vec2; ground: number; hole: number };
  /** Rack-focus pulls that hide cuts: [start, peak, end] film seconds. */
  cuts?: readonly (readonly [number, number, number])[];
  /** Focus closes on the subject: keys of [x, y, sharp radius, background softness] in video uv. */
  focus?: readonly Key4[];
  /** Light shafts: keys of [light x, light y, gain, sky line], video uv. Dust floats only inside them. */
  rays?: { keys: readonly Key4[]; threshold: number; tint: readonly [number, number, number]; motes: number };
  /** Colour grade keys of [film second, 0 dark world – 1 light world], replacing the page's light ramp. */
  grade?: readonly (readonly [number, number])[];
  /** Display sharpening 0–1 (default 0.65); films sharpened when they were made need less. */
  sharpen?: number;
  /** Local mid-tone contrast 0–1 that cuts through haze (default 0). */
  clarity?: number;
  /** Film seconds over which the dewdrop loupe becomes available, [start, full]. */
  loupe?: Vec2;
}

export const ramp = (s: number, a: number, b: number) => gsap.utils.clamp(0, 1, (s - a) / (b - a));
const bump = (s: number, [a, m, b]: readonly [number, number, number]) => (s < m ? ramp(s, a, m) : 1 - ramp(s, m, b));

/** Linear keys, ends held (same rule as subjectXAt). */
function track(keys: readonly (readonly [number, readonly number[]])[], s: number): number[] {
  const i = keys.findIndex(([t]) => t >= s);
  if (i === 0) return [...keys[0][1]];
  if (i === -1) return [...keys[keys.length - 1][1]];
  const [t0, a] = keys[i - 1];
  const [t1, b] = keys[i];
  return a.map((v, k) => v + (b[k] - v) * ((s - t0) / (t1 - t0)));
}

export function beatsAt(fx: FilmFx, s: number) {
  let shock = [0, 0, 0, 0];
  let shake = [0, 0];
  let punch = 0;
  if (fx.shock) {
    const age = s - fx.shock.t;
    if (age >= 0 && age < 1.1) {
      const k = age / 1.1;
      shock = [...fx.shock.at, 0.75 * (1 - (1 - k) ** 3), fx.shock.strength * (1 - k) ** 2];
      const a = 0.004 * fx.shock.strength * Math.exp(-age * 6); // at most ~6 px, gone in ~0.3 s
      shake = [a * Math.sin(s * 97), a * Math.cos(s * 131)];
      punch = 0.35 * fx.shock.strength * Math.exp(-age * 9);
    }
  }
  const r = fx.roots;
  const heat = r ? Math.min(ramp(s, r.window[0], r.window[1]), 1 - ramp(s, r.window[2], r.window[3])) : 0;
  const roots = r && heat > 0 ? [...r.origin, gsap.utils.interpolate(r.reach[0], r.reach[1], ramp(s, ...r.fuse)), heat] : [0, 0, 0, 0];
  const ray = fx.rays ? track(fx.rays.keys, s) : [0.5, 0, 0, 0.5];
  return {
    shock,
    shake,
    punch,
    roots,
    rootsGate: r ? [r.ground, r.hole] : [0, 0],
    defocus: Math.max(0, ...(fx.cuts ?? []).map((c) => bump(s, c))),
    focus: fx.focus ? track(fx.focus, s) : [0.5, 0.5, 1, 0],
    rays: { light: [ray[0], ray[1]] as const, gain: ray[2], sky: ray[3] },
    motes: fx.rays?.motes ?? 0,
    drift: s * 0.03, // dust drifts with the film, so it runs backwards on a back-scroll
    loupe: fx.loupe ? ramp(s, ...fx.loupe) : 0,
    grade: fx.grade ? track(fx.grade.map(([t, v]) => [t, [v]] as const), s)[0] : null,
  };
}

if (import.meta.env.DEV) {
  const fx: FilmFx = { shock: { t: 4, at: [0.5, 0.6], strength: 1 }, cuts: [[1, 1.2, 1.5]] };
  console.assert(beatsAt(fx, 3.99).shock[3] === 0 && beatsAt(fx, 5.2).shock[3] === 0, 'shock outside its window');
  console.assert(JSON.stringify(beatsAt(fx, 4.3)) === JSON.stringify(beatsAt(fx, 4.3)), 'beats are pure in seconds');
  console.assert(beatsAt({ grade: [[0, 1], [2, 1], [3, 0]] }, 2.5).grade === 0.5 && beatsAt({}, 2).grade === null, 'grade keys');
  console.assert(beatsAt(fx, 1.2).defocus === 1 && beatsAt(fx, 0.9).defocus === 0 && beatsAt(fx, 1.6).defocus === 0, 'cut bump');
}
