import { gsap } from 'gsap';

export interface VideoScrubber {
  /** 0 = first frame, 1 = last frame. */
  setProgress(progress: number): void;
  destroy(): void;
}

/**
 * Shows the frame of `video` that matches a 0–1 progress value, never playing it.
 * Seeks are issued from the GSAP ticker, at most one in flight and only when the frame actually changes,
 * so fast scrolling cannot pile up competing seeks or flicker.
 */
export function createVideoScrubber(video: HTMLVideoElement, fps: number): VideoScrubber {
  const lastFrame = Math.max(0, Math.round(video.duration * fps) - 1);
  let target = 0;
  let painted = -1;

  video.pause();

  const tick = () => {
    if (video.seeking) return; // let the current seek land; the newest target is applied next tick
    const frame = Math.round(target * lastFrame);
    if (frame === painted) return;
    painted = frame;
    video.currentTime = (frame + 0.5) / fps; // mid-frame, so rounding never lands on the neighbour
  };

  gsap.ticker.add(tick);
  return {
    setProgress: (progress) => {
      target = gsap.utils.clamp(0, 1, progress);
    },
    destroy: () => gsap.ticker.remove(tick),
  };
}
