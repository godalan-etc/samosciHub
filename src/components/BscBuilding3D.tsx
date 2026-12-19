"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Box, Layers, Minus, Plus, RotateCcw } from "lucide-react";

interface BscBuilding3DProps {
  introDone: boolean;
}

type MaterialKind = "concrete" | "mid" | "glass" | "road" | "foliage";
type CameraPresetId = "front" | "aerial" | "closeup";

interface BuildingAssembly {
  group: THREE.Group;
  explodedOffset: THREE.Vector3;
  delay: number;
}

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { label: string; rotY: number; rotX: number; zoom: number }
> = {
  front: { label: "หน้าตึก", rotY: -0.52, rotX: 0.21, zoom: 1.0 },
  aerial: { label: "มุมสูง", rotY: -0.78, rotX: 0.6, zoom: 0.94 },
  closeup: { label: "โคลสอัป", rotY: -0.34, rotX: 0.16, zoom: 1.38 },
};

const BASE_CAM_Z = 15.8;
const MIN_ZOOM = 0.65;
const MAX_ZOOM = 1.55;
const ZOOM_STEP = 0.15;
const MIN_PITCH = 0.1;
const MAX_PITCH = 0.85;

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Generates surface mullion grid lines on a facade plane.
 */
function createFacadeGridGeometry(
  width: number,
  height: number,
  cols: number,
  rows: number
): THREE.BufferGeometry {
  const vertices: number[] = [];
  const halfW = width / 2;
  const halfH = height / 2;

  for (let c = 1; c < cols; c++) {
    const x = -halfW + (c / cols) * width;
    vertices.push(x, -halfH, 0, x, halfH, 0);
  }
  for (let r = 1; r < rows; r++) {
    const y = -halfH + (r / rows) * height;
    vertices.push(-halfW, y, 0, halfW, y, 0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  return geo;
}

/**
 * Generates an extruded sloped-roof volume so the front pavilion captures
 * the signature pitched cantilever silhouette of the BSc building.
 */
function createCantileverPavilionGeometry(
  width: number,
  depth: number,
  frontHeight: number,
  rearHeight: number,
  frontOverhangSlope: number
): THREE.BufferGeometry {
  const halfW = width / 2;
  const shape = new THREE.Shape();
  // Profile in XY (front-right view), extruded along Z (depth)
  shape.moveTo(-halfW, 0);
  shape.lineTo(halfW, 0);
  shape.lineTo(halfW + frontOverhangSlope * 0.4, rearHeight);
  shape.lineTo(-halfW - frontOverhangSlope, frontHeight);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    steps: 1,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

export function BscBuilding3D({ introDone }: BscBuilding3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [exploded, setExploded] = useState(false);
  const [wireframeMode, setWireframeMode] = useState(false);
  const [activePreset, setActivePreset] = useState<CameraPresetId | null>("front");
  const [zoom, setZoom] = useState(CAMERA_PRESETS.front.zoom);

  const explodedRef = useRef(false);
  const wireframeRef = useRef(false);
  const introDoneRef = useRef(introDone);
  const targetZoomRef = useRef(CAMERA_PRESETS.front.zoom);
  const targetCameraPoseRef = useRef<{ rotY: number; rotX: number } | null>(
    null
  );
  const replayAssemblyRef = useRef(false);
  const requestRenderRef = useRef<(() => void) | null>(null);

  const solidMeshesRef = useRef<THREE.Mesh[]>([]);
  const edgeLinesRef = useRef<THREE.LineSegments[]>([]);
  const edgeMatInkRef = useRef<THREE.LineBasicMaterial | null>(null);
  const edgeMatCadRef = useRef<THREE.LineBasicMaterial | null>(null);

  const rotStateRef = useRef({
    rotY: CAMERA_PRESETS.front.rotY,
    rotX: CAMERA_PRESETS.front.rotX,
    velY: 0,
    velX: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
    lastInteractAt: 0,
    pointerType: "mouse",
  });

  useEffect(() => {
    explodedRef.current = exploded;
    requestRenderRef.current?.();
  }, [exploded]);

  useEffect(() => {
    introDoneRef.current = introDone;
    requestRenderRef.current?.();
  }, [introDone]);

  useEffect(() => {
    targetZoomRef.current = zoom;
    requestRenderRef.current?.();
  }, [zoom]);

  useEffect(() => {
    wireframeRef.current = wireframeMode;
    for (const mesh of solidMeshesRef.current) {
      mesh.visible = !wireframeMode;
    }
    const targetMat = wireframeMode
      ? edgeMatCadRef.current
      : edgeMatInkRef.current;
    if (targetMat) {
      for (const line of edgeLinesRef.current) {
        line.material = targetMat;
      }
    }
    requestRenderRef.current?.();
  }, [wireframeMode]);

  const handleSelectPreset = useCallback((presetId: CameraPresetId) => {
    const preset = CAMERA_PRESETS[presetId];
    setActivePreset(presetId);
    setZoom(preset.zoom);
    targetCameraPoseRef.current = { rotY: preset.rotY, rotX: preset.rotX };
    rotStateRef.current.velY = 0;
    rotStateRef.current.velX = 0;
    rotStateRef.current.lastInteractAt = performance.now();
    requestRenderRef.current?.();
  }, []);

  const handleZoomStep = useCallback((delta: number) => {
    setActivePreset(null);
    setZoom((prev) => {
      const next = Math.round((prev + delta) * 100) / 100;
      return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, next));
    });
    requestRenderRef.current?.();
  }, []);

  const handleResetView = useCallback(() => {
    setExploded(false);
    setActivePreset("front");
    setZoom(CAMERA_PRESETS.front.zoom);
    targetCameraPoseRef.current = {
      rotY: CAMERA_PRESETS.front.rotY,
      rotX: CAMERA_PRESETS.front.rotX,
    };
    replayAssemblyRef.current = true;
    rotStateRef.current.velY = 0;
    rotStateRef.current.velX = 0;
    rotStateRef.current.lastInteractAt = performance.now();
    requestRenderRef.current?.();
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const getRenderPixelRatio = () =>
      Math.min(window.devicePixelRatio || 1, 2);

    const onContextLost = (event: Event) => {
      event.preventDefault();
      setWebglFailed(true);
    };

    renderer.setPixelRatio(getRenderPixelRatio());
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      34,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      100
    );
    let currentZoom = targetZoomRef.current;
    let currentExplodeZoom = explodedRef.current ? 0.86 : 1.0;
    const getAspectScale = () =>
      camera.aspect < 1.15
        ? Math.min(1.45, 1.15 / Math.max(0.65, camera.aspect))
        : 1;
    camera.position.set(
      0,
      2.65,
      (BASE_CAM_Z * getAspectScale()) / (currentZoom * currentExplodeZoom)
    );
    camera.lookAt(0, 2.05, 0);

    // Sculpted Ink + Glass Sheen Studio Lighting
    const hemiLight = new THREE.HemisphereLight(0xf4f4f0, 0x080b11, 0.58);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.05);
    keyLight.position.set(9, 15, 11);
    const rimLight = new THREE.DirectionalLight(0xffe600, 0.3);
    rimLight.position.set(-10, 6, -8);
    const backFillLight = new THREE.DirectionalLight(0xdbeafe, 0.35);
    backFillLight.position.set(4, 5, -12);
    scene.add(hemiLight, keyLight, rimLight, backFillLight);

    // Resource tracking for clean disposal
    const disposables: Array<{ dispose: () => void }> = [];
    const registerDisposable = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const makeSolidMat = (
      color: number,
      roughness: number,
      metalness: number
    ) =>
      registerDisposable(
        new THREE.MeshStandardMaterial({
          color,
          roughness,
          metalness,
          polygonOffset: true,
          polygonOffsetFactor: 1.5,
          polygonOffsetUnits: 1.5,
        })
      );

    const materials: Record<MaterialKind, THREE.MeshStandardMaterial> = {
      concrete: makeSolidMat(0x080b11, 0.86, 0.08),
      mid: makeSolidMat(0x111927, 0.72, 0.15),
      glass: makeSolidMat(0x162238, 0.22, 0.58),
      road: makeSolidMat(0x0a0f1a, 0.92, 0.04),
      foliage: makeSolidMat(0x0f172a, 0.82, 0.06),
    };

    const edgeMatInk = registerDisposable(
      new THREE.LineBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.94,
      })
    );
    const edgeMatCad = registerDisposable(
      new THREE.LineBasicMaterial({
        color: 0x080b11,
        transparent: true,
        opacity: 0.9,
      })
    );
    const accentLineMat = registerDisposable(
      new THREE.LineBasicMaterial({
        color: 0xffe600,
        transparent: true,
        opacity: 1.0,
      })
    );
    const subtleGridMat = registerDisposable(
      new THREE.LineBasicMaterial({
        color: 0x080b11,
        transparent: true,
        opacity: 0.16,
      })
    );
    const ringCadMat = registerDisposable(
      new THREE.LineBasicMaterial({
        color: 0x080b11,
        transparent: true,
        opacity: 0.3,
      })
    );

    edgeMatInkRef.current = edgeMatInk;
    edgeMatCadRef.current = edgeMatCad;

    const solidMeshes: THREE.Mesh[] = [];
    const edgeLines: THREE.LineSegments[] = [];

    const addArchPart = (
      parent: THREE.Group,
      geo: THREE.BufferGeometry,
      opts: {
        pos?: [number, number, number];
        rot?: [number, number, number];
        mat?: MaterialKind;
        isAccent?: boolean;
        edgeThreshold?: number;
      } = {}
    ) => {
      registerDisposable(geo);
      const mesh = new THREE.Mesh(geo, materials[opts.mat ?? "concrete"]);
      if (opts.pos) mesh.position.set(...opts.pos);
      if (opts.rot) mesh.rotation.set(...opts.rot);
      mesh.visible = !wireframeRef.current;
      parent.add(mesh);
      solidMeshes.push(mesh);

      const edgesGeo = registerDisposable(
        new THREE.EdgesGeometry(geo, opts.edgeThreshold ?? 18)
      );
      const line = new THREE.LineSegments(
        edgesGeo,
        opts.isAccent
          ? accentLineMat
          : wireframeRef.current
            ? edgeMatCad
            : edgeMatInk
      );
      if (opts.pos) line.position.set(...opts.pos);
      if (opts.rot) line.rotation.set(...opts.rot);
      parent.add(line);
      if (!opts.isAccent) {
        edgeLines.push(line);
      }
      return mesh;
    };

    /**
     * Places a thick physical 3D structural beam connecting two 3D points.
     */
    const addDiagonalBeam = (
      parent: THREE.Group,
      start: [number, number, number],
      end: [number, number, number],
      thickness = 0.11,
      depth = 0.12,
      isAccent = false
    ) => {
      const vStart = new THREE.Vector3(...start);
      const vEnd = new THREE.Vector3(...end);
      const dir = new THREE.Vector3().subVectors(vEnd, vStart);
      const len = dir.length();
      if (len < 0.001) return;

      const mid = new THREE.Vector3().addVectors(vStart, vEnd).multiplyScalar(0.5);
      const quat = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        dir.normalize()
      );
      const geo = registerDisposable(
        new THREE.BoxGeometry(thickness, len, depth)
      );

      const mesh = new THREE.Mesh(geo, materials.concrete);
      mesh.position.copy(mid);
      mesh.quaternion.copy(quat);
      mesh.visible = !wireframeRef.current;
      parent.add(mesh);
      solidMeshes.push(mesh);

      const edgesGeo = registerDisposable(new THREE.EdgesGeometry(geo, 18));
      const line = new THREE.LineSegments(
        edgesGeo,
        isAccent
          ? accentLineMat
          : wireframeRef.current
            ? edgeMatCad
            : edgeMatInk
      );
      line.position.copy(mid);
      line.quaternion.copy(quat);
      parent.add(line);
      if (!isAccent) {
        edgeLines.push(line);
      }
    };

    const addLineDetail = (
      parent: THREE.Group,
      geo: THREE.BufferGeometry,
      opts: {
        pos?: [number, number, number];
        rot?: [number, number, number];
        isAccent?: boolean;
      } = {}
    ) => {
      registerDisposable(geo);
      const line = new THREE.LineSegments(
        geo,
        opts.isAccent
          ? accentLineMat
          : wireframeRef.current
            ? edgeMatCad
            : edgeMatInk
      );
      if (opts.pos) line.position.set(...opts.pos);
      if (opts.rot) line.rotation.set(...opts.rot);
      parent.add(line);
      if (!opts.isAccent) {
        edgeLines.push(line);
      }
      return line;
    };

    const addMaquetteTree = (
      parent: THREE.Group,
      x: number,
      z: number,
      scale = 1
    ) => {
      // Trunk
      addArchPart(
        parent,
        new THREE.CylinderGeometry(0.035 * scale, 0.055 * scale, 0.42 * scale, 6),
        { pos: [x, 0.21 * scale + 0.18, z], mat: "concrete" }
      );
      // Multi-cluster faceted geometric canopy
      const clusters: Array<[number, number, number, number]> = [
        [0, 0.54, 0, 0.28],
        [-0.16, 0.46, 0.1, 0.2],
        [0.16, 0.48, -0.08, 0.21],
      ];
      clusters.forEach(([ox, oy, oz, r]) => {
        addArchPart(
          parent,
          new THREE.IcosahedronGeometry(r * scale, 0),
          {
            pos: [x + ox * scale, oy * scale + 0.18, z + oz * scale],
            mat: "foliage",
            edgeThreshold: 8,
          }
        );
      });
    };

    const worldPivot = new THREE.Group();
    worldPivot.position.set(0, -0.45, 0);
    worldPivot.rotation.set(
      CAMERA_PRESETS.front.rotX,
      CAMERA_PRESETS.front.rotY,
      0
    );
    scene.add(worldPivot);

    // ------------------------------------------------------------------
    // 1. Plinth, Plaza Steps, Curved Driveway & Architectural Maquette Trees
    // ------------------------------------------------------------------
    const plinthGroup = new THREE.Group();
    // Main architectural terrace slab
    addArchPart(plinthGroup, new THREE.BoxGeometry(7.6, 0.18, 5.4), {
      pos: [0.15, 0.09, -0.1],
      mat: "concrete",
    });
    // Sub-plinth step around front pavilion
    addArchPart(plinthGroup, new THREE.BoxGeometry(3.4, 0.12, 2.5), {
      pos: [-1.45, 0.24, 1.0],
      mat: "mid",
    });

    // Wide 6-step entrance staircase right in front of the portico
    for (let s = 0; s < 6; s++) {
      addArchPart(
        plinthGroup,
        new THREE.BoxGeometry(2.35 + s * 0.1, 0.055, 0.19),
        {
          pos: [-0.75, 0.03 + (5 - s) * 0.035, 2.28 + s * 0.17],
          mat: "mid",
        }
      );
    }

    // Left-front stepped retaining parapet & accessibility ramp wrap
    addArchPart(plinthGroup, new THREE.BoxGeometry(0.12, 0.28, 2.8), {
      pos: [-3.12, 0.26, 1.1],
      mat: "mid",
    });
    addArchPart(plinthGroup, new THREE.BoxGeometry(1.5, 0.24, 0.12), {
      pos: [-2.4, 0.24, 2.48],
      mat: "mid",
    });

    // Curved Foreground Plaza Road Ribbon + White Dashed Centerline
    const roadShape = new THREE.Shape();
    roadShape.absarc(0.4, -0.6, 4.7, Math.PI * 0.68, Math.PI * 1.18, false);
    roadShape.absarc(0.4, -0.6, 3.85, Math.PI * 1.18, Math.PI * 0.68, true);
    roadShape.closePath();
    const roadGeo = new THREE.ExtrudeGeometry(roadShape, {
      depth: 0.03,
      bevelEnabled: false,
      curveSegments: 28,
    });
    roadGeo.rotateX(Math.PI / 2);
    addArchPart(plinthGroup, roadGeo, {
      pos: [0, 0.035, 0],
      mat: "road",
      edgeThreshold: 25,
    });

    // Road dashed centerline
    const roadDashPts: number[] = [];
    for (let i = 0; i < 20; i += 2) {
      const t1 = Math.PI * (0.7 + (i / 20) * 0.46);
      const t2 = Math.PI * (0.7 + ((i + 1) / 20) * 0.46);
      roadDashPts.push(
        0.4 + Math.cos(t1) * 4.27,
        0.05,
        -0.6 - Math.sin(t1) * 4.27,
        0.4 + Math.cos(t2) * 4.27,
        0.05,
        -0.6 - Math.sin(t2) * 4.27
      );
    }
    const roadDashGeo = new THREE.BufferGeometry();
    roadDashGeo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(roadDashPts, 3)
    );
    addLineDetail(plinthGroup, roadDashGeo, { isAccent: true });

    // 5 Geometric Maquette Trees framed like the original illustration
    addMaquetteTree(plinthGroup, -3.55, 1.35, 0.92);
    addMaquetteTree(plinthGroup, 1.15, 2.05, 1.12);
    addMaquetteTree(plinthGroup, 1.85, 2.25, 0.85);
    addMaquetteTree(plinthGroup, 2.95, 1.7, 0.95);
    addMaquetteTree(plinthGroup, 3.6, 1.1, 0.8);

    // CAD Ground Grid + Counter-Rotating Compass Rings
    const gridHelper = new THREE.GridHelper(11.4, 18, 0x080b11, 0x080b11);
    if (Array.isArray(gridHelper.material)) {
      gridHelper.material.forEach((m) => {
        m.transparent = true;
        m.opacity = 0.13;
        registerDisposable(m);
      });
    } else {
      gridHelper.material.transparent = true;
      gridHelper.material.opacity = 0.13;
      registerDisposable(gridHelper.material);
    }
    registerDisposable(gridHelper.geometry);
    plinthGroup.add(gridHelper);

    const outerCompassGroup = new THREE.Group();
    const innerCompassGroup = new THREE.Group();
    const makeCircleGeo = (radius: number, segments: number, dashed: boolean) => {
      const pts: number[] = [];
      for (let i = 0; i < segments; i++) {
        if (dashed && i % 2 === 1) continue;
        const a1 = (i / segments) * Math.PI * 2;
        const a2 = ((i + 1) / segments) * Math.PI * 2;
        pts.push(
          Math.cos(a1) * radius,
          0.02,
          Math.sin(a1) * radius,
          Math.cos(a2) * radius,
          0.02,
          Math.sin(a2) * radius
        );
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
      return registerDisposable(g);
    };
    outerCompassGroup.add(
      new THREE.LineSegments(makeCircleGeo(5.35, 80, true), ringCadMat)
    );
    const tickPts: number[] = [];
    for (let k = 0; k < 4; k++) {
      const ang = (k * Math.PI) / 2;
      tickPts.push(
        Math.cos(ang) * 5.05,
        0.03,
        Math.sin(ang) * 5.05,
        Math.cos(ang) * 5.6,
        0.03,
        Math.sin(ang) * 5.6
      );
    }
    const tickGeo = registerDisposable(new THREE.BufferGeometry());
    tickGeo.setAttribute("position", new THREE.Float32BufferAttribute(tickPts, 3));
    outerCompassGroup.add(new THREE.LineSegments(tickGeo, accentLineMat));
    innerCompassGroup.add(
      new THREE.LineSegments(makeCircleGeo(4.7, 72, false), subtleGridMat)
    );
    plinthGroup.add(outerCompassGroup, innerCompassGroup);

    // ------------------------------------------------------------------
    // 2. Front Cantilevered Auditorium Pavilion (Pitched Roof + 3D A-Braces)
    // ------------------------------------------------------------------
    const frontWingGroup = new THREE.Group();

    // Recessed ground-floor glass lobby tucked under cantilever overhang
    addArchPart(frontWingGroup, new THREE.BoxGeometry(2.55, 0.82, 1.9), {
      pos: [-1.42, 0.68, 0.92],
      mat: "glass",
    });
    addLineDetail(
      frontWingGroup,
      createFacadeGridGeometry(2.5, 0.78, 9, 2),
      { pos: [-1.42, 0.68, 1.88] }
    );
    addLineDetail(
      frontWingGroup,
      createFacadeGridGeometry(1.86, 0.78, 6, 2),
      { pos: [-2.705, 0.68, 0.92], rot: [0, Math.PI / 2, 0] }
    );

    // Recessed ground-floor support piers
    [
      [-2.58, 1.8],
      [-1.42, 1.8],
      [-0.25, 1.8],
      [-2.58, 0.12],
    ].forEach(([px, pz]) => {
      addArchPart(frontWingGroup, new THREE.BoxGeometry(0.14, 0.86, 0.14), {
        pos: [px, 0.68, pz],
        mat: "concrete",
      });
    });

    // Upper sculpted cantilevered glass pavilion (pitched upward at front-left)
    const upperPavilionGeo = createCantileverPavilionGeometry(
      2.82,
      2.22,
      1.85,
      1.48,
      0.26
    );
    addArchPart(frontWingGroup, upperPavilionGeo, {
      pos: [-1.45, 1.06, 0.96],
      mat: "glass",
      edgeThreshold: 16,
    });

    // Crisp pitched roof slab coping & #FFE600 architectural accent rim
    addArchPart(frontWingGroup, new THREE.BoxGeometry(3.16, 0.14, 2.34), {
      pos: [-1.52, 2.78, 0.96],
      rot: [0, 0, -0.12],
      mat: "concrete",
      isAccent: true,
    });

    // Clean curtain-wall mullions on front and left angled faces
    addLineDetail(
      frontWingGroup,
      createFacadeGridGeometry(2.74, 1.56, 8, 5),
      { pos: [-1.45, 1.88, 2.08] }
    );
    addLineDetail(
      frontWingGroup,
      createFacadeGridGeometry(2.14, 1.66, 6, 5),
      { pos: [-2.94, 1.94, 0.96], rot: [0, Math.PI / 2, 0] }
    );

    // Physical 3D Diagonal Structural A-Frame / Chevron Steel Bracing (Front Face)
    addDiagonalBeam(
      frontWingGroup,
      [-2.82, 1.08, 2.1],
      [-2.05, 2.86, 2.1],
      0.13,
      0.14,
      true
    );
    addDiagonalBeam(
      frontWingGroup,
      [-2.05, 2.86, 2.1],
      [-1.36, 1.08, 2.1],
      0.12,
      0.14,
      false
    );
    addDiagonalBeam(
      frontWingGroup,
      [-1.36, 1.08, 2.1],
      [-0.65, 2.66, 2.1],
      0.12,
      0.14,
      false
    );
    addDiagonalBeam(
      frontWingGroup,
      [-0.65, 2.66, 2.1],
      [-0.04, 1.08, 2.1],
      0.13,
      0.14,
      true
    );

    // Physical 3D Diagonal Structural Bracing (Left Side Face)
    addDiagonalBeam(
      frontWingGroup,
      [-2.96, 1.08, 1.98],
      [-2.96, 2.84, 1.02],
      0.12,
      0.13,
      true
    );
    addDiagonalBeam(
      frontWingGroup,
      [-2.96, 2.84, 1.02],
      [-2.96, 1.08, -0.08],
      0.12,
      0.13,
      false
    );

    // Bold Projecting Entrance Portico Canopy + Thick Rectangular Piers
    addArchPart(frontWingGroup, new THREE.BoxGeometry(2.75, 0.2, 1.02), {
      pos: [-0.72, 1.1, 2.38],
      mat: "concrete",
      isAccent: true,
    });
    addArchPart(frontWingGroup, new THREE.BoxGeometry(2.58, 0.08, 0.88), {
      pos: [-0.72, 0.98, 2.38],
      mat: "mid",
    });
    addArchPart(frontWingGroup, new THREE.BoxGeometry(0.18, 0.98, 0.2), {
      pos: [-1.88, 0.65, 2.74],
      mat: "concrete",
    });
    addArchPart(frontWingGroup, new THREE.BoxGeometry(0.18, 0.98, 0.2), {
      pos: [0.46, 0.65, 2.74],
      mat: "concrete",
    });

    // ------------------------------------------------------------------
    // 3. Signature Twin Towers + Central Glass Atrium + Open Crown Cages
    // ------------------------------------------------------------------
    const twinTowersGroup = new THREE.Group();
    // Recessed central glass atrium spine linking the two towers
    addArchPart(twinTowersGroup, new THREE.BoxGeometry(0.56, 4.15, 0.66), {
      pos: [-0.25, 2.25, -0.78],
      mat: "glass",
    });
    addLineDetail(
      twinTowersGroup,
      createFacadeGridGeometry(0.5, 3.9, 3, 14),
      { pos: [-0.25, 2.25, -0.44] }
    );

    const towerXs = [-0.92, 0.42];
    towerXs.forEach((tx) => {
      // Main tower concrete shaft
      addArchPart(twinTowersGroup, new THREE.BoxGeometry(0.84, 4.45, 0.88), {
        pos: [tx, 2.4, -0.78],
        mat: "concrete",
      });
      // Vertical recessed glass slit strip on tower front & side
      addArchPart(twinTowersGroup, new THREE.BoxGeometry(0.28, 4.1, 0.06), {
        pos: [tx, 2.32, -0.32],
        mat: "glass",
      });
      // Tower horizontal architectural fin rings
      for (let lv = 0; lv < 7; lv++) {
        addArchPart(twinTowersGroup, new THREE.BoxGeometry(0.92, 0.06, 0.94), {
          pos: [tx, 0.8 + lv * 0.56, -0.78],
          mat: "mid",
        });
      }

      // Open Hollow Crown Cage at Tower Summit
      const crownBaseY = 4.62;
      const postOffsets: Array<[number, number]> = [
        [-0.33, -0.34],
        [0.33, -0.34],
        [-0.33, 0.34],
        [0.33, 0.34],
      ];
      postOffsets.forEach(([ox, oz]) => {
        addArchPart(twinTowersGroup, new THREE.BoxGeometry(0.15, 0.84, 0.15), {
          pos: [tx + ox, crownBaseY + 0.42, -0.78 + oz],
          mat: "concrete",
        });
      });
      // Heavy crown ring roof frame + #FFE600 skylight highlight
      addArchPart(twinTowersGroup, new THREE.BoxGeometry(0.88, 0.14, 0.92), {
        pos: [tx, crownBaseY + 0.88, -0.78],
        mat: "concrete",
        isAccent: true,
      });
      addArchPart(twinTowersGroup, new THREE.BoxGeometry(0.56, 0.18, 0.56), {
        pos: [tx, crownBaseY + 0.36, -0.78],
        mat: "glass",
      });
    });

    // ------------------------------------------------------------------
    // 4. Stepped Multi-Story Academic Wing (Deep Recessed Window Bays)
    // ------------------------------------------------------------------
    const mainSlabGroup = new THREE.Group();
    // Rear 9-story main spine
    addArchPart(mainSlabGroup, new THREE.BoxGeometry(3.35, 4.05, 1.68), {
      pos: [1.75, 2.2, -0.82],
      mat: "mid",
    });
    // Rooftop mechanical/stair penthouse band
    addArchPart(mainSlabGroup, new THREE.BoxGeometry(2.6, 0.35, 1.05), {
      pos: [1.75, 4.38, -0.92],
      mat: "concrete",
    });

    // Forward 6-story stepped wing with deep window bays
    addArchPart(mainSlabGroup, new THREE.BoxGeometry(2.75, 2.75, 1.32), {
      pos: [1.75, 1.56, 0.38],
      mat: "glass",
    });
    // Horizontal projecting floor slab ledges (7 levels)
    for (let fl = 0; fl < 7; fl++) {
      addArchPart(mainSlabGroup, new THREE.BoxGeometry(2.86, 0.1, 1.42), {
        pos: [1.75, 0.38 + fl * 0.42, 0.38],
        mat: "concrete",
      });
    }
    // Vertical concrete bay pilasters framing the glass facade
    for (let col = 0; col < 6; col++) {
      addArchPart(mainSlabGroup, new THREE.BoxGeometry(0.11, 2.76, 1.4), {
        pos: [0.46 + col * 0.51, 1.56, 0.38],
        mat: "mid",
      });
    }
    // Upper exposed floors (floors 7-9) glass curtain wall + louvers
    addArchPart(mainSlabGroup, new THREE.BoxGeometry(3.12, 1.05, 0.08), {
      pos: [1.75, 3.55, 0.05],
      mat: "glass",
    });
    addLineDetail(
      mainSlabGroup,
      createFacadeGridGeometry(3.05, 1.0, 8, 3),
      { pos: [1.75, 3.55, 0.1] }
    );
    // Rear window mullions
    addLineDetail(
      mainSlabGroup,
      createFacadeGridGeometry(3.2, 3.7, 10, 8),
      { pos: [1.75, 2.2, -1.67] }
    );

    // ------------------------------------------------------------------
    // 5. Far-Right Curved Cylindrical Wing (Glass + 8 Floor Rings)
    // ------------------------------------------------------------------
    const curvedWingGroup = new THREE.Group();
    addArchPart(
      curvedWingGroup,
      new THREE.CylinderGeometry(1.06, 1.06, 3.75, 24, 1),
      { pos: [3.15, 2.06, -0.58], mat: "glass", edgeThreshold: 22 }
    );
    // Projecting horizontal floor cornice rings + top #FFE600 parapet
    for (let r = 0; r < 8; r++) {
      addArchPart(
        curvedWingGroup,
        new THREE.CylinderGeometry(1.12, 1.12, 0.08, 24, 1),
        {
          pos: [3.15, 0.44 + r * 0.48, -0.58],
          mat: "concrete",
          isAccent: r === 7,
          edgeThreshold: 24,
        }
      );
    }
    // Curved rooftop mechanical core
    addArchPart(
      curvedWingGroup,
      new THREE.CylinderGeometry(0.68, 0.68, 0.34, 18, 1),
      { pos: [3.15, 4.08, -0.58], mat: "mid", edgeThreshold: 24 }
    );

    worldPivot.add(
      plinthGroup,
      frontWingGroup,
      twinTowersGroup,
      mainSlabGroup,
      curvedWingGroup
    );

    solidMeshesRef.current = solidMeshes;
    edgeLinesRef.current = edgeLines;

    // ------------------------------------------------------------------
    // 6. Ambient Motion: Horizontal Scan Plane & Orbiting Science Nodes
    // ------------------------------------------------------------------
    const scanGroup = new THREE.Group();
    const scanPlaneGeo = registerDisposable(new THREE.PlaneGeometry(8.2, 5.8));
    const scanPlaneMat = registerDisposable(
      new THREE.MeshBasicMaterial({
        color: 0xffe600,
        transparent: true,
        opacity: 0.09,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const scanPlane = new THREE.Mesh(scanPlaneGeo, scanPlaneMat);
    scanPlane.rotation.x = Math.PI / 2;

    const scanBorderGeo = registerDisposable(
      new THREE.EdgesGeometry(
        registerDisposable(new THREE.BoxGeometry(8.2, 0.02, 5.8))
      )
    );
    const scanBorderMat = registerDisposable(
      new THREE.LineBasicMaterial({
        color: 0xffe600,
        transparent: true,
        opacity: 0.62,
      })
    );
    const scanBorder = new THREE.LineSegments(scanBorderGeo, scanBorderMat);
    scanGroup.add(scanPlane, scanBorder);
    scanGroup.position.y = 1.6;
    if (prefersReducedMotion) {
      scanGroup.visible = false;
    }
    worldPivot.add(scanGroup);

    const particleCount = 72;
    const particlePos = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const radius = 3.6 + Math.random() * 2.5;
      const theta = Math.random() * Math.PI * 2;
      particlePos[i * 3] = Math.cos(theta) * radius;
      particlePos[i * 3 + 1] = 0.6 + Math.random() * 4.8;
      particlePos[i * 3 + 2] = Math.sin(theta) * radius;
    }
    const particleGeo = registerDisposable(new THREE.BufferGeometry());
    particleGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(particlePos, 3)
    );
    const particleMat = registerDisposable(
      new THREE.PointsMaterial({
        color: 0xffe600,
        size: 0.08,
        transparent: true,
        opacity: 0.78,
      })
    );
    const particles = new THREE.Points(particleGeo, particleMat);
    if (prefersReducedMotion) {
      particles.visible = false;
    }
    worldPivot.add(particles);

    const assemblies: BuildingAssembly[] = [
      {
        group: plinthGroup,
        explodedOffset: new THREE.Vector3(0, -0.35, 0),
        delay: 0,
      },
      {
        group: frontWingGroup,
        explodedOffset: new THREE.Vector3(-0.95, 0.28, 1.25),
        delay: 0.08,
      },
      {
        group: mainSlabGroup,
        explodedOffset: new THREE.Vector3(0.7, 0.35, -0.8),
        delay: 0.16,
      },
      {
        group: twinTowersGroup,
        explodedOffset: new THREE.Vector3(-0.22, 1.35, -0.38),
        delay: 0.24,
      },
      {
        group: curvedWingGroup,
        explodedOffset: new THREE.Vector3(1.35, 0.45, -0.18),
        delay: 0.32,
      },
    ];

    if (!prefersReducedMotion) {
      assemblies.forEach((a) => {
        a.group.position.set(0, -2.0, 0);
        a.group.scale.setScalar(0.75);
      });
    }

    // ------------------------------------------------------------------
    // ResizeObserver & Visibility/Intersection Loop Pausing
    // ------------------------------------------------------------------
    const handleResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(getRenderPixelRatio());
      renderer.setSize(w, h, false);
    };
    handleResize();

    let isVisibleInViewport = true;
    let isTabVisible = !document.hidden;
    let resumeRenderLoop = () => {};
    const io = new IntersectionObserver(
      ([entry]) => {
        isVisibleInViewport = entry ? entry.isIntersecting : true;
        if (isVisibleInViewport && isTabVisible) {
          resumeRenderLoop();
        }
      },
      { threshold: 0.05 }
    );
    io.observe(container);

    const onVisibilityChange = () => {
      isTabVisible = !document.hidden;
      if (isVisibleInViewport && isTabVisible) {
        resumeRenderLoop();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    let targetScrollRatio = Math.max(
      0,
      Math.min(1.2, window.scrollY / Math.max(1, window.innerHeight))
    );
    let smoothScrollRatio = targetScrollRatio;
    const onScroll = () => {
      targetScrollRatio = Math.max(
        0,
        Math.min(1.2, window.scrollY / Math.max(1, window.innerHeight))
      );
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    // ------------------------------------------------------------------
    // Animation Loop (On-demand under prefers-reduced-motion)
    // ------------------------------------------------------------------
    let rafId = 0;
    let assemblyStartMs: number | null = prefersReducedMotion ? 0 : null;
    let prevTimeMs = performance.now();

    const stepAndRender = (nowMs: number) => {
      const dt = Math.min(0.05, (nowMs - prevTimeMs) / 1000);
      prevTimeMs = nowMs;

      if (replayAssemblyRef.current && !prefersReducedMotion) {
        replayAssemblyRef.current = false;
        assemblyStartMs = nowMs;
        assemblies.forEach((a) => {
          a.group.position.set(0, -2.0, 0);
          a.group.scale.setScalar(0.75);
        });
      }

      if (assemblyStartMs === null && introDoneRef.current) {
        assemblyStartMs = nowMs;
      }

      const elapsedSec =
        assemblyStartMs === null
          ? 0
          : Math.max(0, (nowMs - assemblyStartMs) / 1000);

      for (const a of assemblies) {
        const progress = prefersReducedMotion
          ? 1
          : assemblyStartMs === null
            ? 0
            : Math.max(0, Math.min(1, (elapsedSec - a.delay) / 0.95));
        const eased = easeOutCubic(progress);

        const baseY = (1 - eased) * -2.0;
        const baseScale = 0.75 + eased * 0.25;
        a.group.scale.setScalar(baseScale);

        const targetX = explodedRef.current ? a.explodedOffset.x : 0;
        const targetY = baseY + (explodedRef.current ? a.explodedOffset.y : 0);
        const targetZ = explodedRef.current ? a.explodedOffset.z : 0;

        const lerpFactor = prefersReducedMotion ? 1 : Math.min(1, dt * 8);
        a.group.position.x += (targetX - a.group.position.x) * lerpFactor;
        a.group.position.y += (targetY - a.group.position.y) * lerpFactor;
        a.group.position.z += (targetZ - a.group.position.z) * lerpFactor;
      }

      // Smooth Zoom Interpolation + Responsive Aspect Fit & Exploded Pullback + Scroll Orbit
      const scrollLerp = prefersReducedMotion ? 1 : Math.min(1, dt * 7);
      if (!prefersReducedMotion) {
        smoothScrollRatio +=
          (targetScrollRatio - smoothScrollRatio) * scrollLerp;
      } else {
        smoothScrollRatio = 0;
      }

      const zoomLerp = prefersReducedMotion ? 1 : Math.min(1, dt * 8);
      currentZoom += (targetZoomRef.current - currentZoom) * zoomLerp;
      const targetExplodeZoom = explodedRef.current ? 0.86 : 1.0;
      currentExplodeZoom +=
        (targetExplodeZoom - currentExplodeZoom) * zoomLerp;
      camera.position.y = 2.65 + smoothScrollRatio * 0.85;
      camera.position.z =
        (BASE_CAM_Z * getAspectScale()) / (currentZoom * currentExplodeZoom);
      camera.lookAt(0, 2.05, 0);

      // Smooth Preset Lerp or Inertia Orbit
      const rot = rotStateRef.current;
      const targetPose = targetCameraPoseRef.current;
      if (targetPose) {
        const diffY = Math.atan2(
          Math.sin(targetPose.rotY - rot.rotY),
          Math.cos(targetPose.rotY - rot.rotY)
        );
        const diffX = targetPose.rotX - rot.rotX;
        const poseLerp = prefersReducedMotion ? 1 : Math.min(1, dt * 6.5);
        rot.rotY += diffY * poseLerp;
        rot.rotX += diffX * poseLerp;
        if (Math.abs(diffY) < 0.005 && Math.abs(diffX) < 0.005) {
          rot.rotY = targetPose.rotY;
          rot.rotX = targetPose.rotX;
          targetCameraPoseRef.current = null;
        }
      } else if (!rot.dragging) {
        rot.rotY += rot.velY;
        rot.rotX += rot.velX;
        rot.velY *= prefersReducedMotion ? 0 : 0.92;
        rot.velX *= prefersReducedMotion ? 0 : 0.92;
        rot.rotX = Math.max(MIN_PITCH, Math.min(MAX_PITCH, rot.rotX));

        if (
          !prefersReducedMotion &&
          nowMs - rot.lastInteractAt > 2200 &&
          Math.abs(rot.velY) < 0.001
        ) {
          rot.rotY += dt * 0.16;
        }
      }

      worldPivot.rotation.y = rot.rotY + smoothScrollRatio * 0.95;
      worldPivot.rotation.x = rot.rotX;

      if (!prefersReducedMotion) {
        outerCompassGroup.rotation.y += dt * 0.12;
        innerCompassGroup.rotation.y -= dt * 0.16;
        particles.rotation.y += dt * 0.06;

        const scanWave = (Math.sin(nowMs * 0.00135) + 1) * 0.5;
        scanGroup.position.y = 0.3 + scanWave * 5.0;
        scanPlaneMat.opacity = 0.055 + Math.sin(scanWave * Math.PI) * 0.065;
      }

      renderer.render(scene, camera);
    };

    const scheduleSingleRender = () => {
      if (!prefersReducedMotion || rafId) return;
      rafId = window.requestAnimationFrame((nowMs) => {
        rafId = 0;
        stepAndRender(nowMs);
      });
    };

    const animate = (nowMs: number) => {
      if (!isVisibleInViewport || !isTabVisible) {
        rafId = 0;
        prevTimeMs = nowMs;
        return;
      }
      rafId = window.requestAnimationFrame(animate);
      stepAndRender(nowMs);
    };

    resumeRenderLoop = () => {
      if (
        prefersReducedMotion ||
        !isVisibleInViewport ||
        !isTabVisible ||
        rafId
      ) {
        return;
      }
      prevTimeMs = performance.now();
      rafId = window.requestAnimationFrame(animate);
    };

    const onViewportResize = () => {
      handleResize();
      scheduleSingleRender();
    };
    const reducedAwareResizeObserver = new ResizeObserver(onViewportResize);
    reducedAwareResizeObserver.observe(container);

    if (prefersReducedMotion) {
      requestRenderRef.current = scheduleSingleRender;
      stepAndRender(performance.now());
    } else {
      requestRenderRef.current = null;
      if (isVisibleInViewport && isTabVisible) {
        rafId = window.requestAnimationFrame(animate);
      }
    }

    return () => {
      requestRenderRef.current = null;
      if (rafId) window.cancelAnimationFrame(rafId);
      reducedAwareResizeObserver.disconnect();
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    targetCameraPoseRef.current = null;
    setActivePreset(null);
    const rot = rotStateRef.current;
    rot.dragging = true;
    rot.lastX = e.clientX;
    rot.lastY = e.clientY;
    rot.velY = 0;
    rot.velX = 0;
    rot.pointerType = e.pointerType;
    rot.lastInteractAt = performance.now();
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rot = rotStateRef.current;
    if (!rot.dragging) return;
    const dx = e.clientX - rot.lastX;
    const dy = e.clientY - rot.lastY;
    rot.lastX = e.clientX;
    rot.lastY = e.clientY;

    const yawDelta = dx * 0.0085;
    rot.rotY += yawDelta;
    rot.velY = yawDelta * 0.65;

    if (rot.pointerType === "mouse") {
      const pitchDelta = dy * 0.0055;
      rot.rotX = Math.max(MIN_PITCH, Math.min(MAX_PITCH, rot.rotX + pitchDelta));
      rot.velX = pitchDelta * 0.5;
    }
    rot.lastInteractAt = performance.now();
    requestRenderRef.current?.();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const rot = rotStateRef.current;
    if (!rot.dragging) return;
    rot.dragging = false;
    rot.lastInteractAt = performance.now();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  if (webglFailed) {
    return (
      <div className="w-full flex justify-center lg:justify-end">
        <img
          src="/assets/bsc-blueprint.webp"
          alt="ภาพเส้นสายสถาปัตยกรรมอาคารศูนย์วิทยาศาสตร์ คณะวิทยาศาสตร์ ม.อ."
          loading="lazy"
          decoding="async"
          className="w-full max-w-xl h-auto max-h-[34vh] sm:max-h-[44vh] lg:max-h-[54vh] object-contain mix-blend-multiply opacity-90 select-none"
        />
      </div>
    );
  }

  return (
    <div className="relative w-full min-h-[350px] sm:h-[440px] lg:h-[530px] flex flex-col">
      {/* Top-Right Zoom +/- Controls (No wheel hijacking) */}
      <div className="absolute top-1 right-1 z-10 inline-flex border border-[var(--border-light)] bg-white/90 divide-x divide-black/15 backdrop-blur-sm">
        <button
          type="button"
          onClick={() => handleZoomStep(ZOOM_STEP)}
          disabled={zoom >= MAX_ZOOM}
          aria-label="ซูมเข้า"
          title="ซูมเข้า"
          className="flex h-11 w-11 sm:h-10 sm:w-10 items-center justify-center text-[var(--ink-primary)] hover:bg-[var(--accent)] disabled:opacity-35 transition-colors duration-150"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => handleZoomStep(-ZOOM_STEP)}
          disabled={zoom <= MIN_ZOOM}
          aria-label="ซูมออก"
          title="ซูมออก"
          className="flex h-11 w-11 sm:h-10 sm:w-10 items-center justify-center text-[var(--ink-primary)] hover:bg-[var(--accent)] disabled:opacity-35 transition-colors duration-150"
        >
          <Minus className="h-4 w-4" />
        </button>
      </div>

      {/* Interactive WebGL Viewport */}
      <div
        ref={containerRef}
        role="img"
        aria-label="โมเดล 3 มิติ อาคารศูนย์วิทยาศาสตร์ คณะวิทยาศาสตร์ ม.อ. หมุนดูรอบทิศทางได้"
        style={{ touchAction: "pan-y" }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleResetView}
        className="w-full flex-1 cursor-grab active:cursor-grabbing select-none"
      />

      {/* Compact Architectural HUD Control Bar */}
      <div className="relative z-10 pt-2 flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap sm:overflow-visible items-center justify-start sm:justify-center lg:justify-end gap-1.5">
        <div
          role="group"
          aria-label="สลับมุมกล้องด่วน"
          className="inline-flex shrink-0 border border-[var(--border-light)] bg-[var(--bg-card)] divide-x divide-black/15"
        >
          {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((presetId) => {
            const active = activePreset === presetId;
            return (
              <button
                key={presetId}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelectPreset(presetId)}
                className={`min-h-[44px] sm:min-h-[38px] px-2.5 py-1.5 font-display text-xs whitespace-nowrap transition-colors duration-150 ${
                  active
                    ? "bg-[var(--bg-ink)] text-[var(--accent)] font-semibold"
                    : "text-[var(--ink-primary)] hover:bg-[var(--bg-paper)]"
                }`}
              >
                {CAMERA_PRESETS[presetId].label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          aria-pressed={exploded}
          onClick={() => setExploded((prev) => !prev)}
          className={`inline-flex shrink-0 whitespace-nowrap min-h-[44px] sm:min-h-[38px] items-center gap-1.5 border px-3 py-1.5 font-display text-xs font-medium active:scale-[0.97] transition-[transform,background-color,color,border-color] duration-150 ${
            exploded
              ? "border-[var(--ink-primary)] bg-[var(--accent)] text-[var(--ink-primary)] font-semibold"
              : "border-[var(--border-light)] bg-[var(--bg-card)] text-[var(--ink-primary)] hover:border-[var(--ink-primary)]"
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          <span>แยกชิ้นส่วน</span>
        </button>

        <button
          type="button"
          aria-pressed={wireframeMode}
          onClick={() => setWireframeMode((prev) => !prev)}
          className={`inline-flex shrink-0 whitespace-nowrap min-h-[44px] sm:min-h-[38px] items-center gap-1.5 border px-3 py-1.5 font-display text-xs font-medium active:scale-[0.97] transition-[transform,background-color,color,border-color] duration-150 ${
            wireframeMode
              ? "border-[var(--ink-primary)] bg-[var(--bg-ink)] text-[var(--accent)] font-semibold"
              : "border-[var(--border-light)] bg-[var(--bg-card)] text-[var(--ink-primary)] hover:border-[var(--ink-primary)]"
          }`}
        >
          <Box className="h-3.5 w-3.5" />
          <span>โครงเส้น CAD</span>
        </button>

        <button
          type="button"
          onClick={handleResetView}
          aria-label="รีเซ็ตมุมมอง"
          title="รีเซ็ตมุมมอง"
          className="inline-flex shrink-0 min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-0 items-center justify-center gap-1.5 border border-[var(--border-light)] bg-[var(--bg-card)] px-2.5 py-1.5 font-display text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--ink-primary)] hover:text-[var(--ink-primary)] active:scale-[0.97] transition-[transform,border-color,color] duration-150"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">รีเซ็ต</span>
        </button>
      </div>
    </div>
  );
}
