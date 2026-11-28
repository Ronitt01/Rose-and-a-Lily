// Lens defocus of the soft frame: a 16-tap Vogel disc where highlights weigh more, so it reads as bokeh,
// not a Gaussian. Feeds the rack focus, the focus pull and the light shafts. Runs once per decoded frame.

struct Blur {
  radius: f32, // in video heights
  aspect: f32, // video width / height
}
@group(0) @binding(0) var<uniform> blur: Blur;
@group(0) @binding(1) var soft_tex: texture_2d<f32>;
@group(0) @binding(2) var samp: sampler;

@fragment fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  var acc = vec3f(0.0);
  var wsum = 0.0;
  for (var i = 0u; i < 16u; i++) {
    // Vogel spiral: golden-angle steps, radius by sqrt so the disc is evenly covered
    let a = f32(i) * 2.3999631;
    let o = vec2f(cos(a), sin(a)) * sqrt((f32(i) + 0.5) / 16.0) * blur.radius * vec2f(1.0 / blur.aspect, 1.0);
    let c = textureSampleLevel(soft_tex, samp, uv + o, 0.0).rgb;
    let wt = 1.0 + 4.0 * smoothstep(0.7, 1.0, dot(c, vec3f(0.2126, 0.7152, 0.0722)));
    acc += c * wt;
    wsum += wt;
  }
  return vec4f(acc / wsum, 1.0);
}
