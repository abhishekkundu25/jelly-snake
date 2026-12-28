import * as THREE from "three";
import common from "./shaders/common.glsl?raw";
import fullscreenVertex from "./shaders/fullscreen.vert.glsl?raw";

export type Uniforms = Record<string, THREE.IUniform>;

interface ShaderOptions extends Omit<THREE.ShaderMaterialParameters, "vertexShader" | "fragmentShader" | "uniforms"> {
  vertex: string;
  fragment: string;
  uniforms: Uniforms;
}

export function shader({ vertex, fragment, uniforms, ...rest }: ShaderOptions): THREE.RawShaderMaterial {
  return new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: `${common}\n${vertex}`,
    fragmentShader: `${common}\n${fragment}`,
    uniforms,
    blending: THREE.NoBlending,
    ...rest,
  });
}

/** Adds what it draws to what is there. */
export const ADD = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false } as const;

const screenCamera = new THREE.Camera();

function attributeless(count: number): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setDrawRange(0, count);
  return geometry;
}

/** Draws a triangle that covers the whole target. */
export class ScreenPass {
  readonly material: THREE.RawShaderMaterial;
  private readonly scene = new THREE.Scene();

  constructor(fragment: string, readonly uniforms: Uniforms, options: Partial<ShaderOptions> = {}) {
    this.material = shader({ vertex: fullscreenVertex, fragment, uniforms, depthTest: false, depthWrite: false, ...options });
    const mesh = new THREE.Mesh(attributeless(3), this.material);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  draw(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null, face = 0): void {
    renderer.setRenderTarget(target, face);
    renderer.render(this.scene, screenCamera);
  }
}

/** Draws points whose place is worked out from gl_VertexID. */
export class PointPass {
  private readonly scene = new THREE.Scene();
  private readonly geometry = attributeless(0);

  constructor(readonly material: THREE.RawShaderMaterial) {
    const points = new THREE.Points(this.geometry, material);
    points.frustumCulled = false;
    this.scene.add(points);
  }

  draw(renderer: THREE.WebGLRenderer, count: number): void {
    this.geometry.setDrawRange(0, count);
    renderer.render(this.scene, screenCamera);
  }
}

/** Whether anything can be drawn with more than 8 bits, or all would be black. A few old phones have WebGL 2 without that. */
export function drawsFloats(renderer: THREE.WebGLRenderer): boolean {
  const context = renderer.getContext();
  return ["EXT_color_buffer_float", "EXT_color_buffer_half_float"].some((name) => context.getExtension(name));
}

export function floatTarget(width: number, height: number, options: THREE.RenderTargetOptions = {}): THREE.WebGLRenderTarget {
  return new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
    generateMipmaps: false,
    ...options,
  });
}

export function clear(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget, alpha = 0): void {
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, alpha);
  renderer.clear(true, target.depthBuffer, false);
}
