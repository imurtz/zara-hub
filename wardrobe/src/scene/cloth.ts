import * as THREE from 'three'

export interface ClothUniforms {
  uVolume: { value: THREE.Texture | null }
  uSway: { value: number }
  uTwist: { value: number }
  uTime: { value: number }
  uBreeze: { value: number }
  uDepth: { value: number }
  uSize: { value: THREE.Vector2 }
}
export const makeUniforms = (w: number, h: number, depth: number, seed: number): ClothUniforms => ({
  uVolume: { value: null }, uSway: { value: 0 }, uTwist: { value: 0 }, uTime: { value: seed }, uBreeze: { value: 1 },
  uDepth: { value: depth }, uSize: { value: new THREE.Vector2(w, h) },
})

const HEAD = /* glsl */ `
uniform sampler2D uVolume; uniform float uSway, uTwist, uTime, uBreeze, uDepth; uniform vec2 uSize;
vec3 clothShape(vec3 p, vec2 st) {
  float drop = 1.0 - st.y;                         // 0 at the hanger, 1 at the hem
  float loose = drop * drop;
  float fold = sin(st.x * 21.0 + sin(st.y * 5.0) * 1.4) * 0.007 * smoothstep(0.1, 0.9, drop);
  p.z += texture2D(uVolume, st).r * uDepth + fold;
  p.x += uSway * loose;                             // the hem trails behind the hanger
  p.y += abs(uSway) * loose * 0.12;
  float turn = uTwist * loose * (st.x - 0.5);
  p.z += turn * uSize.x * 2.0;
  p.z += sin(uTime * 1.3 + st.x * 3.0 + drop * 2.5) * 0.011 * loose * uBreeze;
  p.x += sin(uTime * 0.9 + drop * 2.0) * 0.006 * loose * uBreeze;
  return p;
}`

const withHead = (shader: { vertexShader: string; uniforms: Record<string, unknown> }, u: ClothUniforms) => {
  Object.assign(shader.uniforms, u)
  shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}`)
}

export function clothMaterial(u: ClothUniforms) {
  const m = new THREE.MeshStandardMaterial({
    // The photos carry their own studio light, so the cloth is held back a little under ours.
    color: '#D6D4D8', side: THREE.DoubleSide, alphaTest: 0.4, roughness: 0.82, metalness: 0, envMapIntensity: 0.45, bumpScale: 1.6 })
  m.alphaToCoverage = true
  m.onBeforeCompile = (s) => {
    withHead(s, u)
    s.vertexShader = s.vertexShader
      .replace('#include <beginnormal_vertex>', /* glsl */ `
        vec2 e = vec2(0.025, 0.0);
        vec3 cl = clothShape(position - vec3(e.x * uSize.x, 0.0, 0.0), uv - e.xy), cr = clothShape(position + vec3(e.x * uSize.x, 0.0, 0.0), uv + e.xy);
        vec3 cd = clothShape(position - vec3(0.0, e.x * uSize.y, 0.0), uv - e.yx), cu = clothShape(position + vec3(0.0, e.x * uSize.y, 0.0), uv + e.yx);
        vec3 objectNormal = normalize(cross(cr - cl, cu - cd));`)
      .replace('#include <begin_vertex>', 'vec3 transformed = clothShape(position, uv);')
  }
  return m
}
/** Same deformation for the shadow pass, so shadows swing with the cloth. */
export function clothDepth(u: ClothUniforms) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaTest: 0.5, side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => {
    withHead(s, u)
    s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = clothShape(position, uv);')
  }
  return m
}
