import { clock, effect, frameLoop, init, sampler, surface, target, type FrameLoopHandle, type Target } from 'vgpu';
import { gsap } from 'gsap';
import filmShader from './film.wgsl';
import rippleShader from './ripple.wgsl';

/** Width of the ripple simulation grid; height follows the screen's aspect. */
const SIM_WIDTH = 320;

export interface FilmRenderer {
  /** Call on every scroll update with the film second and the crop position (0–1). */
  update(seconds: number, frameX: number): void;
  dispose(): void;
}

interface Options {
  /** Phones and small screens: a lower pixel ratio. */
  compact: boolean;
  /** Called once if the GPU fails mid-flight, so the page can fall back to the plain video. */
  onFailure(error: unknown): void;
  /** Film seconds over which the grade turns from the dark world to the warm, light one. */
  light: readonly [number, number];
  /** Film seconds over which water appears and starts answering the cursor; omit for a film without water. */
  water?: readonly [number, number];
}

/**
 * Draws the scroll-scrubbed video through WebGPU (vgpu): the frame the scrubber seeks to is
 * copied to a texture once per seek, then finished every display frame with sharpening, glow,
 * grade, grain and cursor ripples on the pond.
 */
export async function createFilmRenderer(canvas: HTMLCanvasElement, video: HTMLVideoElement, { compact, onFailure, light: LIGHT_SPAN, water: WATER_SPAN }: Options): Promise<FilmRenderer> {
  const gpu = await init();
  const output = surface(gpu, canvas, { dpr: [1, compact ? 1.25 : 1.5] });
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
  const film = effect(gpu, filmShader, {
    set: {
      video_tex: frameTexture,
      ripple_tex: sim[0],
      samp: linear,
      film: { resolution: [1, 1], video_size: videoSize, frame_x: 0.5, time: 0, light: 0, water: 0, sharpen: 0.65, grain: 0.045 },
    },
  });

  const stopResize = output.onResize(({ width, height }) => {
    for (const t of sim) t.resize(simSize());
    film.set({ film: { resolution: [width, height] } });
    ripple.set({ sim: { aspect: width / height } });
  });

  // a new frame only exists after a seek lands, so upload exactly then
  let dirty = true;
  const onSeeked = () => (dirty = true);
  video.addEventListener('seeked', onSeeked);

  // cursor: ripples get a drop sized by how far it moved
  const pointer = { x: -1, y: -1, moved: 0 };
  const onPointer = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    if (pointer.x >= 0) pointer.moved += Math.hypot((x - pointer.x) * box.width, (y - pointer.y) * box.height);
    if (event.type === 'pointerdown') pointer.moved += 60;
    pointer.x = x;
    pointer.y = y;
  };
  window.addEventListener('pointermove', onPointer, { passive: true });
  window.addEventListener('pointerdown', onPointer, { passive: true });

  let seconds = 0;
  let frameX = 0.5;
  let nextIdleDrop = 0;
  const time = clock(gpu);

  const render = (frame: Parameters<Parameters<typeof frameLoop>[1]>[0]) => {
    try {
      if (dirty) {
        gpu.gpu.queue.copyExternalImageToTexture({ source: video }, { texture: frameTexture.gpu }, videoSize);
        dirty = false;
      }
      const now = time.time;
      const light = gsap.utils.clamp(0, 1, (seconds - LIGHT_SPAN[0]) / (LIGHT_SPAN[1] - LIGHT_SPAN[0]));
      const water = WATER_SPAN ? gsap.utils.clamp(0, 1, (seconds - WATER_SPAN[0]) / (WATER_SPAN[1] - WATER_SPAN[0])) : 0;

      if (water > 0) {
        let force = 0;
        let at: [number, number] = [pointer.x, pointer.y];
        if (pointer.moved > 0) {
          force = Math.min(pointer.moved / 90, 1) * 0.55;
          pointer.moved = 0;
        } else if (now > nextIdleDrop) {
          // an occasional quiet drop keeps the pond alive and hints that it can be touched
          force = 0.28;
          at = [gsap.utils.random(0.2, 0.8), gsap.utils.random(0.7, 0.92)];
          nextIdleDrop = now + gsap.utils.random(1.8, 3.4);
        }
        ripple.set({ sim: { pointer: at, force, radius: force > 0.3 ? 0.035 : 0.02 }, state: sim[0] });
        frame.pass(sim[1], ripple);
        sim = [sim[1], sim[0]];
      }

      film.set({ film: { time: now, light, water, frame_x: frameX }, ripple_tex: sim[0] });
      frame.pass(output, film);
    } catch (error) {
      dispose();
      onFailure(error);
    }
  };

  // compile every pipeline now, behind the loading screen, so the first scroll never waits on the GPU
  await Promise.all([film.compile(output), ripple.compile(sim[0])]);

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
