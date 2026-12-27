import * as T from './three.js'

// Display conversion. Dither in the console's top-down pixel order, add the
// signed bias to each 8-bit channel, saturate, then drop the bottom three bits.
export function printMaterial(target) {
  return new T.ShaderMaterial({
    uniforms: { frame: { value: target.texture }, plan: { value: false } },
    vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `
    uniform sampler2D frame;
    uniform bool plan;
    varying vec2 v;
    const int offsets[16]=int[16](-4,0,-3,1, 2,-2,3,-1, -3,1,-4,0, 3,-1,2,-2);
    void main(){
      vec3 rgb=pow(texture2D(frame,v).rgb,vec3(.454545));
      if(plan){gl_FragColor=vec4(rgb,1.);return;}
      ivec2 xy=ivec2(gl_FragCoord.xy);
      xy.y=textureSize(frame,0).y-1-xy.y;
      float bias=float(offsets[(xy.y&3)*4+(xy.x&3)]);
      vec3 code=floor(rgb*255.+.5);
      gl_FragColor=vec4(floor(clamp(code+bias,0.,255.)/8.)/31.,1.);
    }`,
  })
}

const opening = [
  [89.079, 37],
  [90.2, 32],
  [91.04, 35],
  [94.2, 29],
  [95.92, 32],
  [98.28, 28],
  [99, 26],
  [100.079, 27],
  [101.799, 29],
  [103.359, 33],
  [105.959, 22],
  [107.92, 27],
  [110.439, 25],
  [113.94, 52],
]

export function frameFace(camera, look, person, t, first, vertical) {
  const height = person.root.scale.y
  const [cut, lens] = first ? (opening.findLast(([at]) => at <= t) ?? opening[0]) : [0, vertical ? 34 : 39]
  const degrees = lens + (vertical ? 0 : 4) - (first ? Math.min((t - cut) * 0.72, 2.4) : 0)
  // Frame the eye line around the upper third. Leave space for the headwear.
  const span = 2 * Math.tan(T.MathUtils.degToRad(degrees / 2))
  const reverse = first && (cut === 105.959 || cut === 99 || cut === 110.439)
  const angle = person.root.rotation.y - Math.sign(person.turn) * (reverse ? 0.014 : 0.213)
  const front = new T.Vector3(Math.sin(angle), 0, Math.cos(angle))
  const right = new T.Vector3(front.z, 0, -front.x)
  const eye = person.head.getWorldPosition(new T.Vector3())
  look.copy(eye).addScaledVector(right, Math.sign(person.turn) * span * (vertical ? 0.036 : 0.12) * height)
  look.y -= (span * 0.455 - (0.168 + 0.028 * T.MathUtils.smoothstep(degrees, 23, 31))) * height
  camera.copy(eye).addScaledVector(front, height)
  camera.y += 0.018 * height
  return degrees
}

export function paintSubtitle(canvas, text, aspect) {
  // Draw on the native glyph grid. The pixelated canvas scales with the viewport.
  const width = Math.round(192 * aspect)
  const ready = document.fonts.check('12px "Fusion Pixel"') ? 'yes' : 'no'
  if (canvas.width === width && canvas.dataset.text === text && canvas.dataset.font === ready) return
  canvas.dataset.font = ready
  canvas.width = width
  canvas.height = 65
  canvas.dataset.text = text
  const c = canvas.getContext('2d')
  const font = 12
  c.font = '12px "Fusion Pixel","PingFang SC",sans-serif'
  c.lineJoin = 'bevel'
  c.textAlign = 'left'
  c.textBaseline = 'middle'
  c.strokeStyle = '#070505'
  c.fillStyle = 'white'
  const glyphs = Array.from(text)
  const count = Math.max(1, Math.floor((width * 0.9 - 7) / font))
  const lines = Math.max(1, Math.ceil(glyphs.length / count))
  const n = Math.ceil(glyphs.length / lines)
  for (let i = 0; i < lines; i++) {
    const line = glyphs
      .slice(i * n, (i + 1) * n)
      .join('')
      .trim()
    const x = Math.round((width - c.measureText(line).width) / 2)
    const y = 54 - (lines - i - 1) * (font + 3)
    c.lineWidth = 2
    c.strokeText(line, x, y)
    c.fillText(line, x, y)
  }
}
