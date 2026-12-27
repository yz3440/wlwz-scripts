import * as T from './three.js'

// Approximate the GTE's integer screen FIFO after projection. Top-left convention.
// Keep clip W for WebGL clipping and depth. Multiplication by W cancels the
// perspective division of smooth varyings (divide both by the same varying).
const vertexShader = `
uniform vec2 raster, texels;
uniform vec3 tint, emission, skyTop, skyBottom, sun, rim;
uniform vec3 lamps[5], lampColor[5];
uniform float lampRange[5];
uniform bool unlit, mapView;
varying vec3 uvw, lightW;
varying float fogAmount;
uniform float haze;
void main(){
  vec4 pos=vec4(position,1.);
  vec3 n=normal;
  vec3 ink=tint;
  #ifdef USE_INSTANCING
    pos=instanceMatrix*pos;
    mat3 basis=mat3(instanceMatrix);
    n=basis*(n/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2])));
  #endif
  #ifdef USE_INSTANCING_COLOR
    ink*=instanceColor;
  #endif
  #ifdef USE_COLOR
    ink*=color.rgb;
  #endif
  vec3 p=(modelMatrix*pos).xyz;
  vec4 clip=projectionMatrix*viewMatrix*vec4(p,1.);
  if(!mapView && clip.w>0.001){
    vec2 xy=clip.xy/clip.w*vec2(.5,-.5)+.5;
    xy=floor(xy*raster)/raster;
    clip.xy=(xy-.5)*vec2(2.,-2.)*clip.w;
  }
  gl_Position=clip;
  vec3 l=vec3(1.);
  if(!unlit){
    n=normalize((vec4(normalMatrix*n,0.)*viewMatrix).xyz);
    l=mix(skyBottom,skyTop,n.y*.5+.5);
    l+=sun*max(0.,dot(n,normalize(vec3(6,9,4))));
    l+=rim*max(0.,dot(n,normalize(vec3(-4,6,-7))));
    for(int j=0;j<5;j++){
      vec3 d=lamps[j]-p;
      float r2=max(.4,dot(d,d));
      float fade=max(0.,1.-r2*r2/lampRange[j]);
      l+=lampColor[j]*max(0.,dot(n,d*inversesqrt(r2)))*fade*fade/r2;
    }
    l*=.31831;
  }
  float w=mapView?1.:clip.w;
  lightW=(floor((l*ink+emission)*255.+.5)/255.)*w;
  vec2 corner=floor(uv*texels+.5)/texels;
  uvw=vec3(corner*w,w);
  fogAmount=1.-exp(-haze*haze*clip.w*clip.w);
}`
const fragmentShader = `
uniform vec3 fogColor;
varying vec3 uvw,lightW;
varying float fogAmount;
#ifdef TEXTURED
uniform sampler2D art;
#endif
void main(){
  vec3 c=lightW/uvw.z;
  #ifdef TEXTURED
    vec2 st=uvw.xy/uvw.z;
    c*=texture2D(art,st).rgb;
  #endif
  gl_FragColor=vec4(mix(c,fogColor,fogAmount),1.);
}`

export function consolePipeline(scene) {
  const lights = scene.children.filter((o) => o.isLight)
  const [key, rim] = lights.filter((o) => o.isDirectionalLight)
  const sky = lights.find((o) => o.isHemisphereLight)
  const points = lights.filter((o) => o.isPointLight)
  if (points.length !== 5) throw Error('Update PSX vertex light count for this set')
  const uniforms = {
    raster: { value: new T.Vector2() },
    mapView: { value: false },
    skyTop: { value: new T.Color() },
    skyBottom: { value: new T.Color() },
    sun: { value: new T.Color() },
    rim: { value: new T.Color() },
    lamps: { value: points.map((o) => o.position) },
    lampColor: { value: points.map(() => new T.Color()) },
    lampRange: { value: points.map((o) => o.distance ** 4) },
    haze: { value: 0 },
    fogColor: { value: scene.fog.color },
  }
  const cache = new WeakMap()
  function convert(m) {
    if (cache.has(m)) return cache.get(m)
    if (m.map) {
      m.map.minFilter = m.map.magFilter = T.NearestFilter
      m.map.generateMipmaps = false
      m.map.needsUpdate = true
    }
    // Soft additive lamp sprites, transparent signs and foot shadows keep alpha.
    if (m.transparent) return m
    const shader = new T.ShaderMaterial({
      side: m.side,
      vertexColors: m.vertexColors,
      uniforms: {
        ...uniforms,
        texels: { value: new T.Vector2(m.map?.image.width ?? 1, m.map?.image.height ?? 1) },
        tint: { value: m.color },
        emission: { value: m.emissive ?? new T.Color(0) },
        unlit: { value: !!m.isMeshBasicMaterial },
        art: { value: m.map },
      },
      defines: m.map ? { TEXTURED: 1 } : {},
      vertexShader,
      fragmentShader,
    })
    cache.set(m, shader)
    return shader
  }
  function install(root) {
    root.traverse((obj) => {
      if (obj.isMesh)
        obj.material = Array.isArray(obj.material) ? obj.material.map(convert) : convert(obj.material)
    })
  }
  install(scene)
  function update(width, height, plan) {
    uniforms.raster.value.set(width, height)
    uniforms.mapView.value = plan
    uniforms.haze.value = scene.fog.density
    uniforms.skyTop.value.copy(sky.color).multiplyScalar(sky.intensity)
    uniforms.skyBottom.value.copy(sky.groundColor).multiplyScalar(sky.intensity)
    uniforms.sun.value.copy(key.color).multiplyScalar(key.intensity)
    uniforms.rim.value.copy(rim.color).multiplyScalar(rim.intensity)
    points.forEach((o, i) => uniforms.lampColor.value[i].copy(o.color).multiplyScalar(o.intensity))
  }
  return { install, update }
}
