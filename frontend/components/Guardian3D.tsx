"use client";
import { useRef, useMemo } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useTheme } from "@/lib/ThemeProvider";

/* ─── State-Reactive Robot ───────────────────────────────── */
function Robot({ robotState }: { robotState: "idle" | "scanning" | "alert" }) {
    const group = useRef<THREE.Group>(null!);
    const eyeL = useRef<THREE.Mesh>(null!);
    const eyeR = useRef<THREE.Mesh>(null!);
    const ring = useRef<THREE.Mesh>(null!);
    const tip = useRef<THREE.Mesh>(null!);
    const shield = useRef<THREE.Mesh>(null!);
    const { pointer } = useThree();

    const colors = useMemo(() => ({
        idle:     { body: 0x7c3aed, head: 0xa78bfa, eye: 0x00f0ff, limb: 0x4c1d95, ring: 0x00f0ff, tip: 0x00f0ff },
        scanning: { body: 0x0e7490, head: 0x22d3ee, eye: 0x00ff88, limb: 0x065f6e, ring: 0x22ff66, tip: 0x22ff66 },
        alert:    { body: 0xb91c1c, head: 0xf87171, eye: 0xffd700, limb: 0x7f1d1d, ring: 0xff3b5c, tip: 0xff3b5c },
    }), []);

    const bodyMat = useMemo(() => new THREE.MeshStandardMaterial({ flatShading: true }), []);
    const headMat = useMemo(() => new THREE.MeshStandardMaterial({ flatShading: true }), []);
    const limbMat = useMemo(() => new THREE.MeshStandardMaterial({ flatShading: true }), []);
    const eyeMat = useMemo(() => new THREE.MeshBasicMaterial(), []);
    const ringMat = useMemo(() => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6 }), []);
    const tipMat = useMemo(() => new THREE.MeshStandardMaterial({ flatShading: true }), []);
    const shieldMat = useMemo(() => new THREE.MeshBasicMaterial({ color: 0xff3b5c, transparent: true, opacity: 0.2, side: THREE.DoubleSide }), []);

    useFrame((state) => {
        const t = state.clock.elapsedTime;
        const g = group.current;
        const c = colors[robotState];

        // Smooth color transitions
        bodyMat.color.lerp(new THREE.Color(c.body), 0.05);
        headMat.color.lerp(new THREE.Color(c.head), 0.05);
        limbMat.color.lerp(new THREE.Color(c.limb), 0.05);
        eyeMat.color.lerp(new THREE.Color(c.eye), 0.08);
        ringMat.color.lerp(new THREE.Color(c.ring), 0.05);
        tipMat.color.lerp(new THREE.Color(c.tip), 0.05);

        // State-driven animation
        if (robotState === "idle") {
            g.position.y = Math.sin(t * 1.2) * 0.15;
            g.rotation.y = Math.sin(t * 0.5) * 0.08;
            g.scale.setScalar(1 + Math.sin(t * 1.8) * 0.015);
            ring.current.rotation.z += 0.008;
            ring.current.visible = true;
            shield.current.visible = false;
            ringMat.opacity = 0.4;
        } else if (robotState === "scanning") {
            g.position.y = Math.sin(t * 2.5) * 0.08;
            g.rotation.y += 0.02;
            g.scale.setScalar(1 + Math.sin(t * 4) * 0.03);
            ring.current.rotation.z += 0.05;
            ring.current.visible = true;
            shield.current.visible = false;
            ringMat.opacity = 0.8;
        } else {
            // Alert
            g.position.x = Math.sin(t * 15) * 0.03;
            g.position.y = Math.sin(t * 12) * 0.03;
            g.rotation.y = Math.sin(t * 6) * 0.15;
            g.scale.setScalar(1 + Math.sin(t * 8) * 0.04);
            ring.current.visible = false;
            shield.current.visible = true;
            shield.current.rotation.z += 0.02;
            shieldMat.opacity = 0.15 + Math.sin(t * 4) * 0.1;
        }

        // Eye tracking
        const eyeX = pointer.x * 0.06;
        const eyeY = pointer.y * 0.04;
        eyeL.current.position.x = -0.28 + eyeX;
        eyeL.current.position.y = 1.28 + eyeY;
        eyeR.current.position.x = 0.28 + eyeX;
        eyeR.current.position.y = 1.28 + eyeY;

        // Antenna pulse
        tip.current.scale.setScalar(1 + Math.sin(t * 3) * 0.18);
    });

    return (
        <group ref={group} position={[0, -0.3, 0]}>
            <mesh material={bodyMat}><boxGeometry args={[1.2, 1.4, 0.8]} /></mesh>
            <mesh material={headMat} position={[0, 1.15, 0.04]}><boxGeometry args={[1.05, 0.8, 0.72]} /></mesh>
            <mesh ref={eyeL} material={eyeMat} position={[-0.28, 1.28, 0.4]}><boxGeometry args={[0.18, 0.18, 0.06]} /></mesh>
            <mesh ref={eyeR} material={eyeMat} position={[0.28, 1.28, 0.4]}><boxGeometry args={[0.18, 0.18, 0.06]} /></mesh>
            <mesh material={limbMat} position={[-0.85, 0.05, 0]}><boxGeometry args={[0.3, 1.0, 0.3]} /></mesh>
            <mesh material={limbMat} position={[0.85, 0.05, 0]}><boxGeometry args={[0.3, 1.0, 0.3]} /></mesh>
            <mesh material={limbMat} position={[-0.3, -1.05, 0]}><boxGeometry args={[0.35, 0.7, 0.35]} /></mesh>
            <mesh material={limbMat} position={[0.3, -1.05, 0]}><boxGeometry args={[0.35, 0.7, 0.35]} /></mesh>
            <mesh material={limbMat} position={[0, 1.7, 0]}><cylinderGeometry args={[0.03, 0.03, 0.35, 6]} /></mesh>
            <mesh ref={tip} material={tipMat} position={[0, 1.95, 0]}><octahedronGeometry args={[0.12, 0]} /></mesh>
            <mesh ref={ring} material={ringMat} position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.1, 0.04, 6, 32]} /></mesh>
            <mesh ref={shield} material={shieldMat} position={[0, 0, -0.2]}><circleGeometry args={[1.5, 6]} /></mesh>
        </group>
    );
}

function Lights() {
    return (
        <>
            <ambientLight intensity={0.5} color="#b8b0ff" />
            <directionalLight position={[3, 4, 3]} intensity={0.8} />
            <directionalLight position={[-2, 1, 2]} intensity={0.3} color="#00f0ff" />
            <pointLight position={[0, 2, 3]} intensity={0.4} color="#ff2d7b" distance={8} />
        </>
    );
}

export default function Guardian3D() {
    const { robotState } = useTheme();

    return (
        <div className="fixed right-2 bottom-20 w-44 h-60 z-40 pointer-events-none hidden lg:block">
            <div className="absolute inset-0 rounded-2xl blur-2xl" style={{ background: "color-mix(in srgb, var(--accent) 5%, transparent)" }} />
            <Canvas
                camera={{ position: [0, 0, 4.5], fov: 35 }}
                dpr={[1, 2]}
                gl={{ alpha: true, antialias: true }}
                style={{ pointerEvents: "none" }}
            >
                <Lights />
                <Robot robotState={robotState} />
            </Canvas>
        </div>
    );
}
