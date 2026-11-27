// The finishing pass for the film: cover-fit framing, water refraction from the ripple field,
// contrast-adaptive sharpening, a soft glow on highlights, a colour grade that warms as the rose
// world becomes the lily world, a light vignette and fine animated grain.

struct Film {
  resolution: vec2f, // canvas size in device pixels
  video_size: vec2f, // decoded frame size
  frame_x: f32,      // horizontal crop position, same meaning as CSS object-position x (0–1)
  time: f32,         // seconds, drives the grain
  light: f32,        // 0 = dark rose garden, 1 = ivory lily world
  water: f32,        // 0–1, how much the ripple field may bend the footage
  sharpen: f32,      // 0–1
  grain: f32,        // grain amplitude
}
@group(0) @binding(0) var<uniform> film: Film;
@group(0) @binding(1) var video_tex: texture_2d<f32>;
@group(0) @binding(2) var ripple_tex: texture_2d<f32>;
@group(0) @binding(3) var samp: sampler;

fn luma(c: vec3f) -> f32 {
  return dot(c, vec3f(0.2126, 0.7152, 0.0722));
}

fn hash(p: vec2u) -> f32 {
  var h = p.x * 1664525u + p.y * 1013904223u;
  h ^= h >> 16u;
  h *= 2246822519u;
  h ^= h >> 13u;
  h *= 3266489917u;
  h ^= h >> 16u;
  return f32(h) / 4294967295.0;
}

fn footage(uv: vec2f) -> vec3f {
  return textureSampleLevel(video_tex, samp, uv, 0.0).rgb;
}

@fragment fn fs_main(@builtin(position) pos: vec4f, @location(0) uv: vec2f) -> @location(0) vec4f {
  // object-fit: cover with the same crop rule the CSS fallback uses
  let scale = max(film.resolution.x / film.video_size.x, film.resolution.y / film.video_size.y);
  let shown = film.video_size * scale;
  let offset = (film.resolution - shown) * vec2f(film.frame_x, 0.5);
  var vuv = (uv * film.resolution - offset) / shown;

  // water: bend the footage along the ripple slope, only below the pond's waterline
  let rt = 1.0 / vec2f(textureDimensions(ripple_tex));
  let slope = vec2f(
    textureSampleLevel(ripple_tex, samp, uv + vec2f(rt.x, 0.0), 0.0).r - textureSampleLevel(ripple_tex, samp, uv - vec2f(rt.x, 0.0), 0.0).r,
    textureSampleLevel(ripple_tex, samp, uv + vec2f(0.0, rt.y), 0.0).r - textureSampleLevel(ripple_tex, samp, uv - vec2f(0.0, rt.y), 0.0).r,
  );
  let wet = smoothstep(0.55, 0.68, vuv.y) * film.water;
  vuv = vuv + slope * 0.022 * wet;

  // contrast-adaptive sharpening at display resolution (after AMD FidelityFX CAS)
  let px = 1.0 / shown;
  let c = footage(vuv);
  let n = footage(vuv - vec2f(0.0, px.y));
  let s = footage(vuv + vec2f(0.0, px.y));
  let e = footage(vuv + vec2f(px.x, 0.0));
  let w = footage(vuv - vec2f(px.x, 0.0));
  let lo = min(c, min(min(n, s), min(e, w)));
  let hi = max(c, max(max(n, s), max(e, w)));
  let amp = sqrt(clamp(min(lo, 2.0 - hi) / max(hi, vec3f(1e-4)), vec3f(0.0), vec3f(1.0)));
  let k = -amp * mix(0.125, 0.2, film.sharpen) * film.sharpen;
  var color = (c + (n + s + e + w) * k) / (1.0 + 4.0 * k);

  // glow: a ring of taps gathers only what is brighter than the scene around it,
  // so the gold ripple ring and lily highlights bloom while the ivory mist does not
  let threshold = mix(0.62, 0.9, film.light);
  var glow = vec3f(0.0);
  for (var i = 0u; i < 8u; i++) {
    let a = f32(i) * 0.7853982 + 0.3927;
    let dir = vec2f(cos(a), sin(a)) / shown * film.resolution.y;
    glow += max(footage(vuv + dir * 0.007) - vec3f(threshold), vec3f(0.0));
    glow += max(footage(vuv + dir * 0.018) - vec3f(threshold), vec3f(0.0)) * 0.6;
  }
  color += glow / 12.8 * vec3f(1.0, 0.86, 0.66) * 1.6;

  // a glint where the ripples tilt towards the light
  color += vec3f(1.0, 0.95, 0.85) * max(slope.x - slope.y, 0.0) * 4.0 * wet;

  // grade: deeper, cooler shadows in the rose garden; a warm champagne lift in the lily world
  let dark = pow(color, vec3f(1.07)) * vec3f(1.02, 0.98, 1.0);
  let light = color * vec3f(1.015, 1.0, 0.965) + vec3f(0.012, 0.008, 0.0);
  color = mix(dark, light, film.light);

  // vignette, stronger in the dark world
  let edge = length((uv - 0.5) * vec2f(1.0, 0.85));
  color *= mix(1.0, smoothstep(0.95, 0.3, edge), mix(0.35, 0.12, film.light));

  // grain, re-rolled 24 times a second like film, strongest in the mid-tones
  let frame = u32(film.time * 24.0);
  let g = hash(vec2u(pos.xy) + vec2u(frame * 7919u, frame * 104729u)) - 0.5;
  let y = luma(color);
  color += g * film.grain * (1.0 - abs(y - 0.5) * 1.2);

  return vec4f(clamp(color, vec3f(0.0), vec3f(1.0)), 1.0);
}
