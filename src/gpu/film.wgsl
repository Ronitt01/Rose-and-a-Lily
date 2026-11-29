// The finishing pass for the film: cover-fit framing, water refraction from the ripple field,
// contrast-adaptive sharpening, a soft glow on highlights, a colour grade that warms as the rose
// world becomes the lily world, a light vignette and fine animated grain.
// Chapter pages add story beats (fx = 1): impact shockwave, root fuse and lantern, rack focus and focus
// pull, light shafts with dust, a dewdrop loupe and a filmic highlight shoulder. With every beat at 0
// (the homepage) the output is exactly the original.

struct Film {
  resolution: vec2f, // canvas size in device pixels
  video_size: vec2f, // decoded frame size
  frame_x: f32,      // horizontal crop position, same meaning as CSS object-position x (0–1)
  time: f32,         // clock seconds: grain and the lantern's embers (cursor feedback, not film-tied)
  light: f32,        // 0 = dark rose garden, 1 = ivory lily world
  water: f32,        // 0–1, how much the ripple field may bend the footage
  sharpen: f32,      // 0–1
  grain: f32,        // grain amplitude
  fx: f32,           // 1 on chapter pages: enables the highlight shoulder
  detail: f32,       // 0–1, extra wide-radius sharpening for soft, upscaled stretches of the film
  shock: vec4f,      // xy impact (video uv), z ring radius (video heights), w strength; 0 = off
  shake: vec4f,      // xy camera offset (video uv), z exposure punch, w chromatic split allowed (0 on compact)
  roots: vec4f,      // xy fuse origin (video uv), z fuse front (video heights), w amount; 0 = off
  roots_gate: vec4f, // x ground line (video uv y, glow only below), y hole radius around origin, z embers allowed
  cursor: vec4f,     // xy pointer (screen uv), z lantern presence 0–1, w lantern radius (screen heights)
  focus: vec4f,      // xy subject (video uv), z sharp radius (video heights), w background softness 0–1
  lens: vec4f,       // x rack-focus defocus 0–1, y rays on, z dust 0–1, w dust drift (screen heights)
  loupe: vec4f,      // xy drop centre (screen uv), z radius (screen heights; 0 = off), w magnification
}
@group(0) @binding(0) var<uniform> film: Film;
@group(0) @binding(1) var video_tex: texture_2d<f32>;
@group(0) @binding(2) var ripple_tex: texture_2d<f32>;
@group(0) @binding(3) var samp: sampler;
@group(0) @binding(4) var blur_tex: texture_2d<f32>; // defocused frame, video uv (1×1 blank on the homepage)
@group(0) @binding(5) var rays_tex: texture_2d<f32>; // light shafts, screen uv (1×1 blank when off)

// the valley floor is seen at a grazing angle; the film's own ripples are ellipses about this flat
const SHOCK_SQUASH = 0.32;
const WARM = vec3f(1.0, 0.78, 0.45);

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

// gold filaments: red above green (not leaves or the shoot), green well above blue (not roses), brighter than soil
fn gold_of(c: vec3f) -> f32 {
  return smoothstep(0.08, 0.22, c.g - c.b) * smoothstep(0.5, 0.65, c.g / max(c.r, 1e-3))
    * smoothstep(0.0, 0.06, c.r - c.g) * smoothstep(0.25, 0.5, luma(c));
}

fn lantern(uv: vec2f, aspect_s: f32) -> f32 {
  let d = length((uv - film.cursor.xy) * vec2f(aspect_s, 1.0));
  return smoothstep(film.cursor.w, film.cursor.w * 0.25, d) * film.cursor.z;
}

// embers lifting off lit roots: one candidate per tall cell (≤ 6%), rising inside its own cell so it never clips;
// one tap at the cell's base so only roots shed them
fn embers(uv: vec2f, aspect_s: f32, offset: vec2f, shown: vec2f) -> f32 {
  let grid = vec2f(48.0 * aspect_s, 16.0);
  let cell = floor(uv * grid);
  let h = hash(vec2u(cell + 4096.0));
  if (h > 0.06) { return 0.0; }
  let rise = fract(h * 17.0 + film.time * 0.5);
  let p = (cell + vec2f(0.5 + 0.22 * sin(rise * 9.0 + h * 40.0), 1.0 - rise)) / grid;
  let base = ((cell + vec2f(0.5, 1.0)) / grid * film.resolution - offset) / shown;
  let d = length((uv - p) * vec2f(aspect_s, 1.0));
  return smoothstep(0.0035, 0.0, d) * (1.0 - rise) * gold_of(footage(base));
}

@fragment fn fs_main(@builtin(position) pos: vec4f, @location(0) uv: vec2f) -> @location(0) vec4f {
  // object-fit: cover with the same crop rule the CSS fallback uses
  let scale = max(film.resolution.x / film.video_size.x, film.resolution.y / film.video_size.y);
  let shown = film.video_size * scale;
  let offset = (film.resolution - shown) * vec2f(film.frame_x, 0.5);
  var vuv = (uv * film.resolution - offset) / shown;
  let aspect_v = film.video_size.x / film.video_size.y;
  let aspect_s = film.resolution.x / film.resolution.y;

  // rack focus: cine glass "breathes" (changes scale) as it pulls focus
  vuv = (vuv - 0.5) / (1.0 + 0.018 * film.lens.x) + 0.5;
  // camera shudder after the impact (offset from film seconds, computed on the CPU)
  vuv += film.shake.xy;

  // impact shockwave: a refracting ring that races across the ground plane
  var shock_off = vec2f(0.0);
  var ring = 0.0;
  if (film.shock.w > 0.0) {
    let d = (vuv - film.shock.xy) * vec2f(aspect_v, 1.0 / SHOCK_SQUASH);
    let r = length(d);
    let z = (r - film.shock.z) / (0.03 + film.shock.z * 0.05);
    ring = exp(-z * z) * film.shock.w;
    let dir = d / max(r, 1e-4);
    shock_off = vec2f(dir.x / aspect_v, dir.y * SHOCK_SQUASH) * ring * 0.02;
    vuv += shock_off;
  }

  // dewdrop loupe: a convex drop magnifies most at its centre and not at all at its rim, so it has no seam
  var drop = vec3f(0.0); // x inside, y rim, z specular
  var drop_q = vec2f(0.0);
  if (film.loupe.z > 0.001) {
    let q = (uv - film.loupe.xy) * vec2f(aspect_s, 1.0) / film.loupe.z;
    let r2 = dot(q, q);
    if (r2 < 1.0) {
      let h = sqrt(1.0 - r2);
      let centre = (film.loupe.xy * film.resolution - offset) / shown;
      vuv = mix(vuv, centre, (1.0 - 1.0 / film.loupe.w) * h);
      let nrm = normalize(vec3f(q, h));
      // highlight from the upper right, where the sunset arches are
      drop = vec3f(smoothstep(1.0, 0.96, r2), smoothstep(0.55, 1.0, r2), pow(max(dot(nrm, normalize(vec3f(0.45, -0.55, 0.7))), 0.0), 60.0));
      drop_q = q;
    }
  }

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

  // detail: an unsharp mask a few pixels wide recovers the softness the upscale leaves; the clamp
  // caps each edge's boost, so the red roses never grow dark halos
  if (film.detail > 0.0) {
    let q = px * 2.5;
    let around = (footage(vuv + vec2f(q.x, 0.0)) + footage(vuv - vec2f(q.x, 0.0)) + footage(vuv + vec2f(0.0, q.y)) + footage(vuv - vec2f(0.0, q.y))) * 0.25;
    color += clamp(c - around, vec3f(-0.07), vec3f(0.07)) * film.detail;
  }

  // chromatic split on the shock front and at the drop's rim (desktop only)
  if (ring > 0.01 && film.shake.w > 0.5) {
    color.r = footage(vuv + shock_off * 0.6).r;
    color.b = footage(vuv - shock_off * 0.6).b;
  }
  if (drop.x > 0.0 && film.shake.w > 0.5) {
    let ca = vec2f(drop_q.x / aspect_v, drop_q.y) * 0.004 * drop.y;
    color.r = footage(vuv + ca).r;
    color.b = footage(vuv - ca).b;
  }

  // lens: rack focus at cuts, and focus closing on the subject (the background softens, the subject warms)
  let fd = length((vuv - film.focus.xy) * vec2f(aspect_v, 1.0));
  let inside = 1.0 - smoothstep(film.focus.z, film.focus.z * 1.7, fd);
  let coc = max(film.lens.x, (1.0 - inside) * film.focus.w);
  if (coc > 0.0) {
    let b = textureSampleLevel(blur_tex, samp, vuv, 0.0).rgb * (1.0 + 0.2 * film.lens.x); // bright, lens-like defocus
    let bg = mix(vec3f(luma(b)), b, 1.0 - 0.15 * film.focus.w * (1.0 - inside));
    color = mix(color, bg, min(coc, 1.0) * 0.85);
  }
  color += color * inside * film.focus.w * 0.08 * vec3f(1.0, 0.92, 0.78);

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

  // roots: a fuse of light runs out along the gold filaments; the cursor is a lantern over them
  if (film.roots.w > 0.0) {
    let d = length((vuv - film.roots.xy) * vec2f(aspect_v, 1.0));
    let heat = gold_of(c) * smoothstep(film.roots_gate.x, film.roots_gate.x + 0.04, vuv.y)
      * smoothstep(film.roots_gate.y, film.roots_gate.y + 0.03, d) * film.roots.w;
    let front = film.roots.z;
    let crest = smoothstep(front - 0.16, front, d) * (1.0 - smoothstep(front, front + 0.02, d));
    let lit = 1.0 - smoothstep(front, front + 0.02, d);
    let lamp = lantern(uv, aspect_s);
    color += color * heat * (0.1 + 0.25 * lit + crest * 2.0 + lamp * 1.4) * WARM;
    if (film.roots_gate.z > 0.5 && lamp > 0.0) {
      color += vec3f(1.0, 0.72, 0.38) * embers(uv, aspect_s, offset, shown) * lamp * film.roots.w * 1.6;
    }
  }

  // light shafts, damped over the caption column; dust shows only inside a shaft
  if (film.lens.y > 0.0) {
    let shaft = textureSampleLevel(rays_tex, samp, uv, 0.0).rgb;
    color += shaft * mix(0.45, 1.0, smoothstep(0.12, 0.5, uv.x));
    if (film.lens.z > 0.0) {
      let gp = (uv * vec2f(aspect_s, 1.0) - vec2f(0.37, 0.93) * film.lens.w) * 28.0;
      let cell = floor(gp);
      if (hash(vec2u(cell + 8192.0)) < 0.08) {
        let centre = vec2f(hash(vec2u(cell + 8293.0)), hash(vec2u(cell + 8411.0))) * 0.4 + 0.3;
        let d = length(fract(gp) - centre);
        let disc = smoothstep(0.16, 0.12, d) * (0.6 + 0.4 * smoothstep(0.06, 0.13, d)); // bright rim: out-of-focus dust
        color += disc * luma(shaft) * film.lens.z * 4.0 * vec3f(1.0, 0.95, 0.85);
      }
    }
  }

  // grade: deeper, cooler shadows in the rose garden; a warm champagne lift in the lily world
  let dark = pow(color, vec3f(1.07)) * vec3f(1.02, 0.98, 1.0);
  let light = color * vec3f(1.015, 1.0, 0.965) + vec3f(0.012, 0.008, 0.0);
  color = mix(dark, light, film.light);

  // impact exposure punch: multiplied, so the dark sky never turns grey
  color *= 1.0 + film.shake.z;
  // the shock front catches a little of the impact's warm light, so it reads beyond the film's own ripples
  color += WARM * ring * 0.1;

  // the drop: a darker refractive rim and one specular highlight
  color = mix(color, color * 0.55, drop.y * 0.6 * drop.x) + vec3f(drop.z * 0.9 * drop.x);

  // vignette, stronger in the dark world; it slides onto the subject while focus closes in
  let focus_screen = (film.focus.xy * shown + offset) / film.resolution;
  let edge = length((uv - mix(vec2f(0.5), focus_screen, film.focus.w)) * vec2f(1.0, 0.85));
  color *= mix(1.0, smoothstep(0.95, 0.3, edge), mix(0.35, 0.12, film.light));

  // filmic shoulder: punch, shafts and glow roll off instead of clipping, so the petals keep their texture
  if (film.fx > 0.5) {
    let kn = 0.82;
    color = select(color, kn + (1.0 - kn) * tanh((color - kn) / (1.0 - kn)), color > vec3f(kn));
  }

  // grain, re-rolled 24 times a second like film, strongest in the mid-tones
  let frame = u32(film.time * 24.0);
  let g = hash(vec2u(pos.xy) + vec2u(frame * 7919u, frame * 104729u)) - 0.5;
  let y = luma(color);
  color += g * film.grain * (1.0 - abs(y - 0.5) * 1.2);

  return vec4f(clamp(color, vec3f(0.0), vec3f(1.0)), 1.0);
}
