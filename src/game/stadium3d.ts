import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BallOption, DiveDirection, EgyptianClub, WeatherType } from '../types/game';
import {
  CUSTOM_MODELS_UPDATED_EVENT,
  CustomModelRole,
  loadEffectiveCustomModel,
} from '../utils/modelStorage';
import {
  BALL_RADIUS,
  GOAL_DEPTH,
  GOAL_H,
  GOAL_HALF_W,
  PENALTY_Z,
  PenaltyEngine,
} from './engine';

interface CustomCharacterController {
  role: CustomModelRole;
  wrapper: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions: {
    idle?: THREE.AnimationAction;
    run?: THREE.AnimationAction;
    primary?: THREE.AnimationAction;
    celebrate?: THREE.AnimationAction;
  };
  bones: THREE.Bone[];
  anchorBone: THREE.Bone | null;
  kickingFootBone: THREE.Bone | null;
  primaryImpactFrac: number;
  activeKey: string;
  naturalDiveWorldSign: -1 | 0 | 1;
}

interface PlayerRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  jerseyMat: THREE.MeshStandardMaterial;
  sleeveMat: THREE.MeshStandardMaterial;
  shortsMat: THREE.MeshStandardMaterial;
  socksMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  gloveMat: THREE.MeshStandardMaterial;
  jerseyCtx: CanvasRenderingContext2D;
  jerseyTex: THREE.CanvasTexture;
  jerseyNameMesh: THREE.Mesh;
  jerseyNameCtx: CanvasRenderingContext2D;
  jerseyNameTex: THREE.CanvasTexture;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  shadowDisc: THREE.Mesh;
  lastBackName: string;
  lastKitKey: string;
}

interface SharedRigGeos {
  shadowDisc: THREE.CircleGeometry;
  pelvis: THREE.CapsuleGeometry;
  waistBlend: THREE.SphereGeometry;
  chest: THREE.LatheGeometry;
  collar: THREE.TorusGeometry;
  namePlane: THREE.PlaneGeometry;
  neck: THREE.CylinderGeometry;
  head: THREE.SphereGeometry;
  hairCap: THREE.SphereGeometry;
  deltoid: THREE.SphereGeometry;
  sleeve: THREE.CapsuleGeometry;
  cuff: THREE.CylinderGeometry;
  elbowCap: THREE.SphereGeometry;
  forearm: THREE.CapsuleGeometry;
  playerHand: THREE.SphereGeometry;
  keeperGlove: THREE.CapsuleGeometry;
  wristBand: THREE.CylinderGeometry;
  captainBand: THREE.CylinderGeometry;
  hipSphere: THREE.SphereGeometry;
  thighShorts: THREE.CapsuleGeometry;
  thighSkin: THREE.CapsuleGeometry;
  kneeJoint: THREE.SphereGeometry;
  calf: THREE.CapsuleGeometry;
  sockBand: THREE.CylinderGeometry;
  boot: THREE.CapsuleGeometry;
  bootStripe: THREE.CapsuleGeometry;
}

export interface ProjectedLabel {
  x: number;
  y: number;
  visible: boolean;
}

const TRAIL_POOL_SIZE = 14;

export class Stadium3DRenderer {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmremGen: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget;

  private sharedSkinMat: THREE.MeshStandardMaterial;
  private sharedHairMat: THREE.MeshStandardMaterial;
  private sharedBootMat: THREE.MeshStandardMaterial;
  private sharedRigGeos: SharedRigGeos;

  private ballPivot: THREE.Group;
  private ballMesh: THREE.Mesh;
  private ballShadow: THREE.Mesh;
  private ballMat: THREE.MeshStandardMaterial;
  private ballTrailMeshes: THREE.Mesh[] = [];
  private lastBallSkinId = '';

  private strikerRig: PlayerRig;
  private keeperRig: PlayerRig;
  private huddlePlayers: {
    rig: PlayerRig;
    isHome: boolean;
    slotIdx: number;
    baseX: number;
    baseZ: number;
    phase: number;
  }[] = [];

  private jGroup!: THREE.Group;
  private jCanvas!: HTMLCanvasElement;
  private jCtx!: CanvasRenderingContext2D;
  private jTex!: THREE.CanvasTexture;
  private lastJumbotronKey = '';

  private backNetGeo!: THREE.BufferGeometry;
  private roofNetGeo!: THREE.BufferGeometry;
  private leftSideNetGeo!: THREE.BufferGeometry;
  private rightSideNetGeo!: THREE.BufferGeometry;
  private crowdMesh: THREE.InstancedMesh;
  private crowdBaseMatrices: { x: number; y: number; z: number; phase: number; scaleY: number }[] = [];
  private crowdFrameTick = 0;
  private handFlagInst: THREE.InstancedMesh | null = null;
  private handFlagBase: { x: number; y: number; z: number; baseRotY: number; phase: number }[] = [];
  private flags: { mesh: THREE.Mesh; baseRotY: number; phase: number; swayAmp: number }[] = [];
  private flashSprites: THREE.Mesh[] = [];
  private particleMeshes: THREE.Mesh[] = [];

  private aimBeamMesh: THREE.Mesh;
  private aimBeamPositions: Float32Array;
  private aimArrowHeadMesh: THREE.Mesh;
  private aimArrowMat: THREE.MeshBasicMaterial;
  private aimCurveTangent = new THREE.Vector3();
  private aimCurveSide = new THREE.Vector3();
  private aimReticleGroup: THREE.Group;
  private aimRingMat: THREE.MeshBasicMaterial;
  private aimDiscMat: THREE.MeshBasicMaterial;
  private projectedArrowPts: { x: number; y: number }[] = [];
  private wallPlayers: PlayerRig[] = [];
  private targetGroups: THREE.Group[] = [];
  private diveZoneMeshes: Map<
    DiveDirection,
    { group: THREE.Group; fillMat: THREE.MeshBasicMaterial; edgeMat: THREE.LineBasicMaterial }
  > = new Map();
  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private ledMat!: THREE.MeshStandardMaterial;
  private pitchMat!: THREE.MeshStandardMaterial;
  private weatherPoints!: THREE.Points;
  private weatherGeo!: THREE.BufferGeometry;
  private weatherMat!: THREE.PointsMaterial;
  private weatherPositions!: Float32Array;
  private weatherLastType: WeatherType = 'clear';
  private introAccentColor = new THREE.Color();
  private curtainMesh: THREE.Mesh;

  // Smooth camera damping state
  private camPosSmooth = new THREE.Vector3();
  private camLookSmooth = new THREE.Vector3();
  private camInitialized = false;
  private lastRenderTime = performance.now();

  // Reusable math objects (Zero-GC per frame)
  private tempObj = new THREE.Object3D();
  private tempVec = new THREE.Vector3();
  private tempBox = new THREE.Box3();
  private aimStartVec = new THREE.Vector3();
  private aimEndVec = new THREE.Vector3();
  private aimDirVec = new THREE.Vector3();
  private aimMidVec = new THREE.Vector3();
  private upAxisVec = new THREE.Vector3(0, 1, 0);
  private forwardAxisVec = new THREE.Vector3(0, 0, -1);
  private tempColor = new THREE.Color();
  private lastNetActive = true;

  private strikerCustom: CustomCharacterController | null = null;
  private keeperCustom: CustomCharacterController | null = null;
  private customModelLoadSeq = { shooter: 0, keeper: 0 };
  private onCustomModelsUpdatedBound: () => void;

  private isSoftwareGl = false;
  private disposed = false;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;

  constructor(container: HTMLElement) {
    this.container = container;

    // Probe WebGL2 software fallback cleanly
    const probeCanvas = document.createElement('canvas');
    const probeGl = probeCanvas.getContext('webgl2');
    const dbg = probeGl?.getExtension('WEBGL_debug_renderer_info');
    const rendererStr =
      dbg && probeGl ? String(probeGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    this.isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
      rendererStr
    );
    probeGl?.getExtension('WEBGL_lose_context')?.loseContext();

    const isTouchMobile =
      typeof navigator !== 'undefined' &&
      navigator.maxTouchPoints > 0 &&
      window.innerWidth < 1100;

    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(
      this.isSoftwareGl
        ? 1
        : Math.min(window.devicePixelRatio || 1, isTouchMobile ? 1.15 : 1.65)
    );
    this.renderer.setSize(w, h);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.88;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && !isTouchMobile;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.onContextLostBound = (e: Event) => e.preventDefault();
    this.onContextRestoredBound = () => this.resize();
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#01040c');
    this.scene.fog = new THREE.FogExp2('#020714', 0.0072);

    // Balanced 45-degree 2.5D broadcast FOV so goal, penalty box & striker read crisply
    this.camera = new THREE.PerspectiveCamera(45, w / h, 0.2, 180);

    // Procedural IBL studio reflection map (baked once)
    this.pmremGen = new THREE.PMREMGenerator(this.renderer);
    this.envRT = this.pmremGen.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;

    this.sharedSkinMat = new THREE.MeshStandardMaterial({
      color: '#b87d56',
      roughness: 0.6,
      metalness: 0.04,
    });
    this.sharedHairMat = new THREE.MeshStandardMaterial({
      color: '#15151a',
      roughness: 0.82,
    });
    this.sharedBootMat = new THREE.MeshStandardMaterial({
      color: '#0f172a',
      roughness: 0.34,
      metalness: 0.22,
    });
    this.sharedRigGeos = this.createSharedRigGeos();

    this.setupLightingAndSky();
    this.buildPitch();
    this.buildStadiumBowlAndBoards();
    this.buildGoalAndNet();
    this.crowdMesh = this.buildCrowdInstances();
    this.buildEgyptianFlagsAndCornerFlags();

    // High-contrast match soccer ball (StandardMaterial for mobile FPS stability)
    const ballGeo = new THREE.SphereGeometry(BALL_RADIUS, 20, 18);
    this.ballMat = new THREE.MeshStandardMaterial({
      roughness: 0.26,
      metalness: 0.08,
    });
    this.ballPivot = new THREE.Group();
    this.ballMesh = new THREE.Mesh(ballGeo, this.ballMat);
    this.ballMesh.castShadow = true;
    this.ballPivot.add(this.ballMesh);
    this.scene.add(this.ballPivot);

    this.ballShadow = new THREE.Mesh(
      new THREE.CircleGeometry(BALL_RADIUS * 1.55, 16),
      new THREE.MeshBasicMaterial({
        color: '#000000',
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
      })
    );
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.position.y = 0.014;
    this.scene.add(this.ballShadow);

    // Pre-allocated Glowing Shot Tracer Trail Pool
    const trailGeo = new THREE.SphereGeometry(BALL_RADIUS * 0.9, 8, 8);
    for (let i = 0; i < TRAIL_POOL_SIZE; i++) {
      const tm = new THREE.Mesh(
        trailGeo,
        new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      tm.visible = false;
      this.scene.add(tm);
      this.ballTrailMeshes.push(tm);
    }

    // Striker & Goalkeeper articulated rigs (with shadows)
    this.strikerRig = this.createPlayerRig(false, true);
    this.scene.add(this.strikerRig.root);

    this.keeperRig = this.createPlayerRig(true, true);
    this.scene.add(this.keeperRig.root);

    // 8 Waiting Squad Players (4 Home left-midfield + 4 Rival spaced noticeably farther right & back)
    const homeCoords: [number, number][] = [
      [-7.4, 21.6],
      [-6.55, 21.6],
      [-5.7, 21.6],
      [-4.85, 21.6],
    ];
    const awayCoords: [number, number][] = [
      [4.85, 22.8],
      [5.7, 22.8],
      [6.55, 22.8],
      [7.4, 22.8],
    ];

    // Zero players behind goal / goalkeeper — all squad players stay strictly in midfield until corner-flag celebration!
    for (let i = 0; i < 8; i++) {
      const isHome = i < 4;
      const slotIdx = i % 4;
      const [baseX, baseZ] = isHome ? homeCoords[slotIdx] : awayCoords[slotIdx];
      const rig = this.createPlayerRig(false, false);
      rig.root.position.set(baseX, 0, baseZ);
      rig.root.rotation.y = 0;
      this.scene.add(rig.root);
      this.huddlePlayers.push({
        rig,
        isHome,
        slotIdx,
        baseX,
        baseZ,
        phase: i * 0.72 + Math.random() * 0.3,
      });
    }

    // 4-Defender Jumping Wall Pool for Free Kick Challenges
    for (let i = 0; i < 4; i++) {
      const wRig = this.createPlayerRig(false, false);
      wRig.root.visible = false;
      this.scene.add(wRig.root);
      this.wallPlayers.push(wRig);
    }

    // 2 Glowing Target Spots inside Goalmouth for Timed Targets Drill
    for (let i = 0; i < 2; i++) {
      const tg = new THREE.Group();
      const outerTorus = new THREE.Mesh(
        new THREE.TorusGeometry(0.46, 0.045, 8, 24),
        new THREE.MeshBasicMaterial({ color: '#facc15' })
      );
      const innerTorus = new THREE.Mesh(
        new THREE.TorusGeometry(0.24, 0.035, 8, 20),
        new THREE.MeshBasicMaterial({ color: '#22d3ee' })
      );
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(0.44, 20),
        new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          transparent: true,
          opacity: 0.25,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      tg.add(disc, outerTorus, innerTorus);
      tg.visible = false;
      this.scene.add(tg);
      this.targetGroups.push(tg);
    }

    // Curved 3D trajectory ribbon + rotating 3D arrowhead (bends visibly with Joystick/D-Pad Left/Right!)
    const aimSegs = 16;
    const vertCount = (aimSegs + 1) * 2;
    this.aimBeamPositions = new Float32Array(vertCount * 3);
    const aimIndices: number[] = [];
    for (let i = 0; i < aimSegs; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      aimIndices.push(a, b, c, b, d, c);
    }
    const aimBeamGeo = new THREE.BufferGeometry();
    aimBeamGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.aimBeamPositions, 3)
    );
    aimBeamGeo.setIndex(aimIndices);
    const aimBeamMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.aimBeamMesh = new THREE.Mesh(aimBeamGeo, aimBeamMat);
    this.aimBeamMesh.frustumCulled = false;
    this.aimBeamMesh.renderOrder = 22;
    this.aimBeamMesh.visible = false;
    this.scene.add(this.aimBeamMesh);

    this.aimArrowMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    });
    this.aimArrowHeadMesh = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.44, 14),
      this.aimArrowMat
    );
    this.aimArrowHeadMesh.renderOrder = 24;
    this.aimArrowHeadMesh.visible = false;
    this.scene.add(this.aimArrowHeadMesh);

    this.aimReticleGroup = new THREE.Group();
    this.aimRingMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
    });
    this.aimDiscMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
    });

    const outerRing = new THREE.Mesh(new THREE.RingGeometry(0.29, 0.39, 32), this.aimRingMat);
    const innerRing = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.16, 24), this.aimRingMat);
    const centerDot = new THREE.Mesh(new THREE.CircleGeometry(0.055, 16), this.aimRingMat);
    const fillDisc = new THREE.Mesh(new THREE.CircleGeometry(0.29, 28), this.aimDiscMat);
    this.aimReticleGroup.add(fillDisc, outerRing, innerRing, centerDot);

    const tickGeo = new THREE.PlaneGeometry(0.06, 0.22);
    const tickCoords: [number, number, number][] = [
      [0, 0.44, 0],
      [0, -0.44, 0],
      [-0.44, 0, Math.PI / 2],
      [0.44, 0, Math.PI / 2],
    ];
    for (const [tx, ty, rz] of tickCoords) {
      const tick = new THREE.Mesh(tickGeo, this.aimRingMat);
      tick.position.set(tx, ty, 0.01);
      tick.rotation.z = rz;
      this.aimReticleGroup.add(tick);
    }

    this.aimReticleGroup.renderOrder = 25;
    this.aimReticleGroup.visible = false;
    this.scene.add(this.aimReticleGroup);

    // Pooled crowd flash sparks & particles
    for (let i = 0; i < 18; i++) {
      const f = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 6, 6),
        new THREE.MeshBasicMaterial({
          color: '#ffffff',
          transparent: true,
          opacity: 0,
        })
      );
      f.visible = false;
      this.scene.add(f);
      this.flashSprites.push(f);
    }

    for (let i = 0; i < 36; i++) {
      const p = new THREE.Mesh(
        new THREE.BoxGeometry(0.095, 0.095, 0.03),
        new THREE.MeshBasicMaterial({ color: '#f4ce65' })
      );
      p.visible = false;
      this.scene.add(p);
      this.particleMeshes.push(p);
    }

    // Fade curtain quad attached in front of camera
    this.curtainMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(4, 4),
      new THREE.MeshBasicMaterial({
        color: '#05070a',
        transparent: true,
        opacity: 0,
        depthTest: false,
        depthWrite: false,
      })
    );
    // Pooled Zero-GC Weather Particle Field (rain / snow / windy dust)
    const wCount = 380;
    this.weatherPositions = new Float32Array(wCount * 3);
    for (let i = 0; i < wCount; i++) {
      this.weatherPositions[i * 3] = (Math.random() - 0.5) * 32;
      this.weatherPositions[i * 3 + 1] = Math.random() * 14;
      this.weatherPositions[i * 3 + 2] = -4 + Math.random() * 30;
    }
    this.weatherGeo = new THREE.BufferGeometry();
    this.weatherGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.weatherPositions, 3)
    );
    this.weatherMat = new THREE.PointsMaterial({
      color: '#bae6fd',
      size: 0.12,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    this.weatherPoints = new THREE.Points(this.weatherGeo, this.weatherMat);
    this.weatherPoints.frustumCulled = false;
    this.weatherPoints.visible = false;
    this.scene.add(this.weatherPoints);

    this.curtainMesh.renderOrder = 999;
    this.camera.add(this.curtainMesh);
    this.curtainMesh.position.z = -0.5;
    this.scene.add(this.camera);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.onCustomModelsUpdatedBound = () => {
      void this.loadCustomModels();
    };
    window.addEventListener(CUSTOM_MODELS_UPDATED_EVENT, this.onCustomModelsUpdatedBound);
    void this.loadCustomModels();
  }

  private disposeCustomCharacter(role: CustomModelRole) {
    const ctrl = role === 'shooter' ? this.strikerCustom : this.keeperCustom;
    const rig = role === 'shooter' ? this.strikerRig : this.keeperRig;
    if (ctrl) {
      ctrl.mixer.stopAllAction();
      ctrl.wrapper.parent?.remove(ctrl.wrapper);
      ctrl.wrapper.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose?.();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose?.());
        } else {
          mesh.material?.dispose?.();
        }
      });
    }
    if (role === 'shooter') this.strikerCustom = null;
    else this.keeperCustom = null;
    rig.hips.visible = true;
  }

  private async loadCustomModels() {
    await Promise.all([
      this.loadCustomRole('shooter'),
      this.loadCustomRole('keeper'),
    ]);
  }

  private async loadCustomRole(role: CustomModelRole) {
    const seq = ++this.customModelLoadSeq[role];
    try {
      const loaded = await loadEffectiveCustomModel(role);
      if (this.disposed || seq !== this.customModelLoadSeq[role]) return;
      if (!loaded) {
        this.disposeCustomCharacter(role);
        return;
      }

      let modelRoot: THREE.Object3D;
      let animations: THREE.AnimationClip[] = [];

      if (loaded.format === 'glb') {
        const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
        const loader = new GLTFLoader();
        const gltf = await loader.parseAsync(loaded.data, '');
        modelRoot = gltf.scene;
        animations = gltf.animations || [];
      } else {
        const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');
        const loader = new FBXLoader();
        const fbx = loader.parse(loaded.data, '');
        modelRoot = fbx;
        animations = fbx.animations || [];
      }

      if (this.disposed || seq !== this.customModelLoadSeq[role]) return;

      // Normalize scale, floor grounding (y=0), centering (x/z=0) & forward alignment (-Z)
      modelRoot.updateMatrixWorld(true);
      const rawBox = new THREE.Box3().setFromObject(modelRoot);
      const rawSize = new THREE.Vector3();
      rawBox.getSize(rawSize);
      const targetHeight = role === 'keeper' ? 1.86 : 1.82;
      const scale =
        rawSize.y > 0.001 && Number.isFinite(rawSize.y) ? targetHeight / rawSize.y : 1;

      const inner = new THREE.Group();
      inner.add(modelRoot);
      modelRoot.scale.multiplyScalar(scale);
      modelRoot.rotation.y = Math.PI;
      inner.updateMatrixWorld(true);

      const scaledBox = new THREE.Box3().setFromObject(inner);
      const scaledCenter = new THREE.Vector3();
      scaledBox.getCenter(scaledCenter);
      modelRoot.position.x -= scaledCenter.x;
      modelRoot.position.z -= scaledCenter.z;
      modelRoot.position.y -= scaledBox.min.y;

      const bones: THREE.Bone[] = [];
      const shadowsOn = this.renderer.shadowMap.enabled;
      inner.traverse((obj) => {
        if ((obj as THREE.Bone).isBone) {
          bones.push(obj as THREE.Bone);
        }
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.castShadow = shadowsOn;
          mesh.receiveShadow = shadowsOn;
          mesh.frustumCulled = false;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            if (!m) continue;
            const stdMat = m as THREE.MeshStandardMaterial;
            if (stdMat.map) stdMat.map.anisotropy = 1;
            if (role === 'keeper') {
              m.side = THREE.DoubleSide;
            }
          }
        }
      });

      const anchorBone =
        bones.find((b) => /(hips|pelvis|bip01_pelvis|bip01$|root|waist|com)/i.test(b.name)) ||
        bones[0] ||
        null;

      const pinClipRootMotion = (clip: THREE.AnimationClip) => {
        const minMovingSpan = Math.max(0.05, rawSize.y * 0.035);
        for (const track of clip.tracks) {
          if (
            !(track instanceof THREE.VectorKeyframeTrack) ||
            !track.name.endsWith('.position')
          ) {
            continue;
          }
          const vals = track.values;
          if (vals.length < 6) continue;
          const nodeName = track.name.replace(/\.position$/i, '');
          const isRootName =
            /(hip|pelvis|root|armature|bip|body|character|scene|gltf|object|node|com|waist)/i.test(
              nodeName
            );
          let minX = Infinity;
          let maxX = -Infinity;
          let minZ = Infinity;
          let maxZ = -Infinity;
          for (let i = 0; i < vals.length; i += 3) {
            if (vals[i] < minX) minX = vals[i];
            if (vals[i] > maxX) maxX = vals[i];
            if (vals[i + 2] < minZ) minZ = vals[i + 2];
            if (vals[i + 2] > maxZ) maxZ = vals[i + 2];
          }
          const spanXZ = Math.max(maxX - minX, maxZ - minZ);
          if (isRootName || spanXZ >= minMovingSpan) {
            const x0 = vals[0];
            const y0 = vals[1];
            const z0 = vals[2];
            const minSafeY = y0 >= 0 ? Math.max(0.05, y0 * 0.35) : y0;
            for (let i = 0; i < vals.length; i += 3) {
              vals[i] = x0;
              vals[i + 1] = Math.max(minSafeY, vals[i + 1]);
              vals[i + 2] = z0;
            }
          }
        }
      };

      const sanitizedAnimations = animations.map((clip) => clip.clone());
      let naturalDiveWorldSign: -1 | 0 | 1 = 0;

      const mixer = new THREE.AnimationMixer(modelRoot);
      const findClip = (re: RegExp) =>
        sanitizedAnimations.find((c) => re.test(c.name || '')) || null;

      const idleClip = findClip(/idle|stand|breath|ready|wait/i);
      const runClip = findClip(/run|sprint|walk|jog/i);
      const celebrateClip = findClip(/celebrat|victory|win|cheer|siu/i);
      const primaryClip =
        role === 'shooter'
          ? findClip(/kick|shoot|strike|shot|penalty/i) ||
            sanitizedAnimations[0] ||
            null
          : findClip(/dive|save|catch|jump|block|keeper/i) ||
            sanitizedAnimations[0] ||
            null;

      // Measure true keeper dive direction BEFORE pinning root XZ motion
      if (role === 'keeper' && primaryClip && primaryClip.duration > 0.1 && bones.length > 0) {
        const probeClipAct = mixer.clipAction(primaryClip);
        probeClipAct.enabled = true;
        probeClipAct.setEffectiveWeight(1);
        probeClipAct.setEffectiveTimeScale(1);
        probeClipAct.play();

        mixer.setTime(0);
        inner.updateMatrixWorld(true);
        const startPosX = anchorBone
          ? this.tempVec.setFromMatrixPosition(anchorBone.matrixWorld).x
          : 0;

        mixer.setTime(primaryClip.duration * 0.5);
        inner.updateMatrixWorld(true);
        const upperBones = bones.filter((b) =>
          /(head|neck|spine|chest|hand|shoulder|hips|pelvis)/i.test(b.name)
        );
        const sampleSet = upperBones.length > 0 ? upperBones : bones;
        let sumX = 0;
        for (const sb of sampleSet) {
          sumX += this.tempVec.setFromMatrixPosition(sb.matrixWorld).x;
        }
        const midAvgInnerX = sumX / sampleSet.length;
        // Inside keeperRig.root (rotation.y = Math.PI), World X = -inner X
        const worldDx = -(midAvgInnerX - startPosX);
        if (Math.abs(worldDx) > 0.08) {
          naturalDiveWorldSign = worldDx > 0 ? 1 : -1;
        }
        probeClipAct.stop();
        mixer.setTime(0);
      }

      for (const c of sanitizedAnimations) {
        pinClipRootMotion(c);
      }

      const makeAction = (clip: THREE.AnimationClip | null, once = false) => {
        if (!clip) return undefined;
        const act = mixer.clipAction(clip);
        if (once) {
          act.setLoop(THREE.LoopOnce, 1);
          act.clampWhenFinished = true;
        }
        return act;
      };

      const actions = {
        idle: makeAction(idleClip, false),
        run: makeAction(runClip, false),
        primary: makeAction(primaryClip, true),
        celebrate: makeAction(celebrateClip, false),
      };

      // Auto-calibrate exact ball-strike timestamp (shooter) on pinned clip
      // Note: modelRoot.rotation.y = Math.PI rotates character to face -Z (toward goal),
      // so kicking foot moves from +Z (backswing windup) rapidly toward -Z (ball impact)!
      let primaryImpactFrac = 0.55;
      let kickingFootBone: THREE.Bone | null = null;
      if (role === 'shooter' && actions.primary && primaryClip && primaryClip.duration > 0.1 && bones.length > 0) {
        const probeAct = actions.primary;
        probeAct.enabled = true;
        probeAct.setEffectiveWeight(1);
        probeAct.setEffectiveTimeScale(1);
        probeAct.play();

        const footBones = bones.filter((b) => /foot|toe|ankle/i.test(b.name));
        const trackBones =
          footBones.length > 0
            ? footBones
            : bones.filter((b) => /calf|shin|lowerleg|leg/i.test(b.name));
        if (trackBones.length > 0) {
          const steps = 30;
          let bestIdx = 0;
          let bestRange = -1;
          const zCurves: number[][] = trackBones.map(() => []);
          for (let s = 0; s <= steps; s++) {
            const sampleT = (s / steps) * primaryClip.duration;
            mixer.setTime(sampleT);
            inner.updateMatrixWorld(true);
            for (let bi = 0; bi < trackBones.length; bi++) {
              this.tempVec.setFromMatrixPosition(trackBones[bi].matrixWorld);
              zCurves[bi].push(this.tempVec.z);
            }
          }
          for (let bi = 0; bi < trackBones.length; bi++) {
            const zs = zCurves[bi];
            const range = Math.max(...zs) - Math.min(...zs);
            if (range > bestRange) {
              bestRange = range;
              bestIdx = bi;
            }
          }
          kickingFootBone = trackBones[bestIdx] || null;
          if (bestRange > 0.12) {
            const zs = zCurves[bestIdx];
            // Windup peak is MAX +Z (furthest back behind ball)
            let windupIdx = 0;
            let maxBackZ = zs[0];
            const searchEnd = Math.floor(steps * 0.78);
            for (let s = 0; s <= searchEnd; s++) {
              if (zs[s] > maxBackZ) {
                maxBackZ = zs[s];
                windupIdx = s;
              }
            }
            // Peak forward whip velocity toward -Z (goal) right after backswing
            let peakForwardVel = -Infinity;
            let strikeStep = Math.round(steps * 0.55);
            for (let s = Math.max(1, windupIdx + 1); s < steps; s++) {
              const forwardVel = -(zs[s] - zs[s - 1]);
              if (forwardVel > peakForwardVel) {
                peakForwardVel = forwardVel;
                strikeStep = s;
              }
            }
            primaryImpactFrac = Math.max(0.22, Math.min(0.84, strikeStep / steps));
          }
        }

        probeAct.stop();
        mixer.setTime(0);
      }

      this.disposeCustomCharacter(role);
      const rig = role === 'shooter' ? this.strikerRig : this.keeperRig;
      rig.hips.visible = false;
      rig.root.add(inner);

      const ctrl: CustomCharacterController = {
        role,
        wrapper: inner,
        mixer,
        actions,
        bones,
        anchorBone,
        kickingFootBone,
        primaryImpactFrac,
        activeKey: '',
        naturalDiveWorldSign,
      };

      if (actions.idle) {
        actions.idle.play();
        ctrl.activeKey = 'idle';
      } else if (actions.primary) {
        actions.primary.play();
        actions.primary.paused = true;
        actions.primary.time = 0;
        ctrl.activeKey = 'hold';
      }

      if (role === 'shooter') this.strikerCustom = ctrl;
      else this.keeperCustom = ctrl;
    } catch (err) {
      console.warn(`Custom 3D model (${role}) fallback to default:`, err);
      this.disposeCustomCharacter(role);
    }
  }

  private switchCustomAction(
    ctrl: CustomCharacterController,
    key: string,
    target?: THREE.AnimationAction,
    opts?: { reset?: boolean; pausedAtStart?: boolean; timeScale?: number; startTime?: number }
  ) {
    if (ctrl.activeKey === key) return;
    ctrl.activeKey = key;
    const all = [
      ctrl.actions.idle,
      ctrl.actions.run,
      ctrl.actions.primary,
      ctrl.actions.celebrate,
    ];
    for (const a of all) {
      if (a && a !== target) a.fadeOut(0.12);
    }
    if (!target) return;
    target.enabled = true;
    target.setEffectiveTimeScale(opts?.timeScale ?? 1);
    target.setEffectiveWeight(1);
    if (opts?.reset || typeof opts?.startTime === 'number') {
      target.reset();
    }
    target.paused = Boolean(opts?.pausedAtStart);
    if (opts?.pausedAtStart) {
      target.time = 0;
    } else if (typeof opts?.startTime === 'number') {
      target.time = opts.startTime;
    }
    target.fadeIn(opts?.pausedAtStart ? 0.05 : 0.12).play();
  }

  private setupLightingAndSky() {
    // Deep International Night Sky Dome + Faint Starlight
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 4;
    skyCanvas.height = 256;
    const sctx = skyCanvas.getContext('2d')!;
    const grad = sctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#010308');
    grad.addColorStop(0.45, '#040b18');
    grad.addColorStop(0.78, '#09182e');
    grad.addColorStop(1.0, '#030812');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 4, 256);
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(105, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    );
    this.scene.add(skyDome);

    // Subtle Night Stars high in the stadium sky
    const starPositions = new Float32Array(180 * 3);
    for (let i = 0; i < 180; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.36;
      const r = 92;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = Math.abs(r * Math.cos(phi)) + 12;
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: '#dbeafe', size: 0.42, transparent: true, opacity: 0.72, fog: false })
    );
    this.scene.add(stars);

    // Moody International Night Floodlight Rig (clear night atmosphere & sharp contrast)
    this.hemiLight = new THREE.HemisphereLight('#3b6cb7', '#07160c', 0.54);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#dcebff', 1.58);
    this.keyLight.position.set(14, 25, 18);
    this.keyLight.castShadow = this.renderer.shadowMap.enabled;
    this.keyLight.shadow.mapSize.set(512, 512);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 65;
    this.keyLight.shadow.camera.left = -18;
    this.keyLight.shadow.camera.right = 18;
    this.keyLight.shadow.camera.top = 20;
    this.keyLight.shadow.camera.bottom = -14;
    this.keyLight.shadow.bias = -0.0006;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight('#38bdf8', 0.78);
    this.rimLight.position.set(-12, 13, -18);
    this.scene.add(this.rimLight);

    // 4 Corner Floodlight Towers + Night Stadium Light Beams
    const towerPositions: [number, number][] = [
      [-23.5, -16],
      [23.5, -16],
      [-24.5, 34],
      [24.5, 34],
    ];
    const poleMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      metalness: 0.72,
      roughness: 0.34,
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#e0f2fe',
      emissiveIntensity: 3.4,
    });
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#dbeafe',
      transparent: true,
      opacity: 0.068,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const targetCenter = new THREE.Vector3(0, 0, 7);
    for (const [tx, tz] of towerPositions) {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.44, 19.5, 10),
        poleMat
      );
      pole.position.set(tx, 9.75, tz);
      this.scene.add(pole);

      const bank = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.3, 0.45), headMat);
      bank.position.set(tx, 19.5, tz);
      bank.lookAt(targetCenter);
      this.scene.add(bank);

      // Night floodlight beam cone
      const bankPos = new THREE.Vector3(tx, 19.4, tz);
      const dir = new THREE.Vector3().subVectors(targetCenter, bankPos);
      const beamLen = 22;
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(5.5, beamLen, 16, 1, true),
        beamMat
      );
      beam.position.copy(bankPos).addScaledVector(dir.normalize(), beamLen * 0.46);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().negate());
      this.scene.add(beam);
    }
  }

  private buildPitch() {
    const texSize = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = texSize;
    canvas.height = texSize;
    const ctx = canvas.getContext('2d')!;

    // Pitch world bounds: x in [-23..+23] (46m wide), z in [-5..+39] (44m long)
    const worldW = 46;
    const worldL = 44;
    const toPxX = (x: number) => ((x + worldW / 2) / worldW) * texSize;
    const toPxZ = (z: number) => ((z + 5) / worldL) * texSize;

    // Alternating lush mowed grass stripes
    const stripes = 18;
    const stripeH = texSize / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#19692d' : '#217d37';
      ctx.fillRect(0, i * stripeH, texSize, stripeH + 1);
    }

    // Ultra-subtle organic grass sheen (zero moire/pixelation at low foreground angles)
    ctx.fillStyle = 'rgba(255,255,255,0.01)';
    for (let i = 0; i < 900; i++) {
      ctx.fillRect(Math.random() * texSize, Math.random() * texSize, 2, 4);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.012)';
    for (let i = 0; i < 600; i++) {
      ctx.fillRect(Math.random() * texSize, Math.random() * texSize, 2, 4);
    }

    // Realistic slightly worn turf around GK goalmouth & penalty spot
    const wearGrad = ctx.createRadialGradient(
      toPxX(0),
      toPxZ(1.1),
      8,
      toPxX(0),
      toPxZ(1.1),
      ((3.6) / worldW) * texSize
    );
    wearGrad.addColorStop(0, 'rgba(95, 76, 40, 0.24)');
    wearGrad.addColorStop(1, 'rgba(95, 76, 40, 0)');
    ctx.fillStyle = wearGrad;
    ctx.fillRect(toPxX(-5), toPxZ(-0.5), toPxX(5) - toPxX(-5), toPxZ(4) - toPxZ(-0.5));

    // Crisp White Chalk Pitch Lines
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.94)';
    ctx.lineWidth = 7;

    // Goal line (z = 0) & touchlines (x = ±16.5) extending through midfield (z = 35)
    ctx.beginPath();
    ctx.moveTo(toPxX(-16.5), toPxZ(0));
    ctx.lineTo(toPxX(16.5), toPxZ(0));
    ctx.lineTo(toPxX(16.5), toPxZ(35));
    ctx.moveTo(toPxX(-16.5), toPxZ(0));
    ctx.lineTo(toPxX(-16.5), toPxZ(35));
    ctx.stroke();

    // Corner quadrant arcs
    const cornerR = (1.1 / worldW) * texSize;
    ctx.beginPath();
    ctx.arc(toPxX(-16.5), toPxZ(0), cornerR, 0, Math.PI * 0.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(toPxX(16.5), toPxZ(0), cornerR, Math.PI * 0.5, Math.PI);
    ctx.stroke();

    // 6-yard goal box (0 .. 4.2m)
    ctx.strokeRect(
      toPxX(-5.2),
      toPxZ(0),
      toPxX(5.2) - toPxX(-5.2),
      toPxZ(4.2) - toPxZ(0)
    );

    // 18-yard penalty area (0 .. 12.6m) — surrounds PENALTY_Z = 8.6 & striker stance cleanly!
    ctx.strokeRect(
      toPxX(-11.8),
      toPxZ(0),
      toPxX(11.8) - toPxX(-11.8),
      toPxZ(12.6) - toPxZ(0)
    );

    // Realistic Penalty spot (z = PENALTY_Z = 8.6, compact chalk mark)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(toPxX(0), toPxZ(PENALTY_Z), 2.3, 0, Math.PI * 2);
    ctx.fill();

    // Penalty D-arc connecting cleanly to the 12.6m penalty box line
    ctx.beginPath();
    const arcRadiusPx = (5.0 / worldL) * texSize;
    ctx.arc(toPxX(0), toPxZ(PENALTY_Z), arcRadiusPx, 0.295 * Math.PI, 0.705 * Math.PI);
    ctx.stroke();

    // Midfield line & Center Circle pushed far back at z = 26.5!
    const midfieldZ = 26.5;
    ctx.beginPath();
    ctx.moveTo(toPxX(-16.5), toPxZ(midfieldZ));
    ctx.lineTo(toPxX(16.5), toPxZ(midfieldZ));
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(toPxX(0), toPxZ(midfieldZ), (5.0 / worldW) * texSize, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(toPxX(0), toPxZ(midfieldZ), 5.0, 0, Math.PI * 2);
    ctx.fill();

    const pitchTex = new THREE.CanvasTexture(canvas);
    pitchTex.colorSpace = THREE.SRGBColorSpace;
    pitchTex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    this.pitchMat = new THREE.MeshStandardMaterial({
      map: pitchTex,
      roughness: 0.86,
      metalness: 0.02,
    });
    const pitchMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(worldW, worldL),
      this.pitchMat
    );
    pitchMesh.rotation.x = -Math.PI / 2;
    pitchMesh.position.set(0, 0, 17);
    pitchMesh.receiveShadow = true;
    this.scene.add(pitchMesh);

    // Dark Emerald Stadium Apron / Track Perimeter
    const apron = new THREE.Mesh(
      new THREE.PlaneGeometry(130, 130),
      new THREE.MeshStandardMaterial({ color: '#08140f', roughness: 0.94 })
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.025;
    apron.receiveShadow = true;
    this.scene.add(apron);
  }

  private buildStadiumBowlAndBoards() {
    // Glowing Perimeter LED Boards behind goal & sidelines
    const ledCanvas = document.createElement('canvas');
    ledCanvas.width = 1024;
    ledCanvas.height = 96;
    const lctx = ledCanvas.getContext('2d')!;
    const bgGrad = lctx.createLinearGradient(0, 0, 1024, 0);
    bgGrad.addColorStop(0, '#071436');
    bgGrad.addColorStop(0.28, '#1d4ed8');
    bgGrad.addColorStop(0.5, '#0f275c');
    bgGrad.addColorStop(0.72, '#1d4ed8');
    bgGrad.addColorStop(1, '#071436');
    lctx.fillStyle = bgGrad;
    lctx.fillRect(0, 0, 1024, 96);

    lctx.strokeStyle = '#d4af37';
    lctx.lineWidth = 4;
    lctx.strokeRect(2, 2, 1020, 92);

    lctx.fillStyle = '#f8fafc';
    lctx.font = '900 38px sans-serif';
    lctx.textAlign = 'center';
    lctx.textBaseline = 'middle';
    lctx.fillText('EGYPTIAN LEAGUE ARENA · الدوري المصري · النبراوي', 512, 48);

    const ledTex = new THREE.CanvasTexture(ledCanvas);
    ledTex.colorSpace = THREE.SRGBColorSpace;
    ledTex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    this.ledMat = new THREE.MeshStandardMaterial({
      map: ledTex,
      emissive: '#3b82f6',
      emissiveMap: ledTex,
      emissiveIntensity: 0.92,
      roughness: 0.3,
    });

    const backBoard = new THREE.Mesh(new THREE.BoxGeometry(31, 1.1, 0.28), this.ledMat);
    backBoard.position.set(0, 0.56, -4.8);
    this.scene.add(backBoard);

    for (const side of [-1, 1]) {
      const sideBoard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.1, 40), this.ledMat);
      sideBoard.position.set(side * 18.0, 0.56, 15);
      this.scene.add(sideBoard);
    }

    // Concrete Stadium Tiers (Back & Both Sides — taller double-tier feel)
    const concreteMat = new THREE.MeshStandardMaterial({
      color: '#141c2b',
      roughness: 0.85,
      metalness: 0.12,
    });
    for (let tier = 0; tier < 8; tier++) {
      const riser = new THREE.Mesh(
        new THREE.BoxGeometry(46, 0.85, 1.45),
        concreteMat
      );
      riser.position.set(0, 1.0 + tier * 0.84, -6.3 - tier * 1.25);
      riser.receiveShadow = true;
      this.scene.add(riser);
    }

    for (const side of [-1, 1]) {
      for (let tier = 0; tier < 6; tier++) {
        const sideRiser = new THREE.Mesh(
          new THREE.BoxGeometry(1.35, 0.82, 46),
          concreteMat
        );
        sideRiser.position.set(side * (19.6 + tier * 1.22), 1.0 + tier * 0.8, 13);
        this.scene.add(sideRiser);
      }
    }

    // Stadium Roof Canopy Overhang + Side Wings
    const roofMat = new THREE.MeshStandardMaterial({
      color: '#0b1220',
      metalness: 0.45,
      roughness: 0.55,
    });
    const roof = new THREE.Mesh(new THREE.BoxGeometry(50, 0.65, 9), roofMat);
    roof.position.set(0, 11.2, -14.2);
    roof.rotation.x = 0.15;
    this.scene.add(roof);

    // Animated Outside-Stadium Jumbotron Display Screen above back stand
    this.jCanvas = document.createElement('canvas');
    this.jCanvas.width = 768;
    this.jCanvas.height = 240;
    this.jCtx = this.jCanvas.getContext('2d')!;
    this.jTex = new THREE.CanvasTexture(this.jCanvas);
    this.jTex.colorSpace = THREE.SRGBColorSpace;

    this.jGroup = new THREE.Group();
    this.jGroup.position.set(0, 10.6, -12.6);

    const jFrame = new THREE.Mesh(
      new THREE.BoxGeometry(10.8, 3.4, 0.45),
      new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.65, roughness: 0.35 })
    );
    const jScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(10.3, 3.05),
      new THREE.MeshBasicMaterial({ map: this.jTex })
    );
    jScreen.position.z = 0.24;
    this.jGroup.add(jFrame, jScreen);
    this.scene.add(this.jGroup);
  }

  private updateJumbotronTexture(
    playerClub: EgyptianClub,
    opponentClub: EgyptianClub,
    registeredPlayerName: string
  ) {
    const key = `${playerClub.id}_${opponentClub.id}_${registeredPlayerName}`;
    if (this.lastJumbotronKey === key) return;
    this.lastJumbotronKey = key;

    const ctx = this.jCtx;
    const W = 768;
    const H = 240;
    ctx.fillStyle = '#060a14';
    ctx.fillRect(0, 0, W, H);

    // Subtle team-colored corner glows
    const gLeft = ctx.createLinearGradient(0, 0, W * 0.45, 0);
    gLeft.addColorStop(0, `${playerClub.primary}55`);
    gLeft.addColorStop(1, 'rgba(6,10,20,0)');
    ctx.fillStyle = gLeft;
    ctx.fillRect(0, 0, W * 0.45, H);

    const gRight = ctx.createLinearGradient(W, 0, W * 0.55, 0);
    gRight.addColorStop(0, `${opponentClub.primary}55`);
    gRight.addColorStop(1, 'rgba(6,10,20,0)');
    ctx.fillStyle = gRight;
    ctx.fillRect(W * 0.55, 0, W * 0.45, H);

    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 7;
    ctx.strokeRect(5, 5, W - 10, H - 10);

    // Header badge
    ctx.fillStyle = '#38bdf8';
    ctx.font = '800 20px "Cairo", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('الدوري المصري الممتاز 2026 / 2027 · MATCHDAY', W / 2, 36);

    // Big Club A VS Club B matchup banner
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 38px "Cairo", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(playerClub.nameAr, W / 2 - 46, 98);

    ctx.fillStyle = '#f3d26b';
    ctx.font = '900 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VS', W / 2, 98);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 38px "Cairo", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(opponentClub.nameAr, W / 2 + 46, 98);

    // Club color bars under names
    ctx.fillStyle = playerClub.primary;
    ctx.fillRect(58, 114, W / 2 - 115, 7);
    ctx.fillStyle = opponentClub.primary;
    ctx.fillRect(W / 2 + 57, 114, W / 2 - 115, 7);

    // Scrolling/rotating squad lineup ticker
    const homeNames = [
      ...playerClub.stars.map((s) => s.nameAr),
      registeredPlayerName,
    ].join('  ·  ');
    const awayNames = opponentClub.stars.map((s) => s.nameAr).join('  ·  ');
    const tickerStr = `تشكيلة ${playerClub.shortAr}: ${homeNames}   ★   تشكيلة ${opponentClub.shortAr}: ${awayNames}`;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(14, 152, W - 28, 62);
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 152, W - 28, 62);

    ctx.save();
    ctx.beginPath();
    ctx.rect(18, 154, W - 36, 58);
    ctx.clip();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 22px "Cairo", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(tickerStr, W / 2, 192);
    ctx.restore();

    this.jTex.needsUpdate = true;
  }

  private buildCrowdInstances(): THREE.InstancedMesh {
    const geo = new THREE.CapsuleGeometry(0.19, 0.36, 3, 6);
    const mat = new THREE.MeshLambertMaterial({
      color: '#ffffff',
    });

    const positions: {
      x: number;
      y: number;
      z: number;
      phase: number;
      scaleY: number;
      color: string;
    }[] = [];
    const palette = ['#f8fafc', '#d4af37', '#ef4444', '#22c55e', '#38bdf8', '#94a3b8', '#f59e0b'];

    // Back grandstands (6 dense rows)
    for (let row = 0; row < 6; row++) {
      const y = 1.65 + row * 0.92;
      const z = -6.4 - row * 1.45;
      const cols = 58;
      for (let i = 0; i < cols; i++) {
        const x = -21.5 + (i / (cols - 1)) * 43 + (Math.random() - 0.5) * 0.25;
        positions.push({
          x,
          y,
          z,
          phase: Math.random() * Math.PI * 2,
          scaleY: 0.9 + Math.random() * 0.22,
          color: palette[Math.floor(Math.random() * palette.length)],
        });
      }
    }

    // Left and right sideline grandstands (4 rows)
    for (const side of [-1, 1]) {
      for (let row = 0; row < 4; row++) {
        const y = 1.65 + row * 0.88;
        const x = side * (19.6 + row * 1.4);
        for (let i = 0; i < 24; i++) {
          const z = -6.0 + i * 1.68;
          positions.push({
            x,
            y,
            z,
            phase: Math.random() * Math.PI * 2,
            scaleY: 0.9 + Math.random() * 0.22,
            color: palette[Math.floor(Math.random() * palette.length)],
          });
        }
      }
    }

    const inst = new THREE.InstancedMesh(geo, mat, positions.length);
    inst.frustumCulled = false;
    const color = new THREE.Color();
    positions.forEach((p, idx) => {
      this.tempObj.position.set(p.x, p.y, p.z);
      this.tempObj.rotation.set(0, 0, 0);
      this.tempObj.scale.set(1, p.scaleY, 1);
      this.tempObj.updateMatrix();
      inst.setMatrixAt(idx, this.tempObj.matrix);
      inst.setColorAt(idx, color.set(p.color));
      this.crowdBaseMatrices.push({
        x: p.x,
        y: p.y,
        z: p.z,
        phase: p.phase,
        scaleY: p.scaleY,
      });
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    this.scene.add(inst);
    return inst;
  }

  private buildEgyptianFlagsAndCornerFlags() {
    const fCanvas = document.createElement('canvas');
    fCanvas.width = 192;
    fCanvas.height = 128;
    const fctx = fCanvas.getContext('2d')!;
    fctx.fillStyle = '#ce1126';
    fctx.fillRect(0, 0, 192, 42);
    fctx.fillStyle = '#ffffff';
    fctx.fillRect(0, 42, 192, 44);
    fctx.fillStyle = '#111111';
    fctx.fillRect(0, 86, 192, 42);
    fctx.fillStyle = '#c09300';
    fctx.beginPath();
    fctx.arc(96, 64, 12, 0, Math.PI * 2);
    fctx.fill();

    const flagTex = new THREE.CanvasTexture(fCanvas);
    flagTex.colorSpace = THREE.SRGBColorSpace;
    const flagMat = new THREE.MeshStandardMaterial({
      map: flagTex,
      side: THREE.DoubleSide,
      roughness: 0.65,
    });
    const poleMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.55 });

    const coords: [number, number, number][] = [
      [-16, 4.6, -9.4],
      [-11, 5.2, -10.4],
      [-5.5, 5.4, -10.8],
      [0, 6.2, -11.6],
      [5.5, 5.4, -10.8],
      [11, 5.2, -10.4],
      [16, 4.6, -9.4],
      [-21.2, 4.4, 2],
      [-21.8, 4.8, 12],
      [21.2, 4.4, 3],
      [21.8, 4.8, 13],
      [21.8, 4.8, 23],
    ];

    const heroPoleGeo = new THREE.CylinderGeometry(0.04, 0.04, 2.5, 6);
    const heroClothGeo = new THREE.PlaneGeometry(1.85, 1.16, 4, 2);
    coords.forEach(([x, y, z], idx) => {
      const pole = new THREE.Mesh(heroPoleGeo, poleMat);
      pole.position.set(x, y, z);
      this.scene.add(pole);

      const cloth = new THREE.Mesh(heroClothGeo, flagMat);
      cloth.position.set(x + 0.9, y + 0.72, z);
      this.scene.add(cloth);
      this.flags.push({ mesh: cloth, baseRotY: idx * 0.35, phase: idx * 0.85, swayAmp: 0.45 });
    });

    // Batched InstancedMesh Handheld Egyptian Flags Waving in the Crowd (2 draw calls total!)
    const stickPositions: { x: number; y: number; z: number; rotZ: number }[] = [];
    for (let i = 0; i < 40; i++) {
      const row = i % 6;
      const fx = -19.5 + (i / 39) * 39 + Math.sin(i * 1.9) * 0.4;
      const fy = 2.0 + row * 0.9;
      const fz = -6.1 - row * 1.4;
      stickPositions.push({ x: fx, y: fy, z: fz, rotZ: Math.sin(i) * 0.14 });
      this.handFlagBase.push({
        x: fx + 0.42,
        y: fy + 0.92,
        z: fz,
        baseRotY: (i % 3) * 0.25 - 0.25,
        phase: i * 0.55,
      });
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const row = i % 4;
        const fx = side * (19.6 + row * 1.4);
        const fy = 2.0 + row * 0.88;
        const fz = -2 + i * 3.8;
        stickPositions.push({ x: fx, y: fy, z: fz, rotZ: 0 });
        this.handFlagBase.push({
          x: fx,
          y: fy + 0.92,
          z: fz + 0.42,
          baseRotY: side * 1.15,
          phase: i * 0.72 + side,
        });
      }
    }

    const handheldStickGeo = new THREE.CylinderGeometry(0.018, 0.022, 1.35, 5);
    const stickInst = new THREE.InstancedMesh(handheldStickGeo, poleMat, stickPositions.length);
    stickPositions.forEach((sp, idx) => {
      this.tempObj.position.set(sp.x, sp.y + 0.45, sp.z);
      this.tempObj.rotation.set(0, 0, sp.rotZ);
      this.tempObj.scale.set(1, 1, 1);
      this.tempObj.updateMatrix();
      stickInst.setMatrixAt(idx, this.tempObj.matrix);
    });
    stickInst.instanceMatrix.needsUpdate = true;
    this.scene.add(stickInst);

    const handheldClothGeo = new THREE.PlaneGeometry(0.95, 0.62, 2, 1);
    const clothInst = new THREE.InstancedMesh(handheldClothGeo, flagMat, this.handFlagBase.length);
    clothInst.frustumCulled = false;
    this.handFlagBase.forEach((fp, idx) => {
      this.tempObj.position.set(fp.x, fp.y, fp.z);
      this.tempObj.rotation.set(0, fp.baseRotY, 0);
      this.tempObj.scale.set(1, 1, 1);
      this.tempObj.updateMatrix();
      clothInst.setMatrixAt(idx, this.tempObj.matrix);
    });
    clothInst.instanceMatrix.needsUpdate = true;
    this.scene.add(clothInst);
    this.handFlagInst = clothInst;

    // Pitch Corner Flags at (-16.5, 0, 0) & (+16.5, 0, 0)
    const cornerPoleMat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      roughness: 0.3,
      metalness: 0.2,
    });
    const cornerClothMat = new THREE.MeshStandardMaterial({
      color: '#ef4444',
      side: THREE.DoubleSide,
      roughness: 0.6,
    });
    for (const side of [-1, 1]) {
      const cx = side * 16.5;
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.028, 1.35, 6),
        cornerPoleMat
      );
      pole.position.set(cx, 0.675, 0);
      this.scene.add(pole);

      const pennant = new THREE.Mesh(
        new THREE.PlaneGeometry(0.42, 0.28, 2, 1),
        cornerClothMat
      );
      pennant.position.set(cx + (side < 0 ? 0.21 : -0.21), 1.2, 0);
      this.scene.add(pennant);
      this.flags.push({
        mesh: pennant,
        baseRotY: side < 0 ? 0.2 : -0.2,
        phase: side * 1.4,
        swayAmp: 0.24,
      });
    }
  }

  private buildGoalAndNet(): void {
    const postMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.2,
      metalness: 0.28,
    });

    const postR = 0.068;
    const leftPost = new THREE.Mesh(
      new THREE.CylinderGeometry(postR, postR, GOAL_H, 16),
      postMat
    );
    leftPost.position.set(-GOAL_HALF_W, GOAL_H / 2, 0);
    leftPost.castShadow = true;
    this.scene.add(leftPost);

    const rightPost = new THREE.Mesh(
      new THREE.CylinderGeometry(postR, postR, GOAL_H, 16),
      postMat
    );
    rightPost.position.set(GOAL_HALF_W, GOAL_H / 2, 0);
    rightPost.castShadow = true;
    this.scene.add(rightPost);

    const crossbar = new THREE.Mesh(
      new THREE.CylinderGeometry(postR, postR, GOAL_HALF_W * 2 + postR * 2, 16),
      postMat
    );
    crossbar.rotation.z = Math.PI / 2;
    crossbar.position.set(0, GOAL_H, 0);
    crossbar.castShadow = true;
    this.scene.add(crossbar);

    const backBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, GOAL_HALF_W * 2, 10),
      postMat
    );
    backBar.rotation.z = Math.PI / 2;
    backBar.position.set(0, 0.04, -GOAL_DEPTH);
    this.scene.add(backBar);

    for (const side of [-1, 1]) {
      const sideBottom = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.042, GOAL_DEPTH, 10),
        postMat
      );
      sideBottom.rotation.x = Math.PI / 2;
      sideBottom.position.set(side * GOAL_HALF_W, 0.04, -GOAL_DEPTH / 2);
      this.scene.add(sideBottom);

      const sideTop = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.036, GOAL_DEPTH, 10),
        postMat
      );
      sideTop.rotation.x = Math.PI / 2;
      sideTop.position.set(side * GOAL_HALF_W, GOAL_H, -GOAL_DEPTH / 2);
      this.scene.add(sideTop);
    }

    // High-visibility crisp Diamond/Square Stadium Net Texture
    const netCan = document.createElement('canvas');
    netCan.width = 64;
    netCan.height = 64;
    const nctx = netCan.getContext('2d')!;
    nctx.clearRect(0, 0, 64, 64);
    nctx.strokeStyle = 'rgba(226, 232, 240, 0.36)';
    nctx.lineWidth = 2.5;
    nctx.beginPath();
    nctx.moveTo(0, 0);
    nctx.lineTo(64, 64);
    nctx.moveTo(64, 0);
    nctx.lineTo(0, 64);
    nctx.stroke();
    nctx.strokeStyle = 'rgba(255, 255, 255, 0.98)';
    nctx.lineWidth = 6.5;
    nctx.strokeRect(0, 0, 64, 64);
    const netTex = new THREE.CanvasTexture(netCan);
    netTex.colorSpace = THREE.SRGBColorSpace;
    netTex.wrapS = THREE.RepeatWrapping;
    netTex.wrapT = THREE.RepeatWrapping;
    netTex.repeat.set(22, 9);

    const netMat = new THREE.MeshBasicMaterial({
      color: '#f8fafc',
      map: netTex,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const cols = 21;
    const rows = 11;
    const depthSegs = 6;

    // 1. Deformable Roof Net (x: -W..+W, z: 0..-GOAL_DEPTH) — rear edge locked to top row of backNet!
    this.roofNetGeo = new THREE.PlaneGeometry(GOAL_HALF_W * 2, GOAL_DEPTH, cols - 1, depthSegs - 1);
    const roofPos = this.roofNetGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let d = 0; d < depthSegs; d++) {
      const z = -(d / (depthSegs - 1)) * GOAL_DEPTH;
      for (let c = 0; c < cols; c++) {
        const idx = d * cols + c;
        const x = -GOAL_HALF_W + (c / (cols - 1)) * (GOAL_HALF_W * 2);
        roofPos.setXYZ(idx, x, GOAL_H, z);
      }
    }
    roofPos.needsUpdate = true;
    this.scene.add(new THREE.Mesh(this.roofNetGeo, netMat));

    // 2. Deformable Left & Right Side Nets (cols = depthSegs along Z, rows = 11 along Y)
    const buildSideNetGeo = (xConst: number) => {
      const geo = new THREE.BufferGeometry();
      const positions = new Float32Array(depthSegs * rows * 3);
      const uvs = new Float32Array(depthSegs * rows * 2);
      const indices: number[] = [];
      for (let r = 0; r < rows; r++) {
        const y = (r / (rows - 1)) * GOAL_H;
        for (let d = 0; d < depthSegs; d++) {
          const z = -(d / (depthSegs - 1)) * GOAL_DEPTH;
          const idx = r * depthSegs + d;
          positions[idx * 3] = xConst;
          positions[idx * 3 + 1] = y;
          positions[idx * 3 + 2] = z;
          uvs[idx * 2] = d / (depthSegs - 1);
          uvs[idx * 2 + 1] = r / (rows - 1);
        }
      }
      for (let r = 0; r < rows - 1; r++) {
        for (let d = 0; d < depthSegs - 1; d++) {
          const a = r * depthSegs + d;
          const b = a + 1;
          const c = (r + 1) * depthSegs + d;
          const e = c + 1;
          indices.push(a, b, c, b, e, c);
        }
      }
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      return geo;
    };

    this.leftSideNetGeo = buildSideNetGeo(-GOAL_HALF_W);
    this.rightSideNetGeo = buildSideNetGeo(GOAL_HALF_W);
    this.scene.add(new THREE.Mesh(this.leftSideNetGeo, netMat));
    this.scene.add(new THREE.Mesh(this.rightSideNetGeo, netMat));

    // 3. Deformable High-Res Back Net (21 cols x 11 rows synced to engine.netNodes)
    const positions = new Float32Array(cols * rows * 3);
    const uvs = new Float32Array(cols * rows * 2);
    const indices: number[] = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        positions[idx * 3] = -GOAL_HALF_W + (c / (cols - 1)) * (GOAL_HALF_W * 2);
        positions[idx * 3 + 1] = (r / (rows - 1)) * GOAL_H;
        positions[idx * 3 + 2] = -GOAL_DEPTH;
        uvs[idx * 2] = c / (cols - 1);
        uvs[idx * 2 + 1] = r / (rows - 1);
      }
    }

    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c;
        const b = a + 1;
        const d = (r + 1) * cols + c;
        const e = d + 1;
        indices.push(a, b, d, b, e, d);
      }
    }

    this.backNetGeo = new THREE.BufferGeometry();
    this.backNetGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.backNetGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.backNetGeo.setIndex(indices);

    const backNetMesh = new THREE.Mesh(this.backNetGeo, netMat);
    this.scene.add(backNetMesh);

    // 4. Vivid Glowing Blue Goalkeeper Dive-Zone Highlights inside the Goalmouth
    const zoneSpecs: { dir: DiveDirection; x: number; y: number; w: number; h: number }[] = [
      { dir: 'left-high', x: -2.44, y: 2.03, w: 2.38, h: 0.76 },
      { dir: 'left-mid', x: -2.44, y: 1.22, w: 2.38, h: 0.76 },
      { dir: 'left-low', x: -2.44, y: 0.41, w: 2.38, h: 0.76 },
      { dir: 'center', x: 0, y: 1.22, w: 2.38, h: 2.36 },
      { dir: 'right-low', x: 2.44, y: 0.41, w: 2.38, h: 0.76 },
      { dir: 'right-mid', x: 2.44, y: 1.22, w: 2.38, h: 0.76 },
      { dir: 'right-high', x: 2.44, y: 2.03, w: 2.38, h: 0.76 },
    ];

    for (const zc of zoneSpecs) {
      const group = new THREE.Group();
      group.position.set(zc.x, zc.y, 0.045);

      const planeGeo = new THREE.PlaneGeometry(zc.w, zc.h);
      const fillMat = new THREE.MeshBasicMaterial({
        color: '#1d4ed8',
        transparent: true,
        opacity: 0.48,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const fillMesh = new THREE.Mesh(planeGeo, fillMat);

      const edgesGeo = new THREE.EdgesGeometry(planeGeo);
      const edgeMat = new THREE.LineBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 1.0,
      });
      const edgeLines = new THREE.LineSegments(edgesGeo, edgeMat);
      edgeLines.position.z = 0.008;

      group.add(fillMesh, edgeLines);
      group.renderOrder = 18;
      group.visible = false;
      this.scene.add(group);
      this.diveZoneMeshes.set(zc.dir, { group, fillMat, edgeMat });
    }
  }

  private createSharedRigGeos(): SharedRigGeos {
    const torsoProfile = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.132, 0.03),
      new THREE.Vector2(0.144, 0.14),
      new THREE.Vector2(0.172, 0.28),
      new THREE.Vector2(0.188, 0.4),
      new THREE.Vector2(0.162, 0.48),
      new THREE.Vector2(0.088, 0.52),
      new THREE.Vector2(0.01, 0.525),
    ];

    return {
      shadowDisc: new THREE.CircleGeometry(0.46, 14),
      pelvis: new THREE.CapsuleGeometry(0.114, 0.14, 4, 10),
      waistBlend: new THREE.SphereGeometry(0.148, 10, 8),
      chest: new THREE.LatheGeometry(torsoProfile, 14),
      collar: new THREE.TorusGeometry(0.086, 0.02, 6, 14),
      namePlane: new THREE.PlaneGeometry(0.44, 0.15),
      neck: new THREE.CylinderGeometry(0.062, 0.082, 0.15, 10),
      head: new THREE.SphereGeometry(0.132, 14, 12),
      hairCap: new THREE.SphereGeometry(0.139, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
      deltoid: new THREE.SphereGeometry(0.068, 10, 8),
      sleeve: new THREE.CapsuleGeometry(0.055, 0.165, 4, 8),
      cuff: new THREE.CylinderGeometry(0.054, 0.054, 0.026, 8),
      elbowCap: new THREE.SphereGeometry(0.046, 8, 8),
      forearm: new THREE.CapsuleGeometry(0.044, 0.175, 4, 8),
      playerHand: new THREE.SphereGeometry(0.052, 8, 8),
      keeperGlove: new THREE.CapsuleGeometry(0.068, 0.095, 4, 8),
      wristBand: new THREE.CylinderGeometry(0.052, 0.052, 0.048, 8),
      captainBand: new THREE.CylinderGeometry(0.062, 0.062, 0.046, 8),
      hipSphere: new THREE.SphereGeometry(0.084, 8, 8),
      thighShorts: new THREE.CapsuleGeometry(0.078, 0.15, 4, 8),
      thighSkin: new THREE.CapsuleGeometry(0.062, 0.125, 4, 8),
      kneeJoint: new THREE.SphereGeometry(0.058, 8, 8),
      calf: new THREE.CapsuleGeometry(0.053, 0.275, 4, 8),
      sockBand: new THREE.CylinderGeometry(0.059, 0.059, 0.04, 8),
      boot: new THREE.CapsuleGeometry(0.052, 0.125, 4, 8),
      bootStripe: new THREE.CapsuleGeometry(0.054, 0.08, 3, 6),
    };
  }

  private createPlayerRig(isKeeper: boolean, castShadows = true): PlayerRig {
    const root = new THREE.Group();
    const g = this.sharedRigGeos;

    const jerseyCanvas = document.createElement('canvas');
    jerseyCanvas.width = 256;
    jerseyCanvas.height = 256;
    const jerseyCtx = jerseyCanvas.getContext('2d')!;
    const jerseyTex = new THREE.CanvasTexture(jerseyCanvas);
    jerseyTex.colorSpace = THREE.SRGBColorSpace;

    const jerseyMat = new THREE.MeshStandardMaterial({
      map: jerseyTex,
      roughness: 0.56,
      metalness: 0.06,
    });
    const sleeveMat = new THREE.MeshStandardMaterial({
      color: isKeeper ? '#eab308' : '#c8102e',
      roughness: 0.58,
      metalness: 0.06,
    });
    const shortsMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.72,
    });
    const socksMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.75,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: '#d4af37',
      roughness: 0.4,
      metalness: 0.15,
    });
    const gloveMat = new THREE.MeshStandardMaterial({
      color: isKeeper ? '#f8fafc' : '#b87d56',
      roughness: 0.36,
      emissive: isKeeper ? '#1e293b' : '#000000',
      emissiveIntensity: isKeeper ? 0.25 : 0,
    });

    // Soft Grounded Contact Shadow
    const shadowDisc = new THREE.Mesh(
      g.shadowDisc,
      new THREE.MeshBasicMaterial({
        color: '#000000',
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
      })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.016;
    root.add(shadowDisc);

    // Hips & Smooth Rounded Athletic Pelvis
    const hips = new THREE.Group();
    hips.position.y = 0.94;
    root.add(hips);

    const pelvisMesh = new THREE.Mesh(g.pelvis, shortsMat);
    pelvisMesh.rotation.z = Math.PI / 2;
    pelvisMesh.scale.set(0.95, 1.0, 0.96);
    pelvisMesh.castShadow = castShadows;
    hips.add(pelvisMesh);

    const waistBlend = new THREE.Mesh(g.waistBlend, shortsMat);
    waistBlend.position.y = 0.04;
    waistBlend.scale.set(1.12, 0.65, 0.8);
    hips.add(waistBlend);

    // Sculpted Organic Athletic Torso
    const torso = new THREE.Group();
    torso.position.y = 0.075;
    hips.add(torso);

    const chestMesh = new THREE.Mesh(g.chest, jerseyMat);
    chestMesh.scale.set(1.18, 1.0, 0.72);
    chestMesh.castShadow = castShadows;
    torso.add(chestMesh);

    const collar = new THREE.Mesh(g.collar, accentMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.515;
    torso.add(collar);

    // Registered Player Name ONLY on Jersey Back (No Extra Clutter or Back Numbers)
    const nameCan = document.createElement('canvas');
    nameCan.width = 384;
    nameCan.height = 128;
    const jerseyNameCtx = nameCan.getContext('2d')!;
    const jerseyNameTex = new THREE.CanvasTexture(nameCan);
    jerseyNameTex.colorSpace = THREE.SRGBColorSpace;
    const jerseyNameMesh = new THREE.Mesh(
      g.namePlane,
      new THREE.MeshBasicMaterial({
        map: jerseyNameTex,
        transparent: true,
        depthWrite: false,
      })
    );
    jerseyNameMesh.position.set(0, 0.35, 0.142);
    torso.add(jerseyNameMesh);

    // Seamless Connected Neck Joining Torso Collar & Head
    const neck = new THREE.Mesh(g.neck, this.sharedSkinMat);
    neck.position.y = 0.565;
    torso.add(neck);

    const headMesh = new THREE.Mesh(g.head, this.sharedSkinMat);
    headMesh.position.y = 0.71;
    headMesh.castShadow = castShadows;
    torso.add(headMesh);

    const hairCap = new THREE.Mesh(g.hairCap, this.sharedHairMat);
    hairCap.position.y = 0.722;
    hairCap.rotation.x = -0.18;
    torso.add(hairCap);

    const buildArm = (side: -1 | 1) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.218, 0.438, 0);
      torso.add(shoulder);

      const deltoid = new THREE.Mesh(g.deltoid, sleeveMat);
      shoulder.add(deltoid);

      const sleeve = new THREE.Mesh(g.sleeve, sleeveMat);
      sleeve.position.y = -0.125;
      sleeve.castShadow = castShadows;
      shoulder.add(sleeve);

      const cuff = new THREE.Mesh(g.cuff, accentMat);
      cuff.position.y = -0.225;
      shoulder.add(cuff);

      const elbow = new THREE.Group();
      elbow.position.y = -0.255;
      shoulder.add(elbow);

      const elbowCap = new THREE.Mesh(
        g.elbowCap,
        isKeeper ? sleeveMat : this.sharedSkinMat
      );
      elbow.add(elbowCap);

      const forearm = new THREE.Mesh(
        g.forearm,
        isKeeper ? sleeveMat : this.sharedSkinMat
      );
      forearm.position.y = -0.12;
      forearm.castShadow = castShadows;
      elbow.add(forearm);

      const hand = new THREE.Mesh(
        isKeeper ? g.keeperGlove : g.playerHand,
        gloveMat
      );
      if (isKeeper) {
        hand.scale.set(1.42, 1.18, 0.68);
      } else {
        hand.scale.set(0.92, 1.18, 0.72);
      }
      hand.position.y = -0.264;
      elbow.add(hand);

      // Subtle thumb silhouette for organic palm/glove read
      const thumb = new THREE.Mesh(g.elbowCap, gloveMat);
      thumb.scale.set(isKeeper ? 0.56 : 0.42, 0.68, 0.42);
      thumb.position.set(-side * (isKeeper ? 0.065 : 0.042), -0.242, -0.018);
      elbow.add(thumb);

      if (isKeeper) {
        const wristBand = new THREE.Mesh(g.wristBand, accentMat);
        wristBand.position.y = -0.21;
        elbow.add(wristBand);
      }

      return { shoulder, elbow };
    };

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);

    if (!isKeeper) {
      const band = new THREE.Mesh(g.captainBand, accentMat);
      band.position.y = -0.14;
      leftArm.shoulder.add(band);
    }

    const buildLeg = (side: -1 | 1) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.115, -0.04, 0);
      hips.add(hip);

      const hipSphere = new THREE.Mesh(g.hipSphere, shortsMat);
      hip.add(hipSphere);

      const thighShorts = new THREE.Mesh(g.thighShorts, shortsMat);
      thighShorts.position.y = -0.12;
      thighShorts.castShadow = castShadows;
      hip.add(thighShorts);

      const thighSkin = new THREE.Mesh(g.thighSkin, this.sharedSkinMat);
      thighSkin.position.y = -0.31;
      hip.add(thighSkin);

      const knee = new THREE.Group();
      knee.position.y = -0.43;
      hip.add(knee);

      const kneeJoint = new THREE.Mesh(g.kneeJoint, this.sharedSkinMat);
      knee.add(kneeJoint);

      const calf = new THREE.Mesh(g.calf, socksMat);
      calf.position.y = -0.19;
      calf.castShadow = castShadows;
      knee.add(calf);

      const sockBand = new THREE.Mesh(g.sockBand, accentMat);
      sockBand.position.y = -0.045;
      knee.add(sockBand);

      const boot = new THREE.Mesh(g.boot, this.sharedBootMat);
      boot.rotation.x = Math.PI / 2;
      boot.scale.set(1.0, 1.0, 0.78);
      boot.position.set(0, -0.42, -0.045);
      boot.castShadow = castShadows;
      knee.add(boot);

      const bootStripe = new THREE.Mesh(g.bootStripe, accentMat);
      bootStripe.rotation.x = Math.PI / 2;
      bootStripe.scale.set(1.02, 1.02, 0.3);
      bootStripe.position.set(0, -0.415, -0.04);
      knee.add(bootStripe);

      return { hip, knee };
    };

    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);

    return {
      root,
      hips,
      torso,
      jerseyMat,
      sleeveMat,
      shortsMat,
      socksMat,
      accentMat,
      gloveMat,
      jerseyCtx,
      jerseyTex,
      jerseyNameMesh,
      jerseyNameCtx,
      jerseyNameTex,
      leftShoulder: leftArm.shoulder,
      leftElbow: leftArm.elbow,
      rightShoulder: rightArm.shoulder,
      rightElbow: rightArm.elbow,
      leftHip: leftLeg.hip,
      leftKnee: leftLeg.knee,
      rightHip: rightLeg.hip,
      rightKnee: rightLeg.knee,
      shadowDisc,
      lastBackName: '',
      lastKitKey: '',
    };
  }

  private applyClubToRig(
    rig: PlayerRig,
    club: EgyptianClub,
    isKeeper: boolean,
    backPlayerName: string
  ) {
    const primary = isKeeper ? club.gkPrimary : club.primary;
    const secondary = isKeeper ? club.gkSecondary : club.secondary;
    const kitKey = `${club.id}_${isKeeper ? 'gk' : 'out'}_${primary}_${secondary}`;

    if (rig.lastKitKey !== kitKey) {
      const ctx = rig.jerseyCtx;
      ctx.fillStyle = primary;
      ctx.fillRect(0, 0, 256, 256);

      // Subtle vertical athletic weave & chest band
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      for (let x = 0; x < 256; x += 24) {
        ctx.fillRect(x, 0, 10, 256);
      }
      ctx.fillStyle = secondary;
      ctx.fillRect(0, 102, 256, 28);
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      ctx.fillRect(0, 130, 256, 6);
      ctx.fillRect(0, 98, 256, 4);

      rig.jerseyTex.needsUpdate = true;
      rig.sleeveMat.color.set(primary);
      rig.shortsMat.color.set(isKeeper ? club.gkPrimary : club.shorts);
      rig.socksMat.color.set(isKeeper ? club.gkSecondary : club.socks);
      rig.accentMat.color.set(secondary);
      if (isKeeper) {
        // High-contrast unmistakable goalkeeper gloves (vivid white or sky-blue)
        const isLightPrimary =
          primary.toLowerCase() === '#f8fafc' || primary.toLowerCase() === '#ffffff';
        rig.gloveMat.color.set(isLightPrimary ? '#38bdf8' : '#f8fafc');
        rig.gloveMat.emissive.set(isLightPrimary ? '#0284c7' : '#94a3b8');
        rig.gloveMat.emissiveIntensity = 0.32;
      }
      rig.lastKitKey = kitKey;
    }

    const cleanName = backPlayerName.trim().slice(0, 18);
    const nameKey = `${cleanName}__${secondary}`;
    if (rig.lastBackName !== nameKey) {
      const ctx = rig.jerseyNameCtx;
      ctx.clearRect(0, 0, 384, 128);
      if (cleanName) {
        const fontSize = cleanName.length > 12 ? 42 : cleanName.length > 8 ? 50 : 58;
        ctx.font = `900 ${fontSize}px "Cairo", "Tajawal", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 10;
        ctx.strokeStyle = 'rgba(5, 8, 14, 0.82)';
        ctx.strokeText(cleanName, 192, 64);
        ctx.fillStyle = secondary === primary ? '#ffffff' : secondary;
        ctx.fillText(cleanName, 192, 64);
      }
      rig.jerseyNameTex.needsUpdate = true;
      rig.lastBackName = nameKey;
    }
  }

  private resetRigPose(rig: PlayerRig) {
    rig.hips.position.set(0, 0.94, 0);
    rig.hips.rotation.set(0, 0, 0);
    rig.torso.rotation.set(0, 0, 0);
    // Negative leftShoulder.z & positive rightShoulder.z abduct OUTWARD away from torso (zero clipping!)
    rig.leftShoulder.rotation.set(0.12, 0, -0.32);
    rig.rightShoulder.rotation.set(0.12, 0, 0.32);
    rig.leftElbow.rotation.set(0.36, 0, 0);
    rig.rightElbow.rotation.set(0.36, 0, 0);
    rig.leftHip.rotation.set(0, 0, 0);
    rig.rightHip.rotation.set(0, 0, 0);
    rig.leftKnee.rotation.set(0, 0, 0);
    rig.rightKnee.rotation.set(0, 0, 0);
  }

  private updateBallSkin(ballSkin: BallOption) {
    if (this.lastBallSkinId === ballSkin.id) return;
    this.lastBallSkinId = ballSkin.id;

    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = ballSkin.baseColor;
    ctx.fillRect(0, 0, 512, 256);

    // Subtle panel seam shading
    ctx.strokeStyle = 'rgba(15,23,42,0.18)';
    ctx.lineWidth = 3;
    for (let x = 0; x <= 512; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }

    // Crisp classic pentagon patches
    ctx.fillStyle = ballSkin.panelColor;
    const patches = [
      [64, 64],
      [192, 192],
      [320, 64],
      [448, 192],
      [128, 128],
      [384, 128],
    ];
    for (const [px, py] of patches) {
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        const rx = px + Math.cos(ang) * 32;
        const ry = py + Math.sin(ang) * 32;
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ballSkin.accentColor;
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    ctx.strokeStyle = ballSkin.accentColor;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.lineTo(512, 128);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    this.ballMat.map = tex;
    this.ballMat.needsUpdate = true;
  }

  public isSoftwareMode(): boolean {
    return this.isSoftwareGl;
  }

  public getWebGLContext(): WebGL2RenderingContext | null {
    return this.renderer.getContext() as WebGL2RenderingContext | null;
  }

  public screenToGoalPoint(
    clientX: number,
    clientY: number
  ): { x: number; y: number } | null {
    if (this.disposed) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.tempVec.set(ndcX, ndcY, 0.5).unproject(this.camera);
    this.aimDirVec.copy(this.tempVec).sub(this.camera.position).normalize();

    if (Math.abs(this.aimDirVec.z) < 0.001) return null;
    const t = (0.14 - this.camera.position.z) / this.aimDirVec.z;
    if (t <= 0) return null;

    const hitX = this.camera.position.x + this.aimDirVec.x * t;
    const hitY = this.camera.position.y + this.aimDirVec.y * t;

    return {
      x: Math.max(-4.15, Math.min(4.15, hitX)),
      y: Math.max(0.18, Math.min(3.1, hitY)),
    };
  }

  public isPointNearWhiteArrow(
    clientX: number,
    clientY: number,
    maxDistPx = 56
  ): { hit: boolean; x: number; y: number } {
    if (this.disposed || this.projectedArrowPts.length === 0) {
      return { hit: false, x: clientX, y: clientY };
    }
    let bestD = Infinity;
    let bestPt = this.projectedArrowPts[this.projectedArrowPts.length - 1];
    for (let i = 0; i < this.projectedArrowPts.length; i++) {
      const p = this.projectedArrowPts[i];
      const d = Math.hypot(clientX - p.x, clientY - p.y);
      if (d < bestD) {
        bestD = d;
        bestPt = p;
      }
    }
    return {
      hit: bestD <= maxDistPx,
      x: bestPt.x,
      y: bestPt.y,
    };
  }

  public resize() {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public render(
    engine: PenaltyEngine,
    playerClub: EgyptianClub,
    opponentClub: EgyptianClub,
    ballSkin: BallOption
  ) {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastRenderTime) / 1000));
    this.lastRenderTime = now;

    this.updateBallSkin(ballSkin);

    // 1. Dynamic Intro Lighting Show vs Focused Night Shooting Floodlights + Jumbotron
    const isIntro = engine.phase === 'stadium_intro';
    const isEntranceColorPhase =
      isIntro || engine.phase === 'prematch_vs' || engine.phase === 'prematch_lineups';

    if (isEntranceColorPhase) {
      const hue = (engine.crowdTime * 0.14) % 1;
      this.introAccentColor.setHSL(hue, 0.85, 0.56);
      this.hemiLight.color.lerp(this.introAccentColor, Math.min(1, dt * 4));
      this.hemiLight.intensity = THREE.MathUtils.damp(this.hemiLight.intensity, 0.72, 4.5, dt);
      this.rimLight.color.setHSL((hue + 0.35) % 1, 0.9, 0.6);
      this.rimLight.intensity = THREE.MathUtils.damp(this.rimLight.intensity, 1.38, 4.5, dt);
      this.keyLight.color.lerp(new THREE.Color('#fde68a'), Math.min(1, dt * 3));
      this.keyLight.intensity = THREE.MathUtils.damp(this.keyLight.intensity, 1.48, 4.5, dt);
      this.ledMat.emissive.copy(this.introAccentColor);
      this.ledMat.emissiveIntensity = 1.25;
      this.renderer.toneMappingExposure = THREE.MathUtils.damp(
        this.renderer.toneMappingExposure,
        0.96,
        4.5,
        dt
      );
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.tempColor.copy(this.introAccentColor).multiplyScalar(0.14);
        this.scene.fog.color.lerp(this.tempColor, Math.min(1, dt * 3));
      }
    } else {
      // Focused Night Stadium Floodlights + Weather Atmosphere (Zero-GC color lerp)
      const w = engine.weather;
      const targetHemi =
        w === 'cold' || w === 'snow' ? '#60a5fa' : w === 'foggy' ? '#64748b' : '#3b6cb7';
      const targetKey =
        w === 'cold' || w === 'snow' ? '#e0f2fe' : w === 'rain' ? '#bfdbfe' : '#dcebff';
      const targetFogColor =
        w === 'foggy' ? '#1e293b' : w === 'cold' || w === 'snow' ? '#0b182e' : '#020714';
      const targetFogDensity =
        w === 'foggy' ? 0.024 : w === 'rain' ? 0.012 : w === 'snow' ? 0.013 : 0.0072;

      this.hemiLight.color.lerp(this.tempColor.set(targetHemi), Math.min(1, dt * 5));
      this.hemiLight.intensity = THREE.MathUtils.damp(this.hemiLight.intensity, w === 'foggy' ? 0.62 : 0.54, 5, dt);
      this.rimLight.color.lerp(this.tempColor.set('#38bdf8'), Math.min(1, dt * 5));
      this.rimLight.intensity = THREE.MathUtils.damp(this.rimLight.intensity, 0.78, 5, dt);
      this.keyLight.color.lerp(this.tempColor.set(targetKey), Math.min(1, dt * 5));
      this.keyLight.intensity = THREE.MathUtils.damp(this.keyLight.intensity, w === 'foggy' ? 1.32 : 1.58, 5, dt);
      this.ledMat.emissive.lerp(this.tempColor.set('#3b82f6'), Math.min(1, dt * 5));
      this.ledMat.emissiveIntensity = 0.88;
      this.renderer.toneMappingExposure = THREE.MathUtils.damp(
        this.renderer.toneMappingExposure,
        0.88,
        5,
        dt
      );
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.lerp(this.tempColor.set(targetFogColor), Math.min(1, dt * 5));
        this.scene.fog.density = THREE.MathUtils.damp(this.scene.fog.density, targetFogDensity, 4, dt);
      }
    }

    // Dynamic Pitch Wetness + Weather Particle Simulation (Rain / Snow / Wind)
    const activeWeather = engine.weather;
    if (this.pitchMat) {
      const targetRoughness = activeWeather === 'rain' ? 0.28 : activeWeather === 'snow' ? 0.68 : 0.86;
      const targetMetalness = activeWeather === 'rain' ? 0.14 : 0.02;
      this.pitchMat.roughness = THREE.MathUtils.damp(this.pitchMat.roughness, targetRoughness, 3.5, dt);
      this.pitchMat.metalness = THREE.MathUtils.damp(this.pitchMat.metalness, targetMetalness, 3.5, dt);
    }

    if (activeWeather !== this.weatherLastType) {
      this.weatherLastType = activeWeather;
      if (activeWeather === 'rain') {
        this.weatherMat.color.set('#bae6fd');
        this.weatherMat.size = 0.11;
        this.weatherMat.opacity = 0.68;
      } else if (activeWeather === 'snow') {
        this.weatherMat.color.set('#f8fafc');
        this.weatherMat.size = 0.16;
        this.weatherMat.opacity = 0.85;
      } else if (activeWeather === 'windy') {
        this.weatherMat.color.set('#cbd5e1');
        this.weatherMat.size = 0.09;
        this.weatherMat.opacity = 0.42;
      }
    }

    const showParticles =
      activeWeather === 'rain' || activeWeather === 'snow' || activeWeather === 'windy';
    this.weatherPoints.visible = showParticles;
    if (showParticles) {
      const posArr = this.weatherPositions;
      const windPush =
        activeWeather === 'windy'
          ? (engine.windForceX || 2.5) * 4.5
          : activeWeather === 'rain'
          ? 1.4
          : Math.sin(engine.crowdTime * 1.4) * 1.2;
      const fallSpeed =
        activeWeather === 'rain' ? 18.5 : activeWeather === 'snow' ? 3.2 : 0.45;
      for (let i = 0; i < posArr.length; i += 3) {
        posArr[i] += windPush * dt;
        posArr[i + 1] -= fallSpeed * dt;
        if (posArr[i] > 16) posArr[i] -= 32;
        if (posArr[i] < -16) posArr[i] += 32;
        if (posArr[i + 1] < 0) {
          posArr[i + 1] = 13.5 + (i % 5) * 0.25;
          posArr[i] = ((i * 13) % 32) - 16;
        }
      }
      (this.weatherGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    }

    this.updateJumbotronTexture(
      playerClub,
      opponentClub,
      engine.registeredPlayerName
    );
    if (isIntro) {
      // Smooth dynamic hover/slide across outside stadium skyline during intro
      this.jGroup.position.x = THREE.MathUtils.damp(
        this.jGroup.position.x,
        Math.sin(engine.crowdTime * 1.05) * 1.85,
        4.0,
        dt
      );
      this.jGroup.position.y = 10.6 + Math.sin(engine.crowdTime * 1.7) * 0.22;
    } else {
      this.jGroup.position.x = THREE.MathUtils.damp(this.jGroup.position.x, 0, 6, dt);
      this.jGroup.position.y = THREE.MathUtils.damp(this.jGroup.position.y, 10.6, 6, dt);
    }

    // 2. Ultra-Smooth Camera Damping (snaps cleanly only behind black curtain or first frame)
    let shakeX = 0;
    let shakeY = 0;
    if (engine.shakeTime > 0) {
      const mag = engine.shakeIntensity * 0.015 * (engine.shakeTime / 0.35);
      shakeX = (Math.random() - 0.5) * mag;
      shakeY = (Math.random() - 0.5) * mag;
    }

    if (!this.camInitialized || engine.curtainAlpha > 0.92) {
      this.camPosSmooth.set(engine.cameraPos.x, engine.cameraPos.y, engine.cameraPos.z);
      this.camLookSmooth.set(engine.cameraLook.x, engine.cameraLook.y, engine.cameraLook.z);
      this.camInitialized = true;
    } else {
      const smoothLambda = isIntro ? 7.2 : 11.5;
      this.camPosSmooth.x = THREE.MathUtils.damp(this.camPosSmooth.x, engine.cameraPos.x, smoothLambda, dt);
      this.camPosSmooth.y = THREE.MathUtils.damp(this.camPosSmooth.y, engine.cameraPos.y, smoothLambda, dt);
      this.camPosSmooth.z = THREE.MathUtils.damp(this.camPosSmooth.z, engine.cameraPos.z, smoothLambda, dt);
      this.camLookSmooth.x = THREE.MathUtils.damp(this.camLookSmooth.x, engine.cameraLook.x, smoothLambda, dt);
      this.camLookSmooth.y = THREE.MathUtils.damp(this.camLookSmooth.y, engine.cameraLook.y, smoothLambda, dt);
      this.camLookSmooth.z = THREE.MathUtils.damp(this.camLookSmooth.z, engine.cameraLook.z, smoothLambda, dt);
    }

    this.camera.position.set(
      this.camPosSmooth.x + shakeX,
      this.camPosSmooth.y + shakeY,
      this.camPosSmooth.z
    );
    this.camera.lookAt(this.camLookSmooth);

    // 3. Curtain Fade Alpha
    const cMat = this.curtainMesh.material as THREE.MeshBasicMaterial;
    cMat.opacity = Math.max(0, Math.min(1, engine.curtainAlpha));
    this.curtainMesh.visible = cMat.opacity > 0.01;

    // 4. Synchronized Deformable Back + Roof + Side Nets (skip idle GPU uploads when net is still)
    let netActive = engine.hitGoalNetThisShot;
    if (!netActive) {
      for (let i = 0; i < engine.netNodes.length; i++) {
        const n = engine.netNodes[i];
        if (
          Math.abs(n.dispZ) > 0.0015 ||
          Math.abs(n.dispX) > 0.0015 ||
          Math.abs(n.velZ) > 0.005
        ) {
          netActive = true;
          break;
        }
      }
    }
    if (netActive || this.lastNetActive) {
      this.lastNetActive = netActive;
      const cols = engine.netCols;
      const rows = engine.netRows;
      const depthSegs = 6;
      const backPosAttr = this.backNetGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < engine.netNodes.length; i++) {
        const node = engine.netNodes[i];
        backPosAttr.setXYZ(
          i,
          node.baseX + node.dispX,
          node.baseY + node.dispY,
          node.baseZ + node.dispZ
        );
      }
      backPosAttr.needsUpdate = true;

      const roofPosAttr = this.roofNetGeo.getAttribute('position') as THREE.BufferAttribute;
      const topRowOffset = (rows - 1) * cols;
      for (let d = 0; d < depthSegs; d++) {
        const k = d / (depthSegs - 1);
        const easeK = Math.sin(k * Math.PI * 0.5);
        for (let c = 0; c < cols; c++) {
          const topNode = engine.netNodes[topRowOffset + c];
          const idx = d * cols + c;
          roofPosAttr.setXYZ(
            idx,
            topNode.baseX + topNode.dispX * easeK,
            GOAL_H + topNode.dispY * easeK,
            -GOAL_DEPTH * k + topNode.dispZ * easeK
          );
        }
      }
      roofPosAttr.needsUpdate = true;

      const leftPosAttr = this.leftSideNetGeo.getAttribute('position') as THREE.BufferAttribute;
      const rightPosAttr = this.rightSideNetGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let r = 0; r < rows; r++) {
        const leftNode = engine.netNodes[r * cols];
        const rightNode = engine.netNodes[r * cols + (cols - 1)];
        for (let d = 0; d < depthSegs; d++) {
          const k = d / (depthSegs - 1);
          const easeK = Math.sin(k * Math.PI * 0.5);
          const idx = r * depthSegs + d;
          leftPosAttr.setXYZ(
            idx,
            -GOAL_HALF_W + leftNode.dispX * easeK,
            leftNode.baseY + leftNode.dispY * easeK,
            -GOAL_DEPTH * k + leftNode.dispZ * easeK
          );
          rightPosAttr.setXYZ(
            idx,
            GOAL_HALF_W + rightNode.dispX * easeK,
            rightNode.baseY + rightNode.dispY * easeK,
            -GOAL_DEPTH * k + rightNode.dispZ * easeK
          );
        }
      }
      leftPosAttr.needsUpdate = true;
      rightPosAttr.needsUpdate = true;
    }

    // 5. Fast Instanced Crowd & Egyptian Flags Animation (throttled for 60fps mobile stability)
    const t = engine.crowdTime;
    const excite = engine.crowdExcitement;
    this.crowdFrameTick = (this.crowdFrameTick + 1) % 3;
    const updateCrowdNow =
      excite > 0.06 ? this.crowdFrameTick !== 2 : this.crowdFrameTick === 0;
    if (updateCrowdNow) {
      const arr = this.crowdMesh.instanceMatrix.array as Float32Array;
      const speed = 3.2 + excite * 6.5;
      const amp = 0.05 + excite * 0.34;
      for (let i = 0; i < this.crowdBaseMatrices.length; i++) {
        const cb = this.crowdBaseMatrices[i];
        const s = Math.sin(t * speed + cb.phase);
        arr[i * 16 + 13] = cb.y + (s > 0 ? s * amp : 0);
      }
      this.crowdMesh.instanceMatrix.needsUpdate = true;
    }

    if (this.handFlagInst && updateCrowdNow) {
      for (let i = 0; i < this.handFlagBase.length; i++) {
        const fp = this.handFlagBase[i];
        this.tempObj.position.set(fp.x, fp.y, fp.z);
        this.tempObj.rotation.set(
          0,
          fp.baseRotY + Math.sin(t * 4.2 + fp.phase) * 0.45,
          Math.cos(t * 3.1 + fp.phase) * 0.1
        );
        this.tempObj.scale.set(1, 1, 1);
        this.tempObj.updateMatrix();
        this.handFlagInst.setMatrixAt(i, this.tempObj.matrix);
      }
      this.handFlagInst.instanceMatrix.needsUpdate = true;
    }

    const windSwayMult = engine.weather === 'windy' ? 2.15 : 1.0;
    for (const f of this.flags) {
      f.mesh.rotation.y = f.baseRotY + Math.sin(t * 4.0 * windSwayMult + f.phase) * f.swayAmp * windSwayMult;
      f.mesh.rotation.z = Math.cos(t * 3.1 * windSwayMult + f.phase) * 0.09 * windSwayMult;
    }

    for (let i = 0; i < this.flashSprites.length; i++) {
      const spr = this.flashSprites[i];
      const src = engine.flashes[i];
      if (src) {
        spr.visible = true;
        spr.position.set(src.x, src.y + 0.3, src.z);
        (spr.material as THREE.MeshBasicMaterial).opacity = Math.min(1, src.life * 5);
      } else {
        spr.visible = false;
      }
    }

    // 6. Particles
    for (let i = 0; i < this.particleMeshes.length; i++) {
      const pm = this.particleMeshes[i];
      const pt = engine.particles[i];
      if (pt) {
        pm.visible = true;
        pm.position.set(pt.x, pt.y, pt.z);
        pm.rotation.set(pt.life * 8, pt.life * 6, pt.life * 5);
        (pm.material as THREE.MeshBasicMaterial).color.set(pt.color);
      } else {
        pm.visible = false;
      }
    }

    // 7. Ball Position, Compression Contact Impulse, Rotation & Shot Tracer Trail
    this.ballPivot.position.set(
      engine.ballPos.x,
      engine.ballPos.y,
      engine.ballPos.z
    );
    if (engine.ballCompression > 0.002) {
      this.aimDirVec
        .set(engine.ballImpactDir.x, engine.ballImpactDir.y, engine.ballImpactDir.z)
        .normalize();
      this.ballPivot.quaternion.setFromUnitVectors(this.forwardAxisVec, this.aimDirVec);
      const comp = engine.ballCompression;
      const bulge = 1 + comp * 0.45;
      this.ballPivot.scale.set(bulge, bulge, 1 - comp);
    } else {
      this.ballPivot.quaternion.identity();
      this.ballPivot.scale.set(1, 1, 1);
    }
    this.ballMesh.rotation.set(
      engine.ballRot.x,
      engine.ballRot.y,
      engine.ballRot.z
    );
    const heightScale = Math.max(0.4, 1 - (engine.ballPos.y - BALL_RADIUS) * 0.14);
    this.ballShadow.position.set(engine.ballPos.x, 0.014, engine.ballPos.z);
    this.ballShadow.scale.set(heightScale, heightScale, 1);

    const showTrail = engine.phase === 'ball_flight' || engine.phase === 'result';
    const trail = engine.ballTrail;
    for (let i = 0; i < this.ballTrailMeshes.length; i++) {
      const tm = this.ballTrailMeshes[i];
      const pt = showTrail ? trail[i] : undefined;
      if (pt && trail.length > 1) {
        const k = (i + 1) / trail.length;
        tm.visible = true;
        tm.position.set(pt.x, pt.y, pt.z);
        const s = 0.3 + k * 0.65;
        tm.scale.set(s, s, s);
        const mat = tm.material as THREE.MeshBasicMaterial;
        mat.color.set(ballSkin.accentColor);
        mat.opacity = k * 0.42;
      } else {
        tm.visible = false;
      }
    }

    // 8. Team Colors & Registered Back Name
    const shootingClub = engine.role === 'shoot' ? playerClub : opponentClub;
    const defendingClub = engine.role === 'shoot' ? opponentClub : playerClub;
    this.applyClubToRig(
      this.strikerRig,
      shootingClub,
      false,
      engine.isPlayerKickTurn ? engine.registeredPlayerName : engine.activeTakerName
    );
    this.applyClubToRig(this.keeperRig, defendingClub, true, '');

    this.poseStriker(engine, dt);
    this.poseKeeper(engine, dt);

    // 8b. Free Kick 4-Defender Wall & Timed Target Rings
    const hideExtras =
      engine.phase === 'winning_celebration' || engine.phase === 'match_over';
    for (let i = 0; i < this.wallPlayers.length; i++) {
      const wRig = this.wallPlayers[i];
      const wp = !hideExtras ? engine.wallPositions[i] : undefined;
      if (!wp) {
        wRig.root.visible = false;
        continue;
      }
      wRig.root.visible = true;
      this.applyClubToRig(wRig, defendingClub, false, '');
      this.resetRigPose(wRig);
      wRig.root.position.set(wp.x, engine.wallJumpY, wp.z);
      const dx = engine.spotPos.x - wp.x;
      const dz = engine.spotPos.z - wp.z;
      wRig.root.rotation.y = Math.atan2(-dx, -dz);
      wRig.leftShoulder.rotation.set(0.95, 0, -0.14);
      wRig.rightShoulder.rotation.set(0.95, 0, 0.14);
      wRig.leftElbow.rotation.set(1.55, 0, -0.35);
      wRig.rightElbow.rotation.set(1.55, 0, 0.35);
      if (engine.wallJumpY > 0.05) {
        wRig.leftHip.rotation.x = 0.25;
        wRig.rightHip.rotation.x = 0.25;
        wRig.leftKnee.rotation.x = -0.45;
        wRig.rightKnee.rotation.x = -0.45;
      }
    }

    for (let i = 0; i < this.targetGroups.length; i++) {
      const tg = this.targetGroups[i];
      const tgt =
        engine.mode === 'timed_targets' && !hideExtras
          ? engine.activeTargets[i]
          : undefined;
      if (!tgt) {
        tg.visible = false;
        continue;
      }
      tg.visible = true;
      tg.position.set(tgt.x, tgt.y, -0.12);
      const pulse = (tgt.radius / 0.48) * (1 + Math.sin(t * 6 + i * 2.1) * 0.08);
      tg.scale.set(pulse, pulse, 1);
    }

    // 9. Midfield Squad & Corner Celebration vs Defeated Players on Turf (ZERO players in Free Kick or Solo modes!)
    const isTwoSidedMode =
      engine.mode === 'shootout' ||
      engine.mode === 'cup' ||
      engine.mode === 'super_cup' ||
      engine.mode === 'league_cup' ||
      engine.mode === 'champions_cup' ||
      engine.mode === 'clutch_match';
    const isCornerCeleb = isTwoSidedMode && engine.phase === 'winning_celebration';
    const showMidfieldSquad =
      isTwoSidedMode &&
      (engine.phase === 'stadium_intro' ||
        engine.phase === 'turn_intro' ||
        engine.phase === 'walk_up' ||
        engine.phase === 'huddle' ||
        isCornerCeleb);

    const winnerSide = engine.matchWinner || 'player';
    const cornerX = winnerSide === 'player' ? -14.8 : 14.8;
    const cornerZ = 1.2;

    for (const hp of this.huddlePlayers) {
      hp.rig.root.visible = showMidfieldSquad;
      if (!hp.rig.root.visible) continue;

      const club = hp.isHome ? playerClub : opponentClub;
      const squadMemberName =
        hp.isHome && hp.slotIdx === 3
          ? engine.registeredPlayerName
          : club.stars[hp.slotIdx % club.stars.length]?.nameAr || '';
      this.applyClubToRig(hp.rig, club, false, squadMemberName);
      this.resetRigPose(hp.rig);

      if (isCornerCeleb) {
        const isWinningTeam = hp.isHome === (winnerSide === 'player');
        const celebPhase = Math.min(1, engine.getPhaseTime() / 5.5);
        if (isWinningTeam) {
          // Winning teammates sprint cleanly from midfield to gather cheering around the corner flag!
          const sprintEase = 1 - Math.pow(1 - Math.min(1, celebPhase * 1.9), 2);
          const angle = (hp.slotIdx - 1.5) * 0.65;
          const destX = cornerX + Math.cos(angle) * 1.45;
          const destZ = cornerZ + Math.sin(angle) * 1.35 + 0.85;
          const curX = hp.baseX + (destX - hp.baseX) * sprintEase;
          const curZ = hp.baseZ + (destZ - hp.baseZ) * sprintEase;
          hp.rig.root.position.set(curX, 0, curZ);
          hp.rig.root.rotation.y = Math.atan2(hp.baseX - destX, hp.baseZ - destZ);

          if (celebPhase < 0.45) {
            const cyc = t * 12 + hp.phase;
            const sw = Math.sin(cyc) * 0.6;
            hp.rig.hips.position.y = 0.92 + Math.abs(Math.sin(cyc)) * 0.05;
            hp.rig.leftHip.rotation.x = sw;
            hp.rig.rightHip.rotation.x = -sw;
            hp.rig.leftKnee.rotation.x = -Math.max(0, sw) * 0.72;
            hp.rig.rightKnee.rotation.x = -Math.max(0, -sw) * 0.72;
            hp.rig.leftShoulder.rotation.set(0.25, 0, -2.35);
            hp.rig.rightShoulder.rotation.set(0.25, 0, 2.35);
          } else {
            const jump = Math.abs(Math.sin(t * 7.5 + hp.phase)) * 0.34;
            hp.rig.hips.position.y = 0.94 + jump;
            hp.rig.leftShoulder.rotation.set(0.25, 0, -2.55);
            hp.rig.rightShoulder.rotation.set(0.25, 0, 2.55);
          }
        } else if (hp.slotIdx % 2 === 0) {
          // Half of defeated players collapse lying flat on the turf!
          hp.rig.root.position.set(hp.baseX, 0, hp.baseZ);
          hp.rig.root.rotation.y = 0.25 * (hp.slotIdx === 0 ? -1 : 1);
          hp.rig.hips.position.y = 0.16;
          hp.rig.hips.rotation.x = 1.48;
          hp.rig.torso.rotation.x = 0.08;
          hp.rig.leftHip.rotation.set(0.05, 0, -0.08);
          hp.rig.rightHip.rotation.set(-0.05, 0, 0.08);
          hp.rig.leftKnee.rotation.x = -0.1;
          hp.rig.rightKnee.rotation.x = -0.1;
          hp.rig.leftShoulder.rotation.set(1.3, 0, -0.45);
          hp.rig.rightShoulder.rotation.set(1.3, 0, 0.45);
          hp.rig.leftElbow.rotation.x = 0.35;
          hp.rig.rightElbow.rotation.x = 0.35;
        } else {
          // Other defeated players sit slumped dejectedly on the midfield turf!
          hp.rig.root.position.set(hp.baseX, 0, hp.baseZ);
          hp.rig.root.rotation.y = 0;
          hp.rig.hips.position.y = 0.28;
          hp.rig.hips.rotation.x = -0.18;
          hp.rig.torso.rotation.x = -0.48;
          hp.rig.leftHip.rotation.set(1.22, 0, -0.14);
          hp.rig.rightHip.rotation.set(1.12, 0, 0.14);
          hp.rig.leftKnee.rotation.x = -1.42;
          hp.rig.rightKnee.rotation.x = -0.92;
          hp.rig.leftShoulder.rotation.set(0.85, 0, -0.32);
          hp.rig.rightShoulder.rotation.set(0.85, 0, 0.32);
          hp.rig.leftElbow.rotation.x = 1.28;
          hp.rig.rightElbow.rotation.x = 1.28;
        }
      } else {
        hp.rig.root.position.set(hp.baseX, 0, hp.baseZ);
        hp.rig.root.rotation.y = 0;
        const sway = Math.sin(t * 2.9 + hp.phase * 0.5) * 0.025;
        hp.rig.hips.position.y = 0.94 + Math.abs(sway);
        hp.rig.torso.rotation.x = Math.sin(t * 1.8 + hp.phase) * 0.04;

        // Link arms neatly across neighbors' shoulders without clipping torso
        const hasLeftNeighbor = hp.slotIdx > 0;
        const hasRightNeighbor = hp.slotIdx < 3;
        if (hasLeftNeighbor) {
          hp.rig.leftShoulder.rotation.set(0.22, 0, -1.32);
          hp.rig.leftElbow.rotation.set(0.24, 0, 0);
        } else {
          hp.rig.leftShoulder.rotation.set(0.14, 0, -0.34);
        }
        if (hasRightNeighbor) {
          hp.rig.rightShoulder.rotation.set(0.22, 0, 1.32);
          hp.rig.rightElbow.rotation.set(0.24, 0, 0);
        } else {
          hp.rig.rightShoulder.rotation.set(0.14, 0, 0.34);
        }
      }
    }

    // 10. Dynamic Curved Aim Trajectory Ribbon + Rotating 3D Arrowhead + Target Reticle
    const showAim =
      engine.role === 'shoot' &&
      engine.isPlayerKickTurn &&
      (engine.phase === 'aiming' || engine.phase === 'charging');
    if (showAim) {
      const targetColor =
        engine.phase === 'charging'
          ? engine.power > 0.85
            ? '#ef4444'
            : engine.power >= 0.5
            ? '#facc15'
            : '#ffffff'
          : '#ffffff';

      const pts = engine.getTrajectoryPreview();
      if (pts.length >= 17) {
        for (let i = 0; i <= 16; i++) {
          const cur = pts[i];
          const prev = pts[Math.max(0, i - 1)];
          const next = pts[Math.min(16, i + 1)];
          this.aimCurveTangent.set(next.x - prev.x, next.y - prev.y, next.z - prev.z);
          if (this.aimCurveTangent.lengthSq() < 1e-6) {
            this.aimCurveTangent.set(0, 0, -1);
          } else {
            this.aimCurveTangent.normalize();
          }
          // Lateral vector tilted subtly by curveHold so bending reads vividly in 3D
          this.aimCurveSide.crossVectors(this.aimCurveTangent, this.upAxisVec);
          if (this.aimCurveSide.lengthSq() < 1e-6) {
            this.aimCurveSide.set(1, 0, 0);
          } else {
            this.aimCurveSide.normalize();
          }
          const frac = i / 16;
          const halfWidth = 0.22 * (1 - frac * 0.68);
          const vIdx = i * 6;
          this.aimBeamPositions[vIdx] = cur.x - this.aimCurveSide.x * halfWidth;
          this.aimBeamPositions[vIdx + 1] = cur.y - this.aimCurveSide.y * halfWidth;
          this.aimBeamPositions[vIdx + 2] = cur.z - this.aimCurveSide.z * halfWidth;
          this.aimBeamPositions[vIdx + 3] = cur.x + this.aimCurveSide.x * halfWidth;
          this.aimBeamPositions[vIdx + 4] = cur.y + this.aimCurveSide.y * halfWidth;
          this.aimBeamPositions[vIdx + 5] = cur.z + this.aimCurveSide.z * halfWidth;
        }
        const posAttr = this.aimBeamMesh.geometry.getAttribute(
          'position'
        ) as THREE.BufferAttribute;
        posAttr.needsUpdate = true;

        const tip = pts[16];
        const prevTip = pts[14];
        this.aimDirVec.set(tip.x - prevTip.x, tip.y - prevTip.y, tip.z - prevTip.z);
        if (this.aimDirVec.lengthSq() < 1e-6) this.aimDirVec.set(0, 0, -1);
        this.aimDirVec.normalize();
        this.aimArrowHeadMesh.visible = true;
        this.aimArrowHeadMesh.position.set(tip.x, tip.y, Math.max(0.24, tip.z));
        this.aimArrowHeadMesh.quaternion.setFromUnitVectors(
          this.upAxisVec,
          this.aimDirVec
        );
        this.aimArrowMat.color.set(targetColor);
      } else {
        this.aimArrowHeadMesh.visible = false;
      }

      this.aimBeamMesh.visible = pts.length >= 17;
      (this.aimBeamMesh.material as THREE.MeshBasicMaterial).color.set(targetColor);

      this.aimRingMat.color.set(targetColor);
      this.aimDiscMat.color.set(targetColor);
      this.aimReticleGroup.visible = true;
      this.aimReticleGroup.position.set(engine.aimX, engine.aimY, 0.14);
      this.aimReticleGroup.rotation.z = -engine.curveHold * 0.55;
      const pulse = 1 + Math.sin(t * 7.5) * 0.09;
      this.aimReticleGroup.scale.set(pulse, pulse, 1);

      // Cache projected white arrow shaft + arrowhead screen coords for long-press detection
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.projectedArrowPts.length = 0;
      if (rect.width > 0 && rect.height > 0 && pts.length >= 17) {
        const sampleIdxs = [3, 6, 9, 12, 14, 16];
        for (const idx of sampleIdxs) {
          const sp = pts[idx];
          this.tempVec.set(sp.x, sp.y, sp.z).project(this.camera);
          if (this.tempVec.z <= 1) {
            this.projectedArrowPts.push({
              x: rect.left + (this.tempVec.x * 0.5 + 0.5) * rect.width,
              y: rect.top + (-this.tempVec.y * 0.5 + 0.5) * rect.height,
            });
          }
        }
      }
    } else {
      this.aimBeamMesh.visible = false;
      this.aimArrowHeadMesh.visible = false;
      this.aimReticleGroup.visible = false;
      this.projectedArrowPts.length = 0;
    }

    // 10b. Luminous Blue Goalkeeper Dive-Zone Highlight + Blue Goal Light (turns off after kick!)
    const showDiveHighlight =
      engine.role === 'save' &&
      engine.preselectedDive !== null &&
      (engine.phase === 'aiming' ||
        engine.phase === 'running' ||
        engine.phase === 'ball_flight');

    const glowAlpha = 0.56 + Math.sin(t * 7.5) * 0.12;
    this.diveZoneMeshes.forEach((entry, dir) => {
      const active = showDiveHighlight && engine.preselectedDive === dir;
      entry.group.visible = active;
      if (active) {
        entry.fillMat.opacity = glowAlpha;
        entry.edgeMat.opacity = 1.0;
      }
    });

    // 11. Render WebGL Scene
    this.renderer.render(this.scene, this.camera);

    // 12. Project Striker & Keeper World Heads to Screen %
    const showLabels =
      engine.phase !== 'winning_celebration' &&
      (engine.phase !== 'stadium_intro' || engine.stadiumIntroStep === 'pickup');
    if (showLabels) {
      engine.strikerLabelPos = this.projectToScreenPct(
        engine.strikerPos.x,
        engine.strikerPos.y + 1.94,
        engine.strikerPos.z
      );
      engine.keeperLabelPos = this.projectToScreenPct(
        engine.keeperPos.x,
        engine.keeperPos.y + 2.04,
        engine.keeperPos.z
      );
    } else {
      engine.strikerLabelPos = null;
      engine.keeperLabelPos = null;
    }
  }

  private applyWorldOffsetToWrapper(
    wrapper: THREE.Group,
    rootYaw: number,
    worldDx: number,
    worldDy: number,
    worldDz: number
  ) {
    const cosY = Math.cos(rootYaw);
    const sinY = Math.sin(rootYaw);
    wrapper.position.x += worldDx * cosY - worldDz * sinY;
    wrapper.position.z += worldDx * sinY + worldDz * cosY;
    wrapper.position.y += worldDy;
  }

  private enforceCustomCharacterBounds(
    ctrl: CustomCharacterController,
    root: THREE.Group,
    opts: {
      anchorXZ: boolean;
      bodyClearance: number;
      minWorldX?: number;
      maxWorldX?: number;
      minWorldZ?: number;
      maxWorldZ?: number;
    }
  ) {
    root.updateMatrixWorld(true);
    const yaw = root.rotation.y;

    // 1. Strip ANY residual animation XZ root-motion drift by locking character anchor back to root.position
    if (opts.anchorXZ) {
      let curAnchorX = root.position.x;
      let curAnchorZ = root.position.z;
      if (ctrl.anchorBone) {
        this.tempVec.setFromMatrixPosition(ctrl.anchorBone.matrixWorld);
        curAnchorX = this.tempVec.x;
        curAnchorZ = this.tempVec.z;
      } else if (ctrl.bones.length > 0) {
        let sx = 0;
        let sz = 0;
        for (let i = 0; i < ctrl.bones.length; i++) {
          this.tempVec.setFromMatrixPosition(ctrl.bones[i].matrixWorld);
          sx += this.tempVec.x;
          sz += this.tempVec.z;
        }
        curAnchorX = sx / ctrl.bones.length;
        curAnchorZ = sz / ctrl.bones.length;
      } else {
        this.tempBox.setFromObject(ctrl.wrapper);
        this.tempBox.getCenter(this.tempVec);
        curAnchorX = this.tempVec.x;
        curAnchorZ = this.tempVec.z;
      }
      const driftX = curAnchorX - root.position.x;
      const driftZ = curAnchorZ - root.position.z;
      if (Math.abs(driftX) > 0.005 || Math.abs(driftZ) > 0.005) {
        this.applyWorldOffsetToWrapper(ctrl.wrapper, yaw, -driftX, 0, -driftZ);
        root.updateMatrixWorld(true);
      }
    }

    // 2. Hard-clamp world playzone X/Z boundaries & guarantee y >= 0 floor clearance
    let worldShiftX = 0;
    let worldShiftZ = 0;
    let neededLift = 0;

    if (ctrl.bones.length > 0) {
      const footClearance = 0.03;
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (let i = 0; i < ctrl.bones.length; i++) {
        const b = ctrl.bones[i];
        if (ctrl.bones.length > 4 && /^(armature|root|skeleton|scene_root)$/i.test(b.name)) {
          continue;
        }
        this.tempVec.setFromMatrixPosition(b.matrixWorld);
        const isFoot = /foot|toe|heel|ankle|sole/i.test(b.name);
        const minAllowedY = isFoot ? footClearance : opts.bodyClearance;
        const deficitY = minAllowedY - this.tempVec.y;
        if (deficitY > neededLift) neededLift = deficitY;
        if (this.tempVec.x < minX) minX = this.tempVec.x;
        if (this.tempVec.x > maxX) maxX = this.tempVec.x;
        if (this.tempVec.z < minZ) minZ = this.tempVec.z;
        if (this.tempVec.z > maxZ) maxZ = this.tempVec.z;
      }
      if (opts.minWorldX !== undefined && minX < opts.minWorldX) {
        worldShiftX = opts.minWorldX - minX;
      } else if (opts.maxWorldX !== undefined && maxX > opts.maxWorldX) {
        worldShiftX = opts.maxWorldX - maxX;
      }
      if (opts.minWorldZ !== undefined && minZ < opts.minWorldZ) {
        worldShiftZ = opts.minWorldZ - minZ;
      } else if (opts.maxWorldZ !== undefined && maxZ > opts.maxWorldZ) {
        worldShiftZ = opts.maxWorldZ - maxZ;
      }
    } else {
      this.tempBox.setFromObject(ctrl.wrapper);
      if (this.tempBox.min.y < 0.02) {
        neededLift = 0.02 - this.tempBox.min.y;
      }
      if (opts.minWorldX !== undefined && this.tempBox.min.x < opts.minWorldX) {
        worldShiftX = opts.minWorldX - this.tempBox.min.x;
      } else if (opts.maxWorldX !== undefined && this.tempBox.max.x > opts.maxWorldX) {
        worldShiftX = opts.maxWorldX - this.tempBox.max.x;
      }
      if (opts.minWorldZ !== undefined && this.tempBox.min.z < opts.minWorldZ) {
        worldShiftZ = opts.minWorldZ - this.tempBox.min.z;
      } else if (opts.maxWorldZ !== undefined && this.tempBox.max.z > opts.maxWorldZ) {
        worldShiftZ = opts.maxWorldZ - this.tempBox.max.z;
      }
    }

    if (neededLift > 0 || worldShiftX !== 0 || worldShiftZ !== 0) {
      this.applyWorldOffsetToWrapper(ctrl.wrapper, yaw, worldShiftX, neededLift, worldShiftZ);
    }
  }

  private poseStriker(engine: PenaltyEngine, dt: number) {
    const rig = this.strikerRig;
    rig.root.position.set(
      engine.strikerPos.x,
      Math.max(0, engine.strikerPos.y),
      engine.strikerPos.z
    );

    if (this.strikerCustom) {
      const ctrl = this.strikerCustom;
      const primary = ctrl.actions.primary;
      const primaryDur = primary?.getClip().duration || 1.4;
      const impactFrac = ctrl.primaryImpactFrac;
      const impactTime = primaryDur * impactFrac;
      // Trim excess pre-run jogging on long clips so striker plants & strikes cleanly at ball
      const kickStartOffset = impactTime > 1.05 ? impactTime - 0.96 : 0;
      const effectivePreImpact = Math.max(0.24, impactTime - kickStartOffset);
      const strikeDur = engine.strikeDuration;
      const shotAimX = engine.getShotTargetX();
      const aimYawOffset = Math.max(
        -0.28,
        Math.min(0.28, -shotAimX * 0.055)
      );

      let targetYaw = -0.28 + engine.strikerBaseYaw;
      let targetLeanX = 0;
      let targetLeanZ = 0;
      let targetLiftY = 0;

      if (
        engine.phase === 'prematch_vs' ||
        engine.phase === 'prematch_lineups' ||
        engine.phase === 'stadium_intro' ||
        engine.phase === 'walk_up' ||
        engine.phase === 'place_ball'
      ) {
        targetYaw = 0;
        const isWalking =
          (engine.phase === 'stadium_intro' && engine.stadiumIntroStep === 'pickup') ||
          engine.phase === 'walk_up' ||
          engine.phase === 'place_ball';
        if (isWalking) {
          targetLiftY = Math.abs(Math.sin(engine.strikerKickCycle)) * 0.025;
          targetLeanX = -engine.strikerBend * 0.4 - 0.04;
        }
        if (isWalking && ctrl.actions.run) {
          this.switchCustomAction(ctrl, 'walk', ctrl.actions.run, { timeScale: 0.95 });
        } else if (ctrl.actions.idle) {
          this.switchCustomAction(ctrl, 'idle', ctrl.actions.idle);
        } else if (primary) {
          this.switchCustomAction(ctrl, 'hold', primary, {
            reset: true,
            pausedAtStart: true,
          });
        }
      } else if (engine.phase === 'running') {
        const isWindup = engine.strikerRunStage === 'kick_windup';
        targetYaw =
          -0.28 +
          engine.strikerBaseYaw +
          aimYawOffset * engine.strikerProgress +
          (isWindup ? Math.max(0, engine.strikerStrikeSwing) * 0.11 : 0);
        targetLeanX = isWindup ? 0.06 : -0.1;
        targetLeanZ = isWindup ? 0.085 : 0.02;

        const hasSeparateRun = Boolean(ctrl.actions.run);
        const runSwitchFrac = hasSeparateRun
          ? 0.54
          : impactFrac < 0.36
          ? Math.max(0.25, 1 - effectivePreImpact / strikeDur)
          : 0;

        if (engine.strikerProgress < runSwitchFrac) {
          if (ctrl.actions.run) {
            this.switchCustomAction(ctrl, 'run', ctrl.actions.run, { timeScale: 1.12 });
          } else {
            targetLiftY = Math.abs(Math.sin(engine.strikerKickCycle)) * 0.04;
            targetLeanX = -0.14;
            if (ctrl.actions.idle) {
              this.switchCustomAction(ctrl, 'idle', ctrl.actions.idle);
            } else if (primary) {
              this.switchCustomAction(ctrl, 'hold', primary, {
                reset: true,
                pausedAtStart: true,
              });
            }
          }
        } else if (primary) {
          const kickWindow = Math.max(0.24, strikeDur * (1 - runSwitchFrac));
          const smoothSpeed = Math.max(
            0.35,
            Math.min(2.6, effectivePreImpact / kickWindow)
          );
          this.switchCustomAction(ctrl, 'kick_play', primary, {
            reset: kickStartOffset === 0,
            startTime: kickStartOffset > 0 ? kickStartOffset : undefined,
            timeScale: smoothSpeed,
          });
          // Exact phase lock right before impact so custom boot strikes ball on exact launch millisecond
          if (isWindup && engine.strikerProgress >= 0.74) {
            const remaining = Math.max(0, (1 - engine.strikerProgress) * strikeDur);
            const targetClipTime = Math.max(kickStartOffset, impactTime - remaining);
            primary.time = THREE.MathUtils.lerp(primary.time, targetClipTime, 0.45);
          }
        }
      } else if (engine.phase === 'ball_flight' || engine.phase === 'result') {
        targetYaw = -0.16 + engine.strikerBaseYaw + aimYawOffset;
        targetLeanZ = engine.phase === 'ball_flight' ? 0.095 : 0.03;
        if (
          engine.phase === 'result' &&
          engine.playerReaction === 'celebrate' &&
          ctrl.actions.celebrate
        ) {
          targetLeanZ = 0;
          this.switchCustomAction(ctrl, 'celebrate', ctrl.actions.celebrate);
        } else if (primary) {
          if (ctrl.activeKey === 'kick_play') {
            ctrl.activeKey = 'kick_follow';
            primary.paused = false;
            primary.setEffectiveTimeScale(1.0);
          } else if (ctrl.activeKey !== 'kick_follow') {
            this.switchCustomAction(ctrl, 'kick_follow', primary, {
              startTime: impactTime,
              timeScale: 1.0,
            });
          }
          // Trim long post-kick jogging so striker settles after follow-through
          const maxFollowTime = Math.min(primaryDur - 0.04, impactTime + 0.55);
          if (primary.time >= maxFollowTime) {
            primary.paused = true;
          }
        } else if (engine.phase === 'result' && engine.playerReaction === 'celebrate') {
          targetLiftY = Math.abs(Math.sin(engine.crowdTime * 7)) * 0.22;
        }
      } else if (engine.phase === 'winning_celebration') {
        targetYaw = engine.matchWinner === 'player' ? 0.95 : -0.95;
        if (ctrl.actions.celebrate) {
          this.switchCustomAction(ctrl, 'win_celebrate', ctrl.actions.celebrate);
        } else if (ctrl.actions.idle) {
          this.switchCustomAction(ctrl, 'idle', ctrl.actions.idle);
        } else {
          targetLiftY = Math.abs(Math.sin(engine.crowdTime * 7.5)) * 0.24;
        }
      } else {
        targetYaw = -0.28 + engine.strikerBaseYaw + aimYawOffset * 0.45;
        if (ctrl.actions.idle) {
          this.switchCustomAction(ctrl, 'idle', ctrl.actions.idle);
        } else if (primary) {
          this.switchCustomAction(ctrl, 'hold', primary, {
            reset: true,
            pausedAtStart: true,
          });
        }
      }

      ctrl.wrapper.position.set(0, Math.max(0, targetLiftY), 0);
      ctrl.wrapper.rotation.x = THREE.MathUtils.damp(ctrl.wrapper.rotation.x, targetLeanX, 14, dt);
      ctrl.wrapper.rotation.z = THREE.MathUtils.damp(ctrl.wrapper.rotation.z, targetLeanZ, 14, dt);
      rig.root.rotation.y = THREE.MathUtils.damp(rig.root.rotation.y, targetYaw, 14, dt);
      ctrl.mixer.update(dt);
      this.enforceCustomCharacterBounds(ctrl, rig.root, {
        anchorXZ: true,
        bodyClearance: 0.13,
      });
      if (ctrl.kickingFootBone) {
        let contactWeight = 0;
        if (engine.phase === 'running' && engine.strikerRunStage === 'kick_windup') {
          contactWeight = Math.max(
            0,
            Math.min(1, (engine.strikerStageProgress - 0.5) / 0.42)
          );
        } else if (engine.phase === 'ball_flight') {
          contactWeight = Math.max(0, 1 - engine.getPhaseTime() / 0.16);
        }
        if (contactWeight > 0.01) {
          rig.root.updateMatrixWorld(true);
          this.tempVec.setFromMatrixPosition(ctrl.kickingFootBone.matrixWorld);
          const footDx = Math.max(-0.18, Math.min(0.18, engine.spotPos.x - this.tempVec.x));
          const footDz = Math.max(
            -0.14,
            Math.min(0.14, engine.spotPos.z + BALL_RADIUS * 0.55 - this.tempVec.z)
          );
          this.applyWorldOffsetToWrapper(
            ctrl.wrapper,
            rig.root.rotation.y,
            footDx * contactWeight,
            0,
            footDz * contactWeight
          );
        }
      }
      return;
    }

    const t = engine.crowdTime;

    // Neutral stance targets (angled slightly left of ball for natural right-foot curved strike)
    let rootRy = -0.28;
    let hipY = 0.94;
    let hipRx = 0;
    let hipRz = 0;
    let torsoRx = -0.05;
    let torsoRy = 0;
    let lShX = 0.16;
    let lShZ = -0.36;
    let rShX = 0.16;
    let rShZ = 0.36;
    let lElX = 0.42;
    let lElZ = 0;
    let rElX = 0.42;
    let rElZ = 0;
    let lHipX = 0.1;
    let lHipZ = -0.04;
    let rHipX = -0.1;
    let rHipZ = 0.04;
    let lKneeX = -0.08;
    let rKneeX = -0.08;
    let dampRate = 12;

    if (
      engine.phase === 'prematch_vs' ||
      engine.phase === 'prematch_lineups' ||
      engine.phase === 'stadium_intro' ||
      engine.phase === 'walk_up' ||
      engine.phase === 'place_ball'
    ) {
      rootRy = 0;
      if (engine.strikerBend > 0.05) {
        dampRate = 14;
        torsoRx = -engine.strikerBend * 0.72;
        hipY = 0.94 - engine.strikerBend * 0.24;
        lHipX = engine.strikerBend * 0.28;
        rHipX = engine.strikerBend * 0.28;
        lKneeX = -engine.strikerBend * 0.56;
        rKneeX = -engine.strikerBend * 0.56;
        lShX = 0.82;
        lShZ = -0.14;
        rShX = 0.82;
        rShZ = 0.14;
        lElX = 0.55;
        lElZ = 0.22;
        rElX = 0.55;
        rElZ = -0.22;
      } else {
        const isWalking =
          (engine.phase === 'stadium_intro' &&
            engine.stadiumIntroStep === 'pickup') ||
          engine.phase === 'walk_up' ||
          engine.phase === 'place_ball';
        const swing = isWalking ? Math.sin(engine.strikerKickCycle) * 0.4 : 0;
        lHipX = swing;
        rHipX = -swing;
        lKneeX = -Math.max(0, swing) * 0.52;
        rKneeX = -Math.max(0, -swing) * 0.52;
        hipY =
          0.94 +
          (isWalking ? Math.abs(Math.sin(engine.strikerKickCycle)) * 0.032 : 0);
        torsoRx = isWalking ? -0.06 : 0;
        torsoRy = isWalking ? Math.sin(engine.strikerKickCycle) * 0.04 : 0;

        if (engine.ballCarried) {
          lShX = 0.76;
          lShZ = -0.12;
          rShX = 0.76;
          rShZ = 0.12;
          lElX = 0.68;
          lElZ = 0.22;
          rElX = 0.68;
          rElZ = -0.22;
        } else {
          lShX = 0.12 - swing * 0.42;
          lShZ = -0.34;
          rShX = 0.12 + swing * 0.42;
          rShZ = 0.34;
          lElX = 0.4;
          rElX = 0.4;
        }
      }
    } else if (engine.phase === 'running') {
      dampRate = 18;
      if (engine.strikerRunStage === 'step_back') {
        // Quick realistic 1-step left sidestep opening up body angle while staying right in frame!
        const p = engine.strikerStageProgress;
        const stepArc = Math.sin(p * Math.PI);
        rootRy = -0.26 - 0.14 * p + engine.strikerBaseYaw;
        torsoRx = -0.07;
        torsoRy = 0.12 * p;
        hipRz = -0.07 * stepArc;
        lHipX = 0.14 + stepArc * 0.22;
        lHipZ = -0.22 - stepArc * 0.16;
        rHipX = -0.08;
        rHipZ = 0.06 + stepArc * 0.08;
        lKneeX = -0.24 - stepArc * 0.18;
        rKneeX = -0.14;
        lShX = 0.24;
        rShX = 0.2;
        lShZ = -0.44 - stepArc * 0.18;
        rShZ = 0.42;
        lElX = 0.52;
        rElX = 0.52;
        hipY = 0.92 + stepArc * 0.035;
      } else if (engine.strikerRunStage === 'sprint') {
        // Curved athletic acceleration sprint from left side toward the penalty spot
        rootRy = -0.28 + engine.strikerBaseYaw;
        const swing = Math.sin(engine.strikerKickCycle) * 0.64;
        torsoRx = -0.18;
        torsoRy = -Math.sin(engine.strikerKickCycle) * 0.08;
        lHipX = swing;
        rHipX = -swing;
        lKneeX = -Math.max(0, swing) * 0.78 - 0.06;
        rKneeX = -Math.max(0, -swing) * 0.78 - 0.06;
        lShX = 0.16 - swing * 0.52;
        rShX = 0.16 + swing * 0.52;
        lShZ = -0.4;
        rShZ = 0.4;
        lElX = 0.72;
        rElX = 0.72;
        hipY = 0.92 + Math.abs(Math.sin(engine.strikerKickCycle)) * 0.05;
      } else {
        // Stage 3: Left plant foot beside ball + natural curling body lean + whip RIGHT leg across!
        const s = engine.strikerStrikeSwing; // -1..+0.95
        rootRy = -0.30 + Math.max(0, s) * 0.12 + engine.strikerBaseYaw;
        hipY = 0.88;
        hipRz = s > 0 ? 0.17 : -0.06;
        torsoRx = -0.06 + Math.max(0, s) * 0.18;
        torsoRy = s * 0.28;

        // Left plant leg firmly planted left of the ball
        lHipX = 0.24;
        lHipZ = 0.08;
        lKneeX = -0.36;

        // Right kicking leg cocks back on s < 0 then whips cleanly across the ball on s > 0
        if (s < 0) {
          rHipX = s * 1.1;
          rKneeX = -0.95 * Math.abs(s) - 0.15;
          rHipZ = 0.08;
        } else {
          rHipX = s * 1.08;
          rKneeX = -0.16 - Math.max(0, 1 - s) * 0.35;
          rHipZ = -s * 0.22;
        }

        // Counter-balance arms (left arm flares outward cleanly during right-foot whip)
        lShX = 0.28 + Math.max(0, s) * 0.2;
        lShZ = -0.92;
        rShX = -s * 0.46;
        rShZ = 0.52;
        lElX = 0.38;
        rElX = 0.46;
      }
    } else if (engine.phase === 'ball_flight') {
      dampRate = 12;
      rootRy = -0.18 + engine.strikerBaseYaw;
      hipRz = 0.12;
      torsoRx = 0.12;
      torsoRy = 0.26;
      hipY = 0.92;
      lHipX = -0.14;
      rHipX = 0.94;
      rHipZ = -0.22;
      lKneeX = -0.18;
      rKneeX = -0.22;
      lShX = 0.24;
      lShZ = -0.84;
      rShX = 0.22;
      rShZ = 0.58;
    } else if (engine.phase === 'winning_celebration') {
      dampRate = 10;
      const strikerWon =
        (engine.role === 'shoot') === ((engine.matchWinner || 'player') === 'player');
      if (strikerWon) {
        const p = Math.min(1, engine.getPhaseTime() / 5.5);
        const baseYaw = engine.matchWinner === 'player' ? 0.95 : -0.95;
        rootRy = baseYaw;
        if (p < 0.42) {
          const swing = Math.sin(engine.strikerKickCycle) * 0.65;
          hipY = 0.93 + Math.abs(Math.sin(engine.strikerKickCycle)) * 0.055;
          torsoRx = -0.14;
          lHipX = swing;
          rHipX = -swing;
          lKneeX = -Math.max(0, swing) * 0.72;
          rKneeX = -Math.max(0, -swing) * 0.72;
          lShX = 0.25;
          lShZ = -2.35;
          rShX = 0.25;
          rShZ = 2.35;
        } else if (engine.celebrationStyle === 'siuuu') {
          if (p < 0.62) {
            // Iconic mid-air 180-deg Siuuu spin jump!
            const jumpK = (p - 0.42) / 0.2;
            rootRy = baseYaw + jumpK * Math.PI;
            hipY = 0.95 + Math.sin(jumpK * Math.PI) * 0.75;
            lShX = 0.45;
            lShZ = -2.35;
            rShX = 0.45;
            rShZ = 2.35;
            lKneeX = -0.45;
            rKneeX = -0.45;
          } else {
            // Grounded Siuuu landing stance: wide legs, arms swept back & downward, chest proud!
            rootRy = baseYaw + Math.PI;
            hipY = 0.86;
            torsoRx = 0.14;
            lHipX = 0.15;
            rHipX = -0.15;
            lHipZ = -0.34;
            rHipZ = 0.34;
            lKneeX = -0.24;
            rKneeX = -0.24;
            lShX = -0.58;
            lShZ = -0.92;
            rShX = -0.58;
            rShZ = 0.92;
            lElX = 0.15;
            rElX = 0.15;
          }
        } else if (engine.celebrationStyle === 'messi') {
          // Messi sky-pointing celebration: both arms raised straight up toward the floodlights
          hipY = 0.94 + Math.sin(t * 2.4) * 0.02;
          torsoRx = 0.18;
          lShX = 2.85;
          lShZ = -0.18;
          rShX = 2.85;
          rShZ = 0.18;
          lElX = 0.08;
          rElX = 0.08;
          lHipX = 0.08;
          rHipX = -0.08;
        } else {
          // Mohamed Salah Sujood bow then calm arms-open salute
          if (p < 0.72) {
            hipY = 0.42;
            hipRx = 0.65;
            torsoRx = -1.05;
            lHipX = 1.15;
            rHipX = 1.15;
            lKneeX = -1.85;
            rKneeX = -1.85;
            lShX = 1.45;
            lShZ = -0.16;
            rShX = 1.45;
            rShZ = 0.16;
            lElX = 0.4;
            rElX = 0.4;
          } else {
            hipY = 0.94;
            torsoRx = 0.1;
            lShX = 0.22;
            lShZ = -1.45;
            rShX = 0.22;
            rShZ = 1.45;
          }
        }
      } else {
        // Defeated kicker collapses sitting on the turf in disappointment!
        rootRy = -0.15 + engine.strikerBaseYaw;
        hipY = 0.28;
        hipRx = -0.18;
        torsoRx = -0.46;
        lHipX = 1.24;
        rHipX = 1.12;
        lHipZ = -0.14;
        rHipZ = 0.14;
        lKneeX = -1.42;
        rKneeX = -0.92;
        lShX = 0.88;
        lShZ = -0.3;
        rShX = 0.88;
        rShZ = 0.3;
        lElX = 1.32;
        rElX = 1.32;
      }
    } else if (engine.phase === 'result') {
      dampRate = 10;
      rootRy = -0.18 + engine.strikerBaseYaw;
      if (engine.playerReaction === 'celebrate') {
        const jump = Math.abs(Math.sin(t * 7.2)) * 0.26;
        hipY = 0.94 + jump;
        lShX = 0.22;
        lShZ = -2.42;
        rShX = 0.22;
        rShZ = 2.42;
        torsoRx = 0.12;
      } else if (engine.playerReaction === 'disappointed') {
        torsoRx = -0.38;
        hipY = 0.84;
        lShX = 0.72;
        lShZ = -0.34;
        rShX = 0.72;
        rShZ = 0.34;
        lElX = 1.32;
        rElX = 1.32;
      }
    } else {
      // Crisp poised penalty readiness stance slightly left of ball facing goal with subtle breathing
      const breathe = Math.sin(t * 3.5) * 0.02;
      rootRy = -0.28 + engine.strikerBaseYaw;
      hipY = 0.94 + breathe;
      torsoRx = -0.06;
      lHipX = 0.16;
      rHipX = -0.16;
      lShX = 0.18;
      lShZ = -0.38;
      rShX = 0.18;
      rShZ = 0.38;
      lElX = 0.45;
      rElX = 0.45;
    }

    rig.root.rotation.y = THREE.MathUtils.damp(rig.root.rotation.y, rootRy, dampRate, dt);
    rig.hips.position.y = THREE.MathUtils.damp(rig.hips.position.y, hipY, dampRate, dt);
    rig.hips.rotation.z = THREE.MathUtils.damp(rig.hips.rotation.z, hipRz, dampRate, dt);
    rig.hips.rotation.x = THREE.MathUtils.damp(rig.hips.rotation.x, hipRx, dampRate, dt);
    rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, torsoRx, dampRate, dt);
    rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, torsoRy, dampRate, dt);
    rig.leftShoulder.rotation.set(
      THREE.MathUtils.damp(rig.leftShoulder.rotation.x, lShX, dampRate, dt),
      0,
      THREE.MathUtils.damp(rig.leftShoulder.rotation.z, lShZ, dampRate, dt)
    );
    rig.rightShoulder.rotation.set(
      THREE.MathUtils.damp(rig.rightShoulder.rotation.x, rShX, dampRate, dt),
      0,
      THREE.MathUtils.damp(rig.rightShoulder.rotation.z, rShZ, dampRate, dt)
    );
    rig.leftElbow.rotation.set(
      THREE.MathUtils.damp(rig.leftElbow.rotation.x, lElX, dampRate, dt),
      0,
      THREE.MathUtils.damp(rig.leftElbow.rotation.z, lElZ, dampRate, dt)
    );
    rig.rightElbow.rotation.set(
      THREE.MathUtils.damp(rig.rightElbow.rotation.x, rElX, dampRate, dt),
      0,
      THREE.MathUtils.damp(rig.rightElbow.rotation.z, rElZ, dampRate, dt)
    );
    rig.leftHip.rotation.set(
      THREE.MathUtils.damp(rig.leftHip.rotation.x, lHipX, dampRate, dt),
      0,
      THREE.MathUtils.damp(rig.leftHip.rotation.z, lHipZ, dampRate, dt)
    );
    rig.rightHip.rotation.set(
      THREE.MathUtils.damp(rig.rightHip.rotation.x, rHipX, dampRate, dt),
      0,
      THREE.MathUtils.damp(rig.rightHip.rotation.z, rHipZ, dampRate, dt)
    );
    rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, lKneeX, dampRate, dt);
    rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, rKneeX, dampRate, dt);
  }

  private poseKeeper(engine: PenaltyEngine, dt: number) {
    const rig = this.keeperRig;
    const hasCustomAnim = Boolean(this.keeperCustom?.actions.primary);
    const keeperRootY = hasCustomAnim
      ? Math.max(0, engine.keeperPos.y * 0.66)
      : Math.max(0, engine.keeperPos.y);

    if (!this.keeperCustom) {
      rig.root.rotation.y = Math.PI;
    }
    rig.root.position.set(
      engine.keeperPos.x,
      keeperRootY,
      engine.keeperPos.z
    );

    if (this.keeperCustom) {
      const ctrl = this.keeperCustom;
      const primary = ctrl.actions.primary;
      const primaryDur = primary?.getClip().duration || 1.3;
      const peakDiveFrac = 0.48;
      let targetMirrorX = 1;
      let targetTiltZ = 0;
      let targetYaw = Math.PI;

      if (engine.phase === 'winning_celebration') {
        const keeperWon =
          (engine.role === 'save') === ((engine.matchWinner || 'player') === 'player');
        if (keeperWon) {
          targetYaw = engine.matchWinner === 'player' ? -0.95 : 0.95;
        }
        if (keeperWon && ctrl.actions.celebrate) {
          this.switchCustomAction(ctrl, 'win_celebrate', ctrl.actions.celebrate);
        } else if (ctrl.actions.idle) {
          this.switchCustomAction(ctrl, 'idle', ctrl.actions.idle);
        }
      } else if (
        engine.keeperDiveDir &&
        (engine.phase === 'ball_flight' || engine.phase === 'result')
      ) {
        const dxTarget = engine.keeperTarget.x - engine.keeperDiveStartX;
        const p = Math.min(1, engine.keeperDiveProgress);
        if (Math.abs(dxTarget) >= 0.45) {
          const desiredWorldSign = dxTarget > 0 ? 1 : -1;
          targetYaw = Math.PI - desiredWorldSign * 0.16;
          if (ctrl.naturalDiveWorldSign !== 0) {
            targetMirrorX = desiredWorldSign === ctrl.naturalDiveWorldSign ? 1 : -1;
            targetTiltZ = desiredWorldSign * 0.12 * Math.sin(p * Math.PI * 0.72);
          } else {
            targetTiltZ = desiredWorldSign * 0.48 * Math.sin(p * Math.PI * 0.72);
          }
        }

        if (
          engine.phase === 'result' &&
          engine.getPhaseTime() >= 0.72 &&
          engine.keeperReaction === 'celebrate' &&
          ctrl.actions.celebrate
        ) {
          targetTiltZ = 0;
          targetYaw = Math.PI;
          this.switchCustomAction(ctrl, 'save_celebrate', ctrl.actions.celebrate);
        } else if (primary) {
          if (engine.phase === 'ball_flight') {
            const estFlightDur = 0.36;
            const diveSpeed = Math.max(
              0.75,
              Math.min(2.6, (primaryDur * peakDiveFrac) / estFlightDur)
            );
            this.switchCustomAction(ctrl, 'dive_play', primary, {
              reset: true,
              timeScale: diveSpeed,
            });
          } else if (ctrl.activeKey === 'dive_play') {
            ctrl.activeKey = 'dive_land';
            primary.paused = false;
            primary.setEffectiveTimeScale(1.0);
          } else if (ctrl.activeKey !== 'dive_land') {
            this.switchCustomAction(ctrl, 'dive_land', primary, {
              startTime: primaryDur * peakDiveFrac,
              timeScale: 1.0,
            });
          }
        }
      } else if (ctrl.actions.idle) {
        this.switchCustomAction(ctrl, 'idle', ctrl.actions.idle);
      } else if (primary) {
        this.switchCustomAction(ctrl, 'hold', primary, {
          reset: true,
          pausedAtStart: true,
        });
      }

      ctrl.wrapper.position.set(0, 0, 0);
      ctrl.wrapper.scale.x = targetMirrorX;
      ctrl.wrapper.rotation.z = THREE.MathUtils.damp(ctrl.wrapper.rotation.z, targetTiltZ, 15, dt);
      rig.root.rotation.y = THREE.MathUtils.damp(rig.root.rotation.y, targetYaw, 15, dt);
      ctrl.mixer.update(dt);
      const keepInsideGoal = engine.phase !== 'winning_celebration';
      this.enforceCustomCharacterBounds(ctrl, rig.root, {
        anchorXZ: true,
        bodyClearance: 0.14,
        minWorldX: keepInsideGoal ? -GOAL_HALF_W + 0.14 : undefined,
        maxWorldX: keepInsideGoal ? GOAL_HALF_W - 0.14 : undefined,
        minWorldZ: keepInsideGoal ? -GOAL_DEPTH + 0.32 : undefined,
        maxWorldZ: keepInsideGoal ? 0.72 : undefined,
      });
      return;
    }

    rig.root.rotation.y = Math.PI;
    const t = engine.crowdTime;

    let hipY = 0.85;
    let hipRx = 0;
    let hipRz = 0;
    let torsoRx = -0.18;
    let lShX = 0.48;
    let lShZ = -0.68;
    let rShX = 0.48;
    let rShZ = 0.68;
    let lElX = 0.68;
    let rElX = 0.68;
    let lHipX = 0.32;
    let lHipZ = 0;
    let rHipX = 0.32;
    let rHipZ = 0;
    let lKneeX = -0.48;
    let rKneeX = -0.48;
    let dampRate = 14;

    if (engine.phase === 'winning_celebration') {
      dampRate = 9;
      const keeperWon =
        (engine.role === 'save') === ((engine.matchWinner || 'player') === 'player');
      if (keeperWon) {
        rig.root.rotation.y = engine.matchWinner === 'player' ? -0.95 : 0.95;
        hipY = 0.94 + Math.abs(Math.sin(t * 7.8)) * 0.28;
        torsoRx = 0.12;
        lHipX = 0;
        rHipX = 0;
        lKneeX = 0;
        rKneeX = 0;
        lShX = 0.22;
        lShZ = -2.48;
        rShX = 0.22;
        rShZ = 2.48;
        lElX = 0.22;
        rElX = 0.22;
      } else {
        // Defeated keeper lies flat on the goalmouth turf!
        hipY = 0.16;
        hipRx = 1.48;
        torsoRx = 0.06;
        lHipX = 0.05;
        rHipX = -0.05;
        lHipZ = -0.08;
        rHipZ = 0.08;
        lKneeX = -0.08;
        rKneeX = -0.08;
        lShX = 1.25;
        lShZ = -0.48;
        rShX = 1.25;
        rShZ = 0.48;
        lElX = 0.35;
        rElX = 0.35;
      }
    } else if (
      engine.keeperDiveDir &&
      (engine.phase === 'ball_flight' || engine.phase === 'result')
    ) {
      dampRate = 18;
      const p = Math.min(1, engine.keeperDiveProgress);
      const dxTarget = engine.keeperTarget.x - engine.keeperDiveStartX;
      const isCenterTight =
        engine.keeperDiveDir === 'center' && Math.abs(dxTarget) < 0.72;
      const turfBlend =
        engine.phase === 'result'
          ? Math.max(0, Math.min(1, (engine.getPhaseTime() - 0.08) / 0.26))
          : 0;
      const inPostRecovery =
        engine.phase === 'result' && engine.getPhaseTime() >= 0.72;

      if (inPostRecovery && engine.keeperReaction !== 'none') {
        dampRate = 9;
        if (engine.keeperReaction === 'celebrate') {
          hipY = 0.94 + Math.abs(Math.sin(t * 7)) * 0.22;
          torsoRx = 0.1;
          lHipX = 0;
          rHipX = 0;
          lKneeX = 0;
          rKneeX = 0;
          lShX = 0.2;
          lShZ = -2.42;
          rShX = 0.2;
          rShZ = 2.42;
          lElX = 0.25;
          rElX = 0.25;
        } else {
          hipY = 0.78;
          torsoRx = -0.4;
          lHipX = 0.15;
          rHipX = 0.15;
          lKneeX = -0.25;
          rKneeX = -0.25;
          lShX = 0.35;
          lShZ = -0.35;
          rShX = 0.35;
          rShZ = 0.35;
          lElX = 1.25;
          rElX = 1.25;
        }
      } else if (isCenterTight) {
        const highReach = engine.keeperTarget.y > 1.2;
        hipY = highReach ? 0.96 + Math.sin(p * Math.PI) * 0.28 : 0.72 - p * 0.12;
        hipRz = (dxTarget / 0.75) * 0.32 * p;
        torsoRx = highReach ? 0.08 : -0.26;
        lShX = 0.42;
        rShX = 0.42;
        lShZ = -0.55 - (highReach ? 1.85 : 0.75) * p;
        rShZ = 0.55 + (highReach ? 1.85 : 0.75) * p;
        lElX = 0.28;
        rElX = 0.28;
        lHipX = highReach ? -0.1 : 0.35;
        rHipX = highReach ? -0.1 : 0.35;
        lHipZ = -0.28 * p;
        rHipZ = 0.28 * p;
        lKneeX = highReach ? -0.22 : -0.55;
        rKneeX = highReach ? -0.22 : -0.55;
      } else {
        // Any-angle directional dive with smooth airborne stretch & grounded turf cushion
        const tiltSign = dxTarget < 0 ? -1 : 1;
        const hRatio = Math.max(
          0,
          Math.min(1, (engine.keeperTarget.y - 0.3) / 1.4)
        );
        const airTilt = 1.42 - hRatio * 0.34;
        const targetTilt = airTilt + (1.48 - airTilt) * turfBlend;
        const airHipY = Math.max(0.28, 0.84 - p * (0.48 - hRatio * 0.3));

        hipY = airHipY + (0.28 - airHipY) * turfBlend;
        hipRz = tiltSign * targetTilt * p;
        hipRx = 0.06 + 0.06 * turfBlend;
        torsoRx = -0.06;

        // Lead shoulder & trailing shoulder stretch cleanly overhead toward the ball
        lShX = 0.34 * p;
        rShX = 0.34 * p;
        lShZ = -0.35 - 2.38 * p;
        rShZ = 0.35 + 2.38 * p;
        lElX = 0.18;
        rElX = 0.18;

        // Lead leg straightens while trailing knee tucks naturally along the flight arc
        if (tiltSign < 0) {
          lHipX = -0.08 * p;
          lKneeX = -0.12 * p;
          rHipX = 0.26 * p;
          rKneeX = -0.56 * p;
        } else {
          rHipX = -0.08 * p;
          rKneeX = -0.12 * p;
          lHipX = 0.26 * p;
          lKneeX = -0.56 * p;
        }
        lHipZ = -0.08 * p;
        rHipZ = 0.08 * p;
      }
    } else {
      // Energetic Ready Crouched Stance with Subtle Lateral Sway & Raised Gloved Hands
      const bounce = Math.abs(Math.sin(engine.keeperIdlePhase)) * 0.045;
      const sway = Math.sin(engine.keeperIdlePhase * 0.5) * 0.06;
      hipY = 0.85 + bounce;
      hipRz = sway;
      torsoRx = -0.18;
      lHipX = 0.32;
      rHipX = 0.32;
      lKneeX = -0.48;
      rKneeX = -0.48;
      lShX = 0.48;
      lShZ = -0.7;
      rShX = 0.48;
      rShZ = 0.7;
      lElX = 0.68;
      rElX = 0.68;
    }

    rig.hips.position.y = THREE.MathUtils.damp(rig.hips.position.y, hipY, dampRate, dt);
    rig.hips.rotation.x = THREE.MathUtils.damp(rig.hips.rotation.x, hipRx, dampRate, dt);
    rig.hips.rotation.z = THREE.MathUtils.damp(rig.hips.rotation.z, hipRz, dampRate, dt);
    rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, torsoRx, dampRate, dt);
    rig.leftShoulder.rotation.set(
      THREE.MathUtils.damp(rig.leftShoulder.rotation.x, lShX, dampRate, dt),
      0,
      THREE.MathUtils.damp(rig.leftShoulder.rotation.z, lShZ, dampRate, dt)
    );
    rig.rightShoulder.rotation.set(
      THREE.MathUtils.damp(rig.rightShoulder.rotation.x, rShX, dampRate, dt),
      0,
      THREE.MathUtils.damp(rig.rightShoulder.rotation.z, rShZ, dampRate, dt)
    );
    rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, lElX, dampRate, dt);
    rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, rElX, dampRate, dt);
    rig.leftHip.rotation.set(
      THREE.MathUtils.damp(rig.leftHip.rotation.x, lHipX, dampRate, dt),
      0,
      THREE.MathUtils.damp(rig.leftHip.rotation.z, lHipZ, dampRate, dt)
    );
    rig.rightHip.rotation.set(
      THREE.MathUtils.damp(rig.rightHip.rotation.x, rHipX, dampRate, dt),
      0,
      THREE.MathUtils.damp(rig.rightHip.rotation.z, rHipZ, dampRate, dt)
    );
    rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, lKneeX, dampRate, dt);
    rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, rKneeX, dampRate, dt);
  }

  private projectToScreenPct(
    wx: number,
    wy: number,
    wz: number
  ): { x: number; y: number } | null {
    this.tempVec.set(wx, wy, wz);
    this.tempVec.project(this.camera);
    if (this.tempVec.z > 1) return null;
    const x = (this.tempVec.x * 0.5 + 0.5) * 100;
    const y = (-this.tempVec.y * 0.5 + 0.5) * 100;
    if (x < 3 || x > 97 || y < 3 || y > 95) return null;
    return { x, y };
  }

  public dispose() {
    this.disposed = true;
    window.removeEventListener(CUSTOM_MODELS_UPDATED_EVENT, this.onCustomModelsUpdatedBound);
    this.disposeCustomCharacter('shooter');
    this.disposeCustomCharacter('keeper');
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredBound);
    this.envRT.dispose();
    this.pmremGen.dispose();
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
        disposedGeos.add(mesh.geometry);
        mesh.geometry.dispose();
      }
      const mat = mesh.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => {
          if (!disposedMats.has(m)) {
            disposedMats.add(m);
            m.dispose();
          }
        });
      } else if (mat && !disposedMats.has(mat)) {
        disposedMats.add(mat);
        mat.dispose();
      }
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
