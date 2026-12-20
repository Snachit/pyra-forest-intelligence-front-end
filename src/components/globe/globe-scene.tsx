"use client";

/**
 * The PYRA globe (react-three-fiber).
 *
 * - Land: ~4,200 precomputed dots (src/data/land-points.json), no textures, works offline.
 * - Regions: the 42 dataset regions, size = number of events, colour = median burned area (heat scale).
 * - One orchestrated moment: on load, regions ignite one after another, largest first.
 * - Optional `intensity` (0–1 per region): markers rest as small forest-green dots
 *   and heat up to fire as it rises, easing so a change rolls across the globe.
 * - Interaction: drag to rotate, hover for a label, click to select. Selecting turns the globe to the region.
 * - Optional `onPick`: clicking anywhere on the planet reports that point's latitude and longitude,
 *   and `pin` marks a point that is not one of the regions.
 */
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import landPoints from "@/data/land-points.json";
import { heatRgb, heatT } from "@/lib/heat";
import { formatHa } from "@/lib/format";
import { maxRegionMedian, minRegionMedian, stats, type Region } from "@/lib/stats";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";

const RADIUS = 1;

export function latLonToVector(lat: number, lon: number, radius = RADIUS): THREE.Vector3 {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((lon + 180) * Math.PI) / 180;
  return new THREE.Vector3(-radius * Math.sin(phi) * Math.cos(theta), radius * Math.cos(phi), radius * Math.sin(phi) * Math.sin(theta));
}

/** The inverse of latLonToVector: a point on (or off) the sphere → latitude and longitude in degrees. */
export function vectorToLatLon(v: THREE.Vector3): { lat: number; lon: number } {
  const r = v.length() || 1;
  const lat = 90 - (Math.acos(THREE.MathUtils.clamp(v.y / r, -1, 1)) * 180) / Math.PI;
  let lon = (Math.atan2(v.z, -v.x) * 180) / Math.PI - 180;
  if (lon < -180) lon += 360;
  if (lon >= 180) lon -= 360;
  return { lat, lon };
}

export type GlobeProps = {
  regions: Region[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  /** Camera distance; larger = smaller globe. */
  distance?: number;
  autoRotate?: boolean;
  /** Where the camera starts, as [lat, lon]. */
  initialView?: [number, number];
  /** Activity per region id, 0–1. When set, it drives each marker's size and colour. */
  intensity?: Record<string, number>;
  /** Second line of the hover label; defaults to the country and median burned area. */
  labelDetail?: (region: Region) => string;
  /** Click anywhere on the planet (not a marker) to report that point. Drags are ignored. */
  onPick?: (lat: number, lon: number) => void;
  /** A picked point that is not a region, as [lat, lon]; drawn as a fire pin and turned to. */
  pin?: [number, number] | null;
  className?: string;
};


/* ---------- static layers ---------- */

function Land() {
  const geometry = useMemo(() => {
    const coords = landPoints as number[];
    const positions = new Float32Array((coords.length / 2) * 3);
    for (let i = 0; i < coords.length; i += 2) {
      const v = latLonToVector(coords[i], coords[i + 1], RADIUS * 1.001);
      positions.set([v.x, v.y, v.z], (i / 2) * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return g;
  }, []);
  return (
    <points geometry={geometry}>
      <pointsMaterial color="#2f9a63" size={0.0085} sizeAttenuation transparent opacity={0.78} depthWrite={false} />
    </points>
  );
}

function Graticule() {
  const geometry = useMemo(() => {
    const segments: number[] = [];
    const push = (a: THREE.Vector3, b: THREE.Vector3) => segments.push(a.x, a.y, a.z, b.x, b.y, b.z);
    for (let lat = -60; lat <= 60; lat += 30) {
      for (let lon = -180; lon < 180; lon += 4) push(latLonToVector(lat, lon), latLonToVector(lat, lon + 4));
    }
    for (let lon = -180; lon < 180; lon += 30) {
      for (let lat = -88; lat < 88; lat += 4) push(latLonToVector(lat, lon), latLonToVector(lat + 4, lon));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(segments, 3));
    return g;
  }, []);
  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial color="#163024" transparent opacity={0.6} depthWrite={false} />
    </lineSegments>
  );
}

/** Dark body that hides the far side, plus a thin forest-green atmospheric rim. */
function Body({ onBlock, onPick }: { onBlock: (e: ThreeEvent<PointerEvent>) => void; onPick?: (lat: number, lon: number) => void }) {
  const rim = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        uniforms: { color: { value: new THREE.Color("#2fbf71") } },
        vertexShader: `varying vec3 vNormal; void main(){ vNormal = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform vec3 color; varying vec3 vNormal; void main(){ float i = pow(0.62 - dot(vNormal, vec3(0.0,0.0,1.0)), 4.0); gl_FragColor = vec4(color, 1.0) * i * 0.8; }`,
      }),
    [],
  );
  return (
    <>
      <mesh
        onPointerOver={(e) => {
          onBlock(e);
          if (onPick) document.body.style.cursor = "crosshair";
        }}
        onPointerMove={onBlock}
        onPointerOut={() => {
          if (onPick) document.body.style.cursor = "default";
        }}
        onClick={(e) => {
          // A drag to turn the globe also ends in a click; only a still click picks a point.
          if (!onPick || e.delta > 4) return;
          e.stopPropagation();
          const { lat, lon } = vectorToLatLon(e.point);
          onPick(lat, lon);
        }}
      >
        <sphereGeometry args={[RADIUS * 0.995, 64, 64]} />
        <meshBasicMaterial color="#040a06" />
      </mesh>
      <mesh material={rim} scale={1.16}>
        <sphereGeometry args={[RADIUS, 64, 64]} />
      </mesh>
    </>
  );
}

/** A picked point that is not one of the regions: a fire dot with a soft halo. */
function Pin({ lat, lon }: { lat: number; lon: number }) {
  const position = useMemo(() => latLonToVector(lat, lon, RADIUS * 1.006), [lat, lon]);
  return (
    <group position={position}>
      <mesh>
        <sphereGeometry args={[0.016, 16, 16]} />
        <meshBasicMaterial color="#ff4a2b" />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.045, 24, 24]} />
        <meshBasicMaterial color="#ff4a2b" transparent opacity={0.22} depthWrite={false} />
      </mesh>
    </group>
  );
}

/* ---------- region markers ---------- */

type MarkerProps = {
  region: Region;
  order: number;
  selected: boolean;
  hovered: boolean;
  reducedMotion: boolean;
  intensity?: number;
  onHover: (id: string | null) => void;
  onSelect?: (id: string) => void;
};

const REST = new THREE.Color("#1d6b45");
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Marker colour for an activity level: forest green at rest, fire when in season. */
function activityColor(level: number): THREE.Color {
  const [r, g, b] = heatRgb(Math.min(1, 0.15 + level * 0.85));
  return REST.clone().lerp(new THREE.Color(`rgb(${r},${g},${b})`), smooth(0.12, 0.55, level));
}

const maxEvents = Math.max(...stats.regions.map((r) => r.events));

function Marker({ region, order, selected, hovered, reducedMotion, intensity, onHover, onSelect }: MarkerProps) {
  const group = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Mesh>(null);
  const born = useRef<number | null>(null);
  const dot = useRef<THREE.MeshBasicMaterial>(null);
  const ring = useRef<THREE.MeshBasicMaterial>(null);
  const level = useRef(intensity ?? 0);
  const activity = intensity === undefined ? null : intensity;
  const target = useMemo(() => (activity === null ? null : activityColor(activity)), [activity]);
  const position = useMemo(() => latLonToVector(region.latitude, region.longitude, RADIUS * 1.004), [region]);
  const color = useMemo(() => {
    const [r, g, b] = heatRgb(heatT(region.burnArea.median, minRegionMedian, maxRegionMedian));
    return new THREE.Color(`rgb(${r},${g},${b})`);
  }, [region]);
  const size = 0.0075 + 0.0105 * Math.sqrt(region.events / maxEvents);
  // orient the marker so its local +Z points away from the globe
  const quaternion = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), position.clone().normalize()), [position]);

  useFrame(({ clock }) => {
    if (!group.current) return;
    if (born.current === null) born.current = clock.elapsedTime;
    const delay = reducedMotion ? 0 : 0.35 + order * 0.045;
    const t = reducedMotion ? 1 : Math.min(1, Math.max(0, (clock.elapsedTime - born.current - delay) / 0.5));
    const ease = 1 - Math.pow(1 - t, 3);
    const emphasis = selected ? 1.35 : hovered ? 1.25 : 1;
    let grow = 1;
    if (activity !== null && target) {
      // Ease toward this month's activity; snap when motion is reduced.
      const k = reducedMotion ? 1 : 0.06;
      level.current += (activity - level.current) * k;
      dot.current?.color.lerp(target, k);
      ring.current?.color.lerp(target, k);
      grow = 0.55 + level.current * 0.75;
    }
    group.current.scale.setScalar(Math.max(0.0001, ease * emphasis * grow));
    if (halo.current) {
      const pulse = selected && !reducedMotion ? 1 + ((clock.elapsedTime * 0.8) % 1) * 1.1 : 1.2;
      halo.current.scale.setScalar(pulse);
      const material = halo.current.material as THREE.MeshBasicMaterial;
      const rest = activity === null ? 0.14 : 0.03 + level.current * 0.24;
      material.opacity = selected ? (reducedMotion ? 0.5 : 0.65 * (1 - ((clock.elapsedTime * 0.8) % 1))) : hovered ? 0.35 : rest;
    }
  });

  return (
    <group ref={group} position={position} quaternion={quaternion}>
      <mesh
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(region.id);
          document.body.style.cursor = onSelect ? "pointer" : "default";
        }}
        onPointerOut={() => {
          onHover(null);
          document.body.style.cursor = "";
        }}
        onClick={(e) => {
          e.stopPropagation();
          onSelect?.(region.id);
        }}
      >
        <circleGeometry args={[size, 24]} />
        <meshBasicMaterial ref={dot} color={target ?? color} toneMapped={false} />
      </mesh>
      <mesh ref={halo} position={[0, 0, -0.001]}>
        <ringGeometry args={[size * 1.25, size * 1.55, 32]} />
        <meshBasicMaterial ref={ring} color={target ?? color} transparent opacity={0.14} toneMapped={false} depthWrite={false} />
      </mesh>
      {selected && (
        <mesh position={[0, 0, 0.06]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.0015, 0.0015, 0.12, 6]} />
          <meshBasicMaterial color={color} transparent opacity={0.8} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

/* ---------- label ----------
 * A plain DOM label that follows a region. Each frame the region's 3D position is
 * projected to screen space and written straight to the element's style (no React
 * re-render). It fades out when the region turns to the far side of the globe.
 */

function LabelTracker({ region, onProject }: { region: Region | null; onProject: (x: number, y: number, visible: boolean) => void }) {
  const point = useMemo(() => (region ? latLonToVector(region.latitude, region.longitude, RADIUS * 1.01) : null), [region]);
  const projected = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, size }) => {
    if (!point) return;
    projected.copy(point).project(camera);
    const facing = point.clone().normalize().dot(camera.position.clone().normalize());
    onProject(((projected.x + 1) / 2) * size.width, ((1 - projected.y) / 2) * size.height, facing > 0.2);
  });
  return null;
}

/* ---------- camera ---------- */

function CameraRig({ focus, distance, controls }: { focus: THREE.Vector3 | null; distance: number; controls: React.RefObject<OrbitControlsImpl | null> }) {
  const { camera } = useThree();
  const target = useRef<THREE.Vector3 | null>(null);
  useEffect(() => {
    target.current = focus ? focus.clone().normalize().multiplyScalar(distance) : null;
  }, [focus, distance]);
  useFrame(() => {
    if (!target.current) return;
    camera.position.lerp(target.current, 0.07);
    camera.position.setLength(distance);
    controls.current?.update();
    if (camera.position.distanceTo(target.current) < 0.01) target.current = null;
  });
  return null;
}

/* ---------- scene ---------- */

export default function GlobeScene({
  regions,
  selectedId = null,
  onSelect,
  distance = 4.2,
  autoRotate = true,
  initialView = [20, 10],
  intensity,
  labelDetail,
  onPick,
  pin = null,
  className,
}: GlobeProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [interacting, setInteracting] = useState(false);
  const controls = useRef<OrbitControlsImpl | null>(null);
  const label = useRef<HTMLDivElement | null>(null);
  const placeLabel = useCallback((x: number, y: number, visible: boolean) => {
    const el = label.current;
    if (!el) return;
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    el.style.opacity = visible ? "1" : "0";
  }, []);

  // regions ignite largest-first
  const order = useMemo(() => {
    const ranked = [...regions].sort((a, b) => b.burnArea.median - a.burnArea.median);
    return new Map(ranked.map((r, i) => [r.id, i]));
  }, [regions]);

  const selected = regions.find((r) => r.id === selectedId) ?? null;
  const pinLat = pin?.[0];
  const pinLon = pin?.[1];
  // The camera turns to a picked point first, otherwise to the selected region.
  const focus = useMemo(() => {
    if (pinLat !== undefined && pinLon !== undefined) return latLonToVector(pinLat, pinLon);
    return selected ? latLonToVector(selected.latitude, selected.longitude) : null;
  }, [pinLat, pinLon, selected]);
  const labelled = regions.find((r) => r.id === hoveredId) ?? selected;
  const start = useMemo(() => latLonToVector(initialView[0], initialView[1]).multiplyScalar(distance), [initialView, distance]);

  return (
    <div className={className} style={{ touchAction: "pan-y" }}>
      {/* Inner box anchors the DOM label without overriding the outer element's own positioning. */}
      <div style={{ position: "relative", width: "100%", height: "100%" }}>
        <Canvas
          dpr={[1, 2]}
          camera={{ position: [start.x, start.y, start.z], fov: 35, near: 0.1, far: 50 }}
          gl={{ antialias: true, alpha: true }}
          onPointerMissed={() => setHoveredId(null)}
          aria-label="Globe of the 42 regions in the dataset"
        >
          <Body onBlock={(e) => e.stopPropagation()} onPick={onPick} />
          <Graticule />
          <Land />
          {regions.map((region) => (
            <Marker
              key={region.id}
              region={region}
              order={order.get(region.id) ?? 0}
              selected={region.id === selectedId}
              hovered={region.id === hoveredId}
              reducedMotion={reducedMotion}
              intensity={intensity?.[region.id]}
              onHover={setHoveredId}
              onSelect={onSelect}
            />
          ))}
          {pinLat !== undefined && pinLon !== undefined && <Pin lat={pinLat} lon={pinLon} />}
          <LabelTracker region={labelled} onProject={placeLabel} />
          <CameraRig focus={focus} distance={distance} controls={controls} />
          <OrbitControls
            ref={controls}
            enablePan={false}
            enableZoom={false}
            rotateSpeed={0.5}
            autoRotate={autoRotate && !reducedMotion && !interacting && !selectedId && !hoveredId && !pin}
            autoRotateSpeed={0.35}
            onStart={() => setInteracting(true)}
            onEnd={() => setInteracting(false)}
          />
        </Canvas>
        {labelled && (
          <div ref={label} className="globe-label" aria-hidden="true">
            <strong>{labelled.name}</strong>
            <span>{labelDetail ? labelDetail(labelled) : `${labelled.country}, median ${formatHa(labelled.burnArea.median)}`}</span>
          </div>
        )}
      </div>
    </div>
  );
}
