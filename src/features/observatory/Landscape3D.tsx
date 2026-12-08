import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { Complex, FunctionId } from "../../types/math";
import {
  type ComplexFieldGrid,
  sampleFieldPixelRGB,
  type ShadingOptions,
} from "../../math/domainColoring";
import { FUNCTION_REGISTRY } from "../../math/functionRegistry";
import { findZerosInRange, KNOWN_ZEROS } from "../../math/specialFunctions";
import { waveContribLogU } from "../../math/numberTheory";

interface Landscape3DProps {
  field: ComplexFieldGrid | null;
  functionId: FunctionId;
  shading: ShadingOptions;
  selectedPoint: Complex;
  showZeros: boolean;
  showWaveRibbon: boolean;
  waveCount: number;
}

/**
 * Native Three.js WebGL 3D Complex Landscape (z = min(4.2, asinh|f(s)|))
 * with exact per-vertex domain-coloring RGB, zero markers, selected-point beacon,
 * and optional explicit-formula wave ribbon on Re(s) = 1/2.
 */
export const Landscape3D: React.FC<Landscape3DProps> = ({
  field,
  functionId,
  shading,
  selectedPoint,
  showZeros,
  showWaveRibbon,
  waveCount,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !field) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 460;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060812);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 200);
    camera.position.set(11, 9, 12);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;

    const amb = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(amb);
    const dir = new THREE.DirectionalLight(0xffffff, 0.7);
    dir.position.set(8, 16, 10);
    scene.add(dir);

    const { resX, resY, reMin, reMax, imMin, imMax, re, im } = field;
    const stepX = Math.max(1, Math.floor(resX / 120));
    const stepY = Math.max(1, Math.floor(resY / 96));
    const cols = Math.floor((resX - 1) / stepX) + 1;
    const rows = Math.floor((resY - 1) / stepY) + 1;

    const dRe = (reMax - reMin) / resX;
    const dIm = (imMax - imMin) / resY;
    const reSpan = Math.max(1e-6, reMax - reMin);
    const imSpan = Math.max(1e-6, imMax - imMin);

    // Normalize X (Re) and Z (Im) into [-5, 5] world box while Y = asinh|f(s)|
    const mapX = (rVal: number) => ((rVal - reMin) / reSpan - 0.5) * 10;
    const mapZ = (iVal: number) => -((iVal - imMin) / imSpan - 0.5) * 10;

    const positions = new Float32Array(rows * cols * 3);
    const colors = new Float32Array(rows * cols * 3);

    for (let r = 0; r < rows; r++) {
      const j = Math.min(resY - 1, r * stepY);
      const imVal = imMax - (j + 0.5) * dIm;
      for (let c = 0; c < cols; c++) {
        const i = Math.min(resX - 1, c * stepX);
        const reVal = reMin + (i + 0.5) * dRe;
        const idx = j * resX + i;
        const mag = Math.hypot(re[idx], im[idx]);
        const h = Number.isFinite(mag) ? Math.min(4.2, Math.asinh(mag)) : 4.2;
        const rgb = sampleFieldPixelRGB(field, i, j, shading);

        const vIdx = (r * cols + c) * 3;
        positions[vIdx] = mapX(reVal);
        positions[vIdx + 1] = h;
        positions[vIdx + 2] = mapZ(imVal);

        colors[vIdx] = rgb[0] / 255;
        colors[vIdx + 1] = rgb[1] / 255;
        colors[vIdx + 2] = rgb[2] / 255;
      }
    }

    const indices: number[] = [];
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c;
        const b = a + 1;
        const d = a + cols;
        const e = d + 1;
        indices.push(a, d, b, b, d, e);
      }
    }

    const surfGeo = new THREE.BufferGeometry();
    surfGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    surfGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    surfGeo.setIndex(indices);
    surfGeo.computeVertexNormals();

    const surfMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.42,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const surfMesh = new THREE.Mesh(surfGeo, surfMat);
    scene.add(surfMesh);

    // Base grid plane
    const gridHelper = new THREE.GridHelper(10, 10, 0x334155, 0x1e293b);
    gridHelper.position.y = -0.02;
    scene.add(gridHelper);

    const fnMeta = FUNCTION_REGISTRY[functionId];

    // Non-trivial zero spheres at y = 0.08
    if (showZeros && fnMeta.supportsZetaZerosOverlay && reMin <= 0.5 && reMax >= 0.5) {
      const zeros = findZerosInRange(imMin, imMax);
      const zGeo = new THREE.SphereGeometry(0.11, 14, 14);
      const zMat = new THREE.MeshStandardMaterial({
        color: 0x57f2c4,
        emissive: 0x14b8a6,
        emissiveIntensity: 0.8,
      });
      for (const t of zeros) {
        const m = new THREE.Mesh(zGeo, zMat);
        m.position.set(mapX(0.5), 0.1, mapZ(t));
        scene.add(m);
      }
    }

    // Selected point vertical beacon
    if (
      selectedPoint.re >= reMin &&
      selectedPoint.re <= reMax &&
      selectedPoint.im >= imMin &&
      selectedPoint.im <= imMax
    ) {
      const sx = mapX(selectedPoint.re);
      const sz = mapZ(selectedPoint.im);
      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(sx, 0, sz),
        new THREE.Vector3(sx, 4.4, sz),
      ]);
      const lineMat = new THREE.LineBasicMaterial({ color: 0x38bdf8 });
      scene.add(new THREE.Line(lineGeo, lineMat));
    }

    // Optional wave superposition vertical ribbon on Re(s) = 1/2
    if (showWaveRibbon && fnMeta.supportsCriticalStripOverlay && reMin <= 0.5 && reMax >= 0.5) {
      const nActual = Math.min(waveCount, KNOWN_ZEROS.length);
      const wSteps = 140;
      const wPts: THREE.Vector3[] = [];
      let maxAbsW = 0.001;
      const rawW: number[] = [];
      for (let k = 0; k <= wSteps; k++) {
        const t = imMin + ((imMax - imMin) * k) / wSteps;
        const u = t !== 0 ? Math.log(Math.abs(t)) : 0;
        let w = 0;
        for (let zi = 0; zi < nActual; zi++) {
          w += waveContribLogU(u, KNOWN_ZEROS[zi]);
        }
        rawW.push(w);
        if (Math.abs(w) > maxAbsW) maxAbsW = Math.abs(w);
      }
      const xHalf = mapX(0.5);
      for (let k = 0; k <= wSteps; k++) {
        const t = imMin + ((imMax - imMin) * k) / wSteps;
        const y = 2.0 + (rawW[k] / maxAbsW) * 1.6;
        wPts.push(new THREE.Vector3(xHalf, y, mapZ(t)));
      }
      const waveGeo = new THREE.BufferGeometry().setFromPoints(wPts);
      const waveMat = new THREE.LineBasicMaterial({ color: 0x57f2c4 });
      scene.add(new THREE.Line(waveGeo, waveMat));
    }

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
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
  }, [field, functionId, shading, selectedPoint, showZeros, showWaveRibbon, waveCount]);

  return (
    <div className="relative w-full h-[clamp(380px,56vh,620px)] rounded-lg border border-slate-800/90 bg-[#060812] overflow-hidden">
      <div ref={containerRef} className="w-full h-full" />
      <div className="absolute bottom-2.5 left-3 px-2.5 py-1 rounded bg-slate-950/80 border border-slate-800 text-[11px] font-mono text-slate-400 pointer-events-none">
        z = asinh |{FUNCTION_REGISTRY[functionId].symbol}| · Orbit: arrastar · Zoom: scroll
      </div>
    </div>
  );
};
