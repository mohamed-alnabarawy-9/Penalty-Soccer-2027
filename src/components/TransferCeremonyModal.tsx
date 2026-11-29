import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Camera,
  FileSignature,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import { TEXT } from '../data/customization';
import { soundEngine } from '../game/sound';
import { EgyptianClub, Language } from '../types/game';

interface TransferCeremonyModalProps {
  lang: Language;
  club: EgyptianClub;
  playerName: string;
  onClose: () => void;
  onStartMatch: () => void;
}

const CeremonyStage3D: React.FC<{
  club: EgyptianClub;
  clubName: string;
  jerseyBackClubName: string;
  safePlayerName: string;
  stage: 0 | 1 | 2;
  penProgress: number;
  stampPressed: boolean;
}> = ({
  club,
  clubName,
  jerseyBackClubName,
  safePlayerName,
  stage,
  penProgress,
  stampPressed,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({
    stage,
    penProgress,
    stampPressed,
    dragYaw: 0,
    targetDragYaw: 0,
  });

  stateRef.current.stage = stage;
  stateRef.current.penProgress = penProgress;
  stateRef.current.stampPressed = stampPressed;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const probeCanvas = document.createElement('canvas');
    const probeGl = probeCanvas.getContext('webgl2');
    const dbg = probeGl?.getExtension('WEBGL_debug_renderer_info');
    const gpuStr =
      dbg && probeGl ? String(probeGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuStr);
    probeGl?.getExtension('WEBGL_lose_context')?.loseContext();

    const width = Math.max(280, container.clientWidth || 600);
    const height = Math.max(180, container.clientHeight || 240);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#060b18');
    scene.fog = new THREE.FogExp2('#060b18', 0.045);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
    camera.position.set(0, 2.35, 6.1);
    camera.lookAt(0, 1.05, 0);

    const pmremGen = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGen.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;

    // Warm Key + Cool Rim + Hemisphere Studio Lighting
    const hemi = new THREE.HemisphereLight('#60a5fa', '#090d16', 0.65);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff4d6', 1.9);
    keyLight.position.set(4.2, 6.8, 5.2);
    keyLight.castShadow = renderer.shadowMap.enabled;
    keyLight.shadow.mapSize.set(512, 512);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#38bdf8', 0.95);
    rimLight.position.set(-4.5, 4.2, -3.6);
    scene.add(rimLight);

    const goldSpot = new THREE.SpotLight('#facc15', 3.4, 18, Math.PI / 4, 0.45, 1.1);
    goldSpot.position.set(0, 6.2, 2.2);
    goldSpot.target.position.set(0, 0.8, 0);
    scene.add(goldSpot, goldSpot.target);

    // Pedestal & Podium Stage (Composite 3+ parts)
    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const floorMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(5.6, 5.8, 0.25, 40),
      new THREE.MeshStandardMaterial({ color: '#0c1324', roughness: 0.35, metalness: 0.4 })
    );
    floorMesh.position.y = -0.14;
    floorMesh.receiveShadow = true;
    stageGroup.add(floorMesh);

    const plinthGoldRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.55, 0.055, 12, 48),
      new THREE.MeshStandardMaterial({ color: '#d4af37', metalness: 0.92, roughness: 0.18 })
    );
    plinthGoldRing.rotation.x = Math.PI / 2;
    plinthGoldRing.position.y = 0.02;
    stageGroup.add(plinthGoldRing);

    const podiumMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(2.45, 2.6, 0.26, 36),
      new THREE.MeshStandardMaterial({
        color: club.primary,
        roughness: 0.45,
        metalness: 0.28,
      })
    );
    podiumMesh.position.y = 0.12;
    podiumMesh.receiveShadow = true;
    stageGroup.add(podiumMesh);

    // Backdrop Press Wall with procedural CanvasTexture
    const wallCanvas = document.createElement('canvas');
    wallCanvas.width = 512;
    wallCanvas.height = 256;
    const wctx = wallCanvas.getContext('2d')!;
    const bgGrad = wctx.createLinearGradient(0, 0, 512, 256);
    bgGrad.addColorStop(0, '#091124');
    bgGrad.addColorStop(0.5, club.primary);
    bgGrad.addColorStop(1, '#070b14');
    wctx.fillStyle = bgGrad;
    wctx.fillRect(0, 0, 512, 256);
    wctx.fillStyle = 'rgba(0,0,0,0.52)';
    wctx.fillRect(20, 20, 472, 216);
    wctx.strokeStyle = '#d4af37';
    wctx.lineWidth = 4;
    wctx.strokeRect(20, 20, 472, 216);
    wctx.fillStyle = '#f3d26b';
    wctx.font = 'bold 34px sans-serif';
    wctx.textAlign = 'center';
    wctx.fillText(clubName, 256, 95);
    wctx.fillStyle = '#ffffff';
    wctx.font = 'bold 26px sans-serif';
    wctx.fillText(`${safePlayerName} · ${club.rating} OVR`, 256, 152);
    wctx.fillStyle = '#38bdf8';
    wctx.font = 'bold 18px sans-serif';
    wctx.fillText('OFFICIAL CONTRACT SIGNING', 256, 198);

    const wallTex = new THREE.CanvasTexture(wallCanvas);
    wallTex.colorSpace = THREE.SRGBColorSpace;
    wallTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const pressWall = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 3.1, 0.18),
      new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.4, metalness: 0.12 })
    );
    pressWall.position.set(0, 1.85, -2.25);
    stageGroup.add(pressWall);

    // Egyptian mini flags flanking podium
    for (const side of [-1, 1]) {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 2.2, 8),
        new THREE.MeshStandardMaterial({ color: '#d4af37', metalness: 0.9, roughness: 0.2 })
      );
      pole.position.set(side * 2.55, 1.1, -1.35);
      stageGroup.add(pole);

      const stripeCols = ['#ce1126', '#ffffff', '#111111'];
      stripeCols.forEach((col, si) => {
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 0.15, 0.03),
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.65 })
        );
        stripe.position.set(side * 2.55 - side * 0.34, 2.02 - si * 0.15, -1.35);
        stageGroup.add(stripe);
      });
    }

    // Group A (Stages 0 & 1): 3D Mahogany Lectern + Parchment Contract + Gold Fountain Pen + Crimson Wax Stamp
    const signingGroup = new THREE.Group();
    signingGroup.position.set(0, 0.25, 0.3);
    stageGroup.add(signingGroup);

    const deskMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.65, 0.55, 1.5),
      new THREE.MeshStandardMaterial({ color: '#3b1f14', roughness: 0.52, metalness: 0.12 })
    );
    deskMesh.position.y = 0.28;
    deskMesh.castShadow = true;
    signingGroup.add(deskMesh);

    const deskTrim = new THREE.Mesh(
      new THREE.BoxGeometry(2.72, 0.08, 1.56),
      new THREE.MeshStandardMaterial({ color: '#d4af37', metalness: 0.9, roughness: 0.2 })
    );
    deskTrim.position.y = 0.56;
    signingGroup.add(deskTrim);

    // Contract Canvas Texture
    const docCanvas = document.createElement('canvas');
    docCanvas.width = 512;
    docCanvas.height = 384;
    const dctx = docCanvas.getContext('2d')!;
    dctx.fillStyle = '#faf3dd';
    dctx.fillRect(0, 0, 512, 384);
    dctx.strokeStyle = '#d4af37';
    dctx.lineWidth = 8;
    dctx.strokeRect(16, 16, 480, 352);
    dctx.fillStyle = club.primary;
    dctx.fillRect(36, 36, 440, 48);
    dctx.fillStyle = '#ffffff';
    dctx.font = 'bold 24px sans-serif';
    dctx.textAlign = 'center';
    dctx.fillText(clubName, 256, 68);
    dctx.fillStyle = '#1e293b';
    dctx.font = 'bold 22px sans-serif';
    dctx.fillText(safePlayerName, 256, 132);
    dctx.fillStyle = '#64748b';
    for (let li = 0; li < 4; li++) {
      dctx.fillRect(68, 165 + li * 26, 376, 7);
    }
    dctx.fillStyle = '#b91c1c';
    dctx.beginPath();
    dctx.arc(390, 298, 42, 0, Math.PI * 2);
    dctx.fill();
    dctx.strokeStyle = '#facc15';
    dctx.lineWidth = 4;
    dctx.stroke();

    const docTex = new THREE.CanvasTexture(docCanvas);
    docTex.colorSpace = THREE.SRGBColorSpace;
    docTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const paperMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.04, 1.2),
      new THREE.MeshStandardMaterial({ map: docTex, roughness: 0.72 })
    );
    paperMesh.position.set(0, 0.62, 0.02);
    paperMesh.rotation.x = 0.22;
    paperMesh.castShadow = true;
    signingGroup.add(paperMesh);

    // 3D Gold Fountain Pen
    const penGroup = new THREE.Group();
    const penBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.044, 0.72, 14),
      new THREE.MeshStandardMaterial({ color: '#d4af37', metalness: 0.94, roughness: 0.16 })
    );
    penBody.position.y = 0.44;
    const penNib = new THREE.Mesh(
      new THREE.ConeGeometry(0.044, 0.18, 12),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.95, roughness: 0.12 })
    );
    penNib.rotation.x = Math.PI;
    penNib.position.y = 0.01;
    penGroup.add(penBody, penNib);
    penGroup.rotation.z = -0.35;
    penGroup.rotation.x = 0.25;
    signingGroup.add(penGroup);

    // 3D Crimson & Gold Stamp Seal
    const stampGroup = new THREE.Group();
    const stampBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.26, 0.12, 24),
      new THREE.MeshStandardMaterial({ color: '#b91c1c', metalness: 0.35, roughness: 0.3 })
    );
    const stampHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.13, 0.44, 16),
      new THREE.MeshStandardMaterial({ color: '#d4af37', metalness: 0.92, roughness: 0.18 })
    );
    stampHandle.position.y = 0.28;
    stampGroup.add(stampBase, stampHandle);
    stampGroup.position.set(0.45, 1.45, 0.24);
    signingGroup.add(stampGroup);

    // Group B (Stage 2): 3D Club Jersey & Trophy Pedestal Unveiling
    const unveilGroup = new THREE.Group();
    unveilGroup.position.set(0, 0.25, 0.15);
    unveilGroup.visible = false;
    stageGroup.add(unveilGroup);

    // Procedural Kit Texture
    const kitCanvas = document.createElement('canvas');
    kitCanvas.width = 256;
    kitCanvas.height = 256;
    const kctx = kitCanvas.getContext('2d')!;
    kctx.fillStyle = club.primary;
    kctx.fillRect(0, 0, 256, 256);
    kctx.fillStyle = club.accent;
    kctx.fillRect(108, 0, 40, 256);
    kctx.fillStyle = 'rgba(0,0,0,0.42)';
    kctx.fillRect(36, 76, 184, 52);
    kctx.fillStyle = club.secondary;
    kctx.font = 'bold 28px sans-serif';
    kctx.textAlign = 'center';
    kctx.fillText(jerseyBackClubName, 128, 112);
    kctx.fillStyle = '#f3d26b';
    kctx.font = 'bold 22px sans-serif';
    kctx.fillText(safePlayerName, 128, 168);

    const kitTex = new THREE.CanvasTexture(kitCanvas);
    kitTex.colorSpace = THREE.SRGBColorSpace;
    kitTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const jerseyBust = new THREE.Group();
    jerseyBust.position.set(0, 1.25, 0.15);
    unveilGroup.add(jerseyBust);

    const kitMat = new THREE.MeshStandardMaterial({
      map: kitTex,
      roughness: 0.45,
      metalness: 0.08,
    });
    const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.25, 0.36), kitMat);
    torsoMesh.castShadow = true;
    const leftSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.34, 0.3), kitMat);
    leftSleeve.position.set(-0.7, 0.36, 0);
    leftSleeve.rotation.z = 0.35;
    const rightSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.34, 0.3), kitMat);
    rightSleeve.position.set(0.7, 0.36, 0);
    rightSleeve.rotation.z = -0.35;
    const collarRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.045, 10, 24),
      new THREE.MeshStandardMaterial({ color: club.secondary, roughness: 0.4 })
    );
    collarRing.rotation.x = Math.PI / 2;
    collarRing.position.y = 0.64;
    jerseyBust.add(torsoMesh, leftSleeve, rightSleeve, collarRing);

    // Floating Golden Star Emblem above jersey
    const crestStar = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.95, roughness: 0.14 })
    );
    crestStar.position.set(0, 1.02, 0);
    jerseyBust.add(crestStar);

    // Stylized Chairman (Left) & Player (Right) 3D figures flanking the unveiled kit
    const buildSuitOrKitFigure = (bodyColor: string, xPos: number) => {
      const fg = new THREE.Group();
      fg.position.set(xPos, 0, -0.15);
      const body = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.26, 0.72, 6, 14),
        new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.45 })
      );
      body.position.y = 0.72;
      body.castShadow = true;
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 14, 14),
        new THREE.MeshStandardMaterial({ color: '#d7a785', roughness: 0.55 })
      );
      head.position.y = 1.46;
      fg.add(body, head);
      return fg;
    };
    const chairmanFig = buildSuitOrKitFigure('#1e293b', -1.55);
    const playerFig = buildSuitOrKitFigure(club.primary, 1.55);
    unveilGroup.add(chairmanFig, playerFig);

    // Golden celebration confetti spheres (InstancedMesh)
    const confettiCount = 26;
    const confettiMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.25,
      metalness: 0.65,
    });
    const confettiInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.08, 0.08, 0.02),
      confettiMat,
      confettiCount
    );
    confettiInst.frustumCulled = false;
    stageGroup.add(confettiInst);
    const confettiData = Array.from({ length: confettiCount }, (_, i) => ({
      x: (Math.random() - 0.5) * 4.4,
      y: Math.random() * 2.8 + 0.4,
      z: (Math.random() - 0.5) * 2.4,
      speed: 0.5 + Math.random() * 0.8,
      phase: i * 0.6,
      color: new THREE.Color(i % 3 === 0 ? '#facc15' : i % 3 === 1 ? club.secondary : '#38bdf8'),
    }));
    confettiData.forEach((c, i) => confettiInst.setColorAt(i, c.color));
    if (confettiInst.instanceColor) confettiInst.instanceColor.needsUpdate = true;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Drag-to-rotate podium gently
    let dragging = false;
    let lastClientX = 0;
    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastClientX = e.clientX;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastClientX;
      lastClientX = e.clientX;
      stateRef.current.targetDragYaw = THREE.MathUtils.clamp(
        stateRef.current.targetDragYaw + dx * 0.008,
        -0.75,
        0.75
      );
    };
    const onPointerUp = () => {
      dragging = false;
    };
    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(200, container.clientWidth);
      const h = Math.max(140, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Pre-allocated animation helpers (Zero-GC)
    const clock = new THREE.Clock();
    const dummy = new THREE.Object3D();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      const s = stateRef.current;

      s.dragYaw = THREE.MathUtils.damp(s.dragYaw, s.targetDragYaw, 7.5, dt);
      stageGroup.rotation.y = s.dragYaw + Math.sin(elapsed * 0.55) * 0.08;

      if (s.stage < 2) {
        signingGroup.visible = true;
        unveilGroup.visible = false;
        confettiInst.visible = false;

        // Pen writes across parchment in Stage 0
        penGroup.visible = s.stage === 0;
        const p = s.penProgress;
        penGroup.position.set(
          -0.55 + p * 1.1,
          0.74 + Math.abs(Math.sin(p * Math.PI * 6)) * 0.06,
          0.18 + Math.sin(p * Math.PI * 5) * 0.08
        );

        // Stamp drops down cleanly in Stage 1
        stampGroup.visible = s.stage === 1;
        const targetStampY = s.stampPressed ? 0.68 : 1.38;
        stampGroup.position.y = THREE.MathUtils.damp(
          stampGroup.position.y,
          targetStampY,
          16,
          dt
        );
      } else {
        signingGroup.visible = false;
        unveilGroup.visible = true;
        confettiInst.visible = true;

        jerseyBust.rotation.y = Math.sin(elapsed * 1.35) * 0.34;
        jerseyBust.position.y = 1.28 + Math.sin(elapsed * 2.2) * 0.05;
        crestStar.rotation.y = elapsed * 2.2;
        chairmanFig.rotation.y = 0.25 + Math.sin(elapsed * 1.1) * 0.08;
        playerFig.rotation.y = -0.25 - Math.sin(elapsed * 1.1) * 0.08;

        for (let i = 0; i < confettiCount; i++) {
          const cf = confettiData[i];
          const py = ((cf.y - elapsed * cf.speed) % 2.8 + 2.8) % 2.8 + 0.3;
          dummy.position.set(
            cf.x + Math.sin(elapsed * 2 + cf.phase) * 0.16,
            py,
            cf.z
          );
          dummy.rotation.set(elapsed * 2 + cf.phase, elapsed * 1.6, cf.phase);
          dummy.updateMatrix();
          confettiInst.setMatrixAt(i, dummy.matrix);
        }
        confettiInst.instanceMatrix.needsUpdate = true;
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);

      envRT.dispose();
      pmremGen.dispose();
      wallTex.dispose();
      docTex.dispose();
      kitTex.dispose();
      scene.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (m.material) {
          if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
          else m.material.dispose();
        }
      });
      renderer.dispose();
      if (domEl.parentNode === container) {
        container.removeChild(domEl);
      }
    };
  }, [club, clubName, jerseyBackClubName, safePlayerName]);

  return (
    <div
      ref={mountRef}
      className="h-52 sm:h-60 w-full cursor-grab active:cursor-grabbing select-none"
    />
  );
};

export const TransferCeremonyModal: React.FC<TransferCeremonyModalProps> = ({
  lang,
  club,
  playerName,
  onClose,
  onStartMatch,
}) => {
  const t = TEXT[lang];
  const [stage, setStage] = useState<0 | 1 | 2>(0);
  const [penProgress, setPenProgress] = useState(0);
  const [stampPressed, setStampPressed] = useState(false);

  useEffect(() => {
    setStage(0);
    setPenProgress(0);
    setStampPressed(false);

    const startTime = performance.now();
    const raf = { id: 0 };
    const animPen = () => {
      const elapsed = performance.now() - startTime;
      const p = Math.min(1, elapsed / 1200);
      setPenProgress(p);
      if (p < 1) {
        raf.id = requestAnimationFrame(animPen);
      }
    };
    raf.id = requestAnimationFrame(animPen);

    const t1 = window.setTimeout(() => {
      setStage(1);
      window.setTimeout(() => {
        setStampPressed(true);
        soundEngine.playCoin();
      }, 140);
    }, 1350);

    const t2 = window.setTimeout(() => {
      setStage(2);
      soundEngine.playVictory();
    }, 2650);

    return () => {
      cancelAnimationFrame(raf.id);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [club.id]);

  const clubName = lang === 'ar' ? club.nameAr : club.nameEn;
  const jerseyBackClubName = lang === 'ar' ? club.shortAr : club.shortEn;
  const safePlayerName = playerName.trim() || 'النبراوي';

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/90 p-3 sm:p-4">
      <div className="animate-banner-pop relative flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border-2 border-[#d4af37] bg-gradient-to-b from-[#0b1120] via-[#0e172c] to-[#080d18] p-4 text-center shadow-[0_0_60px_rgba(212,175,55,0.38)] sm:p-5">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onClose();
          }}
          aria-label={t.back}
          className="absolute top-3 end-3 z-20 flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-black/45 text-slate-300 hover:bg-white/15 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Stage Status Pill */}
        <div className="mx-auto mb-2 inline-flex items-center gap-2 rounded-lg border border-[#d4af37]/40 bg-[#d4af37]/15 px-3 py-1 text-[11px] font-black text-[#f3d26b]">
          {stage === 0 ? (
            <>
              <FileSignature className="h-3.5 w-3.5 animate-pulse" />
              <span>{t.ceremonySigningLabel}</span>
            </>
          ) : stage === 1 ? (
            <>
              <Award className="h-3.5 w-3.5 animate-bounce text-amber-300" />
              <span>{t.ceremonyStampingLabel}</span>
            </>
          ) : (
            <>
              <Camera className="h-3.5 w-3.5 text-sky-300" />
              <span>{t.ceremonyUnveilLabel}</span>
            </>
          )}
        </div>

        <h2 className="text-lg font-black text-white sm:text-2xl">
          {t.transferCeremonyHeadline}{' '}
          <span className="text-[#f3d26b]">{clubName}</span>!
        </h2>
        <p className="mt-0.5 text-[11px] text-slate-300">{t.transferPressNote}</p>

        {/* Real Interactive 3D WebGL Ceremony Stage */}
        <div className="relative my-3 overflow-hidden rounded-2xl border border-[#d4af37]/40 bg-[#070c17] shadow-inner">
          <CeremonyStage3D
            club={club}
            clubName={clubName}
            jerseyBackClubName={jerseyBackClubName}
            safePlayerName={safePlayerName}
            stage={stage}
            penProgress={penProgress}
            stampPressed={stampPressed}
          />
          <div className="pointer-events-none absolute bottom-2 start-2 rounded bg-black/65 px-2 py-0.5 text-[10px] font-black text-amber-300 flex items-center gap-1">
            <Sparkles className="h-3 w-3" />
            <span>3D Interactive</span>
          </div>
        </div>

        {/* Club Meta Badges */}
        <div className="mb-3 flex flex-wrap items-center justify-center gap-2 text-xs font-bold text-slate-200">
          <span className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1">
            {t.clubRatingLabel}:{' '}
            <strong className="text-[#f3d26b] tabular-nums">{club.rating}</strong>
          </span>
          <span className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1">
            {safePlayerName}
          </span>
        </div>

        {/* CTA Buttons */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onStartMatch();
            }}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#d4af37] px-4 text-sm font-black text-[#07080b] shadow-lg hover:bg-[#f0cd5e] active:scale-95 transition"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>{t.startPlayingNow}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-bold text-slate-200 hover:bg-white/10 transition"
          >
            {lang === 'ar' ? (
              <ArrowRight className="h-3.5 w-3.5 text-[#f3d26b]" />
            ) : (
              <ArrowLeft className="h-3.5 w-3.5 text-[#f3d26b]" />
            )}
            <span>{t.back}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
