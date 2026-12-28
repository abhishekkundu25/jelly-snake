// The little of WebGL 2 that the picture needs. What is made here can be made again, since a phone takes the graphics away
// from a page that was in the background.

/** Vectors, lists of them and matrices are plain lists of numbers. */
export type Value = number | boolean | readonly number[] | Float32Array | Texture;
export type Uniforms = Record<string, { value: Value }>;

/** How the numbers of a texture are kept on the chip, and what they are filled with. */
type Format = readonly [inside: number, type: number];
export const BYTES: Format = [/* RGBA8 */ 0x8058, /* UNSIGNED_BYTE */ 0x1401], HALVES: Format = [/* RGBA16F */ 0x881a, /* HALF_FLOAT */ 0x140b], FLOATS: Format = [/* RGBA32F */ 0x8814, /* FLOAT */ 0x1406];

interface TextureOptions {
  readonly format: Format;
  readonly data?: ArrayBufferView;
  /** Whether it is read between its points, and also from smaller copies of it. */
  readonly filter?: "nearest" | "linear" | "mips";
  /** The smallest of these copies is the size halved so many times. */
  readonly halvings?: number;
  /** So many layers, for one that goes on without an end in all directions. */
  readonly layers?: number;
  readonly cube?: boolean;
}

export class Texture {
  handle: WebGLTexture | null = null;
  constructor(/** Each one keeps a place for itself, so that nothing has to be bound for drawing. */ readonly unit: number, public width: number, public height: number, readonly options: TextureOptions) {}
}

interface TargetOptions extends Partial<TextureOptions> {
  readonly depth?: boolean;
  /** So many points for each one that is seen, for smooth edges. */
  readonly samples?: number;
}

export class Target {
  frame: WebGLFramebuffer | null = null;
  /** What is drawn into when there are more points than are seen. */
  many: WebGLFramebuffer | null = null;
  buffers: WebGLRenderbuffer[] = [];
  samples: number;
  constructor(readonly texture: Texture, readonly hasDepth: boolean, samples: number) {
    this.samples = samples;
  }
}

export interface PassOptions {
  readonly vertex: string;
  readonly fragment: string;
  readonly uniforms: Uniforms;
  readonly defines?: Readonly<Record<string, number>>;
  /** Which side of a surface is drawn. */
  readonly side?: "front" | "back" | "both";
  /** Adds what it draws to what is there. */
  readonly adds?: boolean;
  /** Lies over what is there, as far as its last number says. */
  readonly over?: boolean;
  /** Whether what is nearer hides what is farther. */
  readonly depth?: boolean;
}

export class Pass {
  program: WebGLProgram | null = null;
  places: { readonly place: WebGLUniformLocation; readonly name: string; readonly type: number }[] | null = null;
  constructor(readonly options: PassOptions) {}
}

/** The names of all numbers that a point can have. A shape has the same places for them in every program. */
const NAMES = ["position", "normal", "rest", "colour", "which", "green", "tile", "finish", "place"] as const;
type Name = (typeof NAMES)[number];

interface Part { array: Float32Array | Uint8Array | Uint32Array; size: number; count: number; isNew: boolean; buffer: WebGLBuffer | null; /** So many numbers fit into it. */ room: number }

export class Mesh {
  points: WebGLVertexArrayObject | null = null;
  readonly parts = new Map<Name | "index", Part>();

  /** Hands over the first `count` numbers of an array, which may be another one than before. `tile` is told for each time that a shape is repeated. */
  send(name: Name | "index", array: Part["array"], size: number, count = array.length): this {
    const part = this.parts.get(name);
    if (part) part.array = array, part.count = count, part.isNew = true;
    else this.parts.set(name, { array, size, count, isNew: true, buffer: null, room: 0 });
    return this;
  }
}

export type Gpu = ReturnType<typeof createGpu>;

export function createGpu(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("webgl2", { alpha: true, depth: false, stencil: false, antialias: false, powerPreference: "high-performance" });
  if (!context) throw new Error("This device has no WebGL 2");
  const gl = context, textures: Texture[] = [], targets: Target[] = [], passes: Pass[] = [], meshes = new Set<Mesh>();
  let parallel: { readonly COMPLETION_STATUS_KHR: number } | null = null, current: Target | null = null, nothing: WebGLVertexArrayObject | null = null;
  /** By their text, since each new one keeps the compiler busy. */
  const shaders = new Map<string, WebGLShader>(), programs = new Map<string, WebGLProgram>();

  const kindOf = ({ options }: Texture): number => (options.cube ? gl.TEXTURE_CUBE_MAP : options.layers ? gl.TEXTURE_3D : gl.TEXTURE_2D);

  function makeTexture(texture: Texture): void {
    const { width, height, unit, options: { format: [inside, type], data, filter = "nearest", halvings = 16, layers } } = texture, kind = kindOf(texture);
    gl.deleteTexture(texture.handle);
    texture.handle = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(kind, texture.handle);
    gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, filter === "nearest" ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, filter === "nearest" ? gl.NEAREST : filter === "mips" ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(kind, side, layers ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    const steps = filter === "mips" ? Math.min(halvings, Math.floor(Math.log2(Math.max(width, height)))) + 1 : 1;
    if (layers) gl.texStorage3D(kind, steps, inside, width, height, layers);
    else gl.texStorage2D(kind, steps, inside, width, height);
    if (data && layers) gl.texSubImage3D(kind, 0, 0, 0, 0, width, height, layers, gl.RGBA, type, data);
    else if (data) refill(texture);
  }

  /** Sends what its data are now, or only so much of each row. */
  function refill(texture: Texture, wide = texture.width): void {
    const { width, height, options: { format: [, type], data } } = texture;
    gl.activeTexture(gl.TEXTURE0 + texture.unit);
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, width);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, Math.min(width, Math.ceil(wide)), height, gl.RGBA, type, data!);
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
    shrink(texture);
  }

  /** Makes the smaller copies anew. */
  function shrink(texture: Texture): void {
    if (texture.options.filter !== "mips") return;
    gl.activeTexture(gl.TEXTURE0 + texture.unit);
    gl.generateMipmap(kindOf(texture));
  }

  function makeTarget(target: Target): void {
    const { texture, hasDepth, samples } = target, { width, height, options } = texture;
    gl.deleteFramebuffer(target.frame), gl.deleteFramebuffer(target.many);
    for (const buffer of target.buffers) gl.deleteRenderbuffer(buffer);
    target.buffers = [], target.many = null;
    gl.bindFramebuffer(gl.FRAMEBUFFER, (target.frame = gl.createFramebuffer()));
    if (!options.cube) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture.handle, 0);
    if (samples) gl.bindFramebuffer(gl.FRAMEBUFFER, (target.many = gl.createFramebuffer()));
    const room: [number, number][] = [];
    if (samples) room.push([gl.COLOR_ATTACHMENT0, options.format[0]]);
    if (hasDepth) room.push([gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24]);
    for (const [at, format] of room) {
      const buffer = gl.createRenderbuffer()!;
      gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, width, height);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, buffer);
      target.buffers.push(buffer);
    }
  }

  function shaderOf(kind: number, text: string): WebGLShader {
    let shader = shaders.get(text);
    if (!shader) {
      shader = gl.createShader(kind)!;
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      shaders.set(text, shader);
    }
    return shader;
  }

  function makePass(pass: Pass): void {
    const { vertex, fragment, defines = {} } = pass.options, head = `#version 300 es\n${Object.entries(defines).map(([name, value]) => `#define ${name} ${value}\n`).join("")}`;
    const text = head + vertex + head + fragment, known = programs.get(text), program = (pass.program = known ?? gl.createProgram());
    pass.places = null;
    if (known) return;
    programs.set(text, program);
    gl.attachShader(program, shaderOf(gl.VERTEX_SHADER, head + vertex));
    gl.attachShader(program, shaderOf(gl.FRAGMENT_SHADER, head + fragment));
    NAMES.forEach((name, i) => gl.bindAttribLocation(program, i, name));
    gl.linkProgram(program);
  }

  /** Asking for anything of a program waits for the compiler, so this comes with the first picture that needs it. */
  function finish(pass: Pass): void {
    const program = pass.program!, places: Pass["places"] = [];
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      if (gl.isContextLost()) return;
      throw new Error(`A shader failed: ${gl.getAttachedShaders(program)?.map((shader) => gl.getShaderInfoLog(shader)).join("")}${gl.getProgramInfoLog(program)}`);
    }
    gl.useProgram(program);
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
      const { name: whole, type } = gl.getActiveUniform(program, i)!, name = whole.replace("[0]", "");
      places.push({ place: gl.getUniformLocation(program, name)!, name, type });
    }
    pass.places = places;
  }

  function tell({ places, options: { uniforms } }: Pass): void {
    for (const { place, name, type } of places!) {
      const { value } = uniforms[name]!;
      if (value instanceof Texture) gl.uniform1i(place, value.unit);
      else if (typeof value === "number") type === gl.FLOAT ? gl.uniform1f(place, value) : gl.uniform1i(place, value);
      else if (typeof value === "boolean") gl.uniform1i(place, value ? 1 : 0);
      else if (type === gl.FLOAT_VEC2) gl.uniform2fv(place, value);
      else if (type === gl.FLOAT_VEC3) gl.uniform3fv(place, value);
      else if (type === gl.FLOAT_VEC4) gl.uniform4fv(place, value);
      else if (type === gl.INT_VEC2) gl.uniform2iv(place, value);
      else if (type === gl.FLOAT_MAT3) gl.uniformMatrix3fv(place, false, value);
      else gl.uniformMatrix4fv(place, false, value);
    }
  }

  function bind(mesh: Mesh): void {
    meshes.add(mesh);
    gl.bindVertexArray((mesh.points ??= gl.createVertexArray()));
    for (const [name, part] of mesh.parts) {
      if (!part.isNew) continue;
      const { array, size, count } = part, kind = name === "index" ? gl.ELEMENT_ARRAY_BUFFER : gl.ARRAY_BUFFER, isFirst = !part.buffer;
      gl.bindBuffer(kind, (part.buffer ??= gl.createBuffer()));
      // With room to spare, since a new one costs much more than to write into one that is there.
      if (part.room < count) gl.bufferData(kind, (part.room = Math.ceil(1.5 * count)) * array.BYTES_PER_ELEMENT, gl.DYNAMIC_DRAW);
      // A count of 0 would mean all of the array.
      if (count) gl.bufferSubData(kind, 0, array, 0, count);
      if (isFirst && name !== "index") {
        const place = NAMES.indexOf(name), isBytes = array instanceof Uint8Array;
        gl.enableVertexAttribArray(place);
        gl.vertexAttribPointer(place, size, isBytes ? gl.UNSIGNED_BYTE : gl.FLOAT, isBytes, 0, 0);
        if (name === "tile") gl.vertexAttribDivisor(place, 1);
      }
      part.isNew = false;
    }
  }

  /** Nobody asks for the depth again, nor for the many points once they have become one. A phone need not keep them then. */
  function leave(): void {
    if (!current || !(current.hasDepth || current.many)) return;
    const { texture: { width, height } } = current, depth = current.hasDepth ? [gl.DEPTH_ATTACHMENT] : [];
    if (current.many) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, current.many);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, current.frame);
      gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, ...depth]);
    } else gl.invalidateFramebuffer(gl.FRAMEBUFFER, depth);
  }

  function draw(pass: Pass, what: Mesh | number, kind: number, corners: number): void {
    if (!pass.places) finish(pass);
    if (!pass.places) return;
    const { side = "front", adds, over, depth } = pass.options;
    gl.useProgram(pass.program);
    tell(pass);
    if (adds || over) gl.enable(gl.BLEND), gl.blendFunc(gl.ONE, over ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE);
    else gl.disable(gl.BLEND);
    if (depth) gl.enable(gl.DEPTH_TEST), gl.depthMask(true);
    else gl.disable(gl.DEPTH_TEST);
    if (side === "both") gl.disable(gl.CULL_FACE);
    else gl.enable(gl.CULL_FACE), gl.cullFace(side === "front" ? gl.BACK : gl.FRONT);
    if (typeof what === "number") {
      gl.bindVertexArray(nothing);
      gl.drawArrays(kind, 0, what);
      return;
    }
    bind(what);
    if (corners) gl.drawArraysInstanced(kind, 0, corners, what.parts.get("tile")!.count / 2);
    else gl.drawElements(kind, what.parts.get("index")!.count, gl.UNSIGNED_INT, 0);
  }

  function start(): void {
    parallel = gl.getExtension("KHR_parallel_shader_compile");
    // Without one of them nothing can be drawn with more than 8 bits, and all would be black. A few old phones have neither.
    if (![gl.getExtension("EXT_color_buffer_float"), gl.getExtension("EXT_color_buffer_half_float")].some(Boolean) && !gl.isContextLost()) throw new Error("This device cannot draw the jelly");
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.depthFunc(gl.LEQUAL);
    current = null, nothing = gl.createVertexArray();
    shaders.clear(), programs.clear();
    textures.forEach(makeTexture);
    targets.forEach(makeTarget);
    for (const mesh of meshes) {
      mesh.points = null;
      for (const part of mesh.parts.values()) part.buffer = null, part.room = 0, part.isNew = true;
    }
    passes.forEach(makePass);
  }
  start();
  canvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
  canvas.addEventListener("webglcontextrestored", () => {
    for (const texture of textures) texture.handle = null;
    for (const target of targets) target.frame = target.many = null, target.buffers = [];
    start();
  });

  const gpu = {
    texture(width: number, height: number, options: TextureOptions): Texture {
      const texture = new Texture(textures.length, width, height, options);
      textures.push(texture), makeTexture(texture);
      return texture;
    },
    refill, shrink,
    target(width: number, height: number, { depth = false, samples = 0, ...options }: TargetOptions = {}): Target {
      const target = new Target(gpu.texture(width, height, { format: HALVES, filter: "linear", ...options }), depth, samples);
      targets.push(target), makeTarget(target);
      return target;
    },
    resize(target: Target, width: number, height: number, samples = target.samples): void {
      const { texture } = target;
      if (texture.width === width && texture.height === height && target.samples === samples) return;
      texture.width = width, texture.height = height, target.samples = samples;
      makeTexture(texture), makeTarget(target);
      current = null;
    },
    /** Sends it off to be compiled. */
    pass(options: PassOptions): Pass {
      const pass = new Pass(options);
      passes.push(pass), makePass(pass);
      return pass;
    },
    isCompiled: ({ program }: Pass): boolean => !parallel || !program || gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR) === true,
    /** From now on into this one, or onto the page. What was there before is gone, unless it is kept. */
    into(target: Target | null, { keep = false, face = -1, fill = 0 } = {}): void {
      leave();
      current = target;
      gl.bindFramebuffer(gl.FRAMEBUFFER, target && (target.many ?? target.frame));
      if (target && face >= 0) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + face, target.texture.handle, 0);
      gl.viewport(0, 0, target?.texture.width ?? canvas.width, target?.texture.height ?? canvas.height);
      if (keep) return;
      gl.depthMask(true);
      gl.clearColor(fill, fill, fill, fill);
      gl.clear(target?.hasDepth ? gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT : gl.COLOR_BUFFER_BIT);
    },
    /** Draws a shape, or so many corners that the shader places by their number. */
    draw: (pass: Pass, what: Mesh | number): void => draw(pass, what, gl.TRIANGLES, 0),
    /** For each tile a strip with so many corners, or so many points. */
    tiles: (pass: Pass, tiles: Mesh, corners: number, arePoints: boolean): void => draw(pass, tiles, arePoints ? gl.POINTS : gl.TRIANGLE_STRIP, corners),
    /** Copies the page into one of the same size, before the browser shows it. */
    copy(target: Target): void {
      const { unit, width, height } = target.texture;
      gpu.into(null, { keep: true });
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, width, height);
    },
    /** Waits until all that was drawn so far is done. */
    finish(): void {
      gpu.into(null, { keep: true });
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    },
    /** Lets the compiler begin at once. */
    flush: (): void => gl.flush(),
  };
  return gpu;
}
