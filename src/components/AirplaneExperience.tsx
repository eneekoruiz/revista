/* eslint-disable react-hooks/immutability */
"use client";

import React, { Suspense, useRef, useEffect, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Float, Lightformer, useGLTF, useProgress } from "@react-three/drei";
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

function getFlightProfile(width: number) {
  const isMobile = width < 640;
  const isTablet = width >= 640 && width < 1024;

  if (isMobile) {
    // Portrait: the screen is tall, so the flight is vertical. The plane
    // starts large under the title, climbs across it in one slow roll and
    // shrinks into the distance above it, then dives back at the camera
    // and out at the bottom. It never sits small on top of the letters.
    return {
      scale: 0.085,
      startX: -0.7,
      midX: 1.2,
      exitX: 0,
      startY: -3.9,
      midY: 7.6,
      exitY: -14,
      startZ: 1.2,
      midZ: -7,
      exitZ: 4,
      arc: 0.9,
      rollCruise: -Math.PI * 2,
      rollExit: -Math.PI * 2 - 0.14,
      startFov: 50,
      endFov: 58,
      startCameraZ: 20,
      endCameraZ: 22,
      cameraY: 0.1,
      smoothing: 6.5,
      track: 1.7,
    };
  }

  if (isTablet) {
    return {
      scale: 0.058,
      startX: -0.8,
      midX: 1.25,
      exitX: 0.1,
      startY: -0.05,
      midY: -0.05,
      exitY: -16,
      startZ: 6,
      midZ: -8.5,
      exitZ: 2,
      arc: 2.6,
      rollCruise: -Math.PI * 1.9,
      rollExit: -Math.PI * 2.04,
      startFov: 43,
      endFov: 56,
      startCameraZ: 16,
      endCameraZ: 19.5,
      cameraY: 0.04,
      smoothing: 6,
      track: 2.05,
    };
  }

  return {
    scale: 0.064,
    startX: -1.6,
    midX: 2.3,
    exitX: 0.1,
    startY: 0,
    midY: 0,
    exitY: -20,
    startZ: 8,
    midZ: -11,
    exitZ: 3,
    arc: 3,
    rollCruise: -Math.PI * 1.9,
    rollExit: -Math.PI * 2.04,
    startFov: 34,
    endFov: 51,
    startCameraZ: 12,
    endCameraZ: 16.5,
    cameraY: 0,
    smoothing: 6,
    track: 2.05,
  };
}

function AirplaneChoreography() {
  const { scene } = useGLTF(MODEL_URL);
  const { size } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const profile = getFlightProfile(size.width);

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

  useFrame((_, delta) => {
    if (!groupRef.current) return;

    const dt = Math.min(delta, 0.045);
    scrollState.current = THREE.MathUtils.damp(
      scrollState.current,
      scrollState.target,
      profile.smoothing,
      dt
    );

    const t = THREE.MathUtils.clamp(scrollState.current, 0, 1);
    const cruise = THREE.MathUtils.smoothstep(t, 0, 0.64);
    // Exit starts later so the loop fully completes before the dive begins
    const exit = THREE.MathUtils.smoothstep(t, 0.65, 1);

    const x = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(profile.startX, profile.midX, cruise),
      profile.exitX,
      exit
    );
    const cruiseY =
      THREE.MathUtils.lerp(profile.startY, profile.midY, cruise) +
      Math.sin(cruise * Math.PI) * profile.arc;
    const y = THREE.MathUtils.lerp(cruiseY, profile.exitY, exit);
    const z = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(profile.startZ, profile.midZ, cruise),
      profile.exitZ,
      exit
    );

    groupRef.current.position.set(x, y, z);

    const roll = t < 0.66
      ? THREE.MathUtils.lerp(0, profile.rollCruise, cruise)
      : THREE.MathUtils.lerp(profile.rollCruise, profile.rollExit, exit);

    // Lerp FROM the cruise value so there is no additive fight — the
    // transition from loop to dive is a single smooth arc with no jerk.
    const pitchCruise = THREE.MathUtils.lerp(-0.12, 0.32, cruise);
    const pitch = THREE.MathUtils.lerp(pitchCruise, -1.3, exit);

    // Yaw smoothly returns toward 0 so the nose faces forward/down during the dive
    const yawCruise = THREE.MathUtils.lerp(-0.02, 0.82, cruise);
    const yaw = THREE.MathUtils.lerp(yawCruise, 0.04, exit);

    groupRef.current.rotation.set(pitch, yaw, roll);
  });

  return (
    <group ref={groupRef}>
      <Float speed={0.95} rotationIntensity={0.08} floatIntensity={0.18}>
        <primitive object={scene} scale={profile.scale} />
        {/* White halo light — makes the fuselage glow like a mini spotlight */}
        <pointLight intensity={6} distance={12} color="#ffffff" decay={2} />
        {/* Red accent light attached to the airplane — reflections follow it throughout the flight */}
        <pointLight position={[0, 0.5, 2]} intensity={18} distance={20} color="#FC352E" decay={2} />
      </Float>
    </group>
  );
}

function CameraRig() {
  const { camera, size } = useThree();
  const profile = getFlightProfile(size.width);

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
    camera.lookAt(0, 0.15, 0);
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