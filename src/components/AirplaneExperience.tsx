/* eslint-disable react-hooks/immutability */
"use client";

import React, { Suspense, useMemo, useRef, useEffect, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, useGLTF, useProgress } from "@react-three/drei";
import { EffectComposer, Bloom } from "@react-three/postprocessing";
import * as THREE from "three";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const MODEL_URL = "/assets/models/airplane.glb";
const scrollState = { target: 0, current: 0 };

interface HeroSettings {
  heroTitleLine1?: string;
  heroTitleLine2?: string;
  heroTagline?: string;
}

type Vec3 = [number, number, number];

interface FlightProfile {
  scale: number;
  /** Control points of the flight, camera at +Z looking at the origin. */
  path: Vec3[];
  /**
   * Energy height (v²/g at the first point, in scene units). The plane
   * trades speed for height like a real one: it slows towards the top of
   * the climb and picks up speed in the dive. Banking comes from the same
   * number: tan(bank) = curvature · v²/g.
   */
  energy: number;
  /** One aileron roll on the straight part of the climb. */
  roll: { from: number; to: number; turns: number };
  startFov: number;
  endFov: number;
  startCameraZ: number;
  endCameraZ: number;
  cameraY: number;
  smoothing: number;
  /** How much the camera's gaze follows the plane (0 = fixed). */
  follow: number;
}

function getFlightProfile(width: number): FlightProfile {
  const isMobile = width < 640;
  const isTablet = width >= 640 && width < 1024;

  if (isMobile) {
    // Portrait: the screen is tall, so the flight is vertical. The plane
    // starts large under the title, climbs across it and away, goes over
    // the top in a half loop and comes back down at the camera, out at
    // the bottom. It never sits small on top of the letters.
    return {
      scale: 0.085,
      path: [
        [-0.85, -4.4, 1.6],
        [-0.45, -1.6, 0.4],
        [0.25, 1.8, -2.0],
        [0.95, 5.0, -4.6],
        [1.2, 7.2, -7.2],
        [0.75, 8.1, -9.6],
        [0.05, 6.4, -9.4],
        [-0.2, 2.4, -5.6],
        [0.0, -3.6, -0.6],
        [0.05, -15.5, 4.4],
      ],
      energy: 26,
      roll: { from: 0.1, to: 0.36, turns: 1 },
      startFov: 50,
      endFov: 58,
      startCameraZ: 20,
      endCameraZ: 22,
      cameraY: 0.1,
      smoothing: 6.5,
      follow: 0.07,
    };
  }

  const wide = !isTablet;
  const k = wide ? 1 : 0.82;
  // Landscape: the plane leaves from beside the camera, climbs away to the
  // right, rolls once, reverses in a banked wingover far behind the title
  // and dives back past the camera, out at the bottom.
  return {
    scale: wide ? 0.064 : 0.058,
    path: [
      [-1.7 * k, -0.35, wide ? 8.2 : 6.2],
      [-0.9 * k, 0.25, 4.2],
      [0.35 * k, 1.1, -0.6],
      [1.7 * k, 2.2, -5.4],
      [2.55 * k, 2.9, -9.6],
      [2.2 * k, 2.6, -12.6],
      [0.9 * k, 1.5, -12.4],
      [0.15 * k, -0.6, -8.4],
      [0.0, -5.2, -2.6],
      [0.1, wide ? -20 : -16, wide ? 3 : 2],
    ],
    energy: wide ? 15 : 13,
    roll: { from: 0.12, to: 0.4, turns: 1 },
    startFov: wide ? 34 : 43,
    endFov: wide ? 51 : 56,
    startCameraZ: wide ? 12 : 16,
    endCameraZ: wide ? 16.5 : 19.5,
    cameraY: wide ? 0 : 0.04,
    smoothing: 6,
    follow: 0.06,
  };
}

interface FlightSample {
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  /** Load factor in g: 1 in level flight, higher in tight turns. */
  load: number;
}

/**
 * Bakes a flight path into samples evenly spaced in flight time.
 *
 * The path is a centripetal Catmull-Rom spline (no loops or cusps between
 * control points). Along it, speed follows energy conservation
 * (v² = v0² − 2g·Δh) and the attitude of the plane is the one a real,
 * coordinated plane would have: the nose on the velocity, the wings
 * perpendicular to the load (centripetal acceleration plus gravity), so it
 * banks into turns by itself and is upside down at the top of a loop
 * without any keyframed angles. One aileron roll is added on top.
 */
function bakeFlight(profile: FlightProfile, count = 720): FlightSample[] {
  const curve = new THREE.CatmullRomCurve3(
    profile.path.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    "centripetal"
  );
  const fine = 2400;
  const points = curve.getSpacedPoints(fine);
  const length = curve.getLength();
  const ds = length / fine;
  const y0 = points[0].y;
  const minEnergy = profile.energy * 0.18;
  // v²/g at each arc-length sample, floored so the plane never stalls.
  const vv = points.map((p) => Math.max(minEnergy, profile.energy - 2 * (p.y - y0)));
  // Flight time to each sample: dt = ds / v.
  const time = new Float64Array(fine + 1);
  for (let i = 1; i <= fine; i++) {
    time[i] = time[i - 1] + ds / Math.sqrt((vv[i] + vv[i - 1]) / 2);
  }
  const total = time[fine];

  const tangent = (i: number) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(fine, i + 1)];
    return b.clone().sub(a).normalize();
  };

  const samples: FlightSample[] = [];
  const basis = new THREE.Matrix4();
  const origin = new THREE.Vector3();
  let previousUp = new THREE.Vector3(0, 1, 0);
  let j = 0;
  for (let n = 0; n <= count; n++) {
    const target = (n / count) * total;
    while (j < fine - 1 && time[j + 1] < target) j++;
    const span = time[j + 1] - time[j] || 1;
    const f = THREE.MathUtils.clamp((target - time[j]) / span, 0, 1);
    const i = f < 0.5 ? j : j + 1;
    const position = points[j].clone().lerp(points[j + 1], f);

    const forward = tangent(i);
    // Curvature vector dT/ds over a short window, smoothed.
    const w = 10;
    const ahead = tangent(Math.min(fine, i + w));
    const behind = tangent(Math.max(0, i - w));
    const curvature = ahead.sub(behind).divideScalar(2 * w * ds);
    // Load in units of g: centripetal (v²/g · κ) plus 1 g up against gravity.
    const loadVector = curvature.multiplyScalar(vv[i]).add(new THREE.Vector3(0, 1, 0));
    const load = loadVector.length();
    let up = loadVector.clone().sub(forward.clone().multiplyScalar(loadVector.dot(forward)));
    if (up.lengthSq() < 0.04) {
      // Near zero g the load direction means nothing: keep the last attitude.
      up = previousUp.clone().sub(forward.clone().multiplyScalar(previousUp.dot(forward)));
    }
    up.normalize();
    // Never flip between neighbouring samples.
    if (up.dot(previousUp) < 0 && load < 0.6) up.negate();
    previousUp = up.clone();

    const u = n / count;
    const r = profile.roll;
    const rollProgress = THREE.MathUtils.smootherstep(u, r.from, r.to);
    const rollAngle = -rollProgress * r.turns * Math.PI * 2;
    up.applyAxisAngle(forward, rollAngle);

    // The model's nose is −Z and its fin +Y, like a camera: lookAt from
    // the position along the velocity gives the attitude directly.
    basis.lookAt(origin, forward, up);
    const quaternion = new THREE.Quaternion().setFromRotationMatrix(basis);
    if (samples.length && samples[samples.length - 1].quaternion.dot(quaternion) < 0) {
      quaternion.set(-quaternion.x, -quaternion.y, -quaternion.z, -quaternion.w);
    }
    samples.push({ position, quaternion, load });
  }
  return samples;
}

/** Shared with the camera rig so its gaze can follow the plane. */
const planePosition = new THREE.Vector3();

function AirplaneChoreography() {
  const { scene } = useGLTF(MODEL_URL);
  const { size } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const trailRef = useRef<WingTrailsHandle>(null);
  const profile = useMemo(() => getFlightProfile(size.width), [size.width]);
  const samples = useMemo(() => bakeFlight(profile), [profile]);
  const attitude = useRef(new THREE.Quaternion());
  // With reduced motion the flight still follows the scroll (the reader
  // drives it) but nothing moves on its own: no turbulence, no vapour.
  const calm = useMemo(
    () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches,
    []
  );
  const scratch = useMemo(
    () => ({ q: new THREE.Quaternion(), p: new THREE.Vector3(), first: true, t: 0 }),
    []
  );

  useEffect(() => {
    scene.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.material = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color("#ffffff"),
          roughness: 0.2,
          metalness: 0.8,
          clearcoat: 1.0,
          clearcoatRoughness: 0.1,
          envMapIntensity: 1.5,
          emissive: new THREE.Color("#ffffff"),
          emissiveIntensity: 0.03,
        });
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
      }
    });
  }, [scene]);

  useFrame((state, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const dt = Math.min(delta, 0.045);
    scrollState.current = THREE.MathUtils.damp(
      scrollState.current,
      scrollState.target,
      profile.smoothing,
      dt
    );

    const t = THREE.MathUtils.clamp(scrollState.current, 0, 1);
    const at = t * (samples.length - 1);
    const i = Math.min(samples.length - 2, Math.floor(at));
    const f = at - i;
    const a = samples[i];
    const b = samples[i + 1];
    scratch.p.copy(a.position).lerp(b.position, f);
    scratch.q.copy(a.quaternion).slerp(b.quaternion, f);
    const load = THREE.MathUtils.lerp(a.load, b.load, f);

    group.position.copy(scratch.p);
    // The attitude follows the baked one through a short lag, like the
    // inertia of a real airframe: a fast flick of the scroll never snaps
    // the plane round.
    if (scratch.first) {
      attitude.current.copy(scratch.q);
      scratch.first = false;
    } else {
      attitude.current.slerp(scratch.q, 1 - Math.exp(-14 * dt));
    }
    group.quaternion.copy(attitude.current);
    planePosition.copy(scratch.p);

    // Light turbulence in the plane's own frame: a slow heave and a little
    // roll, never a random tumble.
    const body = bodyRef.current;
    if (body && !calm) {
      const time = state.clock.elapsedTime;
      body.position.y = Math.sin(time * 1.1) * 0.035 + Math.sin(time * 2.7 + 1.3) * 0.012;
      body.rotation.z = Math.sin(time * 0.9 + 0.4) * 0.025 + Math.sin(time * 2.3) * 0.008;
      body.rotation.x = Math.sin(time * 0.7 + 2.1) * 0.012;
    }

    const rate = Math.abs(t - scratch.t) / Math.max(dt, 1e-3);
    scratch.t = t;
    if (!calm) trailRef.current?.update(samples, t, rate, load, dt);
  });

  return (
    <>
      <group ref={groupRef}>
        <group ref={bodyRef}>
          <primitive object={scene} scale={profile.scale} />
          {/* White halo light — makes the fuselage glow like a mini spotlight */}
          <pointLight intensity={6} distance={12} color="#ffffff" decay={2} />
          {/* Red accent light attached to the airplane — reflections follow it throughout the flight */}
          <pointLight position={[0, 0.5, 2]} intensity={18} distance={20} color="#FC352E" decay={2} />
        </group>
      </group>
      <WingTrails ref={trailRef} span={profile.scale * 30} />
    </>
  );
}

interface WingTrailsHandle {
  update: (samples: FlightSample[], progress: number, rate: number, load: number, dt: number) => void;
}

const TRAIL_POINTS = 48;
/** How much of the flight (in progress) the trail covers. */
const TRAIL_WINDOW = 0.06;

/**
 * Wingtip vortices: thin ribbons that only show under load, the way the
 * condensation trails of a real plane appear in a hard pull and fade in
 * level flight. They are drawn from the recent positions of the tips, so a
 * still plane has no trail and a fast one a long one.
 */
const WingTrails = React.forwardRef<WingTrailsHandle, { span: number }>(function WingTrails(
  { span },
  ref
) {
  const tips = useMemo(
    () =>
      [-1, 1].map((side) => {
        const positions = new Float32Array(TRAIL_POINTS * 2 * 3);
        const alpha = new Float32Array(TRAIL_POINTS * 2);
        const edge = new Float32Array(TRAIL_POINTS * 2);
        for (let i = 0; i < TRAIL_POINTS; i++) {
          edge[i * 2] = 1;
          edge[i * 2 + 1] = -1;
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute("alpha", new THREE.BufferAttribute(alpha, 1));
        geometry.setAttribute("edge", new THREE.BufferAttribute(edge, 1));
        const index: number[] = [];
        for (let i = 0; i < TRAIL_POINTS - 1; i++) {
          const a = i * 2;
          index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
        geometry.setIndex(index);
        return {
          side,
          geometry,
          mesh: null as THREE.Mesh | null,
        };
      }),
    []
  );
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { strength: { value: 0 } },
        vertexShader: `
          attribute float alpha;
          attribute float edge;
          varying float vAlpha;
          varying float vEdge;
          void main() {
            vAlpha = alpha;
            vEdge = edge;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          uniform float strength;
          varying float vAlpha;
          varying float vEdge;
          void main() {
            // Soft across the ribbon: a wisp of vapour, not a drawn line.
            float core = exp(-4.0 * vEdge * vEdge);
            gl_FragColor = vec4(vec3(0.92, 0.95, 1.0), vAlpha * core * strength);
          }`,
      }),
    []
  );
  const strength = useRef(0);
  const tip = useMemo(() => new THREE.Vector3(), []);
  const up = useMemo(() => new THREE.Vector3(), []);

  useEffect(
    () => () => {
      tips.forEach((t) => t.geometry.dispose());
      material.dispose();
    },
    [tips, material]
  );

  const q = useMemo(() => new THREE.Quaternion(), []);
  const at = useMemo(() => new THREE.Vector3(), []);

  React.useImperativeHandle(
    ref,
    () => ({
      update(samples, progress, rate, load, dt) {
        // Vapour only forms under load and only while the plane moves.
        const visible =
          THREE.MathUtils.smoothstep(load, 1.35, 2.6) * THREE.MathUtils.smoothstep(rate, 0.015, 0.12);
        strength.current = THREE.MathUtils.damp(strength.current, visible * 0.5, 5, dt);
        material.uniforms.strength.value = strength.current;
        for (const t of tips) if (t.mesh) t.mesh.visible = strength.current > 0.004;
        if (strength.current <= 0.004) return;
        const last = samples.length - 1;
        for (const t of tips) {
          const position = t.geometry.attributes.position as THREE.BufferAttribute;
          const alpha = t.geometry.attributes.alpha as THREE.BufferAttribute;
          for (let i = 0; i < TRAIL_POINTS; i++) {
            // The trail is the path itself just behind the plane, read from
            // the baked flight: smooth at any frame rate or scroll speed.
            const fade = 1 - i / (TRAIL_POINTS - 1);
            const u = THREE.MathUtils.clamp(progress - TRAIL_WINDOW * (1 - fade), 0, 1) * last;
            const k = Math.min(last - 1, Math.floor(u));
            const f = u - k;
            q.copy(samples[k].quaternion).slerp(samples[k + 1].quaternion, f);
            at.copy(samples[k].position).lerp(samples[k + 1].position, f);
            tip.set(t.side * span, 0, span * 0.6).applyQuaternion(q).add(at);
            up.set(0, 1, 0).applyQuaternion(q);
            const width = span * 0.03 * (1.6 - fade);
            position.setXYZ(i * 2, tip.x + up.x * width, tip.y + up.y * width, tip.z + up.z * width);
            position.setXYZ(i * 2 + 1, tip.x - up.x * width, tip.y - up.y * width, tip.z - up.z * width);
            const a = fade * fade;
            alpha.setX(i * 2, a);
            alpha.setX(i * 2 + 1, a);
          }
          position.needsUpdate = true;
          alpha.needsUpdate = true;
        }
      },
    }),
    [tips, material, span, tip, up, q, at]
  );

  return (
    <>
      {tips.map((t) => (
        <mesh
          key={t.side}
          ref={(mesh: THREE.Mesh | null) => {
            t.mesh = mesh;
          }}
          geometry={t.geometry}
          material={material}
          frustumCulled={false}
          visible={false}
        />
      ))}
    </>
  );
});

function CameraRig() {
  const { camera, size } = useThree();
  const profile = useMemo(() => getFlightProfile(size.width), [size.width]);
  const gaze = useMemo(() => new THREE.Vector3(0, 0.15, 0), []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.045);
    const t = THREE.MathUtils.clamp(scrollState.current, 0, 1);
    const perspectiveCamera = camera as THREE.PerspectiveCamera;

    perspectiveCamera.fov = THREE.MathUtils.damp(
      perspectiveCamera.fov,
      THREE.MathUtils.lerp(profile.startFov, profile.endFov, t),
      7.5,
      dt
    );
    camera.position.z = THREE.MathUtils.damp(
      camera.position.z,
      THREE.MathUtils.lerp(profile.startCameraZ, profile.endCameraZ, t),
      7.5,
      dt
    );
    camera.position.y = THREE.MathUtils.damp(camera.position.y, profile.cameraY, 7.5, dt);
    // The gaze drifts a little after the plane, like a camera operator
    // panning to keep it in frame, then settles back on the title.
    gaze.x = THREE.MathUtils.damp(gaze.x, planePosition.x * profile.follow, 3, dt);
    gaze.y = THREE.MathUtils.damp(gaze.y, 0.15 + planePosition.y * profile.follow * (t < 0.9 ? 1 : 1 - (t - 0.9) * 10), 3, dt);
    camera.lookAt(gaze.x, gaze.y, 0);
    perspectiveCamera.updateProjectionMatrix();
  });

  return null;
}

export default function AirplaneExperience({ globalSettings }: { globalSettings?: HeroSettings }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  // Phones get a lighter frame: no shadow pass (the background is black, it
  // showed nothing), one bloom instead of two, no MSAA on the composer and a
  // lower pixel-ratio cap. Dropped frames read as "cheap" far more than a
  // softer glow does.
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const query = matchMedia("(max-width: 639px), (pointer: coarse)");
    const update = () => setCompact(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const [isActive, setIsActive] = useState(true);
  const [showIdleHint, setShowIdleHint] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [shouldActivateTrigger, setShouldActivateTrigger] = useState(false);
  const { active, progress } = useProgress();
  // Remove artificial delay to maximize performance. If cached, it enters instantly.
  const isReady = !active && progress >= 100;

  useEffect(() => {
    let active = true;
    requestAnimationFrame(() => {
      if (active) setMounted(true);
    });
    useGLTF.preload(MODEL_URL);
    return () => {
      active = false;
    };
  }, []);

  // Listen to scroll to activate pinning once the model is ready, preventing layout jumps
  useEffect(() => {
    if (!isReady) return;

    let active = true;
    const handleScrollCheck = () => {
      if (window.scrollY < 100) {
        if (active) setShouldActivateTrigger(true);
        window.removeEventListener("scroll", handleScrollCheck);
      }
    };

    if (window.scrollY < 100) {
      requestAnimationFrame(() => {
        if (active) setShouldActivateTrigger(true);
      });
    } else {
      window.addEventListener("scroll", handleScrollCheck, { passive: true });
    }

    return () => {
      active = false;
      window.removeEventListener("scroll", handleScrollCheck);
    };
  }, [isReady]);

  // Show a "keep scrolling" nudge if the user idles mid-animation for 3+ seconds
  useEffect(() => {
    if (!shouldActivateTrigger) return;
    let lastTarget = scrollState.target;
    let idleTimer: ReturnType<typeof setTimeout> | null = null;

    const check = () => {
      const t = scrollState.target;
      const isInsideAnimation = t > 0.04 && t < 0.92;
      const isStuck = Math.abs(t - lastTarget) < 0.002;

      if (isInsideAnimation && isStuck) {
        if (!idleTimer) {
          idleTimer = setTimeout(() => setShowIdleHint(true), 4500);
        }
      } else {
        if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
        setShowIdleHint(false);
        lastTarget = t;
      }
    };

    const interval = setInterval(check, 400);
    return () => { clearInterval(interval); if (idleTimer) clearTimeout(idleTimer); };
  }, [shouldActivateTrigger]);

  // Refresh ScrollTrigger when pinning is activated
  useEffect(() => {
    if (!shouldActivateTrigger) return;
    ScrollTrigger.refresh();
  }, [shouldActivateTrigger]);

  useEffect(() => {
    if (!shouldActivateTrigger) return;

    ScrollTrigger.config({ ignoreMobileResize: true, autoRefreshEvents: "visibilitychange,DOMContentLoaded,load" });

    const el = containerRef.current;
    if (!el) return;

    scrollState.target = 0;
    scrollState.current = 0;

    // The hero holds still with CSS position: sticky inside a taller stage
    // (.flight-stage), not with a JS pin: on iOS momentum scrolling runs
    // ahead of JavaScript and a pinned hero shook and let go late. The
    // flight is smoothed once, in the frame loop (profile.smoothing), so
    // the scroll link itself is nearly direct.
    const stage = stageRef.current ?? el;
    const st = ScrollTrigger.create({
      trigger: stage,
      start: "top top",
      end: "bottom bottom",
      scrub: 0.35,
      invalidateOnRefresh: true,
      fastScrollEnd: false,
      preventOverlaps: true,
      onUpdate(self) {
        scrollState.target = THREE.MathUtils.clamp(self.progress, 0, 1);
      },
      onLeave() {
        scrollState.target = 1;
        scrollState.current = 1;
        setIsActive(false);
      },
      onEnter() {
        setIsActive(true);
      },
      onEnterBack() {
        setIsActive(true);
      },
      onLeaveBack() {
        scrollState.target = 0;
      },
      onRefresh(self) {
        scrollState.target = THREE.MathUtils.clamp(self.progress, 0, 1);
      },
    });

    requestAnimationFrame(() => ScrollTrigger.refresh());

    return () => st.kill();
  }, [shouldActivateTrigger]);

  return (
    <div ref={stageRef} className="flight-stage relative w-full bg-black">
    <div ref={containerRef} className="sticky top-0 w-full bg-black overflow-hidden h-[100svh] min-h-[600px] md:h-[100vh]">

      <div className={`absolute inset-0 flex flex-col items-center justify-center z-10 pointer-events-none select-none px-4 sm:px-6 transition-opacity duration-700 ${mounted ? "opacity-100" : "opacity-0"}`}>
        <h1 className="font-anton text-center uppercase leading-[0.86] md:leading-[0.88]" style={{ letterSpacing: "0" }}>
          <span
            className="block text-[#FC352E]"
            style={{
              fontSize: "clamp(4rem, 18vw, 10.8rem)",
              textShadow: "0 0 18px rgba(252,53,46,0.55), 0 0 60px rgba(252,53,46,0.22), 0 0 120px rgba(252,53,46,0.1)"
            }}
          >
            {globalSettings?.heroTitleLine1 || "RAK$ CLUB"}
          </span>
          <span
            className="mt-2 block font-poppins font-black uppercase text-white/88"
            style={{ fontSize: "clamp(0.95rem, 4.6vw, 2.65rem)", letterSpacing: "clamp(0.34rem, 2.4vw, 1.35rem)" }}
          >
            {globalSettings?.heroTitleLine2 || "MAGAZINE"}
          </span>
        </h1>
        <p className="mt-6 max-w-[92vw] text-center text-white/36 font-poppins font-bold uppercase tracking-[0.22em] text-[clamp(0.56rem,2vw,0.85rem)] sm:tracking-[0.32em]">
          {globalSettings?.heroTagline || "Cultura Urbana · Norte de España"}
        </p>

        {/* Brutalist inline loader */}
        <div
          className={`mt-8 flex flex-col items-center gap-2 transition-all duration-500 ${
            isReady ? "opacity-0 scale-95 pointer-events-none" : "opacity-100 scale-100"
          }`}
        >
          <span className="font-poppins text-[0.62rem] font-black uppercase tracking-[0.44em] text-white/50">
            Cargando experiencia 3D {Math.min(100, Math.round(progress))}%
          </span>
          <div className="h-[2px] w-40 bg-white/10 overflow-hidden">
            <div
              className="h-full bg-[#FC352E] transition-[width] duration-150 ease-out"
              style={{ width: `${Math.min(100, Math.max(10, progress))}%` }}
            />
          </div>
        </div>
      </div>

      <div className={`absolute inset-0 z-20 pointer-events-none transition-opacity duration-500 ${shouldActivateTrigger ? "opacity-100" : "opacity-0"}`}>
        <Canvas
          frameloop={isActive ? "always" : "never"}
          dpr={compact ? [1, 1.5] : [1.1, 1.65]}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: "high-performance",
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.12,
            outputColorSpace: THREE.SRGBColorSpace,
          }}
          shadows={!compact}
        >
          <Suspense fallback={null}>
            <CameraRig />
            <ambientLight intensity={0.34} />
          <hemisphereLight intensity={0.28} color="#f3efe7" groundColor="#070707" />
          <directionalLight
            position={[8, 9, 7]}
            intensity={1.75}
            castShadow={!compact}
            shadow-mapSize={[1536, 1536]}
            shadow-bias={-0.00008}
          />
          {/* Ambient red fill from the left — subtle scene mood */}
          <pointLight position={[-3.2, 1.4, 4.5]} intensity={8} color="#FC352E" distance={40} />
          <pointLight position={[3, -2, 6]} intensity={2.2} color="#fff6e8" distance={24} />
          {/* Estudio de luces generado en local: da al fuselaje metálico algo que reflejar */}
          <Environment resolution={256} frames={1}>
            <color attach="background" args={["#050505"]} />
            <Lightformer intensity={3} position={[0, 5, 2]} rotation-x={Math.PI / 2} scale={[10, 1.5, 1]} />
            <Lightformer intensity={1.5} position={[0, 2, 6]} scale={[9, 0.35, 1]} />
            <Lightformer intensity={4} color="#FC352E" position={[-6, 0, 1]} rotation-y={Math.PI / 2} scale={[8, 2, 1]} />
            <Lightformer intensity={1.2} position={[6, 1, 0]} rotation-y={-Math.PI / 2} scale={[8, 1, 1]} />
            <Lightformer intensity={2} color="#FC352E" position={[0, -5, 0]} rotation-x={-Math.PI / 2} scale={[8, 3, 1]} />
          </Environment>
          <AirplaneChoreography />
            {compact ? (
              <EffectComposer multisampling={0}>
                <Bloom luminanceThreshold={0.6} luminanceSmoothing={0.4} height={360} intensity={1.6} />
              </EffectComposer>
            ) : (
              <EffectComposer multisampling={4}>
                {/* Tight bloom — the bright white fuselage and red lights */}
                <Bloom luminanceThreshold={0.55} luminanceSmoothing={0.3} height={480} intensity={1.8} />
                {/* Wide soft halo — cinematic light bleed around the plane */}
                <Bloom luminanceThreshold={0.85} luminanceSmoothing={0.9} height={200} intensity={0.6} />
              </EffectComposer>
            )}
          </Suspense>
        </Canvas>
      </div>

      {/* ── Scroll indicator ─────────────────────────────────────────── */}
      {/* Hides once the animation completes (isActive becomes false) */}
      <div
        className={`absolute bottom-8 left-1/2 -translate-x-1/2 z-30 pointer-events-none flex flex-col items-center gap-2 transition-all duration-700 ${
          shouldActivateTrigger && isActive ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"
        }`}
      >
        <span
          className="font-anton uppercase text-white/70 tracking-[0.28em]"
          style={{ fontSize: "0.72rem", textShadow: "0 0 14px rgba(252,53,46,0.5)" }}
        >
          Scroll para entrar
        </span>
        {/* Animated chevron arrows — no line, just motion */}
        <div className="flex flex-col items-center gap-[3px]">
          {[0, 1, 2].map((i) => (
            <svg
              key={i}
              width="16"
              height="9"
              viewBox="0 0 16 9"
              fill="none"
              style={{
                animation: `scrollChevron 1.4s ease-in-out infinite`,
                animationDelay: `${i * 0.2}s`,
                opacity: 1 - i * 0.28,
              }}
            >
              <polyline
                points="1,1 8,8 15,1"
                stroke="#FC352E"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ))}
        </div>
      </div>

      {/* ── Idle hint ───────────────────────────────────────────────── */}
      {/* Appears after 3 s of the user being stuck mid-animation */}
      <div
        className={`absolute bottom-28 left-1/2 -translate-x-1/2 z-30 pointer-events-none transition-all duration-500 ${
          showIdleHint ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
        }`}
      >
        <div
          className="flex items-center gap-3 border border-[#FC352E]/40 bg-black/70 px-5 py-2.5 backdrop-blur-sm"
          style={{ boxShadow: "0 0 24px rgba(252,53,46,0.18)" }}
        >
          <span
            className="font-poppins font-black uppercase tracking-[0.3em] text-white"
            style={{ fontSize: "0.6rem" }}
          >
            Sigue scrolleando
          </span>
          <span className="text-[#FC352E] font-bold" style={{ fontSize: "0.75rem" }}>↓</span>
        </div>
      </div>
    </div>
    </div>
  );
}

useGLTF.preload(MODEL_URL);