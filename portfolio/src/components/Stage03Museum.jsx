import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MIN_VIRTUAL_STOPS } from '../scrollyStore.js';
import {
  makeCorridorTunnelGeometry,
  makeEntrancePortalGeometry,
} from './wireframeArch.js';
import FlipInfoCard from './FlipInfoCard.jsx';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const PORTAL_PHASE_END = 0.18; // First 18% of Stage 03 walk: z = +18 -> 0 through arched entrance
const MAX_CORRIDOR_DEPTH = 280; // 18% -> 100%: z = 0 -> -280m past exhibit frames
const ENTRANCE_Z = 18;
const CORRIDOR_STEP = 20;

function wrapLines(ctx, text, maxWidth, maxLines) {
  const words = String(text || '').split(/\s+/);
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);

  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = `${lines[maxLines - 1].replace(/[.,;:]?$/, '')}…`;
  }
  return lines;
}

function makeExhibitTexture(exhibit, index, active) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.fillStyle = active ? '#152023' : '#0f1619';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = active ? '#e8c48d' : 'rgba(169, 200, 179, 0.36)';
  ctx.lineWidth = active ? 4 : 2;
  ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

  ctx.fillStyle = '#d7ad72';
  ctx.font = '500 22px "DM Mono", ui-monospace, monospace';
  ctx.fillText(
    `EXHIBIT ${String(index + 1).padStart(2, '0')} · ${(exhibit.category || 'SOURCE').toUpperCase()}`,
    48,
    78,
  );

  ctx.fillStyle = '#ece8dc';
  ctx.font = '400 42px Georgia, serif';
  const titleLines = wrapLines(ctx, exhibit.title, 660, 2);
  titleLines.forEach((line, i) => ctx.fillText(line, 48, 150 + i * 54));

  ctx.fillStyle = '#b4b8b0';
  ctx.font = '400 24px Manrope, sans-serif';
  const summaryLines = wrapLines(ctx, exhibit.summary, 660, 4);
  summaryLines.forEach((line, i) => ctx.fillText(line, 48, 286 + i * 36));

  ctx.fillStyle = '#a9c8b3';
  ctx.font = '500 20px "DM Mono", ui-monospace, monospace';
  ctx.fillText('CLICK / FLIP FOR SOURCE PROOF ↻', 48, 456);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function makeBackProofTexture(exhibit) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.fillStyle = '#e8e4d8';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#8e6e47';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

  const pct = Math.round((exhibit.confidenceScore || 0.94) * 100);
  ctx.fillStyle = '#8e6e47';
  ctx.font = '500 22px "DM Mono", ui-monospace, monospace';
  ctx.fillText(`SOURCE PROOF · ${pct}% MATCH`, 48, 76);

  ctx.fillStyle = '#182024';
  ctx.font = '400 28px Georgia, serif';
  const ansLines = wrapLines(ctx, exhibit.answer, 660, 6);
  ansLines.forEach((line, i) => ctx.fillText(line, 48, 136 + i * 42));

  ctx.fillStyle = '#515a56';
  ctx.font = '500 18px "DM Mono", ui-monospace, monospace';
  const citeLines = wrapLines(ctx, exhibit.sourceCitation || 'Archive Citation', 660, 2);
  citeLines.forEach((line, i) => ctx.fillText(line, 48, 424 + i * 26));

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function ExhibitFrame({ exhibit, index, activeIndex, isFlipped, onSelect, narrow }) {
  const groupRef = useRef(null);
  const flipGroupRef = useRef(null);
  const [hovered, setHovered] = useState(false);
  const isActive = hovered || activeIndex === index;

  const frontTexture = useMemo(
    () => makeExhibitTexture(exhibit, index, isActive),
    [exhibit, index, isActive],
  );
  const backTexture = useMemo(() => makeBackProofTexture(exhibit), [exhibit]);

  useEffect(
    () => () => {
      frontTexture.dispose();
      backTexture.dispose();
    },
    [frontTexture, backTexture],
  );

  const z = -18 - index * CORRIDOR_STEP;
  const slot = index % 4;
  const width = narrow ? 3.5 : 4.6;
  const height = 3.0;

  let position = [-6.0, 0.1 + (index % 2) * 0.4, z];
  let rotation = [0, Math.PI / 2, 0];

  if (slot === 1) {
    position = [6.0, 0.1 + (index % 2) * 0.4, z];
    rotation = [0, -Math.PI / 2, 0];
  } else if (slot === 2) {
    position = [0, 3.45, z];
    rotation = [Math.PI / 2, 0, index % 2 ? 0.04 : -0.04];
  } else if (slot === 3) {
    position = [0, -3.45, z];
    rotation = [-Math.PI / 2, 0, index % 2 ? -0.04 : 0.04];
  }

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    if (groupRef.current) {
      groupRef.current.position.z = THREE.MathUtils.damp(
        groupRef.current.position.z,
        z + (hovered ? 0.28 : 0) + Math.sin(state.clock.elapsedTime * 0.75 + index) * 0.03,
        6,
        dt,
      );
    }
    if (flipGroupRef.current) {
      // Smooth Y-axis 3D rotation lerped between 0 and Math.PI
      flipGroupRef.current.rotation.y = THREE.MathUtils.damp(
        flipGroupRef.current.rotation.y,
        isFlipped ? Math.PI : 0,
        7,
        dt,
      );
    }
  });

  return (
    <group
      ref={groupRef}
      position={position}
      rotation={rotation}
      onPointerOver={(event) => {
        event.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
      onClick={(event) => {
        event.stopPropagation();
        onSelect(exhibit);
      }}
    >
      <group ref={flipGroupRef}>
        {/* Front Face (rotateY = 0) */}
        <mesh position={[0, 0, 0.02]}>
          <planeGeometry args={[width, height]} />
          <meshBasicMaterial map={frontTexture} side={THREE.FrontSide} />
        </mesh>
        {/* Back Face (rotateY = Math.PI) */}
        <mesh position={[0, 0, -0.02]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[width, height]} />
          <meshBasicMaterial map={backTexture} side={THREE.FrontSide} />
        </mesh>
        <lineSegments>
          <edgesGeometry args={[new THREE.PlaneGeometry(width + 0.08, height + 0.08)]} />
          <lineBasicMaterial
            color={isFlipped ? '#d7ad72' : isActive ? '#e8c48d' : '#a9c8b3'}
            transparent
            opacity={isActive || isFlipped ? 1 : 0.72}
          />
        </lineSegments>
      </group>
    </group>
  );
}

function MuseumCameraRig({
  museumScrollRef,
  walkRef,
  keysRef,
  mouseRef,
  isActiveCanvas,
  reducedMotionRef,
  maxDepth,
  exhibitsLength,
  telemetryRefs,
  narrow,
}) {
  const archMatRef = useRef(null);

  useFrame((state, delta) => {
    const dt = Math.min(Math.max(delta, 0.001), 0.05);
    const keys = keysRef.current;
    const walk = walkRef.current;

    if (isActiveCanvas) {
      const zSpeed = 34 * dt;
      const xSpeed = 7.5 * dt;
      if (keys.w || keys.arrowup) walk.z = clamp(walk.z + zSpeed, -ENTRANCE_Z - maxDepth, maxDepth);
      if (keys.s || keys.arrowdown) walk.z = clamp(walk.z - zSpeed, -ENTRANCE_Z - maxDepth, maxDepth);
      if (keys.a) walk.x = clamp(walk.x - xSpeed, -3.2, 3.2);
      if (keys.d) walk.x = clamp(walk.x + xSpeed, -3.2, 3.2);
    }

    // Strictly locked at z = +18 until master scroll reaches >= 48% (museumScrollRef === 0)
    const p = clamp(museumScrollRef.current, 0, 1);
    let scrollZ;
    if (p <= PORTAL_PHASE_END) {
      const phase1 = p / PORTAL_PHASE_END;
      scrollZ = ENTRANCE_Z * (1 - phase1);
    } else {
      const phase2 = (p - PORTAL_PHASE_END) / (1 - PORTAL_PHASE_END);
      scrollZ = -phase2 * maxDepth;
    }

    const targetZ = clamp(scrollZ - walk.z, -maxDepth, ENTRANCE_Z);
    const portalBlend = clamp(targetZ / ENTRANCE_Z, 0, 1);

    const pointer = mouseRef.current;
    const targetX = walk.x + pointer.x * 0.22 + portalBlend * 1.1;
    const targetY = portalBlend * 0.22 + pointer.y * 0.13;
    const targetYaw = walk.yaw - pointer.x * 0.028 - portalBlend * 0.05;
    const targetPitch = walk.pitch + pointer.y * 0.018;

    const dampSpeed = reducedMotionRef.current ? 20 : 7;

    state.camera.position.x = THREE.MathUtils.damp(state.camera.position.x, targetX, dampSpeed, dt);
    state.camera.position.y = THREE.MathUtils.damp(state.camera.position.y, targetY, dampSpeed, dt);
    state.camera.position.z = THREE.MathUtils.damp(state.camera.position.z, targetZ, dampSpeed, dt);
    state.camera.rotation.y = THREE.MathUtils.damp(state.camera.rotation.y, targetYaw, dampSpeed, dt);
    state.camera.rotation.x = THREE.MathUtils.damp(state.camera.rotation.x, targetPitch, dampSpeed, dt);
    state.camera.fov = THREE.MathUtils.damp(state.camera.fov, narrow ? 70 : 58, 5, dt);
    state.camera.updateProjectionMatrix();

    if (archMatRef.current) {
      archMatRef.current.opacity = 0.42 + Math.sin(state.clock.elapsedTime * 1.1) * 0.05;
    }

    if (telemetryRefs.titleOverlayEl?.current) {
      const fade = clamp(1 - p / PORTAL_PHASE_END, 0, 1);
      telemetryRefs.titleOverlayEl.current.style.opacity = String(fade);
      telemetryRefs.titleOverlayEl.current.style.transform = `translate3d(0, ${(1 - fade) * -28}px, 0)`;
    }

    const tunnelDepth = clamp(-targetZ, 0, maxDepth);
    const virtualCount = Math.max(MIN_VIRTUAL_STOPS, exhibitsLength);
    const stopIdx = clamp(
      Math.round((tunnelDepth / Math.max(1, maxDepth)) * (virtualCount - 1)),
      0,
      virtualCount - 1,
    );
    const exIdx = exhibitsLength > 0 ? clamp(stopIdx, 0, exhibitsLength - 1) : 0;
    const counterText = exhibitsLength > 0
      ? `${String(exIdx + 1).padStart(2, '0')} / ${String(exhibitsLength).padStart(2, '0')}`
      : '01 / 00';

    if (telemetryRefs.depthEl?.current) {
      const signedStr =
        targetZ > 0.5
          ? `+${Math.round(targetZ)}m`
          : `−${String(Math.round(tunnelDepth)).padStart(2, '0')}m`;
      telemetryRefs.depthEl.current.textContent = `Z: ${signedStr} / −${Math.round(maxDepth)}m`;
    }
    if (telemetryRefs.stopEl?.current) {
      telemetryRefs.stopEl.current.textContent = `STOP ${String(stopIdx + 1).padStart(2, '0')} / ${String(virtualCount).padStart(2, '0')}`;
    }
    if (telemetryRefs.counterEl?.current) {
      telemetryRefs.counterEl.current.textContent = `EXHIBIT ${counterText}`;
    }
    if (telemetryRefs.progressBarEl?.current) {
      telemetryRefs.progressBarEl.current.style.height = `${clamp((tunnelDepth / Math.max(1, maxDepth)) * 100, 0, 100)}%`;
    }
  });

  const archGeo = useMemo(() => makeEntrancePortalGeometry(), []);
  useEffect(() => () => archGeo.dispose(), [archGeo]);

  return (
    <lineSegments geometry={archGeo} position={[1.4, 0, 0]}>
      <lineBasicMaterial ref={archMatRef} color="#d7ad72" transparent opacity={0.44} />
    </lineSegments>
  );
}

export default function Stage03Museum({
  exhibits,
  isActiveCanvas,
  museumScrollRef,
  mouseRef,
  reducedMotionRef,
  entrancePromptRef,
  onReleaseEntranceLatch,
  onScrollToStopFraction,
  onAskFollowUp,
  onJumpChat,
  onOpenAddModal,
}) {
  const [narrow, setNarrow] = useState(window.innerWidth < 768);
  const [activeStop, setActiveStop] = useState(0);
  const [flippedIds, setFlippedIds] = useState(() => ({}));
  const [inspectTarget, setInspectTarget] = useState(null);
  const [autoFlight, setAutoFlight] = useState(false);

  const walkRef = useRef({ x: 0, z: 0, yaw: 0, pitch: 0 });
  const keysRef = useRef({});
  const dragRef = useRef({ active: false, lastX: 0, lastY: 0 });

  const telemetryRefs = useRef({
    depthEl: React.createRef(),
    stopEl: React.createRef(),
    counterEl: React.createRef(),
    progressBarEl: React.createRef(),
    titleOverlayEl: React.createRef(),
  });

  const virtualCount = Math.max(MIN_VIRTUAL_STOPS, exhibits.length);
  const maxDepth = Math.max(MAX_CORRIDOR_DEPTH, (virtualCount - 1) * CORRIDOR_STEP);
  const tunnelLength = maxDepth + 70;
  const tunnelGeometry = useMemo(
    () => makeCorridorTunnelGeometry(narrow ? 11.2 : 13.4, 7.6, tunnelLength, 14),
    [narrow, tunnelLength],
  );

  useEffect(() => () => tunnelGeometry.dispose(), [tunnelGeometry]);

  useEffect(() => {
    const onResize = () => setNarrow(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const stepStop = useCallback(
    (delta) => {
      const next = ((activeStop + delta) % virtualCount + virtualCount) % virtualCount;
      setActiveStop(next);
      const fraction =
        PORTAL_PHASE_END + (1 - PORTAL_PHASE_END) * (next / Math.max(1, virtualCount - 1));
      walkRef.current.z = 0;
      onScrollToStopFraction?.(fraction);
    },
    [activeStop, onScrollToStopFraction, virtualCount],
  );

  useEffect(() => {
    if (!autoFlight) return undefined;
    const id = window.setInterval(() => stepStop(1), 3600);
    return () => window.clearInterval(id);
  }, [autoFlight, stepStop]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setInspectTarget(null);
        return;
      }
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!isActiveCanvas) return;

      const key = event.key.toLowerCase();
      keysRef.current[key] = true;
      if (key === 'w' || key === 'arrowup') {
        onReleaseEntranceLatch?.(false);
      }
      if (key === 'arrowleft') {
        event.preventDefault();
        stepStop(-1);
      } else if (key === 'arrowright') {
        event.preventDefault();
        stepStop(1);
      }
    };
    const onKeyUp = (event) => {
      keysRef.current[event.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [isActiveCanvas, stepStop]);

  const currentExhibit = exhibits.length
    ? exhibits[clamp(activeStop, 0, exhibits.length - 1)]
    : null;

  const toggleFrameFlip = (exhibitId) => {
    if (!exhibitId) return;
    setFlippedIds((prev) => ({ ...prev, [exhibitId]: !prev[exhibitId] }));
  };

  return (
    <section
      id="museum"
      data-stage="museum"
      aria-labelledby="museumStageTitle"
      className="relative h-full w-full overflow-hidden bg-[#0d1316]"
      onPointerDown={(e) => {
        dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.active) return;
        const dx = e.clientX - dragRef.current.lastX;
        const dy = e.clientY - dragRef.current.lastY;
        dragRef.current.lastX = e.clientX;
        dragRef.current.lastY = e.clientY;
        walkRef.current.yaw = clamp(walkRef.current.yaw + dx * 0.0024, -0.45, 0.45);
        walkRef.current.z = clamp(walkRef.current.z + dy * 0.16, -ENTRANCE_Z - maxDepth, maxDepth);
      }}
      onPointerUp={() => {
        dragRef.current.active = false;
      }}
      onPointerCancel={() => {
        dragRef.current.active = false;
      }}
    >
      <Canvas
        frameloop={isActiveCanvas ? 'always' : 'never'}
        dpr={[1, 1.5]}
        camera={{
          position: [1.1, 0.22, ENTRANCE_Z],
          fov: 58,
          near: 0.1,
          far: tunnelLength + 80,
        }}
        gl={{ antialias: true, powerPreference: 'high-performance', alpha: false }}
      >
        <color attach="background" args={['#0d1316']} />
        <fogExp2 attach="fog" args={['#0d1316', 0.015]} />
        <MuseumCameraRig
          museumScrollRef={museumScrollRef}
          walkRef={walkRef}
          keysRef={keysRef}
          mouseRef={mouseRef}
          isActiveCanvas={isActiveCanvas}
          reducedMotionRef={reducedMotionRef}
          maxDepth={maxDepth}
          exhibitsLength={exhibits.length}
          telemetryRefs={telemetryRefs.current}
          narrow={narrow}
        />
        <lineSegments geometry={tunnelGeometry} position={[0, 0, 0]}>
          <lineBasicMaterial color="#a9c8b3" transparent opacity={0.3} />
        </lineSegments>
        {exhibits.map((exhibit, index) => (
          <ExhibitFrame
            key={exhibit.id}
            exhibit={exhibit}
            index={index}
            activeIndex={activeStop}
            isFlipped={Boolean(flippedIds[exhibit.id])}
            onSelect={(item) => {
              setFlippedIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
              setInspectTarget(item);
            }}
            narrow={narrow}
          />
        ))}
      </Canvas>

      {/* Museum Header & Action Controls */}
      <div className="pointer-events-none absolute top-24 left-[5vw] right-[5vw] z-20 flex flex-wrap items-start justify-between gap-4">
        <div
          ref={telemetryRefs.current.titleOverlayEl}
          className="will-change-[opacity,transform]"
        >
          <div className="eyebrow">Stage 03 · 3D Wireframe Museum</div>
          <h2
            id="museumStageTitle"
            className="mt-2 font-serif font-normal text-[clamp(30px,4.4vw,54px)] leading-none tracking-[-0.04em] text-[#ece8dc]"
          >
            Follow the thread.
          </h2>
          <p className="mt-2 font-mono text-[10px] tracking-[0.14em] uppercase text-[#a9c8b3]/90">
            SCROLL TO PASS THROUGH THE ARCH · W/S/A/D · ARROWS · DRAG OR CLICK ANY FRAME
          </p>
        </div>

        <div className="flex flex-wrap gap-2 pointer-events-auto">
          <button type="button" className="hud-pill" onClick={onJumpChat}>
            ↑ Back to AI Chat
          </button>
          <button type="button" className="hud-pill accent" onClick={onOpenAddModal}>
            ＋ Add to Database
          </button>
        </div>
      </div>

      {/* Right-edge interactive Minimap Node Markers + Depth Telemetry */}
      <div className="pointer-events-none hidden sm:flex flex-col items-end gap-2 absolute right-[4.2vw] top-1/2 -translate-y-1/2 z-20 font-mono text-[9px] tracking-[0.12em] uppercase text-[#a9aaa1]">
        <span ref={telemetryRefs.current.counterEl} className="text-[#d7ad72]">
          {exhibits.length
            ? `EXHIBIT 01 / ${String(exhibits.length).padStart(2, '0')}`
            : 'EXHIBIT 01 / 00'}
        </span>
        <strong ref={telemetryRefs.current.depthEl} className="text-[#ece8dc] font-normal">
          Z: +18m / −{Math.round(maxDepth)}m
        </strong>

        <div className="relative w-[2px] h-[34vh] my-2 bg-[#e8e0cd]/25">
          <i
            ref={telemetryRefs.current.progressBarEl}
            className="absolute top-0 left-0 w-[2px] bg-[#d7ad72]"
            style={{ height: '0%' }}
          />
          {Array.from({ length: virtualCount }).map((_, idx) => {
            const ex = exhibits[idx];
            const pct = virtualCount <= 1 ? 0 : (idx / (virtualCount - 1)) * 100;
            return (
              <button
                key={ex ? ex.id : `node-${idx}`}
                type="button"
                style={{ top: `${pct}%` }}
                title={ex ? ex.title : `Corridor Stop ${idx + 1}`}
                aria-label={`Jump to node ${idx + 1}`}
                onClick={() => {
                  setActiveStop(idx);
                  walkRef.current.z = 0;
                  const fraction =
                    PORTAL_PHASE_END +
                    (1 - PORTAL_PHASE_END) * (idx / Math.max(1, virtualCount - 1));
                  onScrollToStopFraction?.(fraction);
                }}
                className={`pointer-events-auto absolute left-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border cursor-pointer transition-colors ${
                  activeStop === idx
                    ? 'bg-[#d7ad72] border-[#d7ad72]'
                    : 'bg-[#0d1316] border-[#a9c8b3]/70 hover:bg-[#d7ad72]'
                }`}
              />
            );
          })}
        </div>

        <span ref={telemetryRefs.current.stopEl} className="text-[#a9c8b3]">
          STOP 01 / {String(virtualCount).padStart(2, '0')}
        </span>
      </div>

      {/* Subtle Pulsing Entrance Latch Prompt (visible when latched at z = +18 outside arch) */}
      <button
        ref={entrancePromptRef}
        type="button"
        onClick={() => onReleaseEntranceLatch?.(true)}
        className="entrance-latch-prompt fixed left-1/2 bottom-28 z-30 px-5 py-2.5 border border-[#d7ad72]/70 bg-[#101619]/88 backdrop-blur-sm font-mono text-[10px] tracking-[0.18em] uppercase text-[#d7ad72] hover:bg-[#d7ad72] hover:text-[#101619] cursor-pointer"
      >
        SCROLL AGAIN TO ENTER ARCHIVE ↓
      </button>

      {/* Bottom Artifact Bar */}
      <div className="pointer-events-none absolute left-[5vw] right-[5vw] bottom-7 z-20 flex flex-wrap items-end justify-between gap-4 border-t border-[#e8e0cd]/15 pt-4 bg-gradient-to-t from-[#0d1316]/85 via-[#0d1316]/45 to-transparent">
        <div className="pointer-events-none max-w-[540px]">
          <div className="eyebrow">
            {currentExhibit
              ? `Exhibit ${currentExhibit.indexLabel} · ${currentExhibit.category}`
              : 'Empty gallery corridor active'}
          </div>
          <h3 className="mt-1 font-serif font-normal text-[22px] text-[#ece8dc]">
            {currentExhibit ? currentExhibit.title : 'Wireframe tunnel ready for entries'}
          </h3>
          <p className="mt-1 text-[12px] text-[#a9aaa1] line-clamp-2">
            {currentExhibit
              ? currentExhibit.summary
              : 'Add Q&A entries in AI Chat to spawn interactive exhibit frames along these walls.'}
          </p>
        </div>

        <div className="pointer-events-none flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-label="Previous stop"
            className="pointer-events-auto w-11 h-11 border border-[#e8e0cd]/30 bg-[#141c1f]/90 text-[#ece8dc] hover:border-[#d7ad72] hover:text-[#d7ad72] font-mono text-base cursor-pointer"
            onClick={() => stepStop(-1)}
          >
            ←
          </button>
          <button
            type="button"
            aria-label="Next stop"
            className="pointer-events-auto w-11 h-11 border border-[#e8e0cd]/30 bg-[#141c1f]/90 text-[#ece8dc] hover:border-[#d7ad72] hover:text-[#d7ad72] font-mono text-base cursor-pointer"
            onClick={() => stepStop(1)}
          >
            →
          </button>
          <button
            type="button"
            aria-label={autoFlight ? 'Pause guided flight' : 'Start guided flight'}
            className="pointer-events-auto w-11 h-11 border border-[#e8e0cd]/30 bg-[#141c1f]/90 text-[#d7ad72] hover:border-[#d7ad72] font-mono text-sm cursor-pointer"
            onClick={() => setAutoFlight((v) => !v)}
          >
            {autoFlight ? 'Ⅱ' : '▷'}
          </button>
          {currentExhibit && (
            <button
              type="button"
              className="pointer-events-auto hud-pill accent"
              onClick={() => toggleFrameFlip(currentExhibit.id)}
            >
              Flip 3D Frame ↻
            </button>
          )}
          <button
            type="button"
            className="pointer-events-auto museum-btn ghost !min-h-[44px] !px-4"
            onClick={() => {
              if (currentExhibit) setInspectTarget(currentExhibit);
              else onOpenAddModal();
            }}
          >
            {currentExhibit ? 'Inspect Artifact ↗' : 'Add Source Entry ↗'}
          </button>
        </div>
      </div>

      {/* Inspect Artifact Modal powered by 3D CSS FlipInfoCard */}
      {inspectTarget && (
        <div
          className="fixed inset-0 z-50 grid place-items-center p-4 bg-black/80 backdrop-blur-md"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setInspectTarget(null);
          }}
        >
          <FlipInfoCard
            exhibit={inspectTarget}
            initialFlipped={Boolean(flippedIds[inspectTarget.id])}
            onFlipChange={(next) =>
              setFlippedIds((prev) => ({ ...prev, [inspectTarget.id]: next }))
            }
            onAskFollowUp={onAskFollowUp}
            onClose={() => setInspectTarget(null)}
          />
        </div>
      )}
    </section>
  );
}
