// The felt behind the home and the level path, drawn on the home's canvas with bare WebGL: the board's three.js
// is not loaded yet (the board draws the same shaders in its own scene, night.js).
import { FLOOR_VERT, FLOOR_FRAG } from './fireFloorGlsl.js';

function program(gl, vert, frag) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`fire floor shader: ${gl.getShaderInfoLog(s)}`);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`fire floor program: ${gl.getProgramInfoLog(p)}`);
  return p;
}

// draw() paints a frame; fit() follows the window. A lost context is rebuilt when the browser restores it.
export function createFireFloor(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return { draw() {}, fit() {} }; // no WebGL: the page's own dark ground stays
  let floor;
  function build() {
    floor = program(gl, FLOOR_VERT, FLOOR_FRAG);
    const bind = (prog, name, data, size) => {
      const at = gl.getAttribLocation(prog, name), buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return () => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, 0, 0); };
    };
    floor.use = bind(floor, 'position', new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3); // one triangle over the screen
  }
  build();
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', build);
  function fit() {
    // 1.5 at most: the shader runs on every pixel
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(1, Math.round(innerWidth * dpr)); canvas.height = Math.max(1, Math.round(innerHeight * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  function draw() {
    if (gl.isContextLost()) return;
    gl.useProgram(floor); floor.use();
    gl.uniform2f(gl.getUniformLocation(floor, 'uRes'), canvas.width, canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return { draw, fit };
}
