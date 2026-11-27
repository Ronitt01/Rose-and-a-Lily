// One step of a damped wave equation on a height field: red = height now, green = height last step.
// The film pass reads its slope to refract the footage, so the pond answers the cursor.

struct Sim {
  pointer: vec2f, // screen uv of the newest drop
  force: f32,     // drop height this step; 0 when nothing touched the water
  radius: f32,    // drop radius, in screen-height units
  aspect: f32,    // width / height of the screen
  damping: f32,   // energy kept per step
}
@group(0) @binding(0) var<uniform> sim: Sim;
@group(0) @binding(1) var state: texture_2d<f32>;

fn height_at(p: vec2i, dims: vec2i) -> f32 {
  return textureLoad(state, clamp(p, vec2i(0), dims - vec2i(1)), 0).r;
}

@fragment fn fs_main(@builtin(position) pos: vec4f, @location(0) uv: vec2f) -> @location(0) vec4f {
  let dims = vec2i(textureDimensions(state));
  let p = vec2i(pos.xy);
  let here = textureLoad(state, p, 0);
  let around = height_at(p + vec2i(-1, 0), dims) + height_at(p + vec2i(1, 0), dims)
    + height_at(p + vec2i(0, -1), dims) + height_at(p + vec2i(0, 1), dims);

  var next = (around * 0.5 - here.g) * sim.damping;
  let offset = (uv - sim.pointer) * vec2f(sim.aspect, 1.0);
  next += sim.force * smoothstep(sim.radius, 0.0, length(offset));
  return vec4f(next, here.r, 0.0, 1.0);
}
