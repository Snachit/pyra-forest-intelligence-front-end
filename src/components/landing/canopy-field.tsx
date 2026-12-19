"use client";

/**
 * The living canopy: ~12,800 points laid out like a forest canopy seen from a
 * low angle. Everything moves in the vertex shader, so the CPU only updates a
 * few uniforms per frame.
 *
 * - Idle: the canopy sways (two sine waves) over static crown bumps.
 * - Cursor: each pointer position on the canopy is a "hit". A ring wave runs
 *   out from it and the points it passes heat up, red to amber, like a fire
 *   front, then cool back to green.
 * - The last 12 hits are kept in a ring buffer, so trails linger and overlap.
 *
 * Pointer events are read from `target` (the whole footer), so the links and name drawn
 * on top of the canvas do not block them.
 */
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

const COLS = 200;
const ROWS = 64;
const HITS = 12;
const X_SPAN = 24;
const Z_NEAR = 3;
const Z_FAR = -10;

const vertexShader = /* glsl */ `
  // uState = (time in seconds, motion on/off, device pixel ratio)
  uniform vec3 uState;
  uniform vec3 uHits[${HITS}];
  attribute float aSeed;
  varying float vHeat;
  varying float vShade;
  varying float vDepth;

  void main() {
    vec3 p = position;
    float uTime = uState.x;
    float t = uTime * uState.y;

    // Static crowns: overlapping bumps give the canopy its texture.
    float crown = sin(p.x * 2.1 + aSeed * 3.0) * cos(p.z * 2.6 + aSeed * 2.0) * 0.11
                + sin(p.x * 0.55 - p.z * 0.4) * 0.16;
    // Wind, slow: a full sway takes about 18 s.
    float sway = sin(p.x * 0.6 + t * 0.35 + aSeed * 6.2831) * 0.05
               + sin(p.z * 1.1 - t * 0.25) * 0.06;

    float heat = 0.0;
    float wave = 0.0;
    for (int i = 0; i < ${HITS}; i++) {
      vec3 hit = uHits[i];
      float age = uTime - hit.z;
      if (age < 0.0 || age > 7.0) continue;
      float d = distance(p.xz, hit.xy);
      float front = age * 1.4;
      float ring = exp(-pow((d - front) * 2.4, 2.0));
      float fade = exp(-age * 0.7);
      wave += ring * fade * 0.42;
      heat += exp(-d * d * 1.4) * exp(-age * 0.75) * 1.1 + ring * fade * 0.55;
    }

    p.y += crown + sway + wave;
    vHeat = clamp(heat, 0.0, 1.2);
    vShade = clamp(0.5 + (crown + sway) * 2.6, 0.0, 1.0);

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vDepth = clamp((-mv.z - 2.0) / 12.0, 0.0, 1.0);
    float size = (1.5 + aSeed * 1.7 + vHeat * 2.6) * uState.z;
    gl_PointSize = size * (10.5 / -mv.z);
  }
`;

const fragmentShader = /* glsl */ `
  varying float vHeat;
  varying float vShade;
  varying float vDepth;

  void main() {
    float r = length(gl_PointCoord - 0.5);
    if (r > 0.5) discard;
    float soft = smoothstep(0.5, 0.05, r);

    vec3 deep  = vec3(0.04, 0.20, 0.11);
    vec3 leaf  = vec3(0.18, 0.75, 0.44);
    vec3 fire  = vec3(1.00, 0.29, 0.17);
    vec3 spark = vec3(1.00, 0.76, 0.36);

    vec3 green = mix(deep, leaf, 0.3 + vShade * 0.7);
    vec3 hot = mix(fire, spark, smoothstep(0.6, 1.1, vHeat));
    vec3 color = mix(green, hot, smoothstep(0.04, 0.55, vHeat));

    float alpha = soft * mix(1.0, 0.4, vDepth) * (0.62 + 0.5 * vShade + vHeat);
    gl_FragColor = vec4(color, clamp(alpha, 0.0, 1.0));
  }
`;

function buildGeometry() {
  const positions = new Float32Array(COLS * ROWS * 3);
  const seeds = new Float32Array(COLS * ROWS);
  let random = 7;
  const rand = () => {
    random = (random * 16807) % 2147483647;
    return random / 2147483647;
  };
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const i = row * COLS + col;
      const x = (col / (COLS - 1) - 0.5) * X_SPAN + (rand() - 0.5) * 0.08;
      const z = Z_NEAR + (row / (ROWS - 1)) * (Z_FAR - Z_NEAR) + (rand() - 0.5) * 0.1;
      positions.set([x, 0, z], i * 3);
      seeds[i] = rand();
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
  return geometry;
}

function Field({ target, motion }: { target: HTMLElement | null; motion: boolean }) {
  const geometry = useMemo(() => buildGeometry(), []);
  const uniforms = useMemo(
    () => ({
      uState: { value: new THREE.Vector3(0, 1, 1) },
      uHits: { value: Array.from({ length: HITS }, () => new THREE.Vector3(0, 0, -100)) },
    }),
    [],
  );
  const material = useRef<THREE.ShaderMaterial>(null);
  const { camera, gl, clock } = useThree();
  const next = useRef(0);
  const last = useRef(new THREE.Vector2(1e6, 1e6));
  const lastAt = useRef(-1);

  useEffect(() => () => geometry.dispose(), [geometry]);

  // Read pointer moves on the whole footer and project them onto the canopy plane.
  useEffect(() => {
    if (!target || !motion) return;
    const raycaster = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const ndc = new THREE.Vector2();
    const point = new THREE.Vector3();

    const ignite = (event: PointerEvent, force: boolean) => {
      const rect = gl.domElement.getBoundingClientRect();
      if (event.clientY < rect.top || event.clientY > rect.bottom) return;
      ndc.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      if (!raycaster.ray.intersectPlane(plane, point)) return;
      const now = clock.elapsedTime;
      const moved = last.current.distanceTo(new THREE.Vector2(point.x, point.z));
      if (!force && moved < 0.55 && now - lastAt.current < 0.25) return;
      const hits = material.current?.uniforms.uHits.value as THREE.Vector3[] | undefined;
      if (!hits) return;
      hits[next.current].set(point.x, point.z, now);
      next.current = (next.current + 1) % HITS;
      last.current.set(point.x, point.z);
      lastAt.current = now;
    };
    const onMove = (event: PointerEvent) => event.pointerType === "mouse" && ignite(event, false);
    const onDown = (event: PointerEvent) => ignite(event, true);
    target.addEventListener("pointermove", onMove);
    target.addEventListener("pointerdown", onDown);
    return () => {
      target.removeEventListener("pointermove", onMove);
      target.removeEventListener("pointerdown", onDown);
    };
  }, [target, motion, camera, gl, clock]);

  useFrame((state) => {
    const uState = material.current?.uniforms.uState.value as THREE.Vector3 | undefined;
    uState?.set(state.clock.elapsedTime, motion ? 1 : 0, state.viewport.dpr);
  });

  return (
    <points geometry={geometry}>
      <shaderMaterial ref={material} vertexShader={vertexShader} fragmentShader={fragmentShader} uniforms={uniforms} transparent depthWrite={false} />
    </points>
  );
}

export type CanopyFieldProps = { target: HTMLElement | null; active: boolean; motion: boolean };

export default function CanopyField({ target, active, motion }: CanopyFieldProps) {
  return (
    <Canvas
      className="canopy-canvas"
      dpr={[1, 1.75]}
      frameloop={active ? (motion ? "always" : "demand") : "never"}
      // High and tilted down, so the field fills the whole footer from near edge to far edge.
      camera={{ position: [0, 3.4, 4.6], fov: 42, near: 0.1, far: 40 }}
      onCreated={({ camera }) => camera.lookAt(0, 0, -0.4)}
      gl={{ antialias: false, alpha: true, powerPreference: "low-power" }}
      aria-hidden="true"
    >
      <Field target={target} motion={motion} />
    </Canvas>
  );
}
