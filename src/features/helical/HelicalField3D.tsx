import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  computeMisalignment,
  evaluateHelixPoint,
  evaluateIsometricUnrollPoint,
  evaluateRollingPoint,
  sampleEvolutionTrail,
  sampleHelicalStaircase,
  sampleHelixCurve,
  type CycloidLaw,
  type HelicalLayerState,
  type HelicalPoint3D,
  type HelicalRadiusConvention,
} from "../../math/helicalField";

export type CameraProjection = "perspective" | "orthographic";
export type CameraPreset = "iso" | "top" | "front" | "side";
export type Scene3DStyle = "helices" | "staircase" | "surfaces" | "integrated3d" | "misalignment3d";

export interface HelicalField3DHandle {
  exportPng: () => string | null;
  setCameraPreset: (preset: CameraPreset) => void;
  resetOrigin: () => void;
}

export interface HelicalField3DProps {
  en: boolean;
  x: number;
  layers: HelicalLayerState[];
  radiusConvention: HelicalRadiusConvention;
  sceneStyle: Scene3DStyle;
  projection: CameraProjection;
  highlightedLayer: number | null;
  opacity: number;
  showAxes: boolean;
  showAuxRings: boolean;
  showCylinders: boolean;
  showCoordPlanes: boolean;
  showVectors: boolean;
  showEvolutionTrail: boolean;
  trailWindow: number;
  sliceEnabled: boolean;
  sliceZ: number;
  /** Optional isometric cylinder-to-plane unroll progress in [0, 1] */
  unrollProgress?: number;
  /** Plane orientation for cycloidal trails in integrated3d mode */
  cycloidPlane?: "horizontal" | "vertical";
  /** Rolling law for integrated3d cycloids */
  cycloidLaw?: CycloidLaw;
  /** Modulate layer opacity/intensity by misalignment D_a(x) = sin²(πx/a) */
  misalignmentModulation?: boolean;
  /** Highlight prime rigidity state (when n is prime) */
  isPrimeRigidity?: boolean;
  heightPx?: number;
  onSelectLayer?: (a: number | null) => void;
}

/**
 * Maps mathematical (X, Y, Z) to Three.js (x3d, y3d, z3d) so that:
 *   - Vertical axis is Z (Three.js +Y)
 *   - θ = 0° points right (+X), θ = 90° faces front (+z3d),
 *     θ = 180° points left (-X), θ = 270° points back (-z3d).
 * Matches the mandatory visual reference framing for n = 12.
 */
function toThree(p: HelicalPoint3D, zScale: number): THREE.Vector3 {
  return new THREE.Vector3(p.x, p.z * zScale, p.y);
}

function makeTextSprite(text: string, color = "#94A3B8"): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    ctx.font = "600 54px ui-sans-serif, system-ui, -apple-system, sans-serif";
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.32, 0.32, 1);
  return sprite;
}

function disposeObject3D(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => {
        const sm = m as THREE.SpriteMaterial;
        if (sm.map) sm.map.dispose();
        m.dispose();
      });
    } else if (mat) {
      const sm = mat as THREE.SpriteMaterial;
      if (sm.map) sm.map.dispose();
      mat.dispose();
    }
  });
}

export const HelicalField3D = React.forwardRef<HelicalField3DHandle, HelicalField3DProps>(
  function HelicalField3D(
    {
      en,
      x,
      layers,
      radiusConvention,
      sceneStyle,
      projection,
      highlightedLayer,
      opacity,
      showAxes,
      showAuxRings,
      showCylinders,
      showCoordPlanes,
      showVectors,
      showEvolutionTrail,
      trailWindow,
      sliceEnabled,
      sliceZ,
      unrollProgress = 0,
      cycloidPlane = "horizontal",
      cycloidLaw = "multiplicative",
      misalignmentModulation = false,
      isPrimeRigidity = false,
      heightPx = 460,
      onSelectLayer,
    },
    ref
  ) {
    const tr = (pt: string, eng: string) => (en ? eng : pt);
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [webglUnavailable, setWebglUnavailable] = useState(false);

    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const sceneRef = useRef<THREE.Scene | null>(null);
    const contentGroupRef = useRef<THREE.Group | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | THREE.OrthographicCamera | null>(null);
    const controlsRef = useRef<OrbitControls | null>(null);
    const tipMeshesRef = useRef<{ mesh: THREE.Object3D; a: number }[]>([]);
    const boundsRef = useRef({ maxR: 1, scaledMaxZ: 2.75, zScale: 1 });

    // Compute clean proportional vertical scaling so very tall n (e.g. n=120) stays readable
    const bornLayers = layers.filter((l) => l.born);
    const maxR = Math.max(1, ...bornLayers.map((l) => l.radius));
    const maxZ = Math.max(0.5, ...bornLayers.map((l) => Math.max(0, l.z)));
    // Keep zScale = 1 for n <= 16 (exact geometric fidelity for n=12!), gently compress only for very tall stacks
    const targetAspectHeight = maxR * 3.1;
    const zScale = maxZ > targetAspectHeight * 1.35 ? targetAspectHeight / maxZ : 1;
    const scaledMaxZ = maxZ * zScale;
    boundsRef.current = { maxR, scaledMaxZ, zScale };

    const applyCameraPreset = useCallback(
      (preset: CameraPreset) => {
        const cam = cameraRef.current;
        const controls = controlsRef.current;
        if (!cam || !controls) return;
        const { maxR: mr, scaledMaxZ: mz } = boundsRef.current;
        const midY = mz * 0.5;
        const aspect = cam instanceof THREE.PerspectiveCamera ? cam.aspect : 1;
        const portraitBoost = aspect < 1 ? 1 / Math.max(0.62, aspect) : 1;
        const dist = Math.max(mr * 5.2, mz * 2.05, 5.2) * portraitBoost;

        if (preset === "iso") {
          // Slight front-elevated view closely matching mandatory reference framing
          cam.position.set(mr * 0.35, midY + mz * 0.3, dist);
        } else if (preset === "top") {
          cam.position.set(0, midY + dist * 1.3, 0.001);
        } else if (preset === "front") {
          cam.position.set(0, midY, dist);
        } else {
          cam.position.set(dist, midY, 0);
        }
        controls.target.set(0, midY, 0);
        controls.update();
      },
      []
    );

    useImperativeHandle(
      ref,
      () => ({
        exportPng: () => {
          const renderer = rendererRef.current;
          const scene = sceneRef.current;
          const cam = cameraRef.current;
          if (!renderer || !scene || !cam) return null;
          renderer.render(scene, cam);
          return renderer.domElement.toDataURL("image/png");
        },
        setCameraPreset: applyCameraPreset,
        resetOrigin: () => applyCameraPreset("iso"),
      }),
      [applyCameraPreset]
    );

    // 1. Initialize WebGLRenderer, Scene, Camera, OrbitControls
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: false,
          preserveDrawingBuffer: true,
        });
      } catch {
        setWebglUnavailable(true);
        return;
      }

      const w = Math.max(280, container.clientWidth || 720);
      const h = Math.max(260, heightPx);

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      container.innerHTML = "";
      container.appendChild(renderer.domElement);
      rendererRef.current = renderer;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color("#060B16");
      sceneRef.current = scene;

      // Subtle, clean scientific lighting (no excessive shadows or glare)
      scene.add(new THREE.AmbientLight(0xffffff, 0.92));
      const dirLight = new THREE.DirectionalLight(0xe2e8f0, 0.55);
      dirLight.position.set(4, 9, 6);
      scene.add(dirLight);

      const contentGroup = new THREE.Group();
      scene.add(contentGroup);
      contentGroupRef.current = contentGroup;

      const { maxR: mr, scaledMaxZ: mz } = boundsRef.current;
      const midY = mz * 0.5;
      const aspect = w / h;
      const portraitBoost = aspect < 1 ? 1 / Math.max(0.62, aspect) : 1;
      const dist = Math.max(mr * 5.2, mz * 2.05, 5.2) * portraitBoost;

      let cam: THREE.PerspectiveCamera | THREE.OrthographicCamera;
      if (projection === "orthographic") {
        const halfH = Math.max(mz * 0.78, mr * 1.85, 2.2) * portraitBoost;
        cam = new THREE.OrthographicCamera(
          -halfH * aspect,
          halfH * aspect,
          halfH,
          -halfH,
          -200,
          500
        );
      } else {
        cam = new THREE.PerspectiveCamera(36, aspect, 0.05, 500);
      }
      cam.position.set(mr * 0.35, midY + mz * 0.3, dist);
      cameraRef.current = cam;

      const controls = new OrbitControls(cam, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.07;
      controls.zoomToCursor = true;
      controls.target.set(0, midY, 0);
      controls.update();
      controlsRef.current = controls;

      // Click picking for individual helices
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let downX = 0;
      let downY = 0;
      const onPointerDown = (e: PointerEvent) => {
        downX = e.clientX;
        downY = e.clientY;
      };
      const onPointerUp = (e: PointerEvent) => {
        if (!onSelectLayer || Math.hypot(e.clientX - downX, e.clientY - downY) > 5) return;
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, cam);
        const hits = raycaster.intersectObjects(
          tipMeshesRef.current.map((t) => t.mesh),
          false
        );
        if (hits.length > 0) {
          const hit = tipMeshesRef.current.find((t) => t.mesh === hits[0].object);
          if (hit) onSelectLayer(hit.a);
        }
      };
      renderer.domElement.addEventListener("pointerdown", onPointerDown);
      renderer.domElement.addEventListener("pointerup", onPointerUp);

      // Resize observer
      const ro = new ResizeObserver(() => {
        const nw = Math.max(280, container.clientWidth || 720);
        const nh = Math.max(260, heightPx);
        renderer.setSize(nw, nh);
        const na = nw / nh;
        if (cam instanceof THREE.PerspectiveCamera) {
          cam.aspect = na;
          cam.updateProjectionMatrix();
        } else {
          const halfH = (cam.top - cam.bottom) / 2;
          cam.left = -halfH * na;
          cam.right = halfH * na;
          cam.updateProjectionMatrix();
        }
      });
      ro.observe(container);

      let rafId = 0;
      let disposed = false;
      const animate = () => {
        if (disposed) return;
        rafId = requestAnimationFrame(animate);
        controls.update();
        renderer.render(scene, cam);
      };
      rafId = requestAnimationFrame(animate);

      return () => {
        disposed = true;
        cancelAnimationFrame(rafId);
        ro.disconnect();
        renderer.domElement.removeEventListener("pointerdown", onPointerDown);
        renderer.domElement.removeEventListener("pointerup", onPointerUp);
        controls.dispose();
        disposeObject3D(contentGroup);
        renderer.dispose();
        rendererRef.current = null;
        sceneRef.current = null;
        contentGroupRef.current = null;
        cameraRef.current = null;
        controlsRef.current = null;
      };
    }, [projection, heightPx]);

    // 2. Rebuild 3D geometry cleanly whenever state or toggles change (disposing previous GPU resources!)
    useEffect(() => {
      const group = contentGroupRef.current;
      if (!group) return;

      disposeObject3D(group);
      group.clear();
      tipMeshesRef.current = [];

      const tubeRadius = Math.max(0.015, Math.min(0.032, maxR * 0.022));
      const tipRadius = Math.max(0.052, Math.min(0.11, maxR * 0.068));

      // Special 3D scalar surface for the continuous misalignment field D_a(x) = sin²(πx/a)
      if (sceneStyle === "misalignment3d") {
        const xSpan = 16;
        const xLo = Math.max(1, Math.floor(x) - xSpan / 2);
        const xHi = xLo + xSpan;
        const maxLayerA = Math.max(4, Math.min(10, bornLayers.length + 2));
        const nx = 96;
        const na = (maxLayerA - 1) * 4;
        const scaleW = 4.6;
        const scaleD = 2.6;
        const scaleH = 1.35;

        const positions: number[] = [];
        const colors: number[] = [];
        const indices: number[] = [];

        for (let ia = 0; ia <= na; ia++) {
          const aVal = 1 + (ia / na) * (maxLayerA - 1);
          const aInt = Math.max(1, Math.round(aVal));
          const z3 = ((ia / na) - 0.5) * scaleD;
          for (let ix = 0; ix <= nx; ix++) {
            const xv = xLo + (ix / nx) * (xHi - xLo);
            const x3 = ((ix / nx) - 0.5) * scaleW;
            const dVal = computeMisalignment(xv, aInt);
            const y3 = dVal * scaleH;
            positions.push(x3, y3, z3);
            // Deep cyan at exact alignment (D=0) → warm amber at peak misalignment (D=1)
            const c = new THREE.Color().setRGB(
              0.12 + 0.84 * dVal,
              0.74 - 0.12 * dVal,
              0.96 - 0.78 * dVal
            );
            colors.push(c.r, c.g, c.b);
          }
        }
        const stride = nx + 1;
        for (let ia = 0; ia < na; ia++) {
          for (let ix = 0; ix < nx; ix++) {
            const v0 = ia * stride + ix;
            const v1 = v0 + 1;
            const v2 = v0 + stride;
            const v3 = v2 + 1;
            indices.push(v0, v2, v1, v1, v2, v3);
          }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        group.add(
          new THREE.Mesh(
            geo,
            new THREE.MeshStandardMaterial({
              vertexColors: true,
              roughness: 0.42,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: Math.max(0.55, opacity * 0.9),
            })
          )
        );
        // Subtle base grid + current x slice line
        const baseGrid = new THREE.GridHelper(scaleW, 16, "#334155", "#1E293B");
        baseGrid.position.y = -0.02;
        group.add(baseGrid);
        const curNormX = ((x - xLo) / (xHi - xLo) - 0.5) * scaleW;
        const curLineGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(curNormX, 0, -scaleD / 2),
          new THREE.Vector3(curNormX, scaleH + 0.25, -scaleD / 2),
          new THREE.Vector3(curNormX, scaleH + 0.25, scaleD / 2),
          new THREE.Vector3(curNormX, 0, scaleD / 2),
        ]);
        group.add(
          new THREE.Line(
            curLineGeo,
            new THREE.LineBasicMaterial({ color: isPrimeRigidity ? "#34D399" : "#38BDF8" })
          )
        );
        return;
      }

      // A. Central vertical dashed Z axis + label "Z" (emerald tint when prime rigidity highlight is active!)
      if (showAxes) {
        const zBottom = -Math.max(0.25, scaledMaxZ * 0.09);
        const zTop = scaledMaxZ + Math.max(0.25, scaledMaxZ * 0.08);
        const axisGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, zBottom, 0),
          new THREE.Vector3(0, zTop, 0),
        ]);
        const axisMat = new THREE.LineDashedMaterial({
          color: isPrimeRigidity ? "#34D399" : "#64748B",
          dashSize: 0.11,
          gapSize: 0.09,
          transparent: true,
          opacity: isPrimeRigidity ? 0.92 : 0.72,
        });
        const axisLine = new THREE.Line(axisGeo, axisMat);
        axisLine.computeLineDistances();
        group.add(axisLine);

        const zSprite = makeTextSprite("Z", "#CBD5E1");
        zSprite.position.set(maxR * 0.18, scaledMaxZ + 0.05, 0);
        group.add(zSprite);
      }

      // B. Auxiliary horizontal guide rings (#263449, semitransparent — matching reference image!)
      if (showAuxRings) {
        const ringCount = 6;
        const ringLevels: number[] = [];
        for (let i = 0; i < ringCount; i++) {
          ringLevels.push((scaledMaxZ * i) / (ringCount - 1));
        }
        const segs = 96;
        for (const ry of ringLevels) {
          const ringPts: THREE.Vector3[] = [];
          for (let j = 0; j < segs; j++) {
            const ang = (j / segs) * Math.PI * 2;
            ringPts.push(new THREE.Vector3(maxR * Math.cos(ang), ry, maxR * Math.sin(ang)));
          }
          const ringGeo = new THREE.BufferGeometry().setFromPoints(ringPts);
          const ringMat = new THREE.LineBasicMaterial({
            color: "#263449",
            transparent: true,
            opacity: 0.65,
          });
          group.add(new THREE.LineLoop(ringGeo, ringMat));
        }
      }

      // C. Optional coordinate planes (XY, XZ, YZ)
      if (showCoordPlanes) {
        const gridXY = new THREE.GridHelper(maxR * 2.6, 10, "#334155", "#1E293B");
        gridXY.position.y = 0;
        group.add(gridXY);

        const planeSize = Math.max(maxR * 2.4, scaledMaxZ * 1.2);
        const xzMat = new THREE.MeshBasicMaterial({
          color: "#1E293B",
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const xzPlane = new THREE.Mesh(new THREE.PlaneGeometry(planeSize, scaledMaxZ + 0.5), xzMat);
        xzPlane.position.set(0, scaledMaxZ / 2, 0);
        group.add(xzPlane);
      }

      // D. Optional cross-section cutting plane at z = sliceZ
      if (sliceEnabled) {
        const sy = Math.max(0, Math.min(maxZ, sliceZ)) * zScale;
        const discGeo = new THREE.CircleGeometry(maxR * 1.22, 64);
        const discMat = new THREE.MeshBasicMaterial({
          color: "#38BDF8",
          transparent: true,
          opacity: 0.12,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const disc = new THREE.Mesh(discGeo, discMat);
        disc.rotation.x = -Math.PI / 2;
        disc.position.y = sy;
        group.add(disc);

        const rimPts: THREE.Vector3[] = [];
        for (let i = 0; i < 72; i++) {
          const ang = (i / 72) * Math.PI * 2;
          rimPts.push(new THREE.Vector3(maxR * 1.22 * Math.cos(ang), sy, maxR * 1.22 * Math.sin(ang)));
        }
        group.add(
          new THREE.LineLoop(
            new THREE.BufferGeometry().setFromPoints(rimPts),
            new THREE.LineBasicMaterial({ color: "#38BDF8", transparent: true, opacity: 0.5 })
          )
        );
      }

      // E. Render each born layer (supports isometric cylinder unrolling when unrollProgress > 0!)
      const isUnrolling = unrollProgress > 1e-4;
      for (const layer of bornLayers) {
        const isHighlighted = highlightedLayer === null || highlightedLayer === layer.a;
        const misFactor = misalignmentModulation ? 1 - 0.65 * layer.misalignment : 1;
        const layerOpacity = Math.max(0.12, opacity * misFactor * (isHighlighted ? 1 : 0.22));
        const threeColor = new THREE.Color(layer.color);

        // Optional translucent guide cylinder (unrolls isometrically alongside the helix!)
        if (showCylinders && layer.z > 0.01 && !isUnrolling) {
          const cylH = layer.z * zScale;
          const cylGeo = new THREE.CylinderGeometry(layer.radius, layer.radius, cylH, 48, 1, true);
          const cylMat = new THREE.MeshBasicMaterial({
            color: threeColor,
            transparent: true,
            opacity: 0.07 * (isHighlighted ? 1 : 0.35),
            side: THREE.DoubleSide,
            depthWrite: false,
          });
          const cyl = new THREE.Mesh(cylGeo, cylMat);
          cyl.position.y = cylH / 2;
          group.add(cyl);
        }

        // Main curve / staircase / ruled helical surface / isometric unroll
        let tipPos = toThree(
          isUnrolling
            ? evaluateIsometricUnrollPoint(Math.max(0, layer.k), layer.radius, unrollProgress)
            : layer.tip,
          zScale
        );

        if (sceneStyle === "staircase") {
          const stairPts = sampleHelicalStaircase(layer).map((p) => toThree(p, zScale));
          if (stairPts.length >= 2) {
            for (let i = 0; i < stairPts.length - 1; i++) {
              const segCurve = new THREE.LineCurve3(stairPts[i], stairPts[i + 1]);
              const segGeo = new THREE.TubeGeometry(segCurve, 2, tubeRadius * 0.85, 8, false);
              const segMat = new THREE.MeshStandardMaterial({
                color: threeColor,
                emissive: threeColor,
                emissiveIntensity: 0.48,
                roughness: 0.35,
                transparent: layerOpacity < 0.99,
                opacity: layerOpacity,
              });
              group.add(new THREE.Mesh(segGeo, segMat));
            }
            // Station spheres at quarter-turn stops
            const fullSteps = Math.floor(layer.k);
            const nodeGeo = new THREE.SphereGeometry(tipRadius * 0.45, 10, 10);
            const nodeMat = new THREE.MeshBasicMaterial({
              color: threeColor,
              transparent: layerOpacity < 0.99,
              opacity: layerOpacity,
            });
            for (let j = 0; j <= fullSteps; j++) {
              const m = new THREE.Mesh(nodeGeo, nodeMat);
              m.position.copy(toThree(evaluateHelixPoint(j, layer.radius), zScale));
              group.add(m);
            }
          }
        } else {
          // Smooth continuous 3D helix tube (or isometric cylinder-unrolled curve)
          const rawPts = isUnrolling
            ? (() => {
                const clampedK = Math.max(0, layer.k);
                const steps = Math.max(16, Math.min(720, Math.ceil(clampedK * 18)));
                return Array.from({ length: steps + 1 }, (_, i) =>
                  evaluateIsometricUnrollPoint((clampedK * i) / steps, layer.radius, unrollProgress)
                );
              })()
            : sampleHelixCurve(layer, 18);

          if (rawPts.length >= 2) {
            const vecPts = rawPts.map((p) => toThree(p, zScale));
            const curve = new THREE.CatmullRomCurve3(vecPts);
            const tubularSegs = Math.min(720, Math.max(24, vecPts.length));
            const tubeGeo = new THREE.TubeGeometry(
              curve,
              tubularSegs,
              highlightedLayer === layer.a ? tubeRadius * 1.25 : tubeRadius,
              10,
              false
            );
            const tubeMat = new THREE.MeshStandardMaterial({
              color: threeColor,
              emissive: threeColor,
              emissiveIntensity: 0.52,
              roughness: 0.35,
              transparent: layerOpacity < 0.99,
              opacity: layerOpacity,
            });
            const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
            group.add(tubeMesh);
          }

          // Ruled helical surface (helicoid ribbon from Z axis to helix!)
          if (sceneStyle === "surfaces" && rawPts.length >= 2) {
            const positions: number[] = [];
            const indices: number[] = [];
            for (let i = 0; i < rawPts.length; i++) {
              const pOuter = toThree(rawPts[i], zScale);
              positions.push(0, pOuter.y, 0);
              positions.push(pOuter.x, pOuter.y, pOuter.z);
              if (i < rawPts.length - 1) {
                const a0 = 2 * i;
                const b0 = 2 * i + 1;
                const a1 = 2 * (i + 1);
                const b1 = 2 * (i + 1) + 1;
                indices.push(a0, b0, b1, a0, b1, a1);
              }
            }
            const surfGeo = new THREE.BufferGeometry();
            surfGeo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
            surfGeo.setIndex(indices);
            surfGeo.computeVertexNormals();
            const surfMat = new THREE.MeshStandardMaterial({
              color: threeColor,
              emissive: threeColor,
              emissiveIntensity: 0.25,
              roughness: 0.5,
              transparent: true,
              opacity: Math.min(0.45, layerOpacity * 0.42),
              side: THREE.DoubleSide,
              depthWrite: false,
            });
            group.add(new THREE.Mesh(surfGeo, surfMat));
          }
        }

        // Tip circular/spherical marker (clickable!)
        const sphereGeo = new THREE.SphereGeometry(
          highlightedLayer === layer.a ? tipRadius * 1.25 : tipRadius,
          18,
          18
        );
        const sphereMat = new THREE.MeshStandardMaterial({
          color: threeColor,
          emissive: threeColor,
          emissiveIntensity: layer.status === "divisor" ? 0.65 : 0.35,
          roughness: 0.25,
          transparent: layerOpacity < 0.99,
          opacity: layerOpacity,
        });
        const tipMesh = new THREE.Mesh(sphereGeo, sphereMat);
        tipMesh.position.copy(tipPos);
        group.add(tipMesh);
        tipMeshesRef.current.push({ mesh: tipMesh, a: layer.a });

        // Dashed radial segment connecting tip straight to central Z axis at height z_a
        const axisPoint = new THREE.Vector3(0, tipPos.y, 0);
        const radGeo = new THREE.BufferGeometry().setFromPoints([axisPoint, tipPos]);
        const radMat = new THREE.LineDashedMaterial({
          color: threeColor,
          dashSize: 0.085,
          gapSize: 0.065,
          transparent: true,
          opacity: Math.min(0.9, layerOpacity * 0.85),
        });
        const radLine = new THREE.Line(radGeo, radMat);
        radLine.computeLineDistances();
        group.add(radLine);

        // Integrated 3D cycloidal plane + rolling circle + auxiliary bridge connector (Section 8)
        if (sceneStyle === "integrated3d") {
          const cycScale = (maxR * 1.45) / Math.max(4, Math.min(20, x + 2));
          const xCenter = x;
          const planeOffsetZ = maxR * 1.55;
          const mapCyc = (cx: number, cy: number): THREE.Vector3 => {
            const lx = (cx - xCenter) * cycScale;
            const ly = cy * cycScale;
            return cycloidPlane === "horizontal"
              ? new THREE.Vector3(lx, 0, planeOffsetZ + ly)
              : new THREE.Vector3(lx, ly, -planeOffsetZ);
          };

          // Cycloidal trail on selected 3D plane
          const tLo = Math.max(0, x - 12);
          const tHi = x + 6;
          const trailPts: THREE.Vector3[] = [];
          const steps = 96;
          for (let i = 0; i <= steps; i++) {
            const u = tLo + ((tHi - tLo) * i) / steps;
            const rp = evaluateRollingPoint(u, layer.a, cycloidLaw, false);
            trailPts.push(mapCyc(rp.x, rp.y));
          }
          group.add(
            new THREE.Line(
              new THREE.BufferGeometry().setFromPoints(trailPts),
              new THREE.LineBasicMaterial({
                color: threeColor,
                transparent: true,
                opacity: layerOpacity * 0.85,
              })
            )
          );

          // Rolling circle & spoke on the auxiliary plane
          const curRp = evaluateRollingPoint(x, layer.a, cycloidLaw, false);
          const ringPts: THREE.Vector3[] = [];
          for (let i = 0; i < 48; i++) {
            const ang = (i / 48) * Math.PI * 2;
            ringPts.push(
              mapCyc(
                curRp.centerX + curRp.r * Math.cos(ang),
                curRp.centerY + curRp.r * Math.sin(ang)
              )
            );
          }
          group.add(
            new THREE.LineLoop(
              new THREE.BufferGeometry().setFromPoints(ringPts),
              new THREE.LineBasicMaterial({
                color: threeColor,
                transparent: true,
                opacity: layerOpacity * 0.65,
              })
            )
          );
          const cycCenterVec = mapCyc(curRp.centerX, curRp.centerY);
          const cycTipVec = mapCyc(curRp.x, curRp.y);
          group.add(
            new THREE.Line(
              new THREE.BufferGeometry().setFromPoints([cycCenterVec, cycTipVec]),
              new THREE.LineBasicMaterial({ color: threeColor, transparent: true, opacity: layerOpacity })
            )
          );
          const cycDot = new THREE.Mesh(
            new THREE.SphereGeometry(tipRadius * 0.72, 12, 12),
            new THREE.MeshBasicMaterial({ color: threeColor })
          );
          cycDot.position.copy(cycTipVec);
          group.add(cycDot);

          // Auxiliary dashed bridge linking helix angular state to cycloid tip
          const bridgeGeo = new THREE.BufferGeometry().setFromPoints([tipPos, cycTipVec]);
          const bridgeMat = new THREE.LineDashedMaterial({
            color: "#94A3B8",
            dashSize: 0.08,
            gapSize: 0.07,
            transparent: true,
            opacity: layerOpacity * 0.55,
          });
          const bridgeLine = new THREE.Line(bridgeGeo, bridgeMat);
          bridgeLine.computeLineDistances();
          group.add(bridgeLine);
        }

        // Optional radial & unit tangent vectors at tip
        if (showVectors) {
          const rDir = new THREE.Vector3(layer.radialDir.x, 0, layer.radialDir.y).normalize();
          const tDir = new THREE.Vector3(
            layer.tangentDir.x,
            layer.tangentDir.z * zScale,
            layer.tangentDir.y
          ).normalize();
          const arrowLen = Math.max(0.28, maxR * 0.32);
          group.add(new THREE.ArrowHelper(rDir, tipPos, arrowLen, 0x94a3b8, arrowLen * 0.28, arrowLen * 0.16));
          group.add(new THREE.ArrowHelper(tDir, tipPos, arrowLen, 0x34d399, arrowLen * 0.28, arrowLen * 0.16));
        }

        // Optional temporal evolution trail of the tip as x varies over [x - trailWindow, x]
        // Strictly distinct from the fixed-x helix parametrization!
        if (showEvolutionTrail) {
          const trailPts = sampleEvolutionTrail(
            layer.a,
            Math.max(1, x - trailWindow),
            x,
            radiusConvention,
            180
          ).map((p) => toThree(p, zScale));
          if (trailPts.length >= 2) {
            const trailGeo = new THREE.BufferGeometry().setFromPoints(trailPts);
            const trailMat = new THREE.LineBasicMaterial({
              color: "#FFFFFF",
              transparent: true,
              opacity: 0.45 * layerOpacity,
            });
            group.add(new THREE.Line(trailGeo, trailMat));
          }
        }

        // Cross-section intersection marker at z = sliceZ
        if (sliceEnabled && sliceZ >= 0 && sliceZ <= layer.z + 1e-9) {
          const sliceU = sliceZ * 4;
          const sp = toThree(evaluateHelixPoint(sliceU, layer.radius), zScale);
          const marker = new THREE.Mesh(
            new THREE.SphereGeometry(tipRadius * 0.68, 12, 12),
            new THREE.MeshBasicMaterial({ color: "#FFFFFF" })
          );
          marker.position.copy(sp);
          group.add(marker);
        }
      }
    }, [
      bornLayers,
      maxR,
      maxZ,
      scaledMaxZ,
      zScale,
      sceneStyle,
      highlightedLayer,
      opacity,
      showAxes,
      showAuxRings,
      showCylinders,
      showCoordPlanes,
      showVectors,
      showEvolutionTrail,
      trailWindow,
      radiusConvention,
      sliceEnabled,
      sliceZ,
      unrollProgress,
      cycloidPlane,
      cycloidLaw,
      misalignmentModulation,
      isPrimeRigidity,
      x,
    ]);

    if (webglUnavailable) {
      return (
        <div
          style={{ height: `${heightPx}px` }}
          className="w-full rounded-xl bg-[#060B16] border border-[#263449] flex items-center justify-center text-xs font-mono text-amber-300 p-4 text-center"
        >
          {tr(
            "WebGL indisponível neste navegador. Utilize as abas 2D (Projeções, Desenrolamento, Rolamento, Desalinhamento).",
            "WebGL is unavailable in this browser. Use the 2D views (Projections, Unrolling, Rolling, Misalignment)."
          )}
        </div>
      );
    }

    const nLabel = Number.isInteger(x) ? `n = ${x}` : `x = ${x.toFixed(2).replace(".", en ? "." : ",")}`;
    const projLabel =
      projection === "perspective"
        ? tr("Perspectiva 3D", "3D Perspective")
        : tr("Ortográfica 3D", "3D Orthographic");

    return (
      <div
        className="relative w-full rounded-xl overflow-hidden bg-[#060B16] border border-[#263449]"
        style={{ height: `${heightPx}px` }}
        data-testid="helical-3d-viewport"
      >
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
        {/* Subtle HUD labels matching the mandatory reference composition */}
        <div className="pointer-events-none absolute top-3 left-4 text-sm font-mono text-slate-300/90 select-none">
          {nLabel}
        </div>
        <div className="pointer-events-none absolute bottom-3 right-4 text-xs font-mono text-slate-400/90 select-none">
          {projLabel}
        </div>
      </div>
    );
  }
);
