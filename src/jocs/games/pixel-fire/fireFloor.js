// The night square behind the home and the level path, drawn on the home's canvas with bare WebGL: the board's three.js
// is not loaded yet (the board draws the same shaders in its own scene, night.js).
import { FLOOR_VERT, FLOOR_FRAG, EMBER_VERT, EMBER_FRAG, EMBERS, emberSeeds } from './fireFloorGlsl.js';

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

// draw(seconds) paints a frame; fit() follows the window. A lost context is rebuilt when the browser restores it.
export function createFireFloor(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return { draw() {}, fit() {} }; // no WebGL: the page's own dark ground stays
  let floor, embers;
  function build() {
    floor = program(gl, FLOOR_VERT, FLOOR_FRAG); embers = program(gl, EMBER_VERT, EMBER_FRAG);
    const bind = (prog, name, data, size) => {
      const at = gl.getAttribLocation(prog, name), buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return () => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, 0, 0); };
    };
    floor.use = bind(floor, 'position', new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3); // one triangle over the screen
    embers.use = bind(embers, 'aSeed', emberSeeds(), 4);
    gl.blendFunc(gl.ONE, gl.ONE);
  }
  build();
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', build);
  function fit() {
    // 1.5 at most: the slabs are soft and the shader runs on every pixel
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(1, Math.round(innerWidth * dpr)); canvas.height = Math.max(1, Math.round(innerHeight * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  function draw(t) {
    if (gl.isContextLost()) return;
    for (const prog of [floor, embers]) {
      gl.useProgram(prog); prog.use();
      gl.uniform2f(gl.getUniformLocation(prog, 'uRes'), canvas.width, canvas.height);
      gl.uniform1f(gl.getUniformLocation(prog, 'uT'), t);
      if (prog === floor) { gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLES, 0, 3); } else { gl.enable(gl.BLEND); gl.drawArrays(gl.POINTS, 0, EMBERS); }
    }
  }
  return { draw, fit };
}
