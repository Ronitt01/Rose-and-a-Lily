// Light shafts by screen-space scattering (after GPU Gems 3, ch. 13), at a quarter of the screen.
// Each pixel marches towards the light over the defocused frame and gathers the bright sky and canopy
// gaps it passes, so trunks and stems cast shafts. Only pixels above `sky` emit, so the white lily never streams.

struct Rays {
  resolution: vec2f, // canvas size: only its aspect matters, for the cover crop
  video_size: vec2f,
  frame_x: f32,
  gain: f32,
  light: vec2f,      // light position, video uv (may sit above the frame)
  threshold: f32,    // luma where emission starts
  sky: f32,          // video-uv y below which nothing emits
  taps: f32,         // 24 desktop, 12 compact
  tint: vec3f,
}
@group(0) @binding(0) var<uniform> rays: Rays;
@group(0) @binding(1) var blur_tex: texture_2d<f32>;
@group(0) @binding(2) var samp: sampler;

fn hash(p: vec2u) -> f32 {
  var h = p.x * 1664525u + p.y * 1013904223u;
  h ^= h >> 16u;
  h *= 2246822519u;
  h ^= h >> 13u;
  h *= 3266489917u;
  h ^= h >> 16u;
  return f32(h) / 4294967295.0;
}

@fragment fn fs_main(@builtin(position) pos: vec4f, @location(0) uv: vec2f) -> @location(0) vec4f {
  let scale = max(rays.resolution.x / rays.video_size.x, rays.resolution.y / rays.video_size.y);
  let shown = rays.video_size * scale;
  let offset = (rays.resolution - shown) * vec2f(rays.frame_x, 0.5);
  let vuv = (uv * rays.resolution - offset) / shown;

  let count = u32(rays.taps);
  let stride = (rays.light - vuv) * (0.85 / rays.taps);
  var p = vuv + stride * hash(vec2u(pos.xy)); // jitter trades banding for fine noise the grain hides
  var wt = 1.0;
  var acc = 0.0;
  for (var i = 0u; i < count; i++) {
    let c = textureSampleLevel(blur_tex, samp, p, 0.0).rgb;
    let emit = max(dot(c, vec3f(0.2126, 0.7152, 0.0722)) - rays.threshold, 0.0) * (1.0 - smoothstep(rays.sky - 0.12, rays.sky, p.y));
    acc += emit * wt;
    wt *= 0.94;
    p += stride;
  }
  return vec4f(rays.tint * acc * rays.gain * (4.0 / rays.taps), 1.0);
}
