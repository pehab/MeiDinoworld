"use strict";

const depthVertex = `#version 300 es
layout(location=0) in vec3 position;
uniform mat4 lightProjection;
void main(){gl_Position=lightProjection*vec4(position,1.);}
`;
const depthFragment = `#version 300 es
precision highp float;
void main(){}
`;

class DinoRenderer {
  static async create(canvas) {
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: false });
    if (!gl) throw new Error("WebGL 2 unavailable");
    const shaders = await Promise.all(["scene.vert", "scene.frag"].map(async path => {
      const response = await fetch(path);
      if (!response.ok) throw new Error("Shader not found: " + path);
      return response.text();
    }));
    return new DinoRenderer(canvas, gl, shaders);
  }

  constructor(canvas, gl, shaders) {
    this.canvas = canvas;
    this.gl = gl;
    this.program = this.createProgram(...shaders);
    this.shadowProgram = this.createProgram(depthVertex, depthFragment);
    this.staticMesh = this.createBuffer();
    this.entities = this.createBuffer();
    this.wildlife = this.createBuffer();
    this.depth = gl.createTexture();
    this.shadowMap = gl.createFramebuffer();
    this.shadowSize = 1536;
    this.setupShadows();
    gl.enable(gl.DEPTH_TEST);
    this.locations = Object.fromEntries(
      ["viewProjection", "lightProjection", "cameraPosition", "sunDirection", "mist", "cavern", "shadows"]
        .map(name => [name, gl.getUniformLocation(this.program, name)])
    );
    this.shadowLocation = gl.getUniformLocation(this.shadowProgram, "lightProjection");
  }

  createProgram(vertex, fragment) {
    const gl = this.gl;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    return program;
  }

  createBuffer() {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (const [index, size, offset] of [[0, 3, 0], [1, 3, 12], [2, 4, 24]]) {
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, size, gl.FLOAT, false, 40, offset);
    }
    gl.bindVertexArray(null);
    return { vao, buffer, count: 0 };
  }

  setupShadows() {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.depth);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, this.shadowSize, this.shadowSize,
      0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowMap);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.depth, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error("Framebuffer incomplete");
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  upload(target, geometry, usage) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, target.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, geometry, usage);
    target.count = geometry.length / 10;
  }

  setTerrain(data) {
    this.upload(this.staticMesh, data, this.gl.STATIC_DRAW);
    this.refreshShadow = true;
  }

  setEntities(data) {
    this.upload(this.entities, data, this.gl.DYNAMIC_DRAW);
    this.entitiesChanged = true;
  }

  setWildlife(data) {
    this.upload(this.wildlife, data, this.gl.DYNAMIC_DRAW);
  }

  drawMeshes(includeMoving = true) {
    const meshes = includeMoving ? [this.staticMesh, this.entities, this.wildlife] : [this.staticMesh];
    for (const target of meshes) {
      if (!target.count) continue;
      this.gl.bindVertexArray(target.vao);
      this.gl.drawArrays(this.gl.TRIANGLES, 0, target.count);
    }
  }

  draw(frame) {
    const { gl, canvas } = this;
    const cave = frame.cavern === 1;
    const scale = Math.min(window.devicePixelRatio || 1, cave ? 1 : 1.35,
      (cave ? 980 : 1550) / Math.max(canvas.clientWidth, canvas.clientHeight, 1));
    const width = Math.max(1, Math.round(canvas.clientWidth * scale));
    const height = Math.max(1, Math.round(canvas.clientHeight * scale));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    if (this.refreshShadow || (!cave && this.entitiesChanged)) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowMap);
      gl.viewport(0, 0, this.shadowSize, this.shadowSize);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(this.shadowProgram);
      gl.uniformMatrix4fv(this.shadowLocation, false, frame.light);
      this.drawMeshes(!cave);
      this.refreshShadow = false;
    }
    this.entitiesChanged = false;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.clearColor(...frame.mist, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.program);
    gl.uniformMatrix4fv(this.locations.viewProjection, false, frame.proj);
    gl.uniformMatrix4fv(this.locations.lightProjection, false, frame.light);
    gl.uniform3fv(this.locations.cameraPosition, frame.eye);
    gl.uniform3fv(this.locations.sunDirection, frame.sun);
    gl.uniform3fv(this.locations.mist, frame.mist);
    gl.uniform1f(this.locations.cavern, frame.cavern);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.depth);
    gl.uniform1i(this.locations.shadows, 0);
    this.drawMeshes();
  }
}
