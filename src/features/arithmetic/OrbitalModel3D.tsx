import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { getIntegerPoints } from "../../math/divisor";
import { getCanonicalDivisorPairs } from "../../math/arithmeticGeometry";

interface OrbitalModel3DProps {
  n: number;
  selectedPairIndex: number;
  en?: boolean;
}

/**
 * Geometric 3D Orbital Representation of Divisor Circles (Three.js).
 * Note: This is an original mathematical/geometric visualization of the divisor circles
 * x² + y² = R tilted in ℝ³, NOT a physical model of atoms or quantum orbitals.
 */
export const OrbitalModel3D: React.FC<OrbitalModel3DProps> = ({
  n,
  selectedPairIndex,
  en = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const [showLattice, setShowLattice] = useState(true);
  const [showAxes, setShowAxes] = useState(false);

  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  const pairs = useMemo(() => getCanonicalDivisorPairs(n), [n]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || unavailable) return;

    // This optional side panel must not take down the SVG views without WebGL.
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch {
      setUnavailable(true);
      return;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060919);

    scene.add(new THREE.AmbientLight(0xffffff, 0.85));
    const ptLight = new THREE.PointLight(0xffffff, 1.8, 500);
    ptLight.position.set(20, 20, 20);
    scene.add(ptLight);

    const maxRadius = Math.max(...pairs.map((p) => p.r), 1);
    const width = container.clientWidth || 340;
    const height = container.clientHeight || 220;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 2000);
    camera.position.set(maxRadius * 2.1, maxRadius * 1.4, maxRadius * 2.2);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;

    const group = new THREE.Group();
    scene.add(group);

    if (showAxes) {
      group.add(new THREE.AxesHelper(maxRadius * 1.25));
    }

    const sphereRadius = Math.max(maxRadius * 0.018, 0.08);
    const sphereGeo = new THREE.SphereGeometry(sphereRadius, 12, 12);

    pairs.forEach((pair) => {
      const isSelected = pair.index === selectedPairIndex;
      const colorHex = pair.isPythagorean
        ? isSelected
          ? 0xfef08a
          : 0xfbbf24
        : isSelected
        ? 0xe2e8f0
        : new THREE.Color(pair.color).getHex();

      const segs = 192;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < segs; i++) {
        const th = (i / segs) * Math.PI * 2;
        pts.push(new THREE.Vector3(pair.r * Math.cos(th), pair.r * Math.sin(th), 0));
      }

      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: pair.isPythagorean ? 1 : isSelected ? 1 : 0.72,
      });
      const ring = new THREE.LineLoop(geo, mat);

      const tilt = pair.index * 1.15;
      ring.rotation.x = Math.PI * 0.28 * Math.sin(tilt + 0.4);
      ring.rotation.y = Math.PI * 0.35 * Math.cos(tilt + 0.2);
      ring.rotation.z = Math.PI * 0.18 * Math.sin(tilt * 1.5);
      group.add(ring);

      // Subtle concentric golden halo ring for Pythagorean triple circles
      if (pair.isPythagorean) {
        const haloPts = pts.map((v) => v.clone().multiplyScalar(1.018));
        const haloRing = new THREE.LineLoop(
          new THREE.BufferGeometry().setFromPoints(haloPts),
          new THREE.LineBasicMaterial({
            color: 0xfde047,
            transparent: true,
            opacity: 0.45,
          })
        );
        haloRing.rotation.copy(ring.rotation);
        group.add(haloRing);
      }

      if (showLattice) {
        const intPts = getIntegerPoints(pair.R);
        const sMat = new THREE.MeshStandardMaterial({
          color: pair.isPythagorean ? 0xfef9c3 : 0xffffff,
          emissive: colorHex,
          emissiveIntensity: pair.isPythagorean ? 1.1 : 0.7,
        });
        for (const [x, y] of intPts) {
          const v = new THREE.Vector3(x, y, 0).applyEuler(ring.rotation);
          const m = new THREE.Mesh(sphereGeo, sMat);
          if (pair.isPythagorean) m.scale.setScalar(1.3);
          m.position.copy(v);
          group.add(m);
        }
      }
    });

    // Central origin sphere
    const originRadius = Math.max(maxRadius * 0.065, 0.14);
    const originMesh = new THREE.Mesh(
      new THREE.SphereGeometry(originRadius, 24, 24),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x22d3ee,
        emissiveIntensity: 0.9,
      })
    );
    group.add(originMesh);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (autoRotateRef.current) {
        group.rotation.y += 0.003;
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    ro.observe(container);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [pairs, selectedPairIndex, showLattice, showAxes, unavailable]);

  if (unavailable) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 p-4 text-sm text-slate-300">
        <p role="status">
          {en
            ? "WebGL is unavailable for the orbital view. The other panels remain usable."
            : "WebGL indisponível para a vista orbital. Os outros painéis continuam disponíveis."}
        </p>
        <button type="button" className="rounded border border-slate-600 px-3 py-2 text-cyan-300"
          onClick={() => setUnavailable(false)}>
          {en ? "Retry 3D" : "Tentar 3D novamente"}
        </button>
      </div>
    );
  }

  return (
    <div className="bg-[#0e121b] border border-slate-800/90 rounded-xl overflow-hidden flex flex-col">
      <div className="px-4 py-2.5 flex items-center justify-between gap-2 border-b border-slate-800/60">
        <span
          className="text-sm font-medium text-slate-200"
          title="Visualização geométrica 3D dos círculos de divisores (não representa modelo físico atômico)"
        >
          Representação orbital 3D
        </span>
        <div className="flex items-center gap-1 text-[10px] font-mono">
          <button
            type="button"
            onClick={() => setShowLattice((v) => !v)}
            className={`px-1.5 py-0.5 rounded border cursor-pointer ${
              showLattice
                ? "bg-cyan-500/15 text-cyan-300 border-cyan-500/35"
                : "bg-slate-900 text-slate-500 border-slate-800"
            }`}
          >
            ℤ²
          </button>
          <button
            type="button"
            onClick={() => setShowAxes((v) => !v)}
            className={`px-1.5 py-0.5 rounded border cursor-pointer ${
              showAxes
                ? "bg-cyan-500/15 text-cyan-300 border-cyan-500/35"
                : "bg-slate-900 text-slate-500 border-slate-800"
            }`}
          >
            Eixos
          </button>
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className={`px-1.5 py-0.5 rounded border cursor-pointer ${
              autoRotate
                ? "bg-cyan-500/15 text-cyan-300 border-cyan-500/35"
                : "bg-slate-900 text-slate-500 border-slate-800"
            }`}
          >
            {autoRotate ? "Girando" : "Pausado"}
          </button>
        </div>
      </div>

      <div ref={containerRef} className="w-full h-56 bg-[#060919]" />
    </div>
  );
};
