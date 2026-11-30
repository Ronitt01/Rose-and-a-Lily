import { clock, effect, frameLoop, init, sampler, surface, target, type FrameLoopHandle, type Target } from 'vgpu';
import filmShader from './film.wgsl';
import rippleShader from './ripple.wgsl';
import softShader from './soft.wgsl';
import blurShader from './blur.wgsl';
import raysShader from './rays.wgsl';
import { beatsAt, ramp, type FilmFx } from './beats';

/** Width of the ripple simulation grid; height follows the screen's aspect. */
const SIM_WIDTH = 320;

export interface FilmRenderer {
  /** Call on every scroll update with the film second and the crop position (0–1). */
  update(seconds: number, frameX: number): void;
  dispose(): void;
}

/** Film seconds over which something fades in [a, b] and, optionally, out again [c, d]. */
export type FadeSpan = readonly [number, number] | readonly [number, number, number, number];

interface Options {
  /** Phones and small screens: a lower pixel ratio and fewer effects. */
  compact: boolean;
  /** Called once if the GPU fails mid-flight, so the page can fall back to the plain video. */
  onFailure(error: unknown): void;
  /** Film seconds over which the grade turns from the dark world to the warm, light one. */
  light: readonly [number, number];
  /** Film seconds over which water answers the cursor; omit for a film without water. */
  water?: FadeSpan;
  /** Chapter story beats (shockwave, roots, lens, shafts, dewdrop). Omit on the homepage. */
  fx?: FilmFx;
  /**
   * For a film cut from the landscape one by a moving window: [left, width] of that window, in landscape
   * video uv, at a film second. Beats are authored in landscape uv and are moved into the cut with it.
   */
  crop?: (seconds: number) => readonly [number, number];
}

/**
 * Draws the scroll-scrubbed video through WebGPU (vgpu): the frame the scrubber seeks to is
 * copied to a texture once per seek, then finished every display frame with sharpening, glow,
 * grade, grain and cursor ripples on water. Chapters add story beats keyed to the film second.
 */
export async function createFilmRenderer(
  canvas: HTMLCanvasElement,
  video: HTMLVideoElement,
  { compact, onFailure, light: LIGHT_SPAN, water: WATER_SPAN, fx, crop }: Options,
): Promise<FilmRenderer> {
  const gpu = await init();
  const output = surface(gpu, canvas, { dpr: [1, compact ? 1.75 : 2] });
  const linear = sampler(gpu, { minFilter: 'linear', magFilter: 'linear', addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge' });

  const videoSize: [number, number] = [video.videoWidth, video.videoHeight];
  const frameTexture = gpu.device.createTexture({
    kind: '2d',
    size: videoSize,
    format: 'rgba8unorm',
    usage: ['texture_binding', 'copy_dst', 'render_attachment'],
    label: 'film-frame',
  });

  const simSize = (): [number, number] => [SIM_WIDTH, Math.max(1, Math.round((SIM_WIDTH * output.size[1]) / output.size[0]))];
  let sim: [Target, Target] = [target(gpu, { size: simSize(), format: 'rgba16float' }), target(gpu, { size: simSize(), format: 'rgba16float' })];
  const ripple = effect(gpu, rippleShader, { set: { sim: { pointer: [0.5, 0.8], force: 0, radius: 0.03, aspect: 1, damping: 0.985 } } });

  // chapters: a quarter-size, video-space copy of each new frame and its defocused version, made once per seek
  const blank = target(gpu, { size: [1, 1], format: 'rgba8unorm', label: 'blank' });
  const lensSize: [number, number] = [Math.ceil(videoSize[0] / 4), Math.ceil(videoSize[1] / 4)];
  const lens = fx
    ? (() => {
        const soft = target(gpu, { size: lensSize, format: 'rgba16float', label: 'soft' });
        const blur = target(gpu, { size: lensSize, format: 'rgba16float', label: 'blur' });
        const softFx = effect(gpu, softShader, { set: { video_tex: frameTexture, samp: linear, soft: { texel: [1 / videoSize[0], 1 / videoSize[1]] } } });
        const blurFx = effect(gpu, blurShader, { set: { soft_tex: soft, samp: linear, blur: { radius: 0.014, aspect: videoSize[0] / videoSize[1] } } });
        return { soft, blur, softFx, blurFx };
      })()
    : undefined;
  const raysSize = (): [number, number] => [Math.ceil(output.size[0] / (compact ? 6 : 4)), Math.ceil(output.size[1] / (compact ? 6 : 4))];
  const rays =
    lens && fx?.rays
      ? {
          target: target(gpu, { size: raysSize(), format: 'rgba16float', label: 'rays' }),
          fx: effect(gpu, raysShader, {
            set: {
              blur_tex: lens.blur,
              samp: linear,
              rays: {
                resolution: [1, 1],
                video_size: videoSize,
                frame_x: 0.5,
                gain: 0,
                light: [0.5, 0],
                threshold: fx.rays.threshold,
                sky: 0.5,
                taps: compact ? 12 : 24,
                tint: fx.rays.tint,
              },
            },
          }),
        }
      : undefined;

  const film = effect(gpu, filmShader, {
    set: {
      video_tex: frameTexture,
      ripple_tex: sim[0],
      blur_tex: lens?.blur ?? blank,
      rays_tex: rays?.target ?? blank,
      samp: linear,
      film: {
        resolution: [1, 1],
        video_size: videoSize,
        frame_x: 0.5,
        time: 0,
        light: 0,
        water: 0,
        sharpen: fx?.sharpen ?? 0.65,
        grain: 0.045,
        fx: fx ? 1 : 0,
        shock: [0, 0, 0, 0],
        shake: [0, 0, 0, 0],
        roots: [0, 0, 0, 0],
        roots_gate: [0, 0, 0, 0],
        cursor: [0, 0, 0, 0],
        focus: [0.5, 0.5, 1, 0],
        lens: [0, 0, 0, 0],
        loupe: [0, 0, 0, 1],
      },
    },
  });

  const stopResize = output.onResize(({ width, height }) => {
    for (const t of sim) t.resize(simSize());
    rays?.target.resize(raysSize());
    rays?.fx.set({ rays: { resolution: [width, height] } });
    film.set({ film: { resolution: [width, height] } });
    ripple.set({ sim: { aspect: width / height } });
  });

  // a new frame only exists after a seek lands, so upload exactly then
  let dirty = true;
  const onSeeked = () => (dirty = true);
  video.addEventListener('seeked', onSeeked);

  // cursor: ripples get a drop sized by how far it moved; chapters also read its speed and presence
  const pointer = { x: -1, y: -1, moved: 0, travel: 0, mouse: false, inside: false, overUi: false };
  const onPointer = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    if (pointer.x >= 0) {
      const step = Math.hypot((x - pointer.x) * box.width, (y - pointer.y) * box.height);
      pointer.moved += step;
      pointer.travel += step;
    }
    if (event.type === 'pointerdown') pointer.moved += 60;
    pointer.x = x;
    pointer.y = y;
    pointer.mouse = event.pointerType === 'mouse';
    pointer.inside = true;
    // text and controls keep the real cursor: the drop forms over bare film only
    pointer.overUi = event.target instanceof Element && !!event.target.closest('a, button, nav, .chapter__inner, .hero');
  };
  const onLeave = () => (pointer.inside = false);
  window.addEventListener('pointermove', onPointer, { passive: true });
  window.addEventListener('pointerdown', onPointer, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeave);

  let seconds = 0;
  let frameX = 0.5;
  let nextIdleDrop = 0;
  // beats follow the frame on screen, not the scroll position that may still be seeking
  let shownSeconds = video.currentTime;
  let lamp = 0;
  let drop = 0;
  let nudge = 0;
  const time = clock(gpu);
  const random = (min: number, max: number) => min + Math.random() * (max - min);

  const render = (frame: Parameters<Parameters<typeof frameLoop>[1]>[0]) => {
    try {
      if (dirty) {
        gpu.gpu.queue.copyExternalImageToTexture({ source: video }, { texture: frameTexture.gpu }, videoSize);
        shownSeconds = video.currentTime;
        if (lens) {
          frame.pass(lens.soft, lens.softFx);
          frame.pass(lens.blur, lens.blurFx);
        }
        dirty = false;
      }
      const now = time.time;
      const light = (fx && beatsAt(fx, seconds).grade) ?? ramp(seconds, LIGHT_SPAN[0], LIGHT_SPAN[1]);
      const water = WATER_SPAN
        ? Math.min(ramp(seconds, WATER_SPAN[0], WATER_SPAN[1]), WATER_SPAN.length === 4 ? 1 - ramp(seconds, WATER_SPAN[2], WATER_SPAN[3]) : 1)
        : 0;

      if (water > 0) {
        let force = 0;
        let at: [number, number] = [pointer.x, pointer.y];
        if (pointer.moved > 0) {
          force = Math.min(pointer.moved / 90, 1) * 0.55;
          pointer.moved = 0;
        } else if (now > nextIdleDrop) {
          // an occasional quiet drop keeps the pond alive and hints that it can be touched
          force = 0.28;
          at = [random(0.2, 0.8), random(0.7, 0.92)];
          nextIdleDrop = now + random(1.8, 3.4);
        }
        ripple.set({ sim: { pointer: at, force, radius: force > 0.3 ? 0.035 : 0.02 }, state: sim[0] });
        frame.pass(sim[1], ripple);
        sim = [sim[1], sim[0]];
      } else {
        pointer.moved = 0;
      }

      let beats = {};
      if (fx) {
        const dt = Math.max(time.deltaTime, 1 / 240);
        const speed = pointer.travel / dt; // CSS px per second
        pointer.travel = 0;
        const b = beatsAt(fx, shownSeconds);
        const [cropLeft, cropWidth] = crop?.(shownSeconds) ?? [0, 1];
        const vx = (x: number) => (x - cropLeft) / cropWidth;
        const hover = !compact && pointer.mouse && pointer.inside;
        const ease = (rate: number) => 1 - Math.exp(-dt * rate);
        lamp += ((hover && b.roots[3] > 0 ? 1 : 0) - lamp) * ease(6);
        // the drop forms where the cursor rests over bare film, never under the caption column or over text and links
        const wantDrop = hover && b.loupe > 0 && speed < 400 && pointer.x > 0.36 && !pointer.overUi;
        drop += ((wantDrop ? 1 : 0) - drop) * ease(wantDrop ? 8 : 14);
        // the light leans a little towards the cursor
        nudge += ((hover ? (pointer.x - 0.5) * 0.05 : 0) - nudge) * ease(3);
        document.documentElement.classList.toggle('is-loupe', drop > 0.5);
        const shafts = !!rays && b.rays.gain > 0;
        if (rays && shafts) {
          rays.fx.set({ rays: { light: [vx(b.rays.light[0] + nudge), b.rays.light[1]], gain: b.rays.gain, sky: b.rays.sky, frame_x: frameX } });
          frame.pass(rays.target, rays.fx);
        }
        beats = {
          shock: [vx(b.shock[0]), ...b.shock.slice(1)],
          shake: compact ? [0, 0, b.punch, 0] : [b.shake[0] / cropWidth, b.shake[1], b.punch, 1],
          roots: [vx(b.roots[0]), ...b.roots.slice(1)],
          roots_gate: [...b.rootsGate, compact ? 0 : 1, 0],
          cursor: [pointer.x, pointer.y, lamp, 0.16],
          focus: [vx(b.focus[0]), ...b.focus.slice(1)],
          lens: [b.defocus, shafts ? 1 : 0, compact ? 0 : b.motes, b.drift],
          loupe: [pointer.x, pointer.y, (compact ? 0 : 0.065) * drop * b.loupe, 1.6],
        };
      }

      film.set({ film: { time: now, light, water, frame_x: frameX, ...beats }, ripple_tex: sim[0] });
      frame.pass(output, film);
    } catch (error) {
      dispose();
      onFailure(error);
    }
  };

  // compile every pipeline now, behind the loading screen, so the first scroll never waits on the GPU
  await Promise.all([
    film.compile(output),
    ripple.compile(sim[0]),
    lens?.softFx.compile(lens.soft),
    lens?.blurFx.compile(lens.blur),
    rays?.fx.compile(rays.target),
  ]);

  // only render while the film is on screen
  let loop: FrameLoopHandle | undefined = frameLoop(gpu, render);
  const visibility = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && !loop) loop = frameLoop(gpu, render);
    if (!entry.isIntersecting && loop) {
      loop.stop();
      loop = undefined;
    }
  });
  visibility.observe(canvas);

  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    loop?.stop();
    visibility.disconnect();
    stopResize();
    video.removeEventListener('seeked', onSeeked);
    window.removeEventListener('pointermove', onPointer);
    window.removeEventListener('pointerdown', onPointer);
    document.documentElement.removeEventListener('pointerleave', onLeave);
    document.documentElement.classList.remove('is-loupe');
    gpu.dispose();
  }

  return {
    update(nextSeconds, nextFrameX) {
      seconds = nextSeconds;
      frameX = nextFrameX;
    },
    dispose,
  };
}
