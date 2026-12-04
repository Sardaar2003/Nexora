import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface HubLocation {
  name: string;
  lat: number;
  lon: number;
  accent: 'violet' | 'cyan';
}

const GLOBAL_HUBS: HubLocation[] = [
  { name: 'New York', lat: 40.7, lon: -74.0, accent: 'cyan' },
  { name: 'San Francisco', lat: 37.7, lon: -122.4, accent: 'violet' },
  { name: 'Toronto', lat: 43.6, lon: -79.4, accent: 'violet' },
  { name: 'Sao Paulo', lat: -23.5, lon: -46.6, accent: 'cyan' },
  { name: 'London', lat: 51.5, lon: -0.1, accent: 'cyan' },
  { name: 'Frankfurt', lat: 50.1, lon: 8.6, accent: 'violet' },
  { name: 'Amsterdam', lat: 52.3, lon: 4.9, accent: 'cyan' },
  { name: 'Madrid', lat: 40.4, lon: -3.7, accent: 'violet' },
  { name: 'Lagos', lat: 6.5, lon: 3.4, accent: 'violet' },
  { name: 'Johannesburg', lat: -26.2, lon: 28.0, accent: 'cyan' },
  { name: 'Dubai', lat: 25.2, lon: 55.3, accent: 'cyan' },
  { name: 'Mumbai', lat: 19.0, lon: 72.8, accent: 'cyan' },
  { name: 'Bengaluru', lat: 12.9, lon: 77.6, accent: 'violet' },
  { name: 'Singapore', lat: 1.35, lon: 103.8, accent: 'cyan' },
  { name: 'Hong Kong', lat: 22.3, lon: 114.1, accent: 'violet' },
  { name: 'Tokyo', lat: 35.6, lon: 139.7, accent: 'cyan' },
  { name: 'Seoul', lat: 37.5, lon: 127.0, accent: 'violet' },
  { name: 'Sydney', lat: -33.8, lon: 151.2, accent: 'cyan' },
];

const ARC_PAIRS: [number, number][] = [
  [0, 4], [0, 1], [0, 3], [0, 5], [1, 15], [1, 17], [2, 4], [3, 4],
  [3, 9], [4, 5], [4, 10], [4, 11], [4, 8], [5, 11], [5, 13], [6, 15],
  [7, 3], [8, 10], [9, 11], [10, 11], [10, 13], [11, 13], [11, 15],
  [12, 13], [13, 15], [13, 17], [14, 15], [15, 17], [16, 1],
];

// Convert geographic latitude/longitude (degrees) to 3D sphere position
function latLonToVec3(lat: number, lon: number, radius: number): THREE.Vector3 {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const theta = THREE.MathUtils.degToRad(lon + 180);
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

// Lightweight continental silhouette approximation for clean dotted landmass visual
function isLandApprox(lat: number, lon: number): boolean {
  // North America
  if (lat >= 15 && lat <= 68 && lon >= -165 && lon <= -55) {
    if (lat < 28 && lon < -112) return false;
    if (lat < 30 && lon > -80) return false;
    if (lat > 55 && lon > -90 && lon < -75) return false;
    return true;
  }
  // Greenland
  if (lat >= 60 && lat <= 82 && lon >= -55 && lon <= -18) return true;
  // South America
  if (lat >= -54 && lat <= 13 && lon >= -81 && lon <= -34) {
    if (lat < -22 && lon > -52) return false;
    if (lat > -5 && lon < -78) return false;
    return true;
  }
  // Europe
  if (lat >= 36 && lat <= 70 && lon >= -10 && lon <= 42) {
    if (lat < 42 && lon > 28) return false;
    return true;
  }
  // Africa
  if (lat >= -35 && lat <= 36 && lon >= -18 && lon <= 52) {
    if (lat < 5 && lon < 8) return false;
    if (lat > 12 && lon > 42) return false;
    if (lat < -15 && lon > 38) return false;
    return true;
  }
  // Asia + Middle East + India
  if (lat >= 8 && lat <= 72 && lon >= 40 && lon <= 145) {
    if (lat < 22 && lon > 58 && lon < 68) return false;
    if (lat < 20 && lon > 82 && lon < 94) return false;
    if (lat < 16 && lon > 109 && lon < 119) return false;
    return true;
  }
  // SE Asia / Indonesia / Japan
  if (lat >= -8 && lat <= 8 && lon >= 95 && lon <= 140) return Math.sin(lon * 0.4) > -0.1;
  if (lat >= 30 && lat <= 45 && lon >= 129 && lon <= 146) return true;
  // Australia
  if (lat >= -40 && lat <= -11 && lon >= 113 && lon <= 154) return true;

  return false;
}

export const Nexora3DScene: React.FC = React.memo(() => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = window.innerWidth;
    const height = window.innerHeight;

    // 1. Renderer
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x040712, 1);
    container.appendChild(renderer.domElement);

    // 2. Scene & Camera
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.35, 6.4);

    // Master globe group
    const globeGroup = new THREE.Group();
    globeGroup.rotation.z = 0.18; // Subtle axial tilt
    globeGroup.rotation.y = -1.1; // Face Americas / Europe / Asia nicely
    scene.add(globeGroup);

    const GLOBE_RADIUS = 2.15;

    // 3. Smooth Obsidian-Indigo Core Sphere with Fresnel Rim Shader
    const coreGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 0.992, 64, 64);
    const coreMat = new THREE.ShaderMaterial({
      uniforms: {
        uDeepColor: { value: new THREE.Color('#070b1a') },
        uMidColor: { value: new THREE.Color('#13193a') },
        uRimViolet: { value: new THREE.Color('#7c3aed') },
        uRimCyan: { value: new THREE.Color('#22d3ee') },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying vec3 vWorldNormal;
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewPos = -mvPosition.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uDeepColor;
        uniform vec3 uMidColor;
        uniform vec3 uRimViolet;
        uniform vec3 uRimCyan;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying vec3 vWorldNormal;
        void main() {
          vec3 viewDir = normalize(vViewPos);
          float ndotv = clamp(dot(normalize(vNormal), viewDir), 0.0, 1.0);
          float fresnel = pow(1.0 - ndotv, 2.8);
          float lightGrad = clamp(dot(normalize(vNormal), normalize(vec3(-0.6, 0.65, 0.7))), 0.0, 1.0);

          vec3 base = mix(uDeepColor, uMidColor, lightGrad * 0.85);
          vec3 rimTint = mix(uRimViolet, uRimCyan, smoothstep(-0.6, 0.7, vWorldNormal.x));
          vec3 color = base + rimTint * fresnel * 0.78;
          gl_FragColor = vec4(color, 0.98);
        }
      `,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    globeGroup.add(coreMesh);

    // 4. Outer Volumetric Atmosphere Halo
    const atmoGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.15, 64, 64);
    const atmoMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColorA: { value: new THREE.Color('#7c3aed') },
        uColorB: { value: new THREE.Color('#06b6d4') },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying vec3 vPos;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewPos = -mvPos.xyz;
          vPos = position;
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying vec3 vPos;
        void main() {
          float rim = clamp(-dot(normalize(vNormal), normalize(vViewPos)), 0.0, 1.0);
          float intensity = pow(rim, 2.4) * 1.35;
          vec3 tint = mix(uColorA, uColorB, smoothstep(-2.0, 2.0, vPos.x + vPos.y * 0.4));
          gl_FragColor = vec4(tint, clamp(intensity, 0.0, 0.85));
        }
      `,
    });
    const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
    globeGroup.add(atmoMesh);

    // 5. High-Res Dotted Globe Landmass Lattice (Fibonacci Sphere)
    const DOT_COUNT = 5200;
    const dotPositions: number[] = [];
    const dotColors: number[] = [];
    const dotSizes: number[] = [];

    const landViolet = new THREE.Color('#a78bfa');
    const landCyan = new THREE.Color('#38bdf8');
    const oceanDim = new THREE.Color('#253058');

    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < DOT_COUNT; i++) {
      const y = 1 - (i / (DOT_COUNT - 1)) * 2;
      const rSlice = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * i;
      const x = Math.cos(theta) * rSlice;
      const z = Math.sin(theta) * rSlice;

      const lat = THREE.MathUtils.radToDeg(Math.asin(y));
      const lon = THREE.MathUtils.radToDeg(Math.atan2(z, -x)) - 180;
      const normLon = ((lon + 540) % 360) - 180;
      const isLand = isLandApprox(lat, normLon);

      // Keep all land dots and a sparse subtle set of ocean dots for clean spatial form
      if (!isLand && i % 4 !== 0) continue;

      const pos = new THREE.Vector3(x, y, z).multiplyScalar(GLOBE_RADIUS * 1.004);
      dotPositions.push(pos.x, pos.y, pos.z);

      if (isLand) {
        const mixT = 0.5 + 0.5 * Math.sin((normLon * 0.03) + lat * 0.04);
        const col = landViolet.clone().lerp(landCyan, mixT * 0.72);
        dotColors.push(col.r, col.g, col.b);
        dotSizes.push(1.0);
      } else {
        dotColors.push(oceanDim.r, oceanDim.g, oceanDim.b);
        dotSizes.push(0.45);
      }
    }

    const dotsGeo = new THREE.BufferGeometry();
    dotsGeo.setAttribute('position', new THREE.Float32BufferAttribute(dotPositions, 3));
    dotsGeo.setAttribute('color', new THREE.Float32BufferAttribute(dotColors, 3));
    dotsGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(dotSizes, 1));

    const dotsMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      uniforms: {
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: `
        attribute float aSize;
        varying vec3 vColor;
        varying float vDepth;
        uniform float uPixelRatio;
        void main() {
          vColor = color;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          vDepth = clamp((-mvPosition.z - 3.5) / 5.5, 0.0, 1.0);
          gl_PointSize = (18.0 * aSize * uPixelRatio) / -mvPosition.z;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vDepth;
        void main() {
          float dist = length(gl_PointCoord - vec2(0.5));
          if (dist > 0.5) discard;
          float alpha = smoothstep(0.5, 0.12, dist) * (0.95 - vDepth * 0.65);
          gl_FragColor = vec4(vColor, alpha);
        }
      `,
    });
    const dotsPoints = new THREE.Points(dotsGeo, dotsMat);
    globeGroup.add(dotsPoints);

    // 6. Subtle Latitude / Longitude Wireframe Rings
    const gridGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.001, 24, 16);
    const gridMat = new THREE.MeshBasicMaterial({
      color: 0x4f46e5,
      wireframe: true,
      transparent: true,
      opacity: 0.055,
    });
    const gridMesh = new THREE.Mesh(gridGeo, gridMat);
    globeGroup.add(gridMesh);

    // 7. Global Order Hub Beacons + Pulsing Surface Rings
    const hubVectors = GLOBAL_HUBS.map((h) => latLonToVec3(h.lat, h.lon, GLOBE_RADIUS * 1.008));
    const hubPinGeo = new THREE.SphereGeometry(0.028, 12, 12);
    const hubRingGeo = new THREE.RingGeometry(0.04, 0.062, 24);
    const pulseRings: { mesh: THREE.Mesh; phase: number }[] = [];

    GLOBAL_HUBS.forEach((hub, idx) => {
      const pos = hubVectors[idx];
      const colorHex = hub.accent === 'cyan' ? 0x22d3ee : 0xa78bfa;

      const pinMat = new THREE.MeshBasicMaterial({ color: colorHex });
      const pin = new THREE.Mesh(hubPinGeo, pinMat);
      pin.position.copy(pos);
      globeGroup.add(pin);

      const ringMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.6,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(hubRingGeo, ringMat);
      ring.position.copy(pos.clone().multiplyScalar(1.003));
      ring.lookAt(pos.clone().multiplyScalar(2));
      globeGroup.add(ring);

      pulseRings.push({ mesh: ring, phase: idx * 0.45 });
    });

    // 8. 3D Elevated Order Execution Arcs & Animated Data Pulses
    interface AnimatedArc {
      curve: THREE.CubicBezierCurve3;
      pulseMesh: THREE.Mesh;
      trailLine: THREE.Line;
      progress: number;
      speed: number;
    }

    const animatedArcs: AnimatedArc[] = [];
    const pulseSphereGeo = new THREE.SphereGeometry(0.026, 10, 10);

    ARC_PAIRS.forEach(([fromIdx, toIdx], idx) => {
      const start = hubVectors[fromIdx];
      const end = hubVectors[toIdx];
      const dist = start.distanceTo(end);
      const altitude = GLOBE_RADIUS + Math.min(1.05, 0.25 + dist * 0.28);

      const ctrl1 = start.clone().lerp(end, 0.33).normalize().multiplyScalar(altitude);
      const ctrl2 = start.clone().lerp(end, 0.67).normalize().multiplyScalar(altitude);
      const curve = new THREE.CubicBezierCurve3(start, ctrl1, ctrl2, end);

      const isCyan = idx % 2 === 0;
      const basePoints = curve.getPoints(48);
      const baseGeo = new THREE.BufferGeometry().setFromPoints(basePoints);
      const baseMat = new THREE.LineBasicMaterial({
        color: isCyan ? 0x22d3ee : 0x8b5cf6,
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const baseLine = new THREE.Line(baseGeo, baseMat);
      globeGroup.add(baseLine);

      // Glowing moving comet tail along the arc
      const tailGeo = new THREE.BufferGeometry();
      const tailPositions = new Float32Array(14 * 3);
      tailGeo.setAttribute('position', new THREE.BufferAttribute(tailPositions, 3));
      const tailMat = new THREE.LineBasicMaterial({
        color: isCyan ? 0x67e8f9 : 0xc4b5fd,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const trailLine = new THREE.Line(tailGeo, tailMat);
      globeGroup.add(trailLine);

      // Bright leading order packet bead
      const pulseMat = new THREE.MeshBasicMaterial({
        color: isCyan ? 0xe0f2fe : 0xf5f3ff,
      });
      const pulseMesh = new THREE.Mesh(pulseSphereGeo, pulseMat);
      globeGroup.add(pulseMesh);

      animatedArcs.push({
        curve,
        pulseMesh,
        trailLine,
        progress: (idx * 0.17) % 1,
        speed: 0.0028 + (idx % 5) * 0.00055,
      });
    });

    // 9. Ambient Deep Space Starfield
    const STAR_COUNT = 550;
    const starPositions = new Float32Array(STAR_COUNT * 3);
    const starColors = new Float32Array(STAR_COUNT * 3);
    for (let i = 0; i < STAR_COUNT; i++) {
      const r = 14 + Math.random() * 24;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const c =
        i % 3 === 0
          ? new THREE.Color('#a78bfa')
          : i % 3 === 1
          ? new THREE.Color('#38bdf8')
          : new THREE.Color('#cbd5e1');
      starColors[i * 3] = c.r;
      starColors[i * 3 + 1] = c.g;
      starColors[i * 3 + 2] = c.b;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.075,
      vertexColors: true,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // 10. Subtle Mouse Parallax & Background Drag-to-Rotate (never affects inputs)
    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    const drag = { active: false, lastX: 0, lastY: 0, velX: 0, velY: 0 };

    const onPointerMove = (e: PointerEvent) => {
      pointer.targetX = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.targetY = (e.clientY / window.innerHeight - 0.5) * 2;
      if (drag.active) {
        const dx = e.clientX - drag.lastX;
        const dy = e.clientY - drag.lastY;
        drag.velY = dx * 0.0045;
        drag.velX = dy * 0.0045;
        globeGroup.rotation.y += drag.velY;
        globeGroup.rotation.x = THREE.MathUtils.clamp(
          globeGroup.rotation.x + drag.velX,
          -0.65,
          0.65
        );
        drag.lastX = e.clientX;
        drag.lastY = e.clientY;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.target === renderer.domElement) {
        drag.active = true;
        drag.lastX = e.clientX;
        drag.lastY = e.clientY;
      }
    };

    const onPointerUp = () => {
      drag.active = false;
    };

    const onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera.aspect = w / h;
      // Pull camera back slightly on narrow portrait screens so the globe frames cleanly
      camera.position.z = w < 640 ? 7.8 : 6.4;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h);
    };
    onResize();

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('resize', onResize);

    // 11. Smooth 60FPS Animation Loop
    let animId = 0;
    const clock = new THREE.Clock();
    const tempVec = new THREE.Vector3();

    const animate = () => {
      const elapsed = clock.getElapsedTime();

      pointer.x += (pointer.targetX - pointer.x) * 0.03;
      pointer.y += (pointer.targetY - pointer.y) * 0.03;

      if (!drag.active) {
        globeGroup.rotation.y += 0.0018 + drag.velY;
        globeGroup.rotation.x = THREE.MathUtils.clamp(
          globeGroup.rotation.x + drag.velX,
          -0.65,
          0.65
        );
        drag.velX *= 0.94;
        drag.velY *= 0.94;
      }

      // Gentle camera parallax
      camera.position.x = pointer.x * 0.35;
      camera.position.y = 0.35 - pointer.y * 0.25;
      camera.lookAt(0, 0, 0);

      stars.rotation.y = elapsed * 0.012;

      // Animate hub surface pulse rings
      for (let i = 0; i < pulseRings.length; i++) {
        const item = pulseRings[i];
        const cycle = (elapsed * 0.65 + item.phase) % 1;
        const s = 1 + cycle * 2.1;
        item.mesh.scale.set(s, s, 1);
        const mat = item.mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - cycle) * 0.65;
      }

      // Animate live order pulses gliding along 3D curves
      for (let i = 0; i < animatedArcs.length; i++) {
        const arc = animatedArcs[i];
        arc.progress = (arc.progress + arc.speed) % 1;

        arc.curve.getPoint(arc.progress, tempVec);
        arc.pulseMesh.position.copy(tempVec);

        const posAttr = arc.trailLine.geometry.getAttribute('position') as THREE.BufferAttribute;
        const segments = posAttr.count;
        const tailSpan = 0.14;
        for (let s = 0; s < segments; s++) {
          const t = Math.max(0, arc.progress - (s / (segments - 1)) * tailSpan);
          arc.curve.getPoint(t, tempVec);
          posAttr.setXYZ(s, tempVec.x, tempVec.y, tempVec.z);
        }
        posAttr.needsUpdate = true;
      }

      renderer.render(scene, camera);
      animId = window.requestAnimationFrame(animate);
    };

    animId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);

      // Thorough GPU cleanup
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 w-full h-full cursor-grab active:cursor-grabbing select-none"
    />
  );
});

Nexora3DScene.displayName = 'Nexora3DScene';
