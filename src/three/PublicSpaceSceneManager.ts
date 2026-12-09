import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PARK_CITIZENS } from '../data/officeData';
import { InteractionTarget, ParkCitizenProfile } from '../types/game';
import { audioSynth } from '../utils/audioSynth';
import {
  CharacterRig,
  createCharacterModel,
  createRoundedBoxGeometry,
} from './models';
import { NavColliderBox, OfficeNavMesh } from './navmesh';
import { SceneCallbacks, SceneHoverInfo } from './OfficeSceneManager';
import { createContactShadowTexture } from './textures';

interface ParticleItem {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  active: boolean;
}

interface FloatingStatPopupItem {
  sprite: THREE.Sprite;
  life: number;
  maxLife: number;
  active: boolean;
}

interface PublicInteractable {
  mesh: THREE.Object3D;
  type:
    | 'ps_neighborhood_exit'
    | 'ps_jogging'
    | 'ps_bench'
    | 'ps_citizen'
    | 'ps_warteg'
    | 'ps_swalayan';
  id: string;
  label: string;
  actionHint: string;
  hoverLabel: string;
  interactPos: THREE.Vector3;
  lookTarget: THREE.Vector3;
  citizenRuntime?: CitizenRuntime;
}

interface CitizenRuntime {
  profile: ParkCitizenProfile;
  rig: CharacterRig;
  shadow: THREE.Mesh;
  pos: THREE.Vector3;
  yaw: number;
  waypointIdx: number;
  waitTimer: number;
  walkCycle: number;
}

const PUBLIC_SPACE_BOUNDS = { minX: -8.6, maxX: 10.6, minZ: -6.8, maxZ: 6.7 };
const SPAWN_ENTRANCE: [number, number, number] = [-5.4, 0, -4.65];

const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _groundHit = new THREE.Vector3();
const _tempColor = new THREE.Color();
const _daySky = new THREE.Color('#dbeafe');
const _dawnSky = new THREE.Color('#fde68a');
const _nightSky = new THREE.Color('#0f172a');
const _dayKey = new THREE.Color('#fff5e4');
const _dawnKey = new THREE.Color('#fdba74');
const _nightKey = new THREE.Color('#64748b');

export class PublicSpaceSceneManager {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private timer = new THREE.Timer();
  private isSoftwareGl = false;
  private frameId = 0;
  private disposed = false;

  private keyLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private wartegLight!: THREE.PointLight;
  private swalayanLight!: THREE.PointLight;
  private streetLights: THREE.PointLight[] = [];
  private lampBulbMats: THREE.MeshStandardMaterial[] = [];
  private portalRings: THREE.Mesh[] = [];

  private playerRig!: CharacterRig;
  private playerPos = new THREE.Vector3(...SPAWN_ENTRANCE);
  private playerYaw = 0.6;
  private playerCheerTimer = 0;
  private isJoggingTrackActive = false;
  private joggingAngle = 0;
  private joggingReturnPos = new THREE.Vector3(5.15, 0, 3.85);
  private waypointQueue: THREE.Vector3[] = [];
  private waypointSegStart = new THREE.Vector3();
  private waypointSegEnd: THREE.Vector3 | null = null;
  private waypointSegProgress = 0;
  private waypointSegLength = 1;
  private waypointOnComplete: (() => void) | null = null;

  private keysHeld: Record<string, boolean> = {};
  private stepSoundAccum = 0;
  private walkCycleTime = 0;

  private obstacles: NavColliderBox[] = [];
  private navMesh!: OfficeNavMesh;
  private interactables: PublicInteractable[] = [];
  private citizens: CitizenRuntime[] = [];
  private raycaster = new THREE.Raycaster();
  private particles: ParticleItem[] = [];
  private popupPool: FloatingStatPopupItem[] = [];
  private popupTexCache = new Map<string, THREE.CanvasTexture>();

  private clickRing!: THREE.Mesh;
  private clickRingLife = 0;

  private cameraMode: 'title' | 'playing' = 'playing';
  private inputEnabled = true;
  private cameraYawOffset = Math.PI * 0.22;
  private cameraPitchAngle = 0.62;
  private cameraZoomFactor = 1.08;
  private isDraggingCamera = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private pointerDownPos = { x: 0, y: 0 };
  private activePointers = new Map<number, { x: number; y: number }>();
  private pinchActive = false;
  private pinchLastDist = 0;
  private virtualStickX = 0;
  private virtualStickZ = 0;
  private isCoarsePointer = false;

  private currentNearest: InteractionTarget | null = null;
  private currentHoverId: string | null = null;
  private currentLookAt = new THREE.Vector3(0, 0.85, 0);

  constructor(container: HTMLElement, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.init();
  }

  private detectSoftwareGl(): boolean {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  }

  private computeAdaptiveFov(aspect: number): number {
    if (aspect < 0.78) return 44;
    if (aspect < 1.05) return 36;
    return 30;
  }

  private createLabelTexture(
    title: string,
    accentHex: string,
    width = 320
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = 68;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.beginPath();
    ctx.roundRect(8, 8, canvas.width - 16, canvas.height - 16, 16);
    ctx.fill();

    ctx.lineWidth = 2.5;
    ctx.strokeStyle = accentHex;
    ctx.stroke();

    ctx.font = '700 21px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, canvas.width / 2, canvas.height / 2 + 1);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createSignboardTexture(
    text: string,
    bgHex: string,
    textHex: string,
    borderHex: string
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 96;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = bgHex;
    ctx.beginPath();
    ctx.roundRect(4, 4, canvas.width - 8, canvas.height - 8, 14);
    ctx.fill();

    ctx.lineWidth = 5;
    ctx.strokeStyle = borderHex;
    ctx.stroke();

    ctx.font = '800 30px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = textHex;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createTreeMesh(
    scale = 1,
    canopyHex = 0x4d9b4a,
    tiered = false
  ): THREE.Group {
    const group = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13 * scale, 0.2 * scale, 1.35 * scale, 10),
      new THREE.MeshStandardMaterial({ color: 0x785032, roughness: 0.85 })
    );
    trunk.position.y = 0.67 * scale;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    group.add(trunk);

    const leafMat = new THREE.MeshStandardMaterial({
      color: canopyHex,
      roughness: 0.78,
    });

    if (tiered) {
      const tiers: [number, number][] = [
        [1.45 * scale, 0.72 * scale],
        [1.98 * scale, 0.56 * scale],
        [2.42 * scale, 0.38 * scale],
      ];
      for (const [py, r] of tiers) {
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leafMat);
        puff.position.set(0, py, 0);
        puff.castShadow = true;
        puff.receiveShadow = true;
        group.add(puff);
      }
    } else {
      const puffOffsets: [number, number, number, number][] = [
        [0, 1.72 * scale, 0, 0.78 * scale],
        [-0.38 * scale, 1.48 * scale, 0.22 * scale, 0.52 * scale],
        [0.4 * scale, 1.52 * scale, -0.2 * scale, 0.5 * scale],
      ];
      for (const [px, py, pz, r] of puffOffsets) {
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leafMat);
        puff.position.set(px, py, pz);
        puff.castShadow = true;
        puff.receiveShadow = true;
        group.add(puff);
      }
    }
    return group;
  }

  private createStreetLamp(x: number, z: number) {
    const lampGroup = new THREE.Group();
    const poleMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.55,
      roughness: 0.4,
    });
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.08, 2.55, 10),
      poleMat
    );
    pole.position.set(x, 1.275, z);
    pole.castShadow = true;
    lampGroup.add(pole);

    const lanternHead = new THREE.Mesh(
      createRoundedBoxGeometry(0.28, 0.22, 0.28, 0.03),
      poleMat
    );
    lanternHead.position.set(x, 2.65, z);
    lampGroup.add(lanternHead);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });
    this.lampBulbMats.push(bulbMat);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 12), bulbMat);
    bulb.position.set(x, 2.5, z);
    lampGroup.add(bulb);

    const light = new THREE.PointLight(0xfde68a, 0.35, 8.2, 1.7);
    light.position.set(x, 2.42, z);
    lampGroup.add(light);
    this.streetLights.push(light);

    this.scene.add(lampGroup);
  }

  private createWoodenBenchMesh(): THREE.Group {
    const g = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0xa16236,
      roughness: 0.72,
    });
    const legMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.45,
      roughness: 0.5,
    });

    const seat = new THREE.Mesh(
      createRoundedBoxGeometry(1.42, 0.1, 0.5, 0.02),
      woodMat
    );
    seat.position.set(0, 0.42, 0);
    seat.castShadow = true;
    seat.receiveShadow = true;
    g.add(seat);

    const backrest = new THREE.Mesh(
      createRoundedBoxGeometry(1.42, 0.38, 0.09, 0.02),
      woodMat
    );
    backrest.position.set(0, 0.72, -0.2);
    backrest.rotation.x = -0.14;
    backrest.castShadow = true;
    g.add(backrest);

    for (const lx of [-0.56, 0.56]) {
      for (const lz of [-0.18, 0.18]) {
        const leg = new THREE.Mesh(
          createRoundedBoxGeometry(0.08, 0.4, 0.08, 0.01),
          legMat
        );
        leg.position.set(lx, 0.2, lz);
        leg.castShadow = true;
        g.add(leg);
      }
    }
    return g;
  }

  private createFlowerPatch(x: number, z: number) {
    const group = new THREE.Group();
    const bushMat = new THREE.MeshStandardMaterial({
      color: 0x3f8f46,
      roughness: 0.85,
    });
    const flowerColors = [0xf43f5e, 0xfacc15, 0xfb923c, 0xa855f7];
    for (let i = 0; i < 4; i++) {
      const ox = ((i % 2) - 0.5) * 0.48;
      const oz = (Math.floor(i / 2) - 0.5) * 0.42;
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 0), bushMat);
      leaf.position.set(x + ox, 0.12, z + oz);
      leaf.castShadow = true;
      group.add(leaf);

      const bloom = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 8, 8),
        new THREE.MeshStandardMaterial({
          color: flowerColors[i % flowerColors.length],
          roughness: 0.6,
        })
      );
      bloom.position.set(x + ox, 0.3, z + oz);
      group.add(bloom);
    }
    this.scene.add(group);
  }

  private init() {
    this.isSoftwareGl = this.detectSoftwareGl();
    this.isCoarsePointer =
      typeof window !== 'undefined' &&
      window.matchMedia('(pointer: coarse)').matches;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.98;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.75)
    );
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.timer.connect(document);

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const aspect = width / Math.max(1, height);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    if (aspect < 0.85) {
      this.cameraZoomFactor = 1.26;
    }

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#dbeafe');
    this.scene.fog = new THREE.FogExp2('#dbeafe', 0.011);

    this.camera = new THREE.PerspectiveCamera(
      this.computeAdaptiveFov(aspect),
      aspect,
      0.1,
      115
    );
    this.camera.position.set(14, 12, 14);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.28;
    pmrem.dispose();

    this.setupLighting();
    this.obstacles = this.buildEnvironment();
    this.buildCitizens();
    this.navMesh = new OfficeNavMesh(this.obstacles, 0.36, PUBLIC_SPACE_BOUNDS);

    // Main player character (Kevin Wijaya)
    this.playerRig = createCharacterModel({
      shirtColor: 0x3b82f6,
      pantsColor: 0x334155,
      clothingStyle: 'blazer',
      accentColor: 0x60a5fa,
      hairColor: 0x4b3322,
      skinColor: 0xe6b494,
      hairStyle: 'short_quiff',
      hasRoundGlasses: true,
      leftHandProp: 'tablet',
      shadowTex: createContactShadowTexture(),
    });
    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.y = this.playerYaw;
    this.scene.add(this.playerRig.group);

    this.setupFeedbackPools();
    this.bindEvents();
    this.tick();
  }

  private setupLighting() {
    this.hemiLight = new THREE.HemisphereLight(0xfef9c3, 0x7cb35c, 0.72);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff5e4, 1.06);
    this.keyLight.position.set(12, 19, 10);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 54;
    this.keyLight.shadow.camera.left = -16;
    this.keyLight.shadow.camera.right = 16;
    this.keyLight.shadow.camera.top = 16;
    this.keyLight.shadow.camera.bottom = -16;
    this.keyLight.shadow.bias = -0.0008;
    this.scene.add(this.keyLight);
  }

  private buildEnvironment(): NavColliderBox[] {
    const colliders: NavColliderBox[] = [];

    // Endless outdoor grass lawn + park block base
    const lawn = new THREE.Mesh(
      new THREE.PlaneGeometry(66, 66),
      new THREE.MeshStandardMaterial({ color: 0x7ec258, roughness: 0.94 })
    );
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.y = -0.018;
    lawn.receiveShadow = true;
    this.scene.add(lawn);

    // Subtle groomed park lawn patch
    const parkGrass = new THREE.Mesh(
      createRoundedBoxGeometry(12.8, 0.02, 12.6, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x6fb74d, roughness: 0.92 })
    );
    parkGrass.position.set(-1.6, -0.005, 0.35);
    parkGrass.receiveShadow = true;
    this.scene.add(parkGrass);

    // =========================================================
    // 1. STREETS, SIDEWALKS & ZEBRA CROSSINGS
    // =========================================================
    const asphaltMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.88,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.65,
    });
    const paverMat = new THREE.MeshStandardMaterial({
      color: 0xd6c7b5,
      roughness: 0.85,
    });
    const sidewalkMat = new THREE.MeshStandardMaterial({
      color: 0xd6d3d1,
      roughness: 0.84,
    });

    // North perimeter road (toward Neighborhood)
    const northRoad = new THREE.Mesh(
      new THREE.BoxGeometry(36, 0.03, 2.4),
      asphaltMat
    );
    northRoad.position.set(0, 0.005, -7.45);
    northRoad.receiveShadow = true;
    this.scene.add(northRoad);

    // North-South dividing road separating Taman Kota & Commercial Strip/Gym
    const avenueRoad = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.03, 18.0),
      asphaltMat
    );
    avenueRoad.position.set(3.65, 0.005, 0.4);
    avenueRoad.receiveShadow = true;
    this.scene.add(avenueRoad);

    // East-West street fronting Commercial Strip (Warteg & Swalayan)
    const commercialStreet = new THREE.Mesh(
      new THREE.BoxGeometry(14.5, 0.03, 1.45),
      asphaltMat
    );
    commercialStreet.position.set(10.8, 0.005, -1.6);
    commercialStreet.receiveShadow = true;
    this.scene.add(commercialStreet);

    // Lane dashes on North-South avenue
    for (let sz = -5.5; sz <= 6.2; sz += 1.9) {
      if (
        Math.abs(sz + 2.85) < 1.05 ||
        Math.abs(sz + 1.6) < 1.0 ||
        Math.abs(sz - 3.65) < 1.05
      ) {
        continue;
      }
      const dash = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.008, 0.9),
        stripeMat
      );
      dash.position.set(3.65, 0.023, sz);
      this.scene.add(dash);
    }

    // Lane dashes on East-West commercial street
    for (let sx = 4.9; sx <= 13.5; sx += 1.9) {
      if (Math.abs(sx - 6.55) < 1.05) continue;
      const dash = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.008, 0.12),
        stripeMat
      );
      dash.position.set(sx, 0.023, -1.6);
      this.scene.add(dash);
    }

    // Zebra crossing from Park directly onto Commercial Strip Sidewalk (Warteg & Swalayan)
    for (let zz = -3.5; zz <= -2.2; zz += 0.4) {
      const zStrip = new THREE.Mesh(
        new THREE.BoxGeometry(1.25, 0.008, 0.2),
        stripeMat
      );
      zStrip.position.set(3.65, 0.024, zz);
      this.scene.add(zStrip);
    }

    // Zebra crossing connecting Commercial Sidewalk south toward Outdoor Gym
    for (let zx = 5.95; zx <= 7.15; zx += 0.38) {
      const zStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.008, 1.2),
        stripeMat
      );
      zStrip.position.set(zx, 0.024, -1.6);
      this.scene.add(zStrip);
    }

    // Zebra crossing from Park jogging track to Outdoor Gym
    for (let zz = 2.95; zz <= 4.35; zz += 0.42) {
      const zStrip = new THREE.Mesh(
        new THREE.BoxGeometry(1.25, 0.008, 0.22),
        stripeMat
      );
      zStrip.position.set(3.65, 0.024, zz);
      this.scene.add(zStrip);
    }

    // Zebra crossing at Top-Left Neighborhood Entrance Gate
    for (let zx = -6.4; zx <= -4.8; zx += 0.44) {
      const zStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.008, 1.55),
        stripeMat
      );
      zStrip.position.set(zx, 0.024, -7.2);
      this.scene.add(zStrip);
    }

    // Sidewalk apron fronting Commercial Strip (Warteg & Swalayan, facing +Z)
    const commSidewalk = new THREE.Mesh(
      createRoundedBoxGeometry(6.45, 0.045, 1.62, 0.02),
      sidewalkMat
    );
    commSidewalk.position.set(7.6, 0.018, -3.08);
    commSidewalk.receiveShadow = true;
    this.scene.add(commSidewalk);

    // Paved Jogging Track (circular ring centered at (-0.4, 0.1))
    const trackOuter = new THREE.Mesh(
      new THREE.RingGeometry(2.05, 3.3, 44),
      paverMat
    );
    trackOuter.rotation.x = -Math.PI / 2;
    trackOuter.position.set(-0.4, 0.016, 0.1);
    trackOuter.receiveShadow = true;
    this.scene.add(trackOuter);

    const trackBorderOuter = new THREE.Mesh(
      new THREE.RingGeometry(3.3, 3.42, 44),
      new THREE.MeshStandardMaterial({ color: 0xb5a392, roughness: 0.85 })
    );
    trackBorderOuter.rotation.x = -Math.PI / 2;
    trackBorderOuter.position.set(-0.4, 0.018, 0.1);
    this.scene.add(trackBorderOuter);

    const trackBorderInner = new THREE.Mesh(
      new THREE.RingGeometry(1.94, 2.05, 44),
      new THREE.MeshStandardMaterial({ color: 0xb5a392, roughness: 0.85 })
    );
    trackBorderInner.rotation.x = -Math.PI / 2;
    trackBorderInner.position.set(-0.4, 0.018, 0.1);
    this.scene.add(trackBorderInner);

    // Feeder walkway from Top-Left Entrance Gate (-5.5, -5.6) into the jogging ring
    const entranceWalk = new THREE.Mesh(
      createRoundedBoxGeometry(1.35, 0.03, 3.7, 0.02),
      paverMat
    );
    entranceWalk.position.set(-4.15, 0.014, -3.95);
    entranceWalk.rotation.y = -0.64;
    entranceWalk.receiveShadow = true;
    this.scene.add(entranceWalk);

    // Walkway from jogging ring east to Commercial crosswalk & Gym crosswalk
    const commWalk = new THREE.Mesh(
      createRoundedBoxGeometry(1.8, 0.03, 1.3, 0.02),
      paverMat
    );
    commWalk.position.set(2.3, 0.014, -2.85);
    commWalk.receiveShadow = true;
    this.scene.add(commWalk);

    const gymWalk = new THREE.Mesh(
      createRoundedBoxGeometry(1.75, 0.03, 1.35, 0.02),
      paverMat
    );
    gymWalk.position.set(2.3, 0.014, 3.65);
    gymWalk.receiveShadow = true;
    this.scene.add(gymWalk);

    // Walkway linking Commercial crossing south to Outdoor Gym
    const gymConnectorWalk = new THREE.Mesh(
      createRoundedBoxGeometry(1.3, 0.03, 3.35, 0.02),
      paverMat
    );
    gymConnectorWalk.position.set(6.55, 0.014, 0.78);
    gymConnectorWalk.receiveShadow = true;
    this.scene.add(gymConnectorWalk);

    // =========================================================
    // 2. TOP-LEFT ENTRANCE: GERBANG KEMBALI KE LINGKUNGAN RUMAH
    // =========================================================
    const gateGroup = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x8a5a36,
      roughness: 0.72,
    });

    for (const gx of [-6.75, -4.45]) {
      const fenceWing = new THREE.Mesh(
        createRoundedBoxGeometry(0.85, 1.15, 0.18, 0.03),
        woodMat
      );
      fenceWing.position.set(gx, 0.575, -5.95);
      fenceWing.castShadow = true;
      gateGroup.add(fenceWing);
    }

    const gateArch = new THREE.Mesh(
      createRoundedBoxGeometry(3.1, 0.52, 0.22, 0.04),
      new THREE.MeshStandardMaterial({
        map: this.createSignboardTexture(
          '↑ Ke Lingkungan Rumah',
          '#065f46',
          '#ecfdf5',
          '#34d399'
        ),
        roughness: 0.45,
      })
    );
    gateArch.position.set(-5.6, 2.08, -5.95);
    gateArch.castShadow = true;
    gateGroup.add(gateArch);

    for (const px of [-6.35, -4.85]) {
      const post = new THREE.Mesh(
        createRoundedBoxGeometry(0.22, 2.05, 0.22, 0.03),
        woodMat
      );
      post.position.set(px, 1.02, -5.95);
      post.castShadow = true;
      gateGroup.add(post);
    }

    const exitRing = new THREE.Mesh(
      new THREE.RingGeometry(0.66, 0.8, 30),
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
      })
    );
    exitRing.rotation.x = -Math.PI / 2;
    exitRing.position.set(-5.6, 0.035, -5.35);
    gateGroup.add(exitRing);
    this.portalRings.push(exitRing);

    const gateHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(2.9, 2.3, 1.3),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    gateHitbox.position.set(-5.6, 1.15, -5.85);
    gateGroup.add(gateHitbox);

    const gateBadge = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.createLabelTexture('Ke Lingkungan Rumah', '#34d399', 340),
        transparent: true,
        depthTest: false,
      })
    );
    gateBadge.scale.set(1.9, 0.4, 1);
    gateBadge.position.set(-5.6, 2.75, -5.95);
    gateGroup.add(gateBadge);

    this.scene.add(gateGroup);
    colliders.push({ minX: -7.2, maxX: -6.2, minZ: -6.35, maxZ: -5.55 });
    colliders.push({ minX: -5.0, maxX: -4.0, minZ: -6.35, maxZ: -5.55 });
    this.interactables.push({
      mesh: gateHitbox,
      type: 'ps_neighborhood_exit',
      id: 'ps_neighborhood_exit',
      label: 'Gerbang Lingkungan Rumah',
      actionHint: 'Kembali ke Lingkungan Rumah',
      hoverLabel: 'Klik Gerbang: Kembali ke Lingkungan Rumah',
      interactPos: new THREE.Vector3(-5.55, 0, -5.05),
      lookTarget: new THREE.Vector3(-5.6, 1.0, -6.2),
    });

    // =========================================================
    // 3. PARK BENCHES (INCLUDING RINA'S BENCH AT [-3.95, 1.35])
    // =========================================================
    const benchConfigs: {
      id: string;
      x: number;
      z: number;
      rotY: number;
      interactOffset: [number, number];
      interactive: boolean;
      collider: NavColliderBox;
    }[] = [
      // Rina Oktaviani is seated here facing east (facingYaw: 1.4)
      {
        id: 'ps_bench_west',
        x: -3.95,
        z: 1.35,
        rotY: Math.PI / 2,
        interactOffset: [0.95, 0],
        interactive: false,
        collider: { minX: -4.45, maxX: -3.45, minZ: 0.65, maxZ: 2.05 },
      },
      {
        id: 'ps_bench_south',
        x: -0.45,
        z: 4.85,
        rotY: Math.PI,
        interactOffset: [0, -0.95],
        interactive: true,
        collider: { minX: -1.2, maxX: 0.3, minZ: 4.45, maxZ: 5.25 },
      },
      {
        id: 'ps_bench_north',
        x: 1.85,
        z: -4.65,
        rotY: -0.35,
        interactOffset: [-0.45, 0.9],
        interactive: true,
        collider: { minX: 1.25, maxX: 2.55, minZ: -5.05, maxZ: -4.25 },
      },
      {
        id: 'ps_bench_inner',
        x: -0.5,
        z: 1.35,
        rotY: Math.PI,
        interactOffset: [0, -0.85],
        interactive: true,
        collider: { minX: -1.2, maxX: 0.2, minZ: 1.0, maxZ: 1.72 },
      },
    ];

    for (const b of benchConfigs) {
      const benchMesh = this.createWoodenBenchMesh();
      benchMesh.position.set(b.x, 0, b.z);
      benchMesh.rotation.y = b.rotY;
      this.scene.add(benchMesh);
      colliders.push(b.collider);

      if (b.interactive) {
        const hit = new THREE.Mesh(
          new THREE.BoxGeometry(1.65, 1.0, 0.9),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hit.position.set(b.x, 0.5, b.z);
        hit.rotation.y = b.rotY;
        this.scene.add(hit);
        this.interactables.push({
          mesh: hit,
          type: 'ps_bench',
          id: b.id,
          label: 'Bangku Taman Kota',
          actionHint: 'Duduk Santai (-20% Stress)',
          hoverLabel: 'Klik Bangku Taman: Istirahat (+20 Menit · -20% Stress)',
          interactPos: new THREE.Vector3(
            b.x + b.interactOffset[0],
            0,
            b.z + b.interactOffset[1]
          ),
          lookTarget: new THREE.Vector3(b.x, 0.45, b.z),
        });
      }
    }

    // =========================================================
    // 4. BOTTOM-RIGHT: OUTDOOR GYM / AREA OLAHRAGA KALISTENIK
    // =========================================================
    const gymGroup = new THREE.Group();
    const gymCenterX = 6.55;
    const gymCenterZ = 3.85;

    const sandPad = new THREE.Mesh(
      createRoundedBoxGeometry(3.25, 0.05, 3.05, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xd9a773, roughness: 0.9 })
    );
    sandPad.position.set(gymCenterX, 0.022, gymCenterZ);
    sandPad.receiveShadow = true;
    gymGroup.add(sandPad);

    const blueSteel = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      metalness: 0.45,
      roughness: 0.35,
    });
    const redSteel = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      metalness: 0.45,
      roughness: 0.35,
    });
    const chromeBar = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.78,
      roughness: 0.22,
    });

    // High Pull-Up Rig (Back-Right of gym pad)
    for (const px of [5.85, 6.75, 7.65]) {
      const h = px === 6.75 ? 2.15 : 1.75;
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.06, h, 10),
        blueSteel
      );
      post.position.set(px, h / 2, 3.05);
      post.castShadow = true;
      gymGroup.add(post);
    }
    const barHigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.94, 10),
      chromeBar
    );
    barHigh.rotation.z = Math.PI / 2;
    barHigh.position.set(6.3, 2.02, 3.05);
    gymGroup.add(barHigh);

    const barMid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.94, 10),
      chromeBar
    );
    barMid.rotation.z = Math.PI / 2;
    barMid.position.set(7.2, 1.65, 3.05);
    gymGroup.add(barMid);

    // Parallel Dip Bars (Front-Left of gym pad)
    for (const pz of [3.95, 4.7]) {
      for (const px of [5.85, 7.25]) {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.055, 1.05, 10),
          px === 5.85 ? blueSteel : redSteel
        );
        post.position.set(px, 0.525, pz);
        post.castShadow = true;
        gymGroup.add(post);
      }
      const rail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.035, 1.46, 10),
        chromeBar
      );
      rail.rotation.z = Math.PI / 2;
      rail.position.set(6.55, 1.04, pz);
      gymGroup.add(rail);
    }

    const gymRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.67, 28),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.5,
      })
    );
    gymRing.rotation.x = -Math.PI / 2;
    gymRing.position.set(5.25, 0.052, 3.85);
    gymGroup.add(gymRing);
    this.portalRings.push(gymRing);

    const gymHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(3.15, 2.25, 2.95),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    gymHitbox.position.set(gymCenterX, 1.12, gymCenterZ);
    gymGroup.add(gymHitbox);

    const gymBadge = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.createLabelTexture('Area Olahraga · Jogging', '#38bdf8', 350),
        transparent: true,
        depthTest: false,
      })
    );
    gymBadge.scale.set(2.05, 0.42, 1);
    gymBadge.position.set(gymCenterX, 2.65, gymCenterZ);
    gymGroup.add(gymBadge);

    this.scene.add(gymGroup);
    colliders.push({ minX: 5.55, maxX: 7.9, minZ: 2.75, maxZ: 4.95 });
    this.interactables.push({
      mesh: gymHitbox,
      type: 'ps_jogging',
      id: 'ps_jogging',
      label: 'Area Olahraga & Jogging',
      actionHint: 'Mulai Jogging Taman (+30 Menit)',
      hoverLabel: 'Klik Area Olahraga: Jogging Taman (-25% s/d -40% Stress · Buff Bugar)',
      interactPos: new THREE.Vector3(5.15, 0, 3.85),
      lookTarget: new THREE.Vector3(gymCenterX, 1.0, gymCenterZ),
    });

    // =========================================================
    // 5. TOP-RIGHT COMMERCIAL STRIP (FACING +Z TOWARD CAMERA):
    //    KANTIN / WARTEG & SWALAYAN (MINIMARKET)
    // =========================================================
    // 5A. KANTIN / WARTEG (Upper-Right Left Slot, open storefront facing +Z)
    const wartegGroup = new THREE.Group();
    const wartegWood = new THREE.MeshStandardMaterial({
      color: 0x9a643b,
      roughness: 0.72,
    });

    const wartegRoom = new THREE.Mesh(
      createRoundedBoxGeometry(2.65, 2.35, 2.05, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xf6ebd8, roughness: 0.78 })
    );
    wartegRoom.position.set(5.85, 1.175, -5.4);
    wartegRoom.castShadow = true;
    wartegRoom.receiveShadow = true;
    wartegGroup.add(wartegRoom);

    const wartegRoof = new THREE.Mesh(
      createRoundedBoxGeometry(3.0, 0.36, 2.85, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xb85c38, roughness: 0.72 })
    );
    wartegRoof.position.set(5.85, 2.48, -4.95);
    wartegRoof.rotation.x = 0.08;
    wartegRoof.castShadow = true;
    wartegGroup.add(wartegRoof);

    // Open-front canopy awning beam + support posts framing Warteg counter
    for (const px of [4.62, 7.08]) {
      const post = new THREE.Mesh(
        createRoundedBoxGeometry(0.14, 2.25, 0.14, 0.02),
        wartegWood
      );
      post.position.set(px, 1.125, -4.02);
      post.castShadow = true;
      wartegGroup.add(post);
    }

    // Glass food display showcase (etalase Warteg) facing +Z toward the street
    const etalaseBase = new THREE.Mesh(
      createRoundedBoxGeometry(2.05, 0.85, 0.65, 0.03),
      wartegWood
    );
    etalaseBase.position.set(5.85, 0.425, -4.22);
    etalaseBase.castShadow = true;
    wartegGroup.add(etalaseBase);

    const etalaseGlass = new THREE.Mesh(
      createRoundedBoxGeometry(1.95, 0.56, 0.54, 0.02),
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.45,
        roughness: 0.15,
      })
    );
    etalaseGlass.position.set(5.85, 1.12, -4.22);
    wartegGroup.add(etalaseGlass);

    // Colorful food trays inside etalase facing forward (+Z)
    const trayColors = [0xf59e0b, 0xef4444, 0x22c55e, 0xfbbf24];
    trayColors.forEach((col, i) => {
      const tray = new THREE.Mesh(
        createRoundedBoxGeometry(0.34, 0.08, 0.36, 0.01),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.4 })
      );
      tray.position.set(5.2 + i * 0.43, 0.94, -4.22);
      wartegGroup.add(tray);
    });

    // Dining table & wooden stools on open Warteg sidewalk patio (+Z front)
    const dineTable = new THREE.Mesh(
      createRoundedBoxGeometry(1.12, 0.56, 0.72, 0.03),
      wartegWood
    );
    dineTable.position.set(5.85, 0.32, -3.45);
    dineTable.castShadow = true;
    wartegGroup.add(dineTable);

    for (const sx of [5.05, 6.65]) {
      const stool = new THREE.Mesh(
        createRoundedBoxGeometry(0.34, 0.34, 0.34, 0.03),
        wartegWood
      );
      stool.position.set(sx, 0.17, -3.45);
      stool.castShadow = true;
      wartegGroup.add(stool);
    }

    const wartegSign = new THREE.Mesh(
      createRoundedBoxGeometry(2.25, 0.48, 0.1, 0.03),
      new THREE.MeshStandardMaterial({
        map: this.createSignboardTexture(
          'KANTIN / WARTEG',
          '#7c2d12',
          '#fef3c7',
          '#f59e0b'
        ),
        roughness: 0.45,
      })
    );
    wartegSign.position.set(5.85, 2.72, -3.65);
    wartegGroup.add(wartegSign);

    this.wartegLight = new THREE.PointLight(0xfde68a, 0.95, 7.5, 1.6);
    this.wartegLight.position.set(5.85, 2.05, -3.95);
    wartegGroup.add(this.wartegLight);

    const wartegHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(2.85, 2.6, 3.1),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    wartegHitbox.position.set(5.85, 1.3, -4.55);
    wartegGroup.add(wartegHitbox);

    const wartegBadge = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.createLabelTexture('Kantin / Warteg', '#f97316', 320),
        transparent: true,
        depthTest: false,
      })
    );
    wartegBadge.scale.set(1.85, 0.4, 1);
    wartegBadge.position.set(5.85, 3.3, -4.35);
    wartegGroup.add(wartegBadge);

    this.scene.add(wartegGroup);
    colliders.push({ minX: 4.45, maxX: 7.25, minZ: -6.48, maxZ: -3.1 });
    this.interactables.push({
      mesh: wartegHitbox,
      type: 'ps_warteg',
      id: 'ps_warteg',
      label: 'Kantin / Warteg Nusantara',
      actionHint: 'Makan di Warteg',
      hoverLabel: 'Klik Warteg: Beli Nasi Rames & Soto Hangat',
      interactPos: new THREE.Vector3(5.85, 0, -2.62),
      lookTarget: new THREE.Vector3(5.85, 1.0, -4.2),
    });

    // 5B. SWALAYAN / MINIMARKET (Upper-Right East Slot, storefront facing +Z)
    const swalayanGroup = new THREE.Group();
    const swBody = new THREE.Mesh(
      createRoundedBoxGeometry(2.85, 2.55, 2.25, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 })
    );
    swBody.position.set(9.15, 1.275, -5.28);
    swBody.castShadow = true;
    swBody.receiveShadow = true;
    swalayanGroup.add(swBody);

    // Classic Indonesian minimarket tricolor fascia (Red · Yellow · Blue) facing +Z
    const redStripe = new THREE.Mesh(
      createRoundedBoxGeometry(2.92, 0.28, 0.14, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 })
    );
    redStripe.position.set(9.15, 2.38, -4.14);
    swalayanGroup.add(redStripe);

    const yellowStripe = new THREE.Mesh(
      createRoundedBoxGeometry(2.92, 0.14, 0.14, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 })
    );
    yellowStripe.position.set(9.15, 2.18, -4.14);
    swalayanGroup.add(yellowStripe);

    const blueAwning = new THREE.Mesh(
      createRoundedBoxGeometry(2.92, 0.14, 0.76, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.42 })
    );
    blueAwning.position.set(9.15, 1.97, -3.86);
    blueAwning.rotation.x = 0.18;
    blueAwning.castShadow = true;
    swalayanGroup.add(blueAwning);

    // Glowing glass sliding entrance doors facing +Z
    const swDoorGlass = new THREE.Mesh(
      createRoundedBoxGeometry(1.16, 1.65, 0.08, 0.02),
      new THREE.MeshStandardMaterial({
        color: 0x93c5fd,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.24,
        roughness: 0.18,
      })
    );
    swDoorGlass.position.set(9.18, 0.85, -4.13);
    swalayanGroup.add(swDoorGlass);

    // Outdoor snack rack + red vending machine + blue ice-cream freezer side-by-side on +Z front
    const snackRackFrame = new THREE.Mesh(
      createRoundedBoxGeometry(0.44, 0.92, 0.36, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 })
    );
    snackRackFrame.position.set(7.72, 0.46, -3.84);
    snackRackFrame.castShadow = true;
    swalayanGroup.add(snackRackFrame);

    const rackSnackColors = [0xf59e0b, 0x22c55e, 0xef4444];
    rackSnackColors.forEach((col, i) => {
      const tier = new THREE.Mesh(
        createRoundedBoxGeometry(0.38, 0.16, 0.28, 0.015),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.4 })
      );
      tier.position.set(7.72, 0.3 + i * 0.28, -3.79);
      swalayanGroup.add(tier);
    });

    const vending = new THREE.Mesh(
      createRoundedBoxGeometry(0.48, 1.22, 0.45, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.38 })
    );
    vending.position.set(8.25, 0.61, -3.84);
    vending.castShadow = true;
    swalayanGroup.add(vending);

    const freezer = new THREE.Mesh(
      createRoundedBoxGeometry(0.66, 0.65, 0.46, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 })
    );
    freezer.position.set(10.22, 0.325, -3.84);
    freezer.castShadow = true;
    swalayanGroup.add(freezer);

    const swSign = new THREE.Mesh(
      createRoundedBoxGeometry(2.25, 0.46, 0.1, 0.03),
      new THREE.MeshStandardMaterial({
        map: this.createSignboardTexture(
          'SWALAYAN 24 JAM',
          '#1e3a8a',
          '#fef08a',
          '#38bdf8'
        ),
        roughness: 0.42,
      })
    );
    swSign.position.set(9.15, 2.82, -3.96);
    swalayanGroup.add(swSign);

    this.swalayanLight = new THREE.PointLight(0xe0f2fe, 0.95, 7.5, 1.6);
    this.swalayanLight.position.set(9.15, 2.0, -3.65);
    swalayanGroup.add(this.swalayanLight);

    const swHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(3.1, 2.75, 3.1),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    swHitbox.position.set(9.15, 1.38, -4.55);
    swalayanGroup.add(swHitbox);

    const swBadge = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.createLabelTexture('Swalayan · Minimarket', '#38bdf8', 330),
        transparent: true,
        depthTest: false,
      })
    );
    swBadge.scale.set(1.9, 0.4, 1);
    swBadge.position.set(9.15, 3.38, -4.35);
    swalayanGroup.add(swBadge);

    this.scene.add(swalayanGroup);
    colliders.push({ minX: 7.45, maxX: 10.65, minZ: -6.48, maxZ: -3.5 });
    this.interactables.push({
      mesh: swHitbox,
      type: 'ps_swalayan',
      id: 'ps_swalayan',
      label: 'Swalayan Segar',
      actionHint: 'Belanja di Swalayan',
      hoverLabel: 'Klik Swalayan: Belanja Bahan Masak, Vitamin & Minuman',
      interactPos: new THREE.Vector3(9.15, 0, -2.62),
      lookTarget: new THREE.Vector3(9.15, 1.1, -4.2),
    });

    // =========================================================
    // 6. PARK TREES, FLOWERBEDS, TRASH BINS & STREET LAMPS
    // =========================================================
    const treePlacements: [number, number, number, number, boolean][] = [
      [-6.85, -3.55, 1.15, 0x4d9b4a, false],
      [-7.1, 0.2, 1.0, 0x3d8b40, true],
      [-6.55, 4.35, 1.15, 0x4d9b4a, false],
      [-2.15, -5.55, 1.2, 0x4d9b4a, false],
      [-0.55, -0.1, 0.95, 0x3d8b40, true], // Inner center tree inside circular grass
      [-3.55, 5.45, 1.15, 0x3d8b40, true],
      [7.45, 5.95, 1.0, 0x4d9b4a, false],
      [9.45, 0.95, 1.05, 0x3d8b40, true],
      [-9.8, -1.5, 1.3, 0x4d9b4a, false],
      [-9.5, 5.5, 1.25, 0x3d8b40, true],
    ];
    for (const [tx, tz, sc, col, tiered] of treePlacements) {
      const tree = this.createTreeMesh(sc, col, tiered);
      tree.position.set(tx, 0, tz);
      this.scene.add(tree);
      if (
        tx > PUBLIC_SPACE_BOUNDS.minX &&
        tx < PUBLIC_SPACE_BOUNDS.maxX &&
        tz > PUBLIC_SPACE_BOUNDS.minZ &&
        tz < PUBLIC_SPACE_BOUNDS.maxZ
      ) {
        colliders.push({
          minX: tx - 0.45,
          maxX: tx + 0.45,
          minZ: tz - 0.45,
          maxZ: tz + 0.45,
        });
      }
    }

    // Flowerbeds & decorative bushes (well outside Pak Hendro & Ibu Dewi stroll paths)
    this.createFlowerPatch(-5.5, -2.5);
    this.createFlowerPatch(-5.2, 4.9);
    this.createFlowerPatch(0.35, 0.45);
    this.createFlowerPatch(2.65, -5.2);

    // Park & commercial street lamps
    this.createStreetLamp(-3.4, -4.65);
    this.createStreetLamp(-4.15, 2.75);
    this.createStreetLamp(4.55, -0.55);
    this.createStreetLamp(4.55, 2.15);

    return colliders;
  }

  private buildCitizens() {
    const shadowTex = createContactShadowTexture();

    for (const profile of PARK_CITIZENS) {
      const rig = createCharacterModel({
        shirtColor: profile.shirtColor,
        pantsColor: profile.pantsColor,
        clothingStyle: profile.clothingStyle,
        accentColor: profile.accentColor,
        hairColor: profile.hairColor,
        skinColor: profile.skinColor,
        hairStyle: profile.hairStyle,
        hasRoundGlasses: profile.hasRoundGlasses,
        leftHandProp: profile.leftHandProp,
        shadowTex,
      });

      const pos = new THREE.Vector3(...profile.spawnPosition);
      rig.group.position.copy(pos);
      rig.group.rotation.y = profile.facingYaw;

      if (profile.posture === 'seated') {
        rig.bodyGroup.position.y = 0.25;
        rig.leftLeg.rotation.x = -1.15;
        rig.rightLeg.rotation.x = -1.15;
        rig.leftShin.rotation.x = 1.1;
        rig.rightShin.rotation.x = 1.1;
        rig.leftArm.rotation.x = -0.35;
        rig.rightArm.rotation.x = -0.25;
      }

      // Click hitbox so clicking directly on any park citizen works cleanly
      const hitbox = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 1.7, 0.95),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitbox.position.set(0, 0.85, 0);
      rig.group.add(hitbox);

      // Subtle name tag floating over citizen
      const nameTag = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.createLabelTexture(
            profile.name.split(' ')[0] + ' · Warga',
            '#fbbf24',
            260
          ),
          transparent: true,
          depthTest: false,
          opacity: 0.92,
        })
      );
      nameTag.scale.set(1.25, 0.28, 1);
      nameTag.position.set(0, 1.88, 0);
      rig.group.add(nameTag);

      this.scene.add(rig.group);

      const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(0.82, 0.82),
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          opacity: 0.38,
          depthWrite: false,
        })
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.set(pos.x, 0.014, pos.z);
      this.scene.add(shadow);

      const runtime: CitizenRuntime = {
        profile,
        rig,
        shadow,
        pos,
        yaw: profile.facingYaw,
        waypointIdx: 0,
        waitTimer: 0,
        walkCycle: Math.random() * 4,
      };
      this.citizens.push(runtime);

      this.interactables.push({
        mesh: hitbox,
        type: 'ps_citizen',
        id: profile.id,
        label: profile.name,
        actionHint: 'Sapa & Mengobrol (-10% Stress)',
        hoverLabel: `Klik Warga: Ngobrol dengan ${profile.name}`,
        interactPos: new THREE.Vector3(...profile.interactionPosition),
        lookTarget: pos.clone().setY(0.9),
        citizenRuntime: runtime,
      });
    }
  }

  private setupFeedbackPools() {
    this.clickRing = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.34, 24),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
      })
    );
    this.clickRing.rotation.x = -Math.PI / 2;
    this.clickRing.position.y = 0.034;
    this.scene.add(this.clickRing);

    const pGeom = new THREE.BoxGeometry(0.09, 0.09, 0.09);
    for (let i = 0; i < 24; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
      });
      const mesh = new THREE.Mesh(pGeom, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        active: false,
      });
    }

    for (let i = 0; i < 8; i++) {
      const mat = new THREE.SpriteMaterial({
        transparent: true,
        opacity: 0,
        depthTest: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.scale.set(1.9, 0.45, 1);
      sprite.visible = false;
      this.scene.add(sprite);
      this.popupPool.push({
        sprite,
        life: 0,
        maxLife: 1.5,
        active: false,
      });
    }
  }

  public spawnAtEntrance() {
    this.waypointQueue = [];
    this.waypointSegEnd = null;
    this.waypointOnComplete = null;
    this.playerPos.set(...SPAWN_ENTRANCE);
    this.playerYaw = 0.6;
    this.syncPlayerMesh();
  }

  private syncPlayerMesh() {
    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.y = this.playerYaw;
    this.playerRig.leftLeg.rotation.x = 0;
    this.playerRig.rightLeg.rotation.x = 0;
    this.playerRig.leftShin.rotation.x = 0;
    this.playerRig.rightShin.rotation.x = 0;
    this.playerRig.bodyGroup.position.y = 0.46;
  }

  private spawnParticles(colorHex: number, count = 14) {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.8 + Math.random() * 0.45;
      p.mesh.visible = true;
      p.mesh.position.set(
        this.playerPos.x + (Math.random() - 0.5) * 0.5,
        0.95 + Math.random() * 0.4,
        this.playerPos.z + (Math.random() - 0.5) * 0.5
      );
      p.vel.set(
        (Math.random() - 0.5) * 1.8,
        1.4 + Math.random() * 1.4,
        (Math.random() - 0.5) * 1.8
      );
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(colorHex);
      mat.opacity = 1;
      spawned++;
      if (spawned >= count) break;
    }
  }

  public startJoggingAnimation() {
    this.waypointQueue = [];
    this.waypointSegEnd = null;
    this.waypointOnComplete = null;
    this.playerCheerTimer = 0;
    this.joggingReturnPos.copy(this.playerPos);
    this.isJoggingTrackActive = true;
    this.joggingAngle = 0;
    this.walkCycleTime = 0;
    this.stepSoundAccum = 0;
    const trackCenterX = -0.4;
    const trackCenterZ = 0.1;
    const trackRadius = 2.68;
    this.playerPos.set(trackCenterX + trackRadius, 0, trackCenterZ);
    this.playerYaw = Math.PI;
    this.syncPlayerMesh();
  }

  public stopJoggingAnimation() {
    this.isJoggingTrackActive = false;
    this.waypointQueue = [];
    this.waypointSegEnd = null;
    this.waypointOnComplete = null;
    this.playerPos.copy(this.joggingReturnPos);
    this.playerYaw = Math.PI / 2;
    this.syncPlayerMesh();
    this.triggerWorkoutEffect();
  }

  public triggerWorkoutEffect() {
    this.playerCheerTimer = 1.25;
    this.spawnParticles(0x38bdf8, 16);
  }

  public triggerBenchRelaxEffect() {
    this.playerCheerTimer = 0.8;
    this.spawnParticles(0x34d399, 12);
  }

  public setMode(mode: 'title' | 'playing') {
    this.cameraMode = mode;
  }

  public setInputEnabled(enabled: boolean) {
    this.inputEnabled = enabled;
    if (!enabled) {
      this.keysHeld = {};
      this.isDraggingCamera = false;
      this.activePointers.clear();
      this.pinchActive = false;
      this.virtualStickX = 0;
      this.virtualStickZ = 0;
      this.clearHover();
    }
  }

  public resetCamera() {
    const aspect =
      (this.container.clientWidth || window.innerWidth) /
      Math.max(1, this.container.clientHeight || window.innerHeight);
    this.cameraYawOffset = Math.PI * 0.22;
    this.cameraPitchAngle = 0.62;
    this.cameraZoomFactor = aspect < 0.85 ? 1.26 : 1.08;
  }

  public setVirtualJoystick(x: number, z: number) {
    if (!this.inputEnabled) return;
    this.virtualStickX = THREE.MathUtils.clamp(x, -1, 1);
    this.virtualStickZ = THREE.MathUtils.clamp(z, -1, 1);
    if (Math.hypot(x, z) > 0.08) {
      this.waypointQueue = [];
      this.waypointSegEnd = null;
      this.waypointOnComplete = null;
    }
  }

  public getCurrentNearest(): InteractionTarget | null {
    return this.currentNearest;
  }

  public updateTimeOfDay(minutesFromMidnight: number) {
    const isNight = minutesFromMidnight >= 19 * 60;
    const eveningBlend =
      minutesFromMidnight >= 17 * 60
        ? THREE.MathUtils.clamp((minutesFromMidnight - 17 * 60) / 140, 0, 1)
        : 0;
    const dawnBlend =
      minutesFromMidnight < 8 * 60
        ? THREE.MathUtils.clamp((8 * 60 - minutesFromMidnight) / 120, 0, 1)
        : 0;

    if (eveningBlend > 0) {
      _tempColor.copy(_daySky).lerp(_nightSky, eveningBlend);
    } else {
      _tempColor.copy(_daySky).lerp(_dawnSky, dawnBlend * 0.35);
    }
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(_tempColor);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(_tempColor);
    }

    if (eveningBlend > 0) {
      this.keyLight.color.copy(_dayKey).lerp(_nightKey, eveningBlend);
    } else {
      this.keyLight.color.copy(_dayKey).lerp(_dawnKey, dawnBlend * 0.45);
    }
    this.keyLight.intensity = 1.06 * (1 - eveningBlend * 0.56);
    this.hemiLight.intensity = 0.72 * (1 - eveningBlend * 0.45);
    this.scene.environmentIntensity = 0.28 * (1 - eveningBlend * 0.48);

    const nightGlow = isNight ? 1.9 : eveningBlend > 0.18 ? 1.15 : 0.25;
    this.wartegLight.intensity = nightGlow * 0.95;
    this.swalayanLight.intensity = nightGlow * 0.95;
    for (const l of this.streetLights) {
      l.intensity = isNight ? 2.0 : eveningBlend > 0.18 ? 1.1 : 0.15;
    }
    for (const mat of this.lampBulbMats) {
      mat.emissiveIntensity = isNight ? 1.65 : eveningBlend > 0.18 ? 1.05 : 0.2;
    }
  }

  public spawnStatPopup(text: string, colorHex = '#fbbf24') {
    let slot = this.popupPool.find((p) => !p.active);
    if (!slot) {
      slot = this.popupPool.reduce((a, b) => (b.life > a.life ? b : a));
    }
    const key = `${text}|${colorHex}`;
    let tex = this.popupTexCache.get(key);
    if (!tex) {
      const canvas = document.createElement('canvas');
      canvas.width = 380;
      canvas.height = 72;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.beginPath();
      ctx.roundRect(10, 10, canvas.width - 20, canvas.height - 20, 16);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = colorHex;
      ctx.stroke();
      ctx.font = '800 22px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = colorHex;
      ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);
      tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.popupTexCache.set(key, tex);
    }

    const mat = slot.sprite.material as THREE.SpriteMaterial;
    mat.map = tex;
    mat.opacity = 1;
    mat.needsUpdate = true;

    slot.active = true;
    slot.life = 0;
    slot.maxLife = 1.5;
    slot.sprite.visible = true;
    slot.sprite.position.set(this.playerPos.x, 2.05, this.playerPos.z);
  }

  private walkPathTo(targetX: number, targetZ: number, onComplete?: () => void) {
    const pts = this.navMesh.findPath(
      this.playerPos.x,
      this.playerPos.z,
      targetX,
      targetZ
    );
    this.waypointQueue = pts.map((p) => new THREE.Vector3(p[0], 0, p[2]));
    this.waypointSegEnd = null;
    this.waypointOnComplete = onComplete ?? null;
    this.advanceWaypointSegment();
  }

  private advanceWaypointSegment(): boolean {
    while (this.waypointQueue.length > 0) {
      const next = this.waypointQueue.shift()!;
      const dist = this.playerPos.distanceTo(next);
      if (dist < 0.008) {
        this.playerPos.copy(next);
        continue;
      }
      this.waypointSegStart.copy(this.playerPos);
      this.waypointSegEnd = next;
      this.waypointSegProgress = 0;
      this.waypointSegLength = dist;
      return true;
    }
    this.waypointSegEnd = null;
    const cb = this.waypointOnComplete;
    this.waypointOnComplete = null;
    cb?.();
    return false;
  }

  private resolveTargetPositions(item: PublicInteractable): {
    destPos: THREE.Vector3;
    lookPos: THREE.Vector3;
  } {
    if (item.citizenRuntime) {
      const cPos = item.citizenRuntime.pos;
      const dx = this.playerPos.x - cPos.x;
      const dz = this.playerPos.z - cPos.z;
      const len = Math.hypot(dx, dz) || 1;
      const destX = cPos.x + (dx / len) * 1.05;
      const destZ = cPos.z + (dz / len) * 1.05;
      const [wx, wz] = this.navMesh.nearestWalkable(destX, destZ);
      return {
        destPos: new THREE.Vector3(wx, 0, wz),
        lookPos: new THREE.Vector3(cPos.x, 0.9, cPos.z),
      };
    }
    return {
      destPos: item.interactPos,
      lookPos: item.lookTarget,
    };
  }

  private walkToAndInteract(item: PublicInteractable) {
    const { destPos, lookPos } = this.resolveTargetPositions(item);
    const dist = this.playerPos.distanceTo(destPos);
    if (dist < 1.25) {
      this.playerYaw = Math.atan2(
        lookPos.x - this.playerPos.x,
        lookPos.z - this.playerPos.z
      );
      this.callbacks.onInteract({
        type: item.type,
        id: item.id,
        label: item.label,
        actionHint: item.actionHint,
        distance: dist,
      });
      return;
    }

    this.clickRing.position.set(destPos.x, 0.036, destPos.z);
    this.clickRingLife = 0.8;

    this.walkPathTo(destPos.x, destPos.z, () => {
      const freshLook = item.citizenRuntime
        ? item.citizenRuntime.pos
        : item.lookTarget;
      this.playerYaw = Math.atan2(
        freshLook.x - this.playerPos.x,
        freshLook.z - this.playerPos.z
      );
      this.callbacks.onInteract({
        type: item.type,
        id: item.id,
        label: item.label,
        actionHint: item.actionHint,
        distance: 0,
      });
    });
  }

  private clearHover() {
    if (this.currentHoverId !== null) {
      this.currentHoverId = null;
      this.renderer.domElement.style.cursor = 'default';
      this.callbacks.onHoverChange?.(null);
    }
  }

  private updateHoverFromPointer(clientX: number, clientY: number) {
    if (
      this.cameraMode !== 'playing' ||
      !this.inputEnabled ||
      this.isDraggingCamera ||
      this.isCoarsePointer
    ) {
      this.clearHover();
      return;
    }

    const rect = this.renderer.domElement.getBoundingClientRect();
    _rayMouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _rayMouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_rayMouse, this.camera);

    const hits = this.raycaster.intersectObjects(
      this.interactables.map((item) => item.mesh),
      false
    );
    if (hits.length > 0) {
      const hitMesh = hits[0].object;
      const found = this.interactables.find((item) => item.mesh === hitMesh);
      if (found) {
        this.currentHoverId = found.id;
        this.renderer.domElement.style.cursor = 'pointer';
        const info: SceneHoverInfo = {
          id: found.id,
          label: found.hoverLabel,
          x: clientX,
          y: clientY,
        };
        this.callbacks.onHoverChange?.(info);
        return;
      }
    }

    this.clearHover();
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointermove', this.handleDomHoverMove);
    dom.addEventListener('pointerleave', this.handleDomPointerLeave);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerCancel);
    dom.addEventListener('wheel', this.handleWheel, { passive: true });
    dom.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private handleDomHoverMove = (e: PointerEvent) => {
    this.updateHoverFromPointer(e.clientX, e.clientY);
  };

  private handleDomPointerLeave = () => {
    this.clearHover();
  };

  private handleResize = () => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const aspect = width / Math.max(1, height);
    this.camera.aspect = aspect;
    this.camera.fov = this.computeAdaptiveFov(aspect);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (this.cameraMode !== 'playing' || !this.inputEnabled) return;
    this.keysHeld[e.code] = true;
    if (
      e.code === 'KeyW' ||
      e.code === 'KeyA' ||
      e.code === 'KeyS' ||
      e.code === 'KeyD' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight'
    ) {
      this.waypointQueue = [];
      this.waypointSegEnd = null;
      this.waypointOnComplete = null;
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keysHeld[e.code] = false;
  };

  private handleWindowBlur = () => {
    this.keysHeld = {};
    this.isDraggingCamera = false;
    this.activePointers.clear();
    this.pinchActive = false;
    this.virtualStickX = 0;
    this.virtualStickZ = 0;
    this.clearHover();
  };

  private handleVisibilityChange = () => {
    if (document.hidden) {
      this.handleWindowBlur();
    }
  };

  private handleWheel = (e: WheelEvent) => {
    if (this.cameraMode !== 'playing') return;
    this.cameraZoomFactor = THREE.MathUtils.clamp(
      this.cameraZoomFactor + e.deltaY * 0.0008,
      0.72,
      1.68
    );
  };

  private getPinchDistance(): number {
    const pts = Array.from(this.activePointers.values());
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  private handlePointerDown = (e: PointerEvent) => {
    if (
      this.cameraMode !== 'playing' ||
      !this.inputEnabled ||
      e.target !== this.renderer.domElement
    ) {
      return;
    }
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.activePointers.size === 2) {
      this.isDraggingCamera = false;
      this.pinchActive = true;
      this.pinchLastDist = this.getPinchDistance();
      return;
    }

    if (this.activePointers.size === 1) {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
      this.isDraggingCamera = true;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.activePointers.has(e.pointerId)) return;
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.cameraMode !== 'playing' || !this.inputEnabled) return;

    if (this.activePointers.size === 2 && this.pinchActive) {
      const dist = this.getPinchDistance();
      if (this.pinchLastDist > 0 && dist > 0) {
        const delta = dist - this.pinchLastDist;
        this.cameraZoomFactor = THREE.MathUtils.clamp(
          this.cameraZoomFactor - delta * 0.0032,
          0.72,
          1.68
        );
      }
      this.pinchLastDist = dist;
      return;
    }

    if (
      this.isDraggingCamera &&
      !this.pinchActive &&
      this.activePointers.size === 1
    ) {
      const deltaX = e.clientX - this.dragStartX;
      const deltaY = e.clientY - this.dragStartY;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.cameraYawOffset -= deltaX * 0.0065;
      this.cameraPitchAngle = THREE.MathUtils.clamp(
        this.cameraPitchAngle + deltaY * 0.0055,
        0.24,
        1.35
      );
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    const wasTracked = this.activePointers.delete(e.pointerId);
    if (this.cameraMode !== 'playing' || !this.inputEnabled) {
      this.isDraggingCamera = false;
      if (this.activePointers.size === 0) this.pinchActive = false;
      return;
    }

    const movedDist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y
    );
    const canTap =
      wasTracked &&
      !this.pinchActive &&
      this.activePointers.size === 0 &&
      movedDist < 10 &&
      e.button === 0;

    this.isDraggingCamera = false;
    if (this.activePointers.size === 0) this.pinchActive = false;
    if (!canTap) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    _rayMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _rayMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_rayMouse, this.camera);

    const hits = this.raycaster.intersectObjects(
      this.interactables.map((item) => item.mesh),
      false
    );
    if (hits.length > 0) {
      const hitMesh = hits[0].object;
      const found = this.interactables.find((item) => item.mesh === hitMesh);
      if (found) {
        audioSynth.playUiSelect();
        this.walkToAndInteract(found);
        return;
      }
    }

    if (this.raycaster.ray.intersectPlane(_groundPlane, _groundHit)) {
      const [wx, wz] = this.navMesh.nearestWalkable(_groundHit.x, _groundHit.z);
      this.clickRing.position.set(wx, 0.036, wz);
      this.clickRingLife = 0.8;
      this.walkPathTo(wx, wz);
    }
  };

  private handlePointerCancel = (e: PointerEvent) => {
    this.activePointers.delete(e.pointerId);
    this.isDraggingCamera = false;
    if (this.activePointers.size === 0) this.pinchActive = false;
  };

  private resolveCollisions(nextX: number, nextZ: number): [number, number] {
    const bounds = this.navMesh.getBounds();
    let x = THREE.MathUtils.clamp(nextX, bounds.minX, bounds.maxX);
    let z = THREE.MathUtils.clamp(nextZ, bounds.minZ, bounds.maxZ);
    const radius = 0.35;

    for (let pass = 0; pass < 2; pass++) {
      for (const box of this.obstacles) {
        const closestX = THREE.MathUtils.clamp(x, box.minX, box.maxX);
        const closestZ = THREE.MathUtils.clamp(z, box.minZ, box.maxZ);
        const dx = x - closestX;
        const dz = z - closestZ;
        const distSq = dx * dx + dz * dz;
        if (distSq === 0) {
          const leftPen = x - box.minX;
          const rightPen = box.maxX - x;
          const topPen = z - box.minZ;
          const bottomPen = box.maxZ - z;
          const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
          if (minPen === leftPen) x = box.minX - radius;
          else if (minPen === rightPen) x = box.maxX + radius;
          else if (minPen === topPen) z = box.minZ - radius;
          else z = box.maxZ + radius;
        } else if (distSq < radius * radius) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          x += (dx / dist) * push;
          z += (dz / dist) * push;
        }
      }
      x = THREE.MathUtils.clamp(x, bounds.minX, bounds.maxX);
      z = THREE.MathUtils.clamp(z, bounds.minZ, bounds.maxZ);
    }
    return [x, z];
  }

  private updateCitizens(dt: number, elapsed: number) {
    for (const c of this.citizens) {
      if (c.profile.posture === 'seated') {
        c.rig.bodyGroup.position.y =
          0.25 + Math.sin(elapsed * 2.0 + c.pos.x) * 0.008;
        c.rig.headGroup.rotation.y = Math.sin(elapsed * 0.75 + 1.2) * 0.16;
        continue;
      }

      const wps = c.profile.strollWaypoints;
      if (c.profile.posture === 'strolling' && wps && wps.length >= 2) {
        if (c.waitTimer > 0) {
          c.waitTimer = Math.max(0, c.waitTimer - dt);
          c.rig.leftLeg.rotation.x = THREE.MathUtils.damp(
            c.rig.leftLeg.rotation.x,
            0,
            10,
            dt
          );
          c.rig.rightLeg.rotation.x = THREE.MathUtils.damp(
            c.rig.rightLeg.rotation.x,
            0,
            10,
            dt
          );
          c.rig.bodyGroup.position.y =
            0.46 + Math.sin(elapsed * 2.1 + c.pos.x) * 0.012;
          continue;
        }

        const targetWp = wps[c.waypointIdx];
        const dx = targetWp[0] - c.pos.x;
        const dz = targetWp[1] - c.pos.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 0.08) {
          c.waypointIdx = (c.waypointIdx + 1) % wps.length;
          c.waitTimer = 1.1;
          continue;
        }

        const speed = 1.28;
        const step = Math.min(dist, speed * dt);
        c.pos.x += (dx / dist) * step;
        c.pos.z += (dz / dist) * step;
        const targetYaw = Math.atan2(dx, dz);
        const diff = Math.atan2(
          Math.sin(targetYaw - c.yaw),
          Math.cos(targetYaw - c.yaw)
        );
        c.yaw += diff * Math.min(1, dt * 10);

        c.walkCycle += dt;
        const swing = Math.sin(c.walkCycle * 8.2) * 0.48;
        c.rig.leftLeg.rotation.x = swing;
        c.rig.rightLeg.rotation.x = -swing;
        c.rig.leftShin.rotation.x = Math.max(0, -swing) * 0.55;
        c.rig.rightShin.rotation.x = Math.max(0, swing) * 0.55;
        c.rig.leftArm.rotation.x = -swing * 0.42;
        c.rig.rightArm.rotation.x = swing * 0.42;
        c.rig.bodyGroup.position.y =
          0.46 + Math.abs(Math.sin(c.walkCycle * 8.2)) * 0.036;

        c.rig.group.position.copy(c.pos);
        c.rig.group.rotation.y = c.yaw;
        c.shadow.position.set(c.pos.x, 0.014, c.pos.z);
        continue;
      }

      // Standing citizen idle breath & subtle gaze
      c.rig.bodyGroup.position.y =
        0.46 + Math.sin(elapsed * 2.2 + c.pos.x) * 0.012;
      c.rig.headGroup.rotation.y = Math.sin(elapsed * 0.9 + c.pos.z) * 0.14;
    }
  }

  private updatePlayer(dt: number, elapsed: number) {
    let isMoving = false;
    let isJoggingRun = false;

    if (this.isJoggingTrackActive && this.cameraMode === 'playing') {
      isMoving = true;
      isJoggingRun = true;
      const trackCenterX = -0.4;
      const trackCenterZ = 0.1;
      const trackRadius = 2.68;
      this.joggingAngle += 1.65 * dt;
      this.playerPos.set(
        trackCenterX + Math.cos(this.joggingAngle) * trackRadius,
        0,
        trackCenterZ - Math.sin(this.joggingAngle) * trackRadius
      );
      const vx = -Math.sin(this.joggingAngle);
      const vz = -Math.cos(this.joggingAngle);
      const targetYaw = Math.atan2(vx, vz);
      const diff = Math.atan2(
        Math.sin(targetYaw - this.playerYaw),
        Math.cos(targetYaw - this.playerYaw)
      );
      this.playerYaw += diff * Math.min(1, dt * 16);
    } else if (this.waypointSegEnd && this.cameraMode === 'playing') {
      const walkSpeed = 4.35;
      let remainingDist = walkSpeed * dt;
      while (this.waypointSegEnd && remainingDist > 0.0001) {
        isMoving = true;
        const segRemainingDist =
          (1 - this.waypointSegProgress) * this.waypointSegLength;
        const dx = this.waypointSegEnd.x - this.waypointSegStart.x;
        const dz = this.waypointSegEnd.z - this.waypointSegStart.z;
        if (dx * dx + dz * dz > 0.0001) {
          const targetYaw = Math.atan2(dx, dz);
          const diff = Math.atan2(
            Math.sin(targetYaw - this.playerYaw),
            Math.cos(targetYaw - this.playerYaw)
          );
          this.playerYaw += diff * Math.min(1, dt * 14);
        }

        if (remainingDist >= segRemainingDist) {
          this.playerPos.copy(this.waypointSegEnd);
          remainingDist -= segRemainingDist;
          this.advanceWaypointSegment();
        } else {
          this.waypointSegProgress += remainingDist / this.waypointSegLength;
          this.playerPos.lerpVectors(
            this.waypointSegStart,
            this.waypointSegEnd,
            this.waypointSegProgress
          );
          remainingDist = 0;
        }
      }
    } else if (this.cameraMode === 'playing' && this.inputEnabled) {
      let ix = this.virtualStickX;
      let iz = this.virtualStickZ;
      if (this.keysHeld['KeyW'] || this.keysHeld['ArrowUp']) iz -= 1;
      if (this.keysHeld['KeyS'] || this.keysHeld['ArrowDown']) iz += 1;
      if (this.keysHeld['KeyA'] || this.keysHeld['ArrowLeft']) ix -= 1;
      if (this.keysHeld['KeyD'] || this.keysHeld['ArrowRight']) ix += 1;

      const mag = Math.hypot(ix, iz);
      if (mag > 0.08) {
        isMoving = true;
        ix /= Math.max(1, mag);
        iz /= Math.max(1, mag);

        const sinY = Math.sin(this.cameraYawOffset);
        const cosY = Math.cos(this.cameraYawOffset);
        const worldX = ix * cosY + iz * sinY;
        const worldZ = -ix * sinY + iz * cosY;

        _moveDir.set(worldX, 0, worldZ).normalize();
        const speed = 4.35;
        const nextX = this.playerPos.x + _moveDir.x * speed * dt;
        const nextZ = this.playerPos.z + _moveDir.z * speed * dt;
        const [rx, rz] = this.resolveCollisions(nextX, nextZ);
        this.playerPos.set(rx, 0, rz);

        const targetYaw = Math.atan2(_moveDir.x, _moveDir.z);
        const diff = Math.atan2(
          Math.sin(targetYaw - this.playerYaw),
          Math.cos(targetYaw - this.playerYaw)
        );
        this.playerYaw += diff * Math.min(1, dt * 14);
      }
    }

    if (isMoving) {
      this.walkCycleTime += dt;
      this.stepSoundAccum += dt;
      const stepInterval = isJoggingRun ? 0.24 : 0.32;
      if (this.stepSoundAccum >= stepInterval) {
        this.stepSoundAccum = 0;
        audioSynth.playFootstep();
      }
    } else {
      this.stepSoundAccum = 0.2;
    }

    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.y = this.playerYaw;

    if (this.playerCheerTimer > 0) {
      this.playerCheerTimer = Math.max(0, this.playerCheerTimer - dt);
      const cheerWave = Math.abs(Math.sin(elapsed * 14));
      this.playerRig.bodyGroup.position.y = 0.46 + cheerWave * 0.14;
      this.playerRig.leftArm.rotation.x = -2.2;
      this.playerRig.rightArm.rotation.x = -2.2;
    } else if (isMoving) {
      const stride = this.walkCycleTime * (isJoggingRun ? 15.5 : 11.5);
      const swing = Math.sin(stride) * (isJoggingRun ? 0.78 : 0.62);
      this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(
        this.playerRig.leftLeg.rotation.x,
        swing,
        18,
        dt
      );
      this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(
        this.playerRig.rightLeg.rotation.x,
        -swing,
        18,
        dt
      );
      this.playerRig.leftShin.rotation.x = THREE.MathUtils.damp(
        this.playerRig.leftShin.rotation.x,
        Math.max(0, -swing) * (isJoggingRun ? 0.92 : 0.72),
        18,
        dt
      );
      this.playerRig.rightShin.rotation.x = THREE.MathUtils.damp(
        this.playerRig.rightShin.rotation.x,
        Math.max(0, swing) * (isJoggingRun ? 0.92 : 0.72),
        18,
        dt
      );
      this.playerRig.bodyGroup.position.y =
        0.46 + Math.abs(Math.sin(stride)) * (isJoggingRun ? 0.085 : 0.048);
      this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(
        this.playerRig.leftArm.rotation.x,
        isJoggingRun ? -0.55 - swing * 0.55 : -swing * 0.52,
        16,
        dt
      );
      this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(
        this.playerRig.rightArm.rotation.x,
        isJoggingRun ? -0.55 + swing * 0.55 : swing * 0.52,
        16,
        dt
      );
    } else {
      this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(
        this.playerRig.leftLeg.rotation.x,
        0,
        12,
        dt
      );
      this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(
        this.playerRig.rightLeg.rotation.x,
        0,
        12,
        dt
      );
      this.playerRig.leftShin.rotation.x = THREE.MathUtils.damp(
        this.playerRig.leftShin.rotation.x,
        0,
        12,
        dt
      );
      this.playerRig.rightShin.rotation.x = THREE.MathUtils.damp(
        this.playerRig.rightShin.rotation.x,
        0,
        12,
        dt
      );
      this.playerRig.bodyGroup.position.y =
        0.46 + Math.sin(elapsed * 2.2) * 0.012;
      this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(
        this.playerRig.leftArm.rotation.x,
        -0.25,
        10,
        dt
      );
      this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(
        this.playerRig.rightArm.rotation.x,
        -0.12,
        10,
        dt
      );
    }

    const blink = elapsed % 3.4;
    const eyeScale =
      blink < 0.14
        ? 1.18 * (0.12 + 0.88 * Math.abs((blink - 0.07) / 0.07))
        : 1.18;
    this.playerRig.leftEye.scale.y = eyeScale;
    this.playerRig.rightEye.scale.y = eyeScale;

    let bestTarget: InteractionTarget | null = null;
    let bestDist = 2.1;
    for (const item of this.interactables) {
      const refPos = item.citizenRuntime
        ? item.citizenRuntime.pos
        : item.interactPos;
      const dist = this.playerPos.distanceTo(refPos);
      if (dist < bestDist) {
        bestDist = dist;
        bestTarget = {
          type: item.type,
          id: item.id,
          label: item.label,
          actionHint: item.actionHint,
          distance: dist,
        };
      }
    }

    if (
      bestTarget?.id !== this.currentNearest?.id ||
      bestTarget?.type !== this.currentNearest?.type
    ) {
      this.currentNearest = bestTarget;
      this.callbacks.onNearestTargetChange(bestTarget);
    }
  }

  private updateEffects(dt: number, elapsed: number) {
    for (let i = 0; i < this.portalRings.length; i++) {
      const mat = this.portalRings[i].material as THREE.MeshBasicMaterial;
      mat.opacity = 0.42 + Math.sin(elapsed * 2.8 + i) * 0.18;
    }

    if (this.clickRingLife > 0) {
      this.clickRingLife = Math.max(0, this.clickRingLife - dt);
      const mat = this.clickRing.material as THREE.MeshBasicMaterial;
      mat.opacity = this.clickRingLife * 1.2;
      this.clickRing.scale.setScalar(1 + (0.8 - this.clickRingLife) * 0.7);
    } else {
      (this.clickRing.material as THREE.MeshBasicMaterial).opacity = 0;
    }

    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      p.vel.y -= 2.4 * dt;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, 1 - p.life / p.maxLife);
    }

    for (const item of this.popupPool) {
      if (!item.active) continue;
      item.life += dt;
      if (item.life >= item.maxLife) {
        item.active = false;
        item.sprite.visible = false;
        continue;
      }
      const progress = item.life / item.maxLife;
      item.sprite.position.y += dt * (0.85 * (1 - progress * 0.4));
      const mat = item.sprite.material as THREE.SpriteMaterial;
      mat.opacity = progress > 0.55 ? 1 - (progress - 0.55) / 0.45 : 1;
    }
  }

  private updateCamera(dt: number, elapsed: number) {
    if (this.cameraMode === 'title') {
      const breath = Math.sin(elapsed * 0.45) * 0.02;
      const isoAngle = Math.PI * 0.22 + breath;
      const radius = 19.5;
      _camGoal.set(
        Math.sin(isoAngle) * radius,
        13.8,
        Math.cos(isoAngle) * radius
      );
      _lookGoal.set(0, 0.85, 0);
    } else {
      const orbitRadius = 18.8 * this.cameraZoomFactor;
      const horizDist = Math.cos(this.cameraPitchAngle) * orbitRadius;
      const height = 0.9 + Math.sin(this.cameraPitchAngle) * orbitRadius;
      const ox = Math.sin(this.cameraYawOffset) * horizDist;
      const oz = Math.cos(this.cameraYawOffset) * horizDist;

      const anchorX = this.isJoggingTrackActive
        ? -0.4 * 0.55 + this.playerPos.x * 0.45
        : this.playerPos.x * 0.65;
      const anchorZ = this.isJoggingTrackActive
        ? 0.1 * 0.55 + this.playerPos.z * 0.45
        : this.playerPos.z * 0.65;

      _camGoal.set(anchorX + ox, height, anchorZ + oz);
      _lookGoal.set(anchorX, this.isJoggingTrackActive ? 0.55 : 0.85, anchorZ);
    }

    const camDamp = 7.5;
    this.camera.position.x = THREE.MathUtils.damp(
      this.camera.position.x,
      _camGoal.x,
      camDamp,
      dt
    );
    this.camera.position.y = THREE.MathUtils.damp(
      this.camera.position.y,
      _camGoal.y,
      camDamp,
      dt
    );
    this.camera.position.z = THREE.MathUtils.damp(
      this.camera.position.z,
      _camGoal.z,
      camDamp,
      dt
    );

    this.currentLookAt.x = THREE.MathUtils.damp(
      this.currentLookAt.x,
      _lookGoal.x,
      camDamp,
      dt
    );
    this.currentLookAt.y = THREE.MathUtils.damp(
      this.currentLookAt.y,
      _lookGoal.y,
      camDamp,
      dt
    );
    this.currentLookAt.z = THREE.MathUtils.damp(
      this.currentLookAt.z,
      _lookGoal.z,
      camDamp,
      dt
    );
    this.camera.lookAt(this.currentLookAt);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 4);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 16);
      }
    };
    this.frameId = window.setTimeout(poll, 4);
  }

  private tick = () => {
    if (this.disposed) return;

    this.timer.update();
    const rawDt = this.timer.getDelta();
    const dt = Math.min(rawDt, 0.1);
    const elapsed = this.timer.getElapsed();

    this.updateCitizens(dt, elapsed);
    this.updatePlayer(dt, elapsed);
    this.updateEffects(dt, elapsed);
    this.updateCamera(dt, elapsed);

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.timer.dispose();

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerCancel);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointermove', this.handleDomHoverMove);
    dom.removeEventListener('pointerleave', this.handleDomPointerLeave);
    dom.removeEventListener('wheel', this.handleWheel);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);

    this.popupTexCache.forEach((tex) => tex.dispose());
    this.popupTexCache.clear();

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite) {
        if (obj instanceof THREE.Mesh && !obj.geometry?.userData?.shared) {
          obj.geometry?.dispose();
        }
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => {
            if (!m.userData?.shared) m.dispose();
          });
        } else if (obj.material && !obj.material.userData?.shared) {
          obj.material.dispose();
        }
      }
    });
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
