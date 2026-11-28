// A quarter-size copy of each new frame, in video space: 4 bilinear taps make an exact 4×4 box, so nothing aliases.

struct Soft {
  texel: vec2f, // 1 / video size
}
@group(0) @binding(0) var<uniform> soft: Soft;
@group(0) @binding(1) var video_tex: texture_2d<f32>;
@group(0) @binding(2) var samp: sampler;

@fragment fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let o = soft.texel;
  let c = textureSampleLevel(video_tex, samp, uv + vec2f(-o.x, -o.y), 0.0) + textureSampleLevel(video_tex, samp, uv + vec2f(o.x, -o.y), 0.0)
    + textureSampleLevel(video_tex, samp, uv + vec2f(-o.x, o.y), 0.0) + textureSampleLevel(video_tex, samp, uv + vec2f(o.x, o.y), 0.0);
  return vec4f(c.rgb * 0.25, 1.0);
}
