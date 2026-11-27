const once = (target: EventTarget, type: string) =>
  new Promise<void>((resolve, reject) => {
    target.addEventListener(type, () => resolve(), { once: true });
    target.addEventListener('error', () => reject(new Error(`Video could not be decoded (${type})`)), { once: true });
  });

/**
 * Downloads the whole film into memory before showing it. Scrubbing seeks to arbitrary frames in both
 * directions, so streaming byte ranges on demand would stall; one up-front download makes every seek instant
 * and gives the loading screen a real progress figure.
 */
export async function loadVideo(video: HTMLVideoElement, src: string, onProgress: (ratio: number) => void): Promise<void> {
  if (!video.canPlayType('video/mp4')) throw new Error('MP4 playback is not supported');

  const response = await fetch(src);
  if (!response.ok || !response.body) throw new Error(`Film request failed (${response.status})`);

  const total = Number(response.headers.get('content-length')) || 0;
  const reader = response.body.getReader();
  const chunks: BlobPart[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.byteLength;
    if (total) onProgress(Math.min(received / total, 1));
  }
  onProgress(1);

  video.preload = 'auto';
  video.src = URL.createObjectURL(new Blob(chunks, { type: 'video/mp4' }));
  await once(video, 'loadedmetadata');
  if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) return;

  const decoded = once(video, 'loadeddata').then(() => true);
  const timeout = new Promise<boolean>((resolve) => setTimeout(resolve, 1200, false));
  if (!(await Promise.race([decoded, timeout]))) {
    // iOS Safari decodes nothing until play() is called once; muted inline play is allowed, and we stop at once
    await video.play().catch(() => undefined);
    video.pause();
  }
}
