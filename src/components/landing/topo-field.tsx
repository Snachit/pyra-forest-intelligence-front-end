"use client";

/**
 * The footer's topographic fire map: thin green contour lines, like a map of
 * forested hills, drawn by one fragment shader over the whole footer. Every
 * fifth contour is an index line, as on a real topographic map.
 *
 * - Idle: the terrain drifts very slowly, so the contours breathe.
 * - Cursor: each pointer position is an ignition point. A fire front spreads
 *   out from it in red and amber. Distance is measured with a penalty for
 *   climbing or descending, so the fire runs along the contours rather than
 *   across them, then the burn cools back to green.
 * - The last 12 ignitions are kept in a ring buffer, so trails overlap.
 *
 * Plain WebGL 2, no three.js: one full-screen triangle and a few uniforms.
 * Pointer events are read from `target` (the whole footer), so the links and
 * the name drawn on top do not block them. Without WebGL 2 the canvas stays
 * empty and the CSS glow behind it shows instead.
 */
import { useEffect, useRef } from "react";

const HITS = 12;
/** CSS pixels per terrain unit: sets how large the hills are. */
const UNIT_PX = 260;
const MAX_DPR = 1.5;

const vertexSource = /* glsl */ `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const fragmentSource = /* glsl */ `#version 300 es
precision highp float;
uniform float uScale;      // device pixels per terrain unit
uniform float uTime;       // drift clock, 0 when motion is off
uniform float uNow;        // clock for ignition ages
uniform vec3 uHits[${HITS}];  // x, y in device pixels (bottom-left origin), start time
out vec4 outColor;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float height(vec2 p) {
  p += vec2(uTime * 0.010, uTime * 0.006);
  mat2 turn = mat2(0.8, -0.6, 0.6, 0.8);
  float h = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) {
    h += a * noise(p);
    p = turn * p * 2.03 + 11.7;
    a *= 0.5;
  }
  return h;
}

void main() {
  vec2 p = gl_FragCoord.xy / uScale;
  float h = height(p);

  // Contours: about one line per 1/18 of the height range, ~1 px wide.
  float f = h * 18.0;
  float w = fwidth(f);
  float gap = 0.5 - abs(fract(f) - 0.5);
  float minor = 1.0 - smoothstep(0.0, w * 1.1, gap);
  float isIndex = step(mod(floor(f + 0.5), 5.0), 0.5);
  float index = (1.0 - smoothstep(0.0, w * 1.9, gap)) * isIndex;
  float ink = max(minor * 0.5, index);

  float heat = 0.0;
  float front = 0.0;
  for (int i = 0; i < ${HITS}; i++) {
    vec3 hit = uHits[i];
    float age = uNow - hit.z;
    if (age < 0.0 || age > 9.0) continue;
    vec2 hp = hit.xy / uScale;
    // Climbing costs distance, so the front follows the contour it started on.
    float d = length(p - hp) + abs(h - height(hp)) * 2.6;
    float radius = age * 0.42;
    float fade = exp(-age * 0.42);
    float ring = min(1.0, exp(-pow((d - radius) / 0.1, 2.0)) * fade * 1.4);
    float burnt = smoothstep(radius + 0.02, radius - 0.3, d) * exp(-age * 0.6);
    front = max(front, ring);
    heat = max(heat, max(ring, burnt * 0.7));
  }

  vec3 deep = vec3(0.11, 0.42, 0.27);
  vec3 leaf = vec3(0.184, 0.749, 0.443);
  vec3 fire = vec3(1.0, 0.29, 0.17);
  vec3 amber = vec3(1.0, 0.76, 0.36);
  vec3 lineColor = mix(mix(deep, leaf, isIndex), mix(fire, amber, front), smoothstep(0.02, 0.6, heat));

  // Burning lines light up fully, the minor ones included.
  float lineAlpha = mix(ink * 0.34, max(minor, index), smoothstep(0.0, 0.7, heat));
  float glowAlpha = heat * 0.08;   // faint scorch between the lines
  vec3 rgb = lineColor * lineAlpha + fire * glowAlpha;
  outColor = vec4(rgb, clamp(lineAlpha + glowAlpha, 0.0, 1.0));
}
`;

type Gl = {
  gl: WebGL2RenderingContext;
  scale: WebGLUniformLocation | null;
  time: WebGLUniformLocation | null;
  now: WebGLUniformLocation | null;
  hits: WebGLUniformLocation | null;
};

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function setup(canvas: HTMLCanvasElement): Gl | null {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: "low-power" });
  if (!gl) return null;
  const vs = compile(gl, gl.VERTEX_SHADER, vertexSource);
  const fs = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
  if (!vs || !fs) return null;
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  // One triangle that covers the whole canvas.
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const pos = gl.getAttribLocation(program, "aPos");
  gl.enableVertexAttribArray(pos);
  gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);

  return {
    gl,
    scale: gl.getUniformLocation(program, "uScale"),
    time: gl.getUniformLocation(program, "uTime"),
    now: gl.getUniformLocation(program, "uNow"),
    hits: gl.getUniformLocation(program, "uHits"),
  };
}

export type TopoFieldProps = { target: HTMLElement | null; active: boolean; motion: boolean };

export default function TopoField({ target, active, motion }: TopoFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const glRef = useRef<Gl | null>(null);
  const hits = useRef(new Float32Array(HITS * 3).map((_, i) => (i % 3 === 2 ? -100 : 0)));
  const next = useRef(0);
  const start = useRef(0);
  const motionRef = useRef(motion);

  const clock = () => (performance.now() - start.current) / 1000;

  const draw = () => {
    const ctx = glRef.current;
    const canvas = canvasRef.current;
    if (!ctx || !canvas) return;
    const { gl } = ctx;
    const dpr = canvas.width / Math.max(1, canvas.clientWidth);
    const now = clock();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(ctx.scale, UNIT_PX * dpr);
    gl.uniform1f(ctx.time, motionRef.current ? now : 0);
    gl.uniform1f(ctx.now, now);
    gl.uniform3fv(ctx.hits, hits.current);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  // Create the context once and keep the canvas sized to the footer.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    start.current = performance.now();
    glRef.current = setup(canvas);
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
      draw();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    return () => {
      observer.disconnect();
      glRef.current?.gl.getExtension("WEBGL_lose_context")?.loseContext();
      glRef.current = null;
    };
    // draw reads refs only; the context is created once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Animate only while the footer is on screen and motion is allowed.
  useEffect(() => {
    motionRef.current = motion;
    if (!active || !motion) {
      draw();
      return;
    }
    let frame = requestAnimationFrame(function loop() {
      draw();
      frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, motion]);

  // Each pointer position on the footer is an ignition point.
  useEffect(() => {
    if (!target || !motion) return;
    let lastX = -1e6;
    let lastY = -1e6;
    let lastAt = -1;
    const ignite = (event: PointerEvent, force: boolean) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      if (y < 0 || y > rect.height) return;
      const now = clock();
      if (!force && Math.hypot(x - lastX, y - lastY) < 70 && now - lastAt < 0.3) return;
      const dpr = canvas.width / Math.max(1, rect.width);
      hits.current.set([x * dpr, (rect.height - y) * dpr, now], next.current * 3);
      next.current = (next.current + 1) % HITS;
      lastX = x;
      lastY = y;
      lastAt = now;
    };
    const onMove = (event: PointerEvent) => event.pointerType === "mouse" && ignite(event, false);
    const onDown = (event: PointerEvent) => ignite(event, true);
    target.addEventListener("pointermove", onMove);
    target.addEventListener("pointerdown", onDown);
    return () => {
      target.removeEventListener("pointermove", onMove);
      target.removeEventListener("pointerdown", onDown);
    };
  }, [target, motion]);

  return <canvas ref={canvasRef} className="topo-canvas" aria-hidden="true" />;
}
