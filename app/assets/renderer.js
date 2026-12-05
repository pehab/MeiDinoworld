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

const skyVertex = `#version 300 es
out vec2 screen;
void main(){
 vec2 positions[3]=vec2[](vec2(-1.,-1.),vec2(3.,-1.),vec2(-1.,3.));
 vec2 p=positions[gl_VertexID];
 screen=p*.5+.5;
 gl_Position=vec4(p,1.,1.);
}`;
const skyFragment = `#version 300 es
precision highp float;
in vec2 screen;
uniform vec3 mist;
uniform float cavern;
out vec4 color;
void main(){
 float height=smoothstep(.45,1.28,screen.y);
 vec3 clear=mix(mist,vec3(.49,.65,.71),height*(1.0-cavern*.89));
 float haze=.5+.24*sin(screen.x*14.+screen.y*5.)+.16*sin(screen.x*21.-screen.y*13.);
 color=vec4(mix(clear,vec3(.84,.85,.77),height*height*haze*.21*(1.0-cavern)),1.);
}`;

class DinoRenderer {
  static async create(canvas) {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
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
    this.skyProgram = this.createProgram(skyVertex, skyFragment);
    this.skyMist = gl.getUniformLocation(this.skyProgram, "mist");
    this.skyCavern = gl.getUniformLocation(this.skyProgram, "cavern");
    this.staticMesh = this.createBuffer();
    this.entities = this.createBuffer();
    this.wildlife = this.createBuffer();
    this.depth = gl.createTexture();
    this.shadowMap = gl.createFramebuffer();
    this.shadowSize = 1024;
    this.mobile = Boolean(globalThis.DinoSaves) || window.matchMedia("(pointer: coarse)").matches;
    this.setupShadows();
    gl.enable(gl.DEPTH_TEST);
    this.locations = Object.fromEntries(
      ["viewProjection", "lightProjection", "cameraPosition", "sunDirection", "mist", "cavern", "shadows", "elapsed", "fastMode", "animatedWildlife"]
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
  }

  setWildlife(data) {
    this.upload(this.wildlife, data, this.gl.DYNAMIC_DRAW);
  }

  drawMeshes(includeMoving = true) {
    const meshes = includeMoving ? [this.staticMesh, this.entities, this.wildlife] : [this.staticMesh];
    for (const target of meshes) {
      if (!target.count) continue;
      if (includeMoving) this.gl.uniform1i(this.locations.animatedWildlife, target === this.wildlife ? 1 : 0);
      this.gl.bindVertexArray(target.vao);
      this.gl.drawArrays(this.gl.TRIANGLES, 0, target.count);
    }
  }

  draw(frame, time) {
    const { gl, canvas } = this;
    const expedition = frame.cavern > 0;
    const maxPixels = this.mobile ? (expedition ? 820 : 920) : 1150;
    const scale = Math.min(window.devicePixelRatio || 1, 1, maxPixels / Math.max(canvas.clientWidth, canvas.clientHeight, 1));
    const width = Math.max(1, Math.round(canvas.clientWidth * scale));
    const height = Math.max(1, Math.round(canvas.clientHeight * scale));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    if (this.refreshShadow) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowMap);
      gl.viewport(0, 0, this.shadowSize, this.shadowSize);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(this.shadowProgram);
      gl.uniformMatrix4fv(this.shadowLocation, false, frame.light);
      this.drawMeshes(false);
      this.refreshShadow = false;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.clearColor(...frame.mist, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.skyProgram);
    gl.bindVertexArray(null);
    gl.uniform3fv(this.skyMist, frame.mist);
    gl.uniform1f(this.skyCavern, frame.cavern);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(this.program);
    gl.uniformMatrix4fv(this.locations.viewProjection, false, frame.proj);
    gl.uniformMatrix4fv(this.locations.lightProjection, false, frame.light);
    gl.uniform3fv(this.locations.cameraPosition, frame.eye);
    gl.uniform3fv(this.locations.sunDirection, frame.sun);
    gl.uniform3fv(this.locations.mist, frame.mist);
    gl.uniform1f(this.locations.cavern, frame.cavern);
    gl.uniform1f(this.locations.elapsed, time);
    gl.uniform1i(this.locations.fastMode, this.mobile ? 1 : 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.depth);
    gl.uniform1i(this.locations.shadows, 0);
    this.drawMeshes();
  }
}
