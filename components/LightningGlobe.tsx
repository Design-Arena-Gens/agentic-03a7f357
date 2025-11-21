"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Stars } from "@react-three/drei";
import * as THREE from "three";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";

type LightningEvent = {
  id: string;
  lat: number; // -90..90
  lon: number; // -180..180
  intensity: number; // 1..10
  timestamp: number;
};

type Strike = LightningEvent & {
  createdAt: number;
};

function latLonToVector3(latDeg: number, lonDeg: number, radius: number) {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  const x = radius * Math.cos(lat) * Math.cos(lon);
  const y = radius * Math.sin(lat);
  const z = radius * Math.cos(lat) * Math.sin(lon);
  return new THREE.Vector3(x, y, z);
}

function Shockwave({ origin, color, lifetimeMs, size }: { origin: THREE.Vector3; color: string; lifetimeMs: number; size: number }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const start = useRef<number>(performance.now());
  const ringGeom = useMemo(() => new THREE.RingGeometry(0.002, 0.008, 64), []);
  const mat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthWrite: false
      }),
    [color]
  );

  // Orient ring to face away from center (tangent to sphere)
  const quaternion = useMemo(() => {
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const normal = origin.clone().normalize();
    q.setFromUnitVectors(up, normal);
    return q;
  }, [origin]);

  useFrame(() => {
    const now = performance.now();
    const t = (now - start.current) / lifetimeMs; // 0..1
    if (!meshRef.current) return;
    const eased = Math.min(1, t);
    const scale = THREE.MathUtils.lerp(1, size, eased);
    meshRef.current.scale.setScalar(scale);
    const fade = 1 - eased;
    (meshRef.current.material as THREE.MeshBasicMaterial).opacity = Math.max(0, fade);
  });

  return (
    <mesh ref={meshRef} position={origin} quaternion={quaternion}>
      <primitive object={ringGeom} attach="geometry" />
      <primitive object={mat} attach="material" />
    </mesh>
  );
}

function LightningMarker({ strike, radius }: { strike: Strike; radius: number }) {
  const pos = useMemo(() => latLonToVector3(strike.lat, strike.lon, radius + 0.002), [strike.lat, strike.lon, radius]);
  const color = useMemo(() => (strike.intensity > 6 ? "#ffd166" : "#7dd3fc"), [strike.intensity]);

  // Core flash sprite
  const spriteRef = useRef<THREE.Sprite>(null);
  const spriteMat = useMemo(
    () =>
      new THREE.SpriteMaterial({
        color: new THREE.Color(color),
        opacity: 0.95,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      }),
    [color]
  );
  const start = useRef<number>(performance.now());

  useFrame(() => {
    if (!spriteRef.current) return;
    const t = (performance.now() - start.current) / 600; // 0..~1
    const pulse = Math.max(0, 1 - t);
    spriteRef.current.scale.setScalar(0.02 + 0.06 * pulse);
    (spriteRef.current.material as THREE.SpriteMaterial).opacity = 0.3 + 0.7 * pulse;
  });

  return (
    <>
      <sprite ref={spriteRef} position={pos} material={spriteMat} />
      <Shockwave origin={pos} color={color} lifetimeMs={1200} size={6} />
    </>
  );
}

function Atmosphere({ radius }: { radius: number }) {
  return (
    <mesh>
      <sphereGeometry args={[radius * 1.02, 64, 64]} />
      <meshPhongMaterial color="#0ea5e9" transparent opacity={0.07} />
    </mesh>
  );
}

function Globe({ radius }: { radius: number }) {
  // Simple material with subtle grid to hint geography without textures
  const grid = useMemo(() => {
    const size = 50;
    const divisions = 50;
    const helper = new THREE.GridHelper(size, divisions, 0x1f2937, 0x111827);
    (helper.material as THREE.Material).transparent = true;
    (helper.material as THREE.Material & { opacity: number }).opacity = 0.2;
    return helper;
  }, []);

  return (
    <group>
      <mesh>
        <sphereGeometry args={[radius, 128, 128]} />
        <meshStandardMaterial color="#0b2447" roughness={0.9} metalness={0.0} />
      </mesh>
      {/* Longitudinal/latitudinal rings */}
      <gridHelper args={[2.0 * radius, 24, 0x243b55, 0x122237]} position={[0, -radius, 0]} rotation={[Math.PI / 2, 0, 0]} />
      {/* Decorative background helper (not part of the globe), keep in group for disposal */}
      <primitive object={grid} visible={false} />
    </group>
  );
}

export default function LightningGlobe() {
  const [autoRotate, setAutoRotate] = useState(true);
  const [strikes, setStrikes] = useState<Strike[]>([]);
  const radius = 1;

  useEffect(() => {
    const es = new EventSource("/api/stream");
    es.onmessage = (msg) => {
      try {
        const data = JSON.parse(msg.data) as LightningEvent;
        setStrikes((prev) => {
          const next: Strike[] = [...prev, { ...data, createdAt: Date.now() }];
          // Limit count for performance
          return next.slice(-300);
        });
      } catch {
        // ignore malformed
      }
    };
    es.onerror = () => {
      // Auto-reconnect by closing and letting browser retry
      es.close();
      // Retry handled by EventSource internals
    };
    return () => es.close();
  }, []);

  // Cull old strikes
  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now();
      setStrikes((prev) => prev.filter((s) => now - s.createdAt < 4000));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div style={{ width: "100%", height: "100%", position: "relative" }}>
      <div
        style={{
          position: "absolute",
          top: 8,
          right: 12,
          zIndex: 10,
          display: "flex",
          gap: 8,
          alignItems: "center",
          background: "rgba(2,6,23,0.5)",
          border: "1px solid rgba(148,163,184,0.2)",
          borderRadius: 8,
          padding: "6px 10px",
          backdropFilter: "blur(6px)"
        }}
      >
        <button
          onClick={() => setAutoRotate((v) => !v)}
          style={{
            appearance: "none",
            background: autoRotate ? "#0ea5e9" : "transparent",
            color: autoRotate ? "#0b1220" : "#e6edf3",
            border: "1px solid rgba(148,163,184,0.25)",
            borderRadius: 6,
            fontSize: 12,
            padding: "6px 8px",
            cursor: "pointer"
          }}
        >
          {autoRotate ? "Auto-rotate: On" : "Auto-rotate: Off"}
        </button>
        <span style={{ fontSize: 12, opacity: 0.75 }}>Strikes: {strikes.length}</span>
      </div>

      <Canvas camera={{ position: [0, 0, 2.8], fov: 45 }} dpr={[1, 2]}>
        <ambientLight intensity={0.5} />
        <directionalLight position={[3, 3, 3]} intensity={1.0} />

        <Suspense fallback={null}>
          <group>
            <Globe radius={radius} />
            <Atmosphere radius={radius} />
            {strikes.map((s) => (
              <LightningMarker key={s.id} strike={s} radius={radius} />
            ))}
          </group>
        </Suspense>

        <Stars radius={50} depth={40} count={1000} factor={4} saturation={0} fade speed={0.5} />
        <OrbitControls enablePan={false} enableZoom={true} autoRotate={autoRotate} autoRotateSpeed={0.6} />
      </Canvas>
    </div>
  );
}
