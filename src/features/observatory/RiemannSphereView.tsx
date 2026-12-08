import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { Complex, FunctionId } from "../../types/math";
import { evaluateFunctionFast, FUNCTION_REGISTRY } from "../../math/functionRegistry";
import { phaseColorRGB } from "../../math/domainColoring";

interface RiemannSphereViewProps {
  functionId: FunctionId;
  selectedPoint: Complex;
}

/** Stereographic projection from ℂ to unit sphere S²: z = x + iy -> (2x, |z|²-1, 2y) / (|z|²+1) (Y up: North = ∞, South = 0). */
function complexToSphere(z: Complex): THREE.Vector3 {
  if (!Number.isFinite(z.re) || !Number.isFinite(z.im)) {
    return new THREE.Vector3(0, 1, 0);
  }
  const r2 = z.re * z.re + z.im * z.im;
  if (r2 > 1e12) return new THREE.Vector3(0, 1, 0);
  const denom = r2 + 1;
  return new THREE.Vector3((2 * z.re) / denom, (r2 - 1) / denom, -(2 * z.im) / denom);
}

/**
 * Interactive Three.js Riemann Sphere (Ĉ = ℂ ∪ {∞}) displaying stereographic projection
 * of the active function's complex coloring, selected input s, and output w = f(s).
 */
export const RiemannSphereView: React.FC<RiemannSphereViewProps> = ({
  functionId,
  selectedPoint,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  const meta = FUNCTION_REGISTRY[functionId];

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 460;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060812);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(2.8, 1.8, 3.1);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;

    scene.add(new THREE.AmbientLight(0xffffff, 0.9));
    const dir = new THREE.DirectionalLight(0xffffff, 0.6);
    dir.position.set(4, 6, 4);
    scene.add(dir);

    const group = new THREE.Group();
    scene.add(group);

    // Sphere mesh colored by f(stereographic_inv(X, Y, Z))
    const segU = 96;
    const segV = 64;
    const sphereGeo = new THREE.SphereGeometry(1, segU, segV);
    const pos = sphereGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      // Inverse stereographic: y = 1 is ∞
      const denom = 1 - vy;
      let rgb: [number, number, number];
      if (denom < 0.04) {
        rgb = [24, 28, 42]; // Near ∞ (not meromorphically extended for ζ)
      } else {
        const re = vx / denom;
        const im = -vz / denom;
        if (Math.hypot(re, im) > 25) {
          rgb = [28, 34, 48];
        } else {
          const [wr, wi] = evaluateFunctionFast(functionId, re, im);
          if (!Number.isFinite(wr) || !Number.isFinite(wi)) {
            rgb = [248, 250, 255];
          } else {
            const r = Math.hypot(wr, wi);
            const theta = Math.atan2(wi, wr);
            const u = (2 / Math.PI) * Math.atan(0.62 * Math.pow(r, 0.42));
            rgb = phaseColorRGB(theta, 0.08 + 0.86 * u, 0.88);
          }
        }
      }
      colors[i * 3] = rgb[0] / 255;
      colors[i * 3 + 1] = rgb[1] / 255;
      colors[i * 3 + 2] = rgb[2] / 255;
    }

    sphereGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const sphereMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.45,
      metalness: 0.05,
    });
    group.add(new THREE.Mesh(sphereGeo, sphereMat));

    // Equator |z|=1 ring
    const eqPts: THREE.Vector3[] = [];
    for (let k = 0; k <= 128; k++) {
      const a = (k / 128) * Math.PI * 2;
      eqPts.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
    }
    group.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(eqPts),
        new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 })
      )
    );

    // Selected point s (cyan) and image w = f(s) (mint) projected onto S²
    const sPos = complexToSphere(selectedPoint);
    const [wr, wi] = evaluateFunctionFast(functionId, selectedPoint.re, selectedPoint.im);
    const wPos = complexToSphere({ re: wr, im: wi });

    const markerGeo = new THREE.SphereGeometry(0.045, 16, 16);
    const sMarker = new THREE.Mesh(
      markerGeo,
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    sMarker.position.copy(sPos);
    group.add(sMarker);

    const wMarker = new THREE.Mesh(
      markerGeo,
      new THREE.MeshBasicMaterial({ color: 0x57f2c4 })
    );
    wMarker.position.copy(wPos);
    group.add(wMarker);

    // North pole ∞ marker (rose)
    const infMarker = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xfb7185 })
    );
    infMarker.position.set(0, 1, 0);
    group.add(infMarker);

    // Reference equatorial plane z = 0 wireframe
    const planeGrid = new THREE.GridHelper(4, 12, 0x334155, 0x1e293b);
    planeGrid.position.y = -1.02;
    scene.add(planeGrid);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (autoRotateRef.current) {
        group.rotation.y += 0.0025;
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
  }, [functionId, selectedPoint]);

  return (
    <div className="space-y-2.5">
      <div className="relative w-full h-[clamp(380px,56vh,620px)] rounded-lg border border-slate-800/90 bg-[#060812] overflow-hidden">
        <div ref={containerRef} className="w-full h-full" />
        <div className="absolute top-3 left-3 px-2.5 py-1.5 rounded bg-slate-950/85 border border-slate-800 text-[11px] font-mono space-y-0.5 text-slate-300 pointer-events-none">
          <div className="text-cyan-300 font-semibold">Esfera de Riemann ℂ̂ = ℂ ∪ {"{∞}"}</div>
          <div>
            <span className="text-sky-400">●</span> s projetado ·{" "}
            <span className="text-teal-300">●</span> {meta.symbol} projetado ·{" "}
            <span className="text-rose-400">●</span> Polo Norte (∞)
          </div>
        </div>
        <button
          type="button"
          onClick={() => setAutoRotate((v) => !v)}
          className="absolute top-3 right-3 px-2.5 py-1 rounded bg-slate-950/85 border border-slate-700 text-xs font-mono text-slate-200 hover:border-cyan-400 cursor-pointer"
        >
          {autoRotate ? "Pausar rotação" : "Rotacionar"}
        </button>
      </div>

      <p className="text-[11px] text-slate-400 bg-[#0f131e] border border-slate-800/80 rounded-lg px-3 py-2 leading-relaxed">
        <strong className="text-slate-200">Nota matemática:</strong> A projeção estereográfica mapeia o plano complexo para a esfera unitária (Polo Sul = 0, Equador = |z|=1, Polo Norte = ∞). Para funções transcendentes como{" "}
        <span className="font-mono text-cyan-300">ζ(s), exp(s), sin(s), cos(s), Γ(s)</span>, o ponto no infinito{" "}
        <strong>não</strong> é um polo isolado nem singularidade removível — portanto essas funções não admitem extensão meromorfa global à esfera inteira (a região próxima ao polo norte é mascarada para evitar artefatos).
      </p>
    </div>
  );
};
