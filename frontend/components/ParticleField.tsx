"use client";
import { useRef, useMemo } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

function RippleField({ count = 2000 }: { count?: number }) {
    const points = useRef<THREE.Points>(null!);
    const { pointer } = useThree();

    const [positions, colors] = useMemo(() => {
        const pos = new Float32Array(count * 3);
        const col = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            pos[i * 3] = (Math.random() - 0.5) * 24;
            pos[i * 3 + 1] = (Math.random() - 0.5) * 14;
            pos[i * 3 + 2] = (Math.random() - 0.5) * 6;
            // Gradient: cyan → purple → pink
            const t = Math.random();
            col[i * 3] = t < 0.33 ? 0 : t < 0.66 ? 0.5 : 1;
            col[i * 3 + 1] = t < 0.33 ? 0.94 : t < 0.66 ? 0.2 : 0.18;
            col[i * 3 + 2] = t < 0.33 ? 1 : t < 0.66 ? 1 : 0.48;
        }
        return [pos, col];
    }, [count]);

    // Store initial positions for ripple
    const initPos = useMemo(() => new Float32Array(positions), [positions]);

    useFrame((state) => {
        const t = state.clock.elapsedTime;
        const arr = points.current.geometry.attributes.position.array as Float32Array;

        for (let i = 0; i < count; i++) {
            const i3 = i * 3;
            const ix = initPos[i3];
            const iy = initPos[i3 + 1];

            // Geometric ripple wave
            const dist = Math.sqrt(ix * ix + iy * iy);
            const wave = Math.sin(dist * 0.6 - t * 1.2) * 0.3;
            arr[i3 + 2] = initPos[i3 + 2] + wave;

            // Y wave
            arr[i3 + 1] = iy + Math.sin(t * 0.4 + i * 0.005) * 0.08;

            // Mouse repulsion
            const dx = arr[i3] - pointer.x * 6;
            const dy = arr[i3 + 1] - pointer.y * 4;
            const md = Math.sqrt(dx * dx + dy * dy);
            if (md < 2.5) {
                const force = (2.5 - md) * 0.004;
                arr[i3] += (dx / md) * force;
                arr[i3 + 1] += (dy / md) * force;
            }
        }
        points.current.geometry.attributes.position.needsUpdate = true;
        points.current.rotation.y = t * 0.015;
    });

    return (
        <points ref={points}>
            <bufferGeometry>
                <bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} />
                <bufferAttribute attach="attributes-color" count={count} array={colors} itemSize={3} />
            </bufferGeometry>
            <pointsMaterial size={0.035} vertexColors transparent opacity={0.75} sizeAttenuation depthWrite={false} blending={THREE.AdditiveBlending} />
        </points>
    );
}

export default function ParticleField() {
    return (
        <div className="absolute inset-0 pointer-events-none z-0">
            <Canvas camera={{ position: [0, 0, 7], fov: 50 }} dpr={[1, 1.5]} gl={{ alpha: true, antialias: false }} style={{ pointerEvents: "none" }}>
                <RippleField />
            </Canvas>
        </div>
    );
}
