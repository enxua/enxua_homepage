/* Post chain: scene + AO -> bloom -> tone map -> SMAA -> miniature blur + X-ray lens. */
import { THREE } from './kit.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { N8AOPass } from 'n8ao';

const quad = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const tilt = (dir) => ({
  uniforms: { tDiffuse: { value: null }, px: { value: new THREE.Vector2() }, amt: { value: 1 }, mid: { value: 0.5 } },
  vertexShader: quad,
  fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec2 px; uniform float amt, mid;
  void main(){ float d = smoothstep(.2, .62, abs(vUv.y - mid)) * amt; vec4 c = vec4(0.); float w = 0.;
    for (int i = -5; i <= 5; i++) { float g = exp(-float(i * i) / 12.); c += texture2D(tDiffuse, vUv + ${dir} * px * float(i) * d * 1.5) * g; w += g; }
    gl_FragColor = c / w; }`,
});

const finalShader = {
  uniforms: {
    tDiffuse: { value: null }, tXray: { value: null }, res: { value: new THREE.Vector2(1, 1) }, lens: { value: new THREE.Vector3() },
    time: { value: 0 }, vig: { value: 0.2 }, dpr: { value: 1 },
  },
  vertexShader: quad,
  fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse, tXray; uniform vec2 res; uniform vec3 lens; uniform float time, vig, dpr;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main(){
    vec3 c = texture2D(tDiffuse, vUv).rgb;
    vec2 p = vUv * res, d = p - lens.xy; float r = length(d), R = lens.z;
    if (R > 1. && r < R + 24. * dpr) {
      float k = r / R, inside = smoothstep(R + dpr, R - dpr, r);
      vec2 dir = d / max(r, 1.); float bend = pow(clamp(k, 0., 1.), 6.) * 22. * dpr;
      vec2 uv = (p - dir * bend) / res;
      vec3 x = vec3(texture2D(tXray, uv + dir * k * 1.2 * dpr / res).r, texture2D(tXray, uv).g, texture2D(tXray, uv - dir * k * 1.2 * dpr / res).b);
      x = pow(x, vec3(1. / 2.2));
      float sweep = fract(time * .22); x += vec3(.12, .4, .7) * smoothstep(.03, 0., abs((d.y / R * .5 + .5) - sweep)) * .35;
      x += vec3(.1, .25, .5) * smoothstep(.72, 1., k) * .5;
      c = mix(c, x, inside);
      float edge = smoothstep(1.6 * dpr, 0., abs(r - R)); c = mix(c, vec3(1.), edge * .95);
      float a = atan(d.y, d.x), tick = step(.86, fract(a / 6.28318 * 48.)) * smoothstep(1.2 * dpr, 0., abs(r - R - 7. * dpr) - 2. * dpr);
      c = mix(c, vec3(.18, .5, 1.), tick * .8);
    }
    vec2 q = vUv - .5; c *= 1. - vig * smoothstep(.35, .95, length(q * vec2(1.05, 1.)));
    c += (hash(p + fract(time)) - .5) * .026;
    gl_FragColor = vec4(c, 1.);
  }`,
};

/* Everything turns into light: rim, world-space grid, additive. */
const xrayMat = new THREE.ShaderMaterial({
  transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { time: { value: 0 } },
  vertexShader: `varying vec3 vN, vV, vW;
  void main(){ mat4 m = modelMatrix;
    #ifdef USE_INSTANCING
      m = modelMatrix * instanceMatrix;
    #endif
    vec4 w = m * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(m) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `varying vec3 vN, vV, vW; uniform float time;
  void main(){ vec3 n = normalize(vN); float f = pow(1. - abs(dot(n, normalize(vV))), 2.2);
    vec3 g = abs(fract(vW * 2.) - .5), w = fwidth(vW * 2.) * 1.1; vec3 l = smoothstep(.5 - w, vec3(.5), g) * (1. - step(.6, abs(n)));
    float grid = max(l.x, max(l.y, l.z)) * clamp(1.6 - max(w.x, max(w.y, w.z)) * 3., 0., 1.);
    float scan = smoothstep(.96, 1., sin(vW.y * 1.4 - time * 1.8));
    vec3 c = vec3(.015, .07, .2) * f + vec3(.02, .12, .26) * grid * .32 + vec3(.0008, .003, .011) + vec3(.01, .05, .1) * scan;
    gl_FragColor = vec4(c, 1.); }`,
});

export class Stage {
  constructor(renderer, scene, camera, tier) {
    Object.assign(this, { renderer, scene, camera, tier });
    renderer.toneMapping = THREE.NeutralToneMapping;
    this.composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: tier ? 0 : 4 }));
    if (tier) {
      this.ao = new N8AOPass(scene, camera, 4, 4);
      Object.assign(this.ao.configuration, { aoRadius: 1.6, distanceFalloff: 1, intensity: 2.6, gammaCorrection: false, halfRes: true, depthAwareUpsampling: true });
      this.ao.configuration.color.set(0x10163a);
      this.composer.addPass(this.ao);
    } else this.composer.addPass(new RenderPass(scene, camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.5, 1.05); this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    if (tier) {
      this.composer.addPass(new SMAAPass(4, 4));
      this.tx = new ShaderPass(tilt('vec2(1., 0.)')); this.ty = new ShaderPass(tilt('vec2(0., 1.)'));
      this.composer.addPass(this.tx); this.composer.addPass(this.ty);
    }
    this.final = new ShaderPass(finalShader); this.composer.addPass(this.final);
    this.xray = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    this.final.uniforms.tXray.value = this.xray.texture;
    this.lens = { x: 0, y: 0, r: 0 };
  }
  resize(w, h, dpr) {
    this.w = w; this.h = h; this.dpr = dpr; this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(dpr); this.composer.setSize(w, h); this.xray.setSize(Math.round(w * dpr), Math.round(h * dpr));
    this.final.uniforms.res.value.set(w * dpr, h * dpr); this.final.uniforms.dpr.value = dpr;
    if (this.tx) for (const p of [this.tx, this.ty]) p.uniforms.px.value.set(1 / (w * dpr), 1 / (h * dpr)).multiplyScalar(dpr);
  }
  render(t) {
    const { renderer, scene, camera, lens, dpr, h } = this;
    const u = this.final.uniforms; u.time.value = t % 100; u.lens.value.set(lens.x * dpr, (h - lens.y) * dpr, lens.r * dpr);
    if (lens.r > 2) {
      xrayMat.uniforms.time.value = t;
      const bg = scene.background, env = scene.environment, shadow = renderer.shadowMap.autoUpdate, tm = renderer.toneMapping, auto = renderer.autoClear;
      const R = (lens.r + 26) * dpr, x = Math.max(0, Math.floor(lens.x * dpr - R)), y = Math.max(0, Math.floor((h - lens.y) * dpr - R));
      renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.NoToneMapping;
      this.xray.scissorTest = true; this.xray.scissor.set(x, y, Math.ceil(R * 2), Math.ceil(R * 2));
      renderer.setRenderTarget(this.xray);
      scene.background = null; renderer.setClearColor(0x03040f, 1); renderer.autoClear = true;
      this.onXray?.(true); scene.overrideMaterial = xrayMat; renderer.render(scene, camera);
      scene.overrideMaterial = null; renderer.autoClear = false; renderer.clearDepth(); camera.layers.set(1); renderer.render(scene, camera); camera.layers.set(0);
      this.onXray?.(false); renderer.setRenderTarget(null);
      scene.background = bg; scene.environment = env; renderer.shadowMap.autoUpdate = shadow; renderer.toneMapping = tm; renderer.autoClear = auto;
    }
    this.composer.render();
  }
}
