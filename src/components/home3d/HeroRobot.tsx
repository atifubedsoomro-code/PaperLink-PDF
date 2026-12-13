import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

interface HeroRobotProps {
  onInteract?: () => void;
}

function isSoftwareRenderer(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const raw = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /swiftshader|llvmpipe|software|mesa/i.test(raw);
  } catch {
    return false;
  }
}

export const HeroRobot: React.FC<HeroRobotProps> = ({ onInteract }) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onInteractRef = useRef(onInteract);
  onInteractRef.current = onInteract;
  const [fallbackMode, setFallbackMode] = useState(false);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallbackMode(true);
      return;
    }

    const softwareGL = isSoftwareRenderer(renderer);
    renderer.setPixelRatio(softwareGL ? 1 : Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);

    // Track disposable resources cleanly for unmount
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };

    // Lighting
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x0b1530, 1.65);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.65);
    keyLight.position.set(4, 8, 8);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 2.1);
    rimLight.position.set(-7, 3, -5);
    scene.add(rimLight);

    // Shared Materials
    const std = (color: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
      trackMat(
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.35,
          metalness: 0.15,
          ...extra,
        })
      );
    const basic = (color: number, extra: Partial<THREE.MeshBasicMaterialParameters> = {}) =>
      trackMat(new THREE.MeshBasicMaterial({ color, ...extra }));

    const mats = {
      white: std(0xf1f5f9, { roughness: 0.22 }),
      dark: std(0x111a2e, { metalness: 0.4 }),
      visor: std(0x020612, { roughness: 0.08, metalness: 0.5 }),
      blue: std(0x2563eb),
      sky: basic(0x38bdf8),
      eyeGlint: basic(0xffffff),
      smile: basic(0xffffff),
      pedestal: std(0x0d1a3a, { metalness: 0.5, roughness: 0.3 }),
    };

    const rbox = (w: number, h: number, d: number, r: number, mat: THREE.Material) =>
      new THREE.Mesh(trackGeo(new RoundedBoxGeometry(w, h, d, 3, r)), mat);

    const place = <T extends THREE.Object3D>(
      obj: T,
      x: number,
      y: number,
      z: number,
      parent: THREE.Object3D
    ): T => {
      obj.position.set(x, y, z);
      parent.add(obj);
      return obj;
    };

    const ringMesh = (r: number, tube: number, mat: THREE.Material, arc = Math.PI * 2) =>
      new THREE.Mesh(trackGeo(new THREE.TorusGeometry(r, tube, 10, 96, arc)), mat);

    const sphereMesh = (r: number, mat: THREE.Material) =>
      new THREE.Mesh(trackGeo(new THREE.SphereGeometry(r, 24, 18)), mat);

    // Build PaperLink 3D Robot
    const robot = new THREE.Group();
    const head = new THREE.Group();
    const arms: Array<[THREE.Group, number]> = [];
    scene.add(robot);

    // Head shell + blue bezel + dark visor
    place(rbox(2, 1.55, 1.5, 0.68, mats.white), 0, 0.85, 0, head);
    place(rbox(1.62, 1.02, 0.3, 0.14, mats.blue), 0, 0.82, 0.64, head);
    place(rbox(1.52, 0.93, 0.3, 0.14, mats.visor), 0, 0.82, 0.68, head);

    // Glowing Cyan Eyes + white glints
    const eyeGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 12));
    const eyes = [-0.34, 0.34].map((x) => {
      const eye = place(new THREE.Mesh(eyeGeo, mats.sky), x, 0.9, 0.84, head);
      place(sphereMesh(0.04, mats.eyeGlint), 0.04, 0.07, 0.1, eye);
      return eye;
    });

    // Happy LED Smile arc
    const smile = place(ringMesh(0.17, 0.032, mats.smile, Math.PI * 0.8), 0, 0.73, 0.85, head);
    smile.rotation.z = Math.PI * 1.1;

    // Ears + glowing side light strips
    [-1, 1].forEach((side) => {
      place(rbox(0.24, 0.66, 0.5, 0.1, mats.dark), side * 1.06, 0.85, 0, head);
      place(rbox(0.06, 0.44, 0.18, 0.03, mats.sky), side * 1.2, 0.85, 0, head);
    });

    // Antenna
    place(
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.34, 16)), mats.dark),
      0,
      1.72,
      0,
      head
    );
    place(sphereMesh(0.11, mats.sky), 0, 1.93, 0, head);
    robot.add(head);

    // Neck + Torso + Reactor Core + Chest bar
    place(
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 24)), mats.dark),
      0,
      0.02,
      0,
      robot
    );
    place(rbox(1.35, 1.05, 1, 0.4, mats.white), 0, -0.55, 0, robot);
    place(ringMesh(0.22, 0.055, mats.dark), 0, -0.55, 0.52, robot);
    place(sphereMesh(0.16, mats.sky), 0, -0.55, 0.48, robot);
    place(rbox(1, 0.1, 0.1, 0.04, mats.blue), 0, -0.2, 0.48, robot);

    // Arms + Legs + Boots
    const armGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 0.45, 12));
    [-1, 1].forEach((side) => {
      const armGroup = place(new THREE.Group(), side * 0.74, -0.35, 0, robot);
      place(sphereMesh(0.2, mats.dark), 0, 0, 0, armGroup);
      const forearm = place(new THREE.Mesh(armGeo, mats.white), side * 0.3, -0.22, 0, armGroup);
      forearm.rotation.z = side * 0.95;
      place(sphereMesh(0.22, mats.white), side * 0.58, -0.4, 0, armGroup);
      arms.push([armGroup, side]);

      place(sphereMesh(0.17, mats.dark), side * 0.36, -1.14, 0, robot);
      place(rbox(0.5, 0.4, 0.66, 0.17, mats.white), side * 0.4, -1.45, 0.08, robot);
      place(rbox(0.54, 0.12, 0.7, 0.05, mats.blue), side * 0.4, -1.65, 0.08, robot);
    });

    robot.position.set(0, 0.1, 0);

    // Orbiting Neon Rings & Pedestal Platform
    const rings = [
      [2.7, 0x2563eb],
      [3.3, 0x38bdf8],
    ].map(([r, col]) => {
      const m = place(
        ringMesh(r, 0.025, basic(col), Math.PI * 1.75),
        0,
        -1.8,
        0,
        scene
      );
      m.rotation.x = Math.PI / 2;
      return m;
    });

    place(
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.3, 2.5, 0.22, 64)), mats.pedestal),
      0,
      -1.95,
      0,
      scene
    );

    // 6 Orbiting Document Cards (CanvasTexture)
    const cardLabels = ['PDF', 'DOC', 'XLS', 'PPT', 'QR', 'CV'];
    const cardGeo = trackGeo(new THREE.PlaneGeometry(0.62, 0.87));
    const cards = cardLabels.map((label) => {
      const texCanvas = document.createElement('canvas');
      texCanvas.width = 128;
      texCanvas.height = 180;
      const ctx = texCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 128, 180);
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(0, 0, 128, 46);
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, 64, 33);
        ctx.fillStyle = '#bfd2ff';
        for (let r = 0; r < 6; r++) {
          ctx.fillRect(14, 64 + r * 18, r % 3 === 2 ? 60 : 100, 7);
        }
      }
      const tex = new THREE.CanvasTexture(texCanvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      textures.push(tex);

      const cardMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: tex,
          side: THREE.DoubleSide,
        })
      );
      const cardMesh = new THREE.Mesh(cardGeo, cardMat);
      scene.add(cardMesh);
      return cardMesh;
    });

    // Interaction state
    let pointerX = 0;
    let pointerY = 0;
    let spinBoost = 0;
    let dragYaw = 0;
    let dragStartX: number | null = null;
    let dragDistance = 0;
    let inView = true;
    let rafId = 0;
    let lastTime = performance.now();
    let disposed = false;

    const resize = () => {
      if (disposed) return;
      const w = Math.max(1, stage.clientWidth);
      const h = Math.max(1, stage.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      const zDist = Math.max(12.2, 12.6 / Math.max(0.55, camera.aspect));
      camera.position.set(0, 1, zDist);
      camera.lookAt(0, -0.1, 0);
      camera.updateProjectionMatrix();
    };

    const updateFrame = (now: number) => {
      rafId = 0;
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const t = prefersReducedMotion ? 1 : now / 1000;
      spinBoost = Math.max(0, spinBoost - dt * 7);

      robot.rotation.y = pointerX * 0.9 + dragYaw + spinBoost;
      robot.position.y = 0.1 + Math.sin(t * 1.8) * 0.12;
      head.rotation.set(pointerY * 0.5, pointerX * 0.6, Math.sin(t * 1.2) * 0.05);

      const blinkScale = t % 3.6 < 0.12 ? 0.12 : 1;
      eyes.forEach((eye) => {
        eye.scale.y = blinkScale;
      });

      arms.forEach(([armGroup, side]) => {
        armGroup.rotation.z = side > 0 ? 0.9 + Math.sin(t * 5) * 0.35 : Math.sin(t * 2) * 0.12;
      });

      cards.forEach((cardMesh, idx) => {
        const angle = t * 0.35 + dragYaw + (idx * Math.PI) / 3;
        cardMesh.position.set(
          Math.sin(angle) * 2.9,
          Math.sin(t * 1.3 + idx * 2) * 0.4 + (idx % 2 ? 0.9 : -0.5),
          Math.cos(angle) * 2.9
        );
        cardMesh.rotation.y = angle;
      });

      rings.forEach((ringObj, idx) => {
        ringObj.rotation.z = t * (idx ? -0.3 : 0.22);
      });

      renderer.render(scene, camera);
      scheduleLoop();
    };

    const scheduleLoop = () => {
      if (!rafId && inView && !document.hidden && !prefersReducedMotion && !disposed) {
        rafId = window.requestAnimationFrame(updateFrame);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = stage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointerX = Math.max(-0.6, Math.min(0.6, (e.clientX - rect.left - rect.width / 2) / window.innerWidth));
      pointerY = Math.max(-0.5, Math.min(0.5, (e.clientY - rect.top - rect.height / 2) / window.innerHeight));
      if (dragStartX !== null) {
        const delta = e.clientX - dragStartX;
        dragYaw += delta * 0.012;
        dragDistance += Math.abs(delta);
        dragStartX = e.clientX;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      dragStartX = e.clientX;
      dragDistance = 0;
    };

    const onPointerUp = () => {
      dragStartX = null;
    };

    const onStageClick = () => {
      // Trigger joyful 360 spin when user clicks/taps (not after a wide drag)
      if (dragDistance < 12) {
        spinBoost = Math.PI * 2;
        onInteractRef.current?.();
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const onContextRestored = () => {
      resize();
      lastTime = performance.now();
      scheduleLoop();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    stage.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    stage.addEventListener('click', onStageClick);
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    const ro = new ResizeObserver(() => {
      resize();
      if (!rafId && !disposed) {
        renderer.render(scene, camera);
      }
    });
    ro.observe(stage);

    const io = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? true;
        lastTime = performance.now();
        if (inView) {
          scheduleLoop();
        } else if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { rootMargin: '60px' }
    );
    io.observe(stage);

    const onVisibilityChange = () => {
      if (!document.hidden) {
        lastTime = performance.now();
        scheduleLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    resize();
    // Draw first static frame immediately (critical for reduced motion & fast paint)
    renderer.render(scene, camera);
    scheduleLoop();

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pointermove', onPointerMove);
      stage.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      stage.removeEventListener('click', onStageClick);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);

      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((tx) => tx.dispose());
      renderer.dispose();
    };
  }, []);

  return (
    <div
      id="x-stage"
      ref={stageRef}
      className={fallbackMode ? 'x-nogl' : ''}
      role="img"
      aria-label="Interactive 3D PaperLink robot surrounded by orbiting PDF, Word, Excel, PowerPoint, QR, and CV cards"
    >
      <canvas ref={canvasRef} />

      {fallbackMode && (
        <div className="w-full h-full flex flex-col items-center justify-center gap-4 text-center px-6">
          <div className="w-28 h-28 rounded-3xl border border-sky-400/50 bg-[linear-gradient(135deg,#1d4ed8,#071033)] flex flex-col items-center justify-center shadow-[0_18px_45px_rgba(37,99,235,0.45)]">
            <div className="flex gap-3 mb-2">
              <span className="w-3.5 h-3.5 rounded-full bg-sky-300 shadow-[0_0_12px_#38bdf8]" />
              <span className="w-3.5 h-3.5 rounded-full bg-sky-300 shadow-[0_0_12px_#38bdf8]" />
            </div>
            <span className="w-8 h-1.5 rounded-full bg-white/90" />
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {['PDF', 'DOC', 'XLS', 'PPT', 'QR', 'CV'].map((badge) => (
              <span
                key={badge}
                className="px-2.5 py-1 rounded-lg border border-blue-400/40 bg-blue-950/70 text-[11px] font-mono font-bold text-sky-200"
              >
                {badge}
              </span>
            ))}
          </div>
        </div>
      )}

      {!fallbackMode && (
        <div className="x-stage-hint" aria-hidden="true">
          Drag to orbit · Click robot to spin
        </div>
      )}
    </div>
  );
};
