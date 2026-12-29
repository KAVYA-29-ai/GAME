import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

export const CinematicGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uAbberation: { value: 0.0 },
    uFlash: { value: 0.0 },
    uFlashColor: { value: [1.0, 0.95, 0.85] },
    uVignette: { value: 0.34 },
    uDanger: { value: 0.0 },
    uTimeStop: { value: 0.0 },
    uContrast: { value: 1.08 }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uAbberation;
    uniform float uFlash;
    uniform vec3 uFlashColor;
    uniform float uVignette;
    uniform float uDanger;
    uniform float uTimeStop;
    uniform float uContrast;
    varying vec2 vUv;

    void main() {
      vec2 dir = vUv - 0.5;
      float dist = length(dir);
      float ca = uAbberation * dist * 1.4;

      vec2 rUv = vUv - dir * ca;
      vec2 bUv = vUv + dir * ca;

      float r = texture2D(tDiffuse, rUv).r;
      vec4 base = texture2D(tDiffuse, vUv);
      float b = texture2D(tDiffuse, bUv).b;
      vec3 col = vec3(r, base.g, b);

      // Filmic subtle contrast + warm highlight / cool shadow split tone
      col = (col - 0.5) * uContrast + 0.5;
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 warmTint = vec3(1.04, 1.0, 0.94);
      vec3 coolTint = vec3(0.94, 0.96, 1.05);
      col *= mix(coolTint, warmTint, smoothstep(0.18, 0.72, lum));

      // Time Stop cool desaturation grade
      if (uTimeStop > 0.001) {
        vec3 gray = vec3(lum);
        vec3 frozen = mix(gray, col, 0.32) * vec3(0.84, 0.96, 1.18);
        col = mix(col, frozen, uTimeStop);
      }

      // Impact screen flash
      col = mix(col, uFlashColor, clamp(uFlash, 0.0, 0.65));

      // Cinematic vignette + low-HP crimson edge danger glow
      float vig = smoothstep(0.42, 0.98, dist);
      col *= 1.0 - vig * uVignette;
      if (uDanger > 0.001) {
        col = mix(col, vec3(0.82, 0.07, 0.09), vig * uDanger * 0.55);
      }

      gl_FragColor = vec4(max(col, 0.0), base.a);
    }
  `
};

export function createCinematicGradePass(): ShaderPass {
  return new ShaderPass(CinematicGradeShader);
}
