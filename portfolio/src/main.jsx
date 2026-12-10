import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Float, Html } from '@react-three/drei';
import * as THREE from 'three';
import { projects } from './projects.js';
import './style.css';

const SPACING = 24;
const DEPTH = projects.length * SPACING + 34;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function makeGridGeometry(width, height, depth, divisionsX, divisionsY, divisionsZ) {
  const points = [];
  const line = (a, b) => points.push(...a, ...b);
  for (let x = 0; x <= divisionsX; x++) {
    const px = -width / 2 + (width * x) / divisionsX;
    line([px, -height / 2, 0], [px, height / 2, 0]);
    line([px, -height / 2, 0], [px, -height / 2, -depth]);
    line([px, height / 2, 0], [px, height / 2, -depth]);
  }
  for (let y = 0; y <= divisionsY; y++) {
    const py = -height / 2 + (height * y) / divisionsY;
    line([-width / 2, py, 0], [width / 2, py, 0]);
    line([-width / 2, py, 0], [-width / 2, py, -depth]);
    line([width / 2, py, 0], [width / 2, py, -depth]);
  }
  for (let z = 0; z <= divisionsZ; z++) {
    const pz = -(depth * z) / divisionsZ;
    line([-width / 2, -height / 2, pz], [width / 2, -height / 2, pz]);
    line([-width / 2, height / 2, pz], [width / 2, height / 2, pz]);
    line([-width / 2, -height / 2, pz], [-width / 2, height / 2, pz]);
    line([width / 2, -height / 2, pz], [width / 2, height / 2, pz]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  return geometry;
}

function Corridor({ narrow }) {
  const geometry = useMemo(() => makeGridGeometry(narrow ? 9 : 13, narrow ? 6.4 : 8, DEPTH, 20, 12, Math.ceil(DEPTH / 2.4)), [narrow]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <lineSegments geometry={geometry} position={[0, 0, -DEPTH / 2]}><lineBasicMaterial color="#d9f6f3" transparent opacity={0.17} /></lineSegments>;
}

function Frame({ project, index, active, onSelect, narrow }) {
  const ref = useRef();
  const [hovered, setHovered] = useState(false);
  const z = -10 - index * SPACING;
  let position = [-6.46, 0.5, z];
  let rotation = [0, Math.PI / 2, 0];
  let width = narrow ? 2.65 : 3.35;
  let height = 2.4;
  if (project.surface === 'right') { position = [6.46, 0.45, z]; rotation = [0, -Math.PI / 2, 0]; }
  if (project.surface === 'ceiling') { position = [0, 3.82, z]; rotation = [Math.PI / 2, 0, (index % 2 ? 0.12 : -0.12)]; width = 3.8; height = 2.6; }
  if (project.surface === 'floor') { position = [0, -3.82, z]; rotation = [-Math.PI / 2, 0, (index % 2 ? -0.08 : 0.08)]; width = 3.8; height = 2.6; }
  useFrame((state, delta) => {
    if (!ref.current) return;
    const target = hovered || active ? 0.22 : 0;
    ref.current.position.z = THREE.MathUtils.damp(ref.current.position.z, z + target + Math.sin(state.clock.elapsedTime * 0.7 + index) * 0.025, 5, delta);
  });
  return <group ref={ref} position={position} rotation={rotation} onPointerOver={(event) => { event.stopPropagation(); setHovered(true); document.body.style.cursor = 'pointer'; }} onPointerOut={() => { setHovered(false); document.body.style.cursor = 'auto'; }} onClick={(event) => { event.stopPropagation(); onSelect(project); }}>
    <mesh><planeGeometry args={[width, height]} /><meshBasicMaterial color={project.color} transparent opacity={hovered || active ? 0.12 : 0.035} side={THREE.DoubleSide} /></mesh>
    <lineSegments><edgesGeometry args={[new THREE.PlaneGeometry(width, height)]} /><lineBasicMaterial color={project.color} transparent opacity={hovered || active ? 1 : 0.62} /></lineSegments>
    <lineSegments position={[0, 0, 0.008]}><edgesGeometry args={[new THREE.PlaneGeometry(width - 0.22, height - 0.22)]} /><lineBasicMaterial color="#c6d8d6" transparent opacity={0.25} /></lineSegments>
    <Float speed={0.55} rotationIntensity={0.015} floatIntensity={0.06}>
      <Html transform position={[-width * 0.42, height * 0.27, 0.02]} distanceFactor={7.5} occlude={false} style={{ pointerEvents: 'none' }}>
        <div className="frame-label" style={{ '--accent': project.color }}><span>{project.id} // {project.motif.split('/ ')[1]}</span><strong>{project.title}</strong><small>{project.category} · {project.year}</small><i>OPEN ↗</i></div>
      </Html>
    </Float>
    <mesh position={[0, 0, 0.015]}><planeGeometry args={[width, height]} /><meshBasicMaterial transparent opacity={0} side={THREE.DoubleSide} /></mesh>
  </group>;
}

function CameraRig({ targetDepth, paused, selected, narrow, mouse }) {
  const { camera } = useThree();
  const target = useRef(new THREE.Vector3());
  useFrame((_, delta) => {
    const goalZ = paused && selected ? -10 - projects.findIndex((p) => p.id === selected.id) * SPACING + 8 : -targetDepth;
    target.current.set(mouse.x * 0.18, mouse.y * 0.12, goalZ);
    camera.position.x = THREE.MathUtils.damp(camera.position.x, target.current.x, 3, delta);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, target.current.y, 3, delta);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, target.current.z, paused ? 1.8 : 3.4, delta);
    camera.rotation.y = THREE.MathUtils.damp(camera.rotation.y, -mouse.x * 0.018, 3, delta);
    camera.rotation.x = THREE.MathUtils.damp(camera.rotation.x, mouse.y * 0.012, 3, delta);
    camera.fov = THREE.MathUtils.damp(camera.fov, narrow ? 68 : 60, 3, delta);
    camera.updateProjectionMatrix();
  });
  return null;
}

function Scene({ targetDepth, paused, selected, onSelect, narrow, mouse }) {
  return <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0, 0], fov: 60, near: 0.1, far: DEPTH + 15 }} gl={{ antialias: true, powerPreference: 'high-performance', alpha: false }}>
    <color attach="background" args={['#050505']} /><fogExp2 attach="fog" args={['#050505', 0.014]} />
    <CameraRig targetDepth={targetDepth} paused={paused} selected={selected} narrow={narrow} mouse={mouse} />
    <Corridor narrow={narrow} />
    {projects.map((project, index) => <Frame key={project.id} project={project} index={index} active={selected?.id === project.id} onSelect={onSelect} narrow={narrow} />)}
  </Canvas>;
}

function Preview({ project }) {
  return <div className="preview" style={{ '--accent': project.color }} aria-hidden="true"><div className="preview-grid" /><span className="preview-orbit orbit-a" /><span className="preview-orbit orbit-b" /><strong>{project.id}</strong><small>{project.motif}</small></div>;
}

function ProjectModal({ project, onClose }) {
  useEffect(() => {
    if (!project) return undefined;
    const onKey = (event) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    document.body.classList.add('modal-open');
    return () => { window.removeEventListener('keydown', onKey); document.body.classList.remove('modal-open'); };
  }, [project, onClose]);
  if (!project) return null;
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="project-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><button className="close-button" onClick={onClose} aria-label="Close project details">×</button><div className="eyebrow">{project.id} // {project.category} · {project.year}</div><Preview project={project} /><h2 id="modal-title">{project.title}</h2><p>{project.summary}</p><div className="modal-role">ROLE <strong>{project.role}</strong></div><div className="tag-row">{project.tech.map((tag) => <span className="tech-tag" key={tag}>{tag}</span>)}</div><a className="external-link" href={project.link} target="_blank" rel="noreferrer">View project repository ↗</a></section></div>;
}

function App() {
  const [depth, setDepth] = useState(0);
  const [targetDepth, setTargetDepth] = useState(0);
  const [selected, setSelected] = useState(null);
  const [indexView, setIndexView] = useState(false);
  const [narrow, setNarrow] = useState(window.innerWidth < 700);
  const [mouse, setMouse] = useState({ x: 0, y: 0 });
  const [showHint, setShowHint] = useState(true);
  const maxScroll = useRef(1);
  const raf = useRef(0);

  useEffect(() => {
    const update = () => {
      maxScroll.current = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const next = clamp(window.scrollY / maxScroll.current, 0, 1) * DEPTH;
      setTargetDepth(next);
      setShowHint(window.scrollY < 12);
    };
    update(); window.addEventListener('scroll', update, { passive: true }); window.addEventListener('resize', update);
    return () => { window.removeEventListener('scroll', update); window.removeEventListener('resize', update); };
  }, []);
  useEffect(() => {
    const onResize = () => setNarrow(window.innerWidth < 700);
    window.addEventListener('resize', onResize); return () => window.removeEventListener('resize', onResize);
  }, []);
  useEffect(() => {
    const onMove = (event) => setMouse({ x: (event.clientX / window.innerWidth - 0.5) * 2, y: (event.clientY / window.innerHeight - 0.5) * 2 });
    window.addEventListener('pointermove', onMove, { passive: true }); return () => window.removeEventListener('pointermove', onMove);
  }, []);
  useEffect(() => {
    let last = performance.now();
    const tick = (now) => { const dt = Math.min((now - last) / 1000, 0.05); last = now; setDepth((value) => value + (targetDepth - value) * (1 - Math.exp(-dt * 4.5))); raf.current = requestAnimationFrame(tick); };
    raf.current = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf.current);
  }, [targetDepth]);
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') setSelected(null);
      if (!selected && !indexView && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) { event.preventDefault(); window.scrollBy({ top: event.key === 'ArrowDown' ? 180 : -180, behavior: 'smooth' }); }
    };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  }, [selected, indexView]);
  const progress = depth / DEPTH;
  const jumpTo = (project) => {
    setIndexView(false); setSelected(null);
    const index = projects.findIndex((entry) => entry.id === project.id);
    const y = (index / Math.max(1, projects.length - 1)) * maxScroll.current;
    window.scrollTo({ top: y, behavior: 'smooth' });
  };
  return <>
    <div className="scene-wrap" aria-hidden="true"><Scene targetDepth={depth} paused={!!selected} selected={selected} onSelect={setSelected} narrow={narrow} mouse={mouse} /></div>
    <header className="top-hud"><a href="#top" className="wordmark"><span className="mark">A</span> ARCHIVE <span className="slash">/</span> KNOWLEDGE MUSEUM</a><span className="coordinates">FIELD NOTES · 2026</span><button className="index-toggle" onClick={() => setIndexView((value) => !value)} aria-pressed={indexView}>[ {indexView ? '3D CORRIDOR' : '2D INDEX VIEW'} ]</button></header>
    <aside className="depth-hud" aria-label="Portfolio depth navigation"><span className="depth-label">DEPTH</span><strong>Z: −{Math.round(depth)}m</strong><div className="depth-rail"><i style={{ height: `${progress * 100}%` }} />{projects.map((project, index) => <button key={project.id} style={{ top: `${(index / (projects.length - 1)) * 100}%` }} onClick={() => jumpTo(project)} aria-label={`Jump to project ${project.id}: ${project.title}`} title={project.title}><span>{project.id}</span></button>)}</div><span className="depth-end">−{DEPTH}m</span></aside>
    <main id="top" className={indexView ? 'index-mode' : ''}>
      <section className="intro-screen" aria-label="Portfolio introduction"><div className="intro-copy"><div className="eyebrow"><i /> A DIGITAL COLLECTION · IS-373</div><h1>Knowledge,<br /><em>in motion.</em></h1><p>A first-person journey through the tools, evidence, and ideas behind a living knowledge archive.</p><div className="scroll-prompt">SCROLL TO MOVE FORWARD <span>↓</span></div></div><div className={`scroll-hint ${showHint ? 'visible' : ''}`} aria-hidden={!showHint}>SCROLL TO EXPLORE <span>↓</span></div><div className="intro-meta"><span>10 PROJECTS</span><span>4 EXHIBITION SURFACES</span><span>ONE CONTINUOUS PATH</span></div></section>
      <section className="corridor-space" aria-label="Scroll through the immersive project corridor"><div className="depth-caption">THE COLLECTION <span>SCROLL OR USE THE DEPTH MARKERS</span></div></section>
      <section className="outro-screen"><div className="eyebrow">END OF THE CURRENT COLLECTION</div><h2>Every answer<br />has an <em>origin.</em></h2><p>Explore the accessible index or return through the archive.</p><button className="index-toggle large" onClick={() => setIndexView(true)}>[ OPEN 2D INDEX VIEW ]</button></section>
    </main>
    {indexView && <section className="index-panel" aria-labelledby="index-title"><div className="index-heading"><div><div className="eyebrow">Accessible project directory</div><h2 id="index-title">The collection, plainly.</h2><p>Keyboard-friendly project index. Choose an entry to jump to it in the corridor.</p></div><button className="close-button index-close" onClick={() => setIndexView(false)} aria-label="Close index view">×</button></div><div className="project-grid">{projects.map((project) => <article className="index-card" key={project.id}><Preview project={project} /><div className="eyebrow">{project.id} · {project.category} · {project.year}</div><h3>{project.title}</h3><p>{project.summary}</p><div className="tag-row">{project.tech.map((tag) => <span className="tech-tag" key={tag}>{tag}</span>)}</div><button className="index-link" onClick={() => jumpTo(project)}>JUMP TO PROJECT ↗</button></article>)}</div></section>}
    <div className="surface-legend"><span>← LEFT WALL</span><span>CEILING</span><span>RIGHT WALL →</span><span>FLOOR</span></div>
    <div className="sr-only" aria-live="polite">Corridor depth {Math.round(depth)} meters</div>
    <ProjectModal project={selected} onClose={() => setSelected(null)} />
  </>;
}

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
