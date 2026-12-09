import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HomeTier, InteractionTarget } from '../types/game';
import { audioSynth } from '../utils/audioSynth';
import {
  CharacterRig,
  createCharacterModel,
  createRoundedBoxGeometry,
} from './models';
import { NavColliderBox, OfficeNavMesh } from './navmesh';
import { createContactShadowTexture } from './textures';
import { SceneCallbacks, SceneHoverInfo } from './OfficeSceneManager';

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

interface NeighborhoodInteractable {
  mesh: THREE.Object3D;
  type: 'nb_house_door' | 'nb_warung' | 'nb_bus_stop' | 'nb_public_exit';
  id: string;
  label: string;
  actionHint: string;
  hoverLabel: string;
  interactPos: THREE.Vector3;
  lookTarget: THREE.Vector3;
}

const NEIGHBORHOOD_BOUNDS = { minX: -8.5, maxX: 8.5, minZ: -6.8, maxZ: 6.9 };
const SPAWN_PORCH: [number, number, number] = [0, 0, -1.65];
const SPAWN_BUS_STOP: [number, number, number] = [-6.45, 0, 0.3];
const SPAWN_PUBLIC_RETURN: [number, number, number] = [0, 0, 5.55];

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
const _dayKey = new THREE.Color('#fff4e0');
const _dawnKey = new THREE.Color('#fdba74');
const _nightKey = new THREE.Color('#64748b');

export class NeighborhoodSceneManager {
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
  private porchLight!: THREE.PointLight;
  private warungLight!: THREE.PointLight;
  private streetLights: THREE.PointLight[] = [];
  private lampBulbMats: THREE.MeshStandardMaterial[] = [];
  private houseWindowMat!: THREE.MeshStandardMaterial;
  private houseExtraLights: THREE.PointLight[] = [];
  private houseExtraWindowMats: THREE.MeshStandardMaterial[] = [];
  private houseDoorRing: THREE.Mesh | null = null;
  private portalRings: THREE.Mesh[] = [];
  private homeTier: HomeTier = 1;
  private houseRootGroup = new THREE.Group();
  private lastMinutesFromMidnight = 7 * 60 + 30;

  private playerRig!: CharacterRig;
  private shopkeeperRig!: CharacterRig;
  private playerPos = new THREE.Vector3(...SPAWN_PORCH);
  private playerYaw = 0;
  private waypointQueue: THREE.Vector3[] = [];
  private waypointSegStart = new THREE.Vector3();
  private waypointSegEnd: THREE.Vector3 | null = null;
  private waypointSegProgress = 0;
  private waypointSegLength = 1;
  private waypointOnComplete: (() => void) | null = null;

  private keysHeld: Record<string, boolean> = {};
  private stepSoundAccum = 0;
  private walkCycleTime = 0;

  private staticColliders: NavColliderBox[] = [];
  private houseColliders: NavColliderBox[] = [];
  private obstacles: NavColliderBox[] = [];
  private navMesh!: OfficeNavMesh;
  private interactables: NeighborhoodInteractable[] = [];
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
  private cameraZoomFactor = 1.04;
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
    width = 300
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

    ctx.font = '700 22px system-ui, -apple-system, sans-serif';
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
    canvas.width = 384;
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

  private createTreeMesh(scale = 1, canopyHex = 0x4d9b4a): THREE.Group {
    const group = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14 * scale, 0.22 * scale, 1.45 * scale, 10),
      new THREE.MeshStandardMaterial({ color: 0x785032, roughness: 0.85 })
    );
    trunk.position.y = 0.72 * scale;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    group.add(trunk);

    const leafMat = new THREE.MeshStandardMaterial({
      color: canopyHex,
      roughness: 0.78,
    });
    const puffOffsets: [number, number, number, number][] = [
      [0, 1.8 * scale, 0, 0.82 * scale],
      [-0.45 * scale, 1.55 * scale, 0.25 * scale, 0.56 * scale],
      [0.45 * scale, 1.58 * scale, -0.22 * scale, 0.54 * scale],
      [0.1 * scale, 2.25 * scale, 0.1 * scale, 0.55 * scale],
    ];
    for (const [px, py, pz, r] of puffOffsets) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leafMat);
      puff.position.set(px, py, pz);
      puff.castShadow = true;
      puff.receiveShadow = true;
      group.add(puff);
    }
    return group;
  }

  private createStreetLamp(x: number, z: number) {
    const lampGroup = new THREE.Group();
    const poleMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.5,
      roughness: 0.45,
    });
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.085, 2.65, 10),
      poleMat
    );
    pole.position.set(x, 1.325, z);
    pole.castShadow = true;
    lampGroup.add(pole);

    const cap = new THREE.Mesh(
      createRoundedBoxGeometry(0.32, 0.12, 0.32, 0.03),
      poleMat
    );
    cap.position.set(x, 2.7, z);
    lampGroup.add(cap);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });
    this.lampBulbMats.push(bulbMat);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), bulbMat);
    bulb.position.set(x, 2.54, z);
    lampGroup.add(bulb);

    const light = new THREE.PointLight(0xfde68a, 0.35, 8.5, 1.7);
    light.position.set(x, 2.45, z);
    lampGroup.add(light);
    this.streetLights.push(light);

    this.scene.add(lampGroup);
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
      this.cameraZoomFactor = 1.24;
    }

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#dbeafe');
    this.scene.fog = new THREE.FogExp2('#dbeafe', 0.011);

    this.camera = new THREE.PerspectiveCamera(
      this.computeAdaptiveFov(aspect),
      aspect,
      0.1,
      110
    );
    this.camera.position.set(14, 12, 14);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.28;
    pmrem.dispose();

    this.setupLighting();
    this.scene.add(this.houseRootGroup);
    this.staticColliders = this.buildEnvironment();
    this.rebuildHouseExterior(this.homeTier);
    this.obstacles = [...this.staticColliders, ...this.houseColliders];
    this.navMesh = new OfficeNavMesh(this.obstacles, 0.36, NEIGHBORHOOD_BOUNDS);

    const shadowTex = createContactShadowTexture();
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
      shadowTex,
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

    this.keyLight = new THREE.DirectionalLight(0xfff4e0, 1.05);
    this.keyLight.position.set(12, 18, 10);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 52;
    this.keyLight.shadow.camera.left = -16;
    this.keyLight.shadow.camera.right = 16;
    this.keyLight.shadow.camera.top = 16;
    this.keyLight.shadow.camera.bottom = -16;
    this.keyLight.shadow.bias = -0.0008;
    this.scene.add(this.keyLight);
  }

  private buildEnvironment(): NavColliderBox[] {
    const colliders: NavColliderBox[] = [];
    const shadowTex = createContactShadowTexture();

    // Endless outdoor grass lawn (extends well past nav bounds into horizon fog)
    const lawn = new THREE.Mesh(
      new THREE.PlaneGeometry(62, 62),
      new THREE.MeshStandardMaterial({ color: 0x7cb35c, roughness: 0.94 })
    );
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.y = -0.015;
    lawn.receiveShadow = true;
    this.scene.add(lawn);

    // Front yard lawn patch (darker grass border framing house yard)
    const yardLawn = new THREE.Mesh(
      createRoundedBoxGeometry(8.2, 0.02, 5.2, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x6ea44f, roughness: 0.92 })
    );
    yardLawn.position.set(0, -0.004, -3.4);
    yardLawn.receiveShadow = true;
    this.scene.add(yardLawn);

    // Main East-West neighborhood asphalt road
    const asphaltMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.88,
    });
    const mainRoad = new THREE.Mesh(
      new THREE.BoxGeometry(36, 0.03, 3.0),
      asphaltMat
    );
    mainRoad.position.set(0, 0.005, 2.0);
    mainRoad.receiveShadow = true;
    this.scene.add(mainRoad);

    // South T-junction road toward Public Space
    const southRoad = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.03, 12.0),
      asphaltMat
    );
    southRoad.position.set(0, 0.005, 9.2);
    southRoad.receiveShadow = true;
    this.scene.add(southRoad);

    // Dashed white lane markers along main road
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.65,
    });
    for (let sx = -13; sx <= 13; sx += 2.2) {
      if (Math.abs(sx) < 1.6) continue;
      const dash = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.008, 0.14),
        stripeMat
      );
      dash.position.set(sx, 0.024, 2.0);
      this.scene.add(dash);
    }

    // Zebra crossing near the south T-junction
    for (let zx = -1.1; zx <= 1.1; zx += 0.55) {
      const zebra = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.008, 1.8),
        stripeMat
      );
      zebra.position.set(zx, 0.024, 2.15);
      this.scene.add(zebra);
    }

    // Paved pedestrian sidewalk along north side of road & south branch
    const sidewalkMat = new THREE.MeshStandardMaterial({
      color: 0xd6d3d1,
      roughness: 0.85,
    });
    const northSidewalk = new THREE.Mesh(
      createRoundedBoxGeometry(20, 0.045, 1.4, 0.02),
      sidewalkMat
    );
    northSidewalk.position.set(0, 0.018, -0.15);
    northSidewalk.receiveShadow = true;
    this.scene.add(northSidewalk);

    const southWalkLeft = new THREE.Mesh(
      createRoundedBoxGeometry(0.75, 0.045, 7.5, 0.02),
      sidewalkMat
    );
    southWalkLeft.position.set(-1.9, 0.018, 7.2);
    southWalkLeft.receiveShadow = true;
    this.scene.add(southWalkLeft);

    const southWalkRight = new THREE.Mesh(
      createRoundedBoxGeometry(0.75, 0.045, 7.5, 0.02),
      sidewalkMat
    );
    southWalkRight.position.set(1.9, 0.018, 7.2);
    southWalkRight.receiveShadow = true;
    this.scene.add(southWalkRight);

    // Tiled garden walkway from porch to sidewalk
    const porchWalkway = new THREE.Mesh(
      createRoundedBoxGeometry(1.65, 0.04, 1.6, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.82 })
    );
    porchWalkway.position.set(0, 0.016, -1.55);
    porchWalkway.receiveShadow = true;
    this.scene.add(porchWalkway);

    // =========================================================
    // 1. CENTER-TOP: HOUSE EXTERIOR PLACEHOLDER (Built via rebuildHouseExterior)
    // =========================================================
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x8a5a36,
      roughness: 0.68,
    });
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xf7f2ea,
      roughness: 0.78,
    });

    // =========================================================
    // 2. RIGHT SIDE: WARUNG KELONTONG BU SARI
    // =========================================================
    const warungGroup = new THREE.Group();
    const warungWood = new THREE.MeshStandardMaterial({
      color: 0x9a643b,
      roughness: 0.72,
    });

    // Warung back booth & roof posts
    const warungBack = new THREE.Mesh(
      createRoundedBoxGeometry(3.1, 2.25, 1.85, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.72 })
    );
    warungBack.position.set(5.45, 1.12, -3.35);
    warungBack.castShadow = true;
    warungBack.receiveShadow = true;
    warungGroup.add(warungBack);

    // Striped canopy awning
    const awningBase = new THREE.Mesh(
      createRoundedBoxGeometry(3.45, 0.16, 1.45, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.58 })
    );
    awningBase.position.set(5.45, 2.18, -2.25);
    awningBase.rotation.x = 0.22;
    awningBase.castShadow = true;
    warungGroup.add(awningBase);

    for (let sx = -1.2; sx <= 1.2; sx += 0.6) {
      const stripe = new THREE.Mesh(
        createRoundedBoxGeometry(0.28, 0.17, 1.46, 0.02),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 })
      );
      stripe.position.set(5.45 + sx, 2.19, -2.25);
      stripe.rotation.x = 0.22;
      warungGroup.add(stripe);
    }

    // Service counter & shelf
    const counter = new THREE.Mesh(
      createRoundedBoxGeometry(3.05, 0.88, 0.72, 0.04),
      warungWood
    );
    counter.position.set(5.45, 0.44, -2.05);
    counter.castShadow = true;
    counter.receiveShadow = true;
    warungGroup.add(counter);

    // Colorful snack jars (toples) & drink bottles on the counter
    const jarColors = [0xef4444, 0xf59e0b, 0x38bdf8, 0x22c55e];
    jarColors.forEach((col, i) => {
      const jar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.28, 10),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 })
      );
      jar.position.set(4.55 + i * 0.42, 1.02, -1.92);
      jar.castShadow = true;
      warungGroup.add(jar);

      const lid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.115, 0.115, 0.05, 10),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
      );
      lid.position.set(4.55 + i * 0.42, 1.18, -1.92);
      warungGroup.add(lid);
    });

    // Hanging snack sachets (rentengan) under Warung awning
    const sachetColors = [0xef4444, 0xfacc15, 0x22c55e, 0x38bdf8, 0xf97316, 0xec4899];
    for (let rx = 0; rx < 6; rx++) {
      for (let ry = 0; ry < 3; ry++) {
        const sachet = new THREE.Mesh(
          createRoundedBoxGeometry(0.18, 0.19, 0.04, 0.01),
          new THREE.MeshStandardMaterial({
            color: sachetColors[(rx + ry) % sachetColors.length],
            roughness: 0.45,
          })
        );
        sachet.position.set(4.3 + rx * 0.4, 1.92 - ry * 0.23, -1.68);
        warungGroup.add(sachet);
      }
    }

    // Blue-white drink cooler beside Warung counter
    const coolerBody = new THREE.Mesh(
      createRoundedBoxGeometry(0.58, 0.78, 0.52, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.35 })
    );
    coolerBody.position.set(6.82, 0.39, -1.96);
    coolerBody.castShadow = true;
    warungGroup.add(coolerBody);

    const coolerLid = new THREE.Mesh(
      createRoundedBoxGeometry(0.6, 0.1, 0.54, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.32 })
    );
    coolerLid.position.set(6.82, 0.82, -1.96);
    warungGroup.add(coolerLid);

    // Wooden eating bench in front of Warung
    const bench = new THREE.Mesh(
      createRoundedBoxGeometry(2.1, 0.36, 0.42, 0.03),
      warungWood
    );
    bench.position.set(5.45, 0.18, -1.45);
    bench.castShadow = true;
    warungGroup.add(bench);

    // Hanging "WARUNG" signboard
    const warungSign = new THREE.Mesh(
      createRoundedBoxGeometry(2.1, 0.48, 0.08, 0.03),
      new THREE.MeshStandardMaterial({
        map: this.createSignboardTexture(
          'WARUNG KELONTONG',
          '#14532d',
          '#fef08a',
          '#fbbf24'
        ),
        roughness: 0.45,
      })
    );
    warungSign.position.set(5.45, 2.58, -2.42);
    warungGroup.add(warungSign);

    this.warungLight = new THREE.PointLight(0xfef08a, 0.9, 7, 1.6);
    this.warungLight.position.set(5.45, 1.9, -1.9);
    warungGroup.add(this.warungLight);

    // Shopkeeper NPC (Bu Sari) standing behind counter
    this.shopkeeperRig = createCharacterModel({
      shirtColor: 0x059669,
      pantsColor: 0x334155,
      clothingStyle: 'vest',
      vestColor: 0xf59e0b,
      accentColor: 0xfbbf24,
      hairColor: 0x3b2820,
      skinColor: 0xe6b494,
      hairStyle: 'bun_bangs',
      hasRoundGlasses: true,
      shadowTex: createContactShadowTexture(),
    });
    this.shopkeeperRig.group.position.set(6.35, 0, -2.48);
    this.shopkeeperRig.group.rotation.y = 0;
    warungGroup.add(this.shopkeeperRig.group);

    const warungHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 2.4, 2.6),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    warungHitbox.position.set(5.45, 1.2, -2.35);
    warungGroup.add(warungHitbox);

    const warungBadge = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.createLabelTexture('Warung Kelontong', '#f59e0b', 330),
        transparent: true,
        depthTest: false,
      })
    );
    warungBadge.scale.set(1.85, 0.4, 1);
    warungBadge.position.set(5.45, 3.05, -2.25);
    warungGroup.add(warungBadge);

    this.scene.add(warungGroup);
    colliders.push({ minX: 3.7, maxX: 7.25, minZ: -4.4, maxZ: -1.18 });
    this.interactables.push({
      mesh: warungHitbox,
      type: 'nb_warung',
      id: 'nb_warung',
      label: 'Warung Kelontong Bu Sari',
      actionHint: 'Belanja di Warung',
      hoverLabel: 'Klik Warung: Belanja Stok Masak & Camilan',
      interactPos: new THREE.Vector3(5.35, 0, -0.78),
      lookTarget: new THREE.Vector3(5.45, 0.95, -2.2),
    });

    // =========================================================
    // 3. LEFT EDGE: HALTE TRANSPORTASI + SIGNPOST (ARAH KANTOR)
    // =========================================================
    const halteGroup = new THREE.Group();
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x0f766e,
      metalness: 0.35,
      roughness: 0.45,
    });

    const halteCenterX = -6.45;
    const halteCenterZ = -1.05;

    // Local shelter group rotated -90° around Y so open front & bench face +Z (main road)
    const halteShelterGroup = new THREE.Group();
    halteShelterGroup.position.set(halteCenterX, 0, halteCenterZ);
    halteShelterGroup.rotation.y = -Math.PI / 2;

    const halteFloor = new THREE.Mesh(
      createRoundedBoxGeometry(1.75, 0.08, 2.75, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.78 })
    );
    halteFloor.position.set(0, 0.04, 0);
    halteFloor.receiveShadow = true;
    halteShelterGroup.add(halteFloor);

    const halteRoof = new THREE.Mesh(
      createRoundedBoxGeometry(1.85, 0.14, 2.9, 0.04),
      metalMat
    );
    halteRoof.position.set(0, 2.25, 0);
    halteRoof.castShadow = true;
    halteShelterGroup.add(halteRoof);

    const halteBack = new THREE.Mesh(
      createRoundedBoxGeometry(0.12, 2.1, 2.55, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 })
    );
    halteBack.position.set(-0.75, 1.12, 0);
    halteBack.castShadow = true;
    halteShelterGroup.add(halteBack);

    const halteBench = new THREE.Mesh(
      createRoundedBoxGeometry(0.45, 0.42, 1.85, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.65 })
    );
    halteBench.position.set(-0.27, 0.25, 0);
    halteBench.castShadow = true;
    halteShelterGroup.add(halteBench);

    // Slim front-side support posts matching shelter orientation
    for (const pz of [-1.22, 1.22]) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.055, 2.18, 8),
        metalMat
      );
      post.position.set(0.76, 1.12, pz);
      post.castShadow = true;
      halteShelterGroup.add(post);
    }

    halteGroup.add(halteShelterGroup);

    // 3D Wooden Road Signpost at sidewalk corner near the T-junction intersection
    const signPostPoleL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.075, 1.9, 8),
      woodMat
    );
    signPostPoleL.position.set(-2.15, 0.95, 0.25);
    signPostPoleL.castShadow = true;
    halteGroup.add(signPostPoleL);

    const signBoardL = new THREE.Mesh(
      createRoundedBoxGeometry(1.85, 0.48, 0.09, 0.02),
      new THREE.MeshStandardMaterial({
        map: this.createSignboardTexture(
          '← Arah Kantor / Halte',
          '#1e3a8a',
          '#f8fafc',
          '#38bdf8'
        ),
        roughness: 0.45,
      })
    );
    signBoardL.position.set(-2.15, 1.72, 0.25);
    signBoardL.castShadow = true;
    halteGroup.add(signBoardL);

    const halteRing = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.74, 30),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.52,
      })
    );
    halteRing.rotation.x = -Math.PI / 2;
    halteRing.position.set(halteCenterX, 0.048, 0.28);
    halteGroup.add(halteRing);
    this.portalRings.push(halteRing);

    const halteHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(3.0, 2.4, 2.0),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    halteHitbox.position.set(halteCenterX, 1.2, halteCenterZ + 0.05);
    halteGroup.add(halteHitbox);

    const halteBadge = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.createLabelTexture('Halte · Ke Kantor', '#38bdf8', 320),
        transparent: true,
        depthTest: false,
      })
    );
    halteBadge.scale.set(1.85, 0.4, 1);
    halteBadge.position.set(halteCenterX, 2.85, halteCenterZ);
    halteGroup.add(halteBadge);

    this.scene.add(halteGroup);
    colliders.push({ minX: -7.95, maxX: -4.95, minZ: -2.02, maxZ: -0.14 });
    colliders.push({ minX: -2.36, maxX: -1.94, minZ: 0.04, maxZ: 0.46 });
    this.interactables.push({
      mesh: halteHitbox,
      type: 'nb_bus_stop',
      id: 'nb_bus_stop',
      label: 'Halte Transportasi',
      actionHint: 'Pilih Transportasi ke Kantor',
      hoverLabel: 'Klik Halte: Berangkat ke Kantor (Angkot/Ojek)',
      interactPos: new THREE.Vector3(halteCenterX, 0, 0.28),
      lookTarget: new THREE.Vector3(halteCenterX, 0.9, halteCenterZ),
    });

    // =========================================================
    // 4. BOTTOM PATH: ARCHWAY & SIGNPOST (ARAH RUANG PUBLIK)
    // =========================================================
    const publicGateGroup = new THREE.Group();
    for (const gx of [-1.7, 1.7]) {
      const post = new THREE.Mesh(
        createRoundedBoxGeometry(0.24, 2.15, 0.24, 0.03),
        woodMat
      );
      post.position.set(gx, 1.07, 6.45);
      post.castShadow = true;
      publicGateGroup.add(post);

      const planter = new THREE.Mesh(
        createRoundedBoxGeometry(0.5, 0.36, 0.5, 0.04),
        new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78 })
      );
      planter.position.set(gx * 1.28, 0.18, 6.45);
      planter.castShadow = true;
      publicGateGroup.add(planter);

      const bloom = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.3, 1),
        new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.7 })
      );
      bloom.position.set(gx * 1.28, 0.52, 6.45);
      publicGateGroup.add(bloom);
    }

    const archBeam = new THREE.Mesh(
      createRoundedBoxGeometry(3.85, 0.55, 0.22, 0.04),
      new THREE.MeshStandardMaterial({
        map: this.createSignboardTexture(
          '↓ Menuju Ruang Publik',
          '#065f46',
          '#ecfdf5',
          '#34d399'
        ),
        roughness: 0.45,
      })
    );
    archBeam.position.set(0, 2.25, 6.45);
    archBeam.castShadow = true;
    publicGateGroup.add(archBeam);

    const publicRing = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 0.82, 30),
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
      })
    );
    publicRing.rotation.x = -Math.PI / 2;
    publicRing.position.set(0, 0.042, 6.05);
    publicGateGroup.add(publicRing);
    this.portalRings.push(publicRing);

    const publicHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 2.5, 1.3),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    publicHitbox.position.set(0, 1.25, 6.35);
    publicGateGroup.add(publicHitbox);

    const publicBadge = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.createLabelTexture('Arah Ruang Publik', '#34d399', 320),
        transparent: true,
        depthTest: false,
      })
    );
    publicBadge.scale.set(1.85, 0.4, 1);
    publicBadge.position.set(0, 2.95, 6.45);
    publicGateGroup.add(publicBadge);

    this.scene.add(publicGateGroup);
    colliders.push({ minX: -2.55, maxX: -1.4, minZ: 6.1, maxZ: 6.85 });
    colliders.push({ minX: 1.4, maxX: 2.55, minZ: 6.1, maxZ: 6.85 });
    this.interactables.push({
      mesh: publicHitbox,
      type: 'nb_public_exit',
      id: 'nb_public_exit',
      label: 'Ruang Publik & Taman Kota',
      actionHint: 'Pergi ke Ruang Publik',
      hoverLabel: 'Klik Gerbang: Jalan ke Ruang Publik & Taman',
      interactPos: new THREE.Vector3(0, 0, 5.7),
      lookTarget: new THREE.Vector3(0, 1.0, 7.2),
    });

    // =========================================================
    // 5. NATURAL FRAMING, TREES, STREET LAMPS & WARUNG SCOOTERS
    // =========================================================
    // Center T-junction 3D wooden directional signpost pointing Left (Halte/Kantor) & Down (Ruang Publik)
    const centerSignGroup = new THREE.Group();
    const centerPost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.095, 1.95, 10),
      woodMat
    );
    centerPost.position.set(-2.35, 0.975, 3.75);
    centerPost.castShadow = true;
    centerSignGroup.add(centerPost);

    const centerPlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.28, 0.12, 12),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 })
    );
    centerPlinth.position.set(-2.35, 0.06, 3.75);
    centerSignGroup.add(centerPlinth);

    const arrowLeftBoard = new THREE.Mesh(
      createRoundedBoxGeometry(1.55, 0.34, 0.08, 0.02),
      new THREE.MeshStandardMaterial({
        map: this.createSignboardTexture('← Kantor / Halte', '#78350f', '#fef3c7', '#f59e0b'),
        roughness: 0.55,
      })
    );
    arrowLeftBoard.position.set(-2.65, 1.66, 3.75);
    arrowLeftBoard.castShadow = true;
    centerSignGroup.add(arrowLeftBoard);

    const arrowDownBoard = new THREE.Mesh(
      createRoundedBoxGeometry(1.55, 0.34, 0.08, 0.02),
      new THREE.MeshStandardMaterial({
        map: this.createSignboardTexture('↓ Ruang Publik', '#064e3b', '#ecfdf5', '#34d399'),
        roughness: 0.55,
      })
    );
    arrowDownBoard.position.set(-2.12, 1.24, 3.88);
    arrowDownBoard.rotation.y = 0.38;
    arrowDownBoard.castShadow = true;
    centerSignGroup.add(arrowDownBoard);

    this.scene.add(centerSignGroup);
    colliders.push({ minX: -2.65, maxX: -2.02, minZ: 3.45, maxZ: 4.05 });

    // Parked scooters beside Warung Kelontong
    const warungScooter1 = this.createMotorcycleMesh(0xdc2626);
    warungScooter1.position.set(7.72, 0, -2.35);
    warungScooter1.rotation.y = -0.35;
    this.scene.add(warungScooter1);

    const warungScooter2 = this.createMotorcycleMesh(0x475569);
    warungScooter2.position.set(7.85, 0, -1.25);
    warungScooter2.rotation.y = -0.75;
    this.scene.add(warungScooter2);
    colliders.push({ minX: 7.25, maxX: 8.35, minZ: -2.95, maxZ: -0.75 });

    // Trees framing the street naturally (no indoor walls)
    const treePlacements: [number, number, number, number][] = [
      [-6.8, -5.6, 1.1, 0x4d9b4a],
      [-9.6, -2.5, 1.25, 0x3d8b40],
      [9.4, -3.5, 1.2, 0x4d9b4a],
      [7.4, 5.1, 1.05, 0x56ab52],
      [-6.8, 5.2, 1.15, 0x3d8b40],
      [-9.8, 4.4, 1.3, 0x4d9b4a],
      [9.8, 4.4, 1.25, 0x56ab52],
      [4.2, 6.2, 0.95, 0x4d9b4a],
      [-4.2, 6.2, 0.95, 0x56ab52],
    ];
    for (const [tx, tz, sc, col] of treePlacements) {
      const tree = this.createTreeMesh(sc, col);
      tree.position.set(tx, 0, tz);
      this.scene.add(tree);
      if (tx > -8.5 && tx < 8.5 && tz > -6.8 && tz < 6.9) {
        colliders.push({
          minX: tx - 0.5,
          maxX: tx + 0.5,
          minZ: tz - 0.5,
          maxZ: tz + 0.5,
        });
      }
    }

    // Neighbor background cottages in distance so street feels lived-in
    const neighborPositions: [number, number, number][] = [
      [-9.5, -6.5, 0x93c5fd],
      [10.2, -6.4, 0xfcd34d],
    ];
    for (const [nx, nz, roofCol] of neighborPositions) {
      const nHouse = new THREE.Mesh(
        createRoundedBoxGeometry(4.2, 2.3, 2.8, 0.06),
        wallMat
      );
      nHouse.position.set(nx, 1.15, nz);
      nHouse.castShadow = true;
      this.scene.add(nHouse);

      const nRoof = new THREE.Mesh(
        createRoundedBoxGeometry(4.7, 0.5, 3.2, 0.05),
        new THREE.MeshStandardMaterial({ color: roofCol, roughness: 0.72 })
      );
      nRoof.position.set(nx, 2.48, nz);
      this.scene.add(nRoof);
    }

    // Street lamps
    this.createStreetLamp(-3.4, 0.55);
    this.createStreetLamp(3.2, 0.55);
    this.createStreetLamp(-2.2, 4.4);

    // Contact shadow pool visual under Bu Sari
    const sariShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.9, 0.9),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
      })
    );
    sariShadow.rotation.x = -Math.PI / 2;
    sariShadow.position.set(6.35, 0.015, -2.48);
    this.scene.add(sariShadow);

    return colliders;
  }

  private createMotorcycleMesh(bodyHex: number): THREE.Group {
    const motoGroup = new THREE.Group();
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.75,
      roughness: 0.25,
    });
    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.85,
    });
    const bodyMat = new THREE.MeshStandardMaterial({
      color: bodyHex,
      roughness: 0.32,
      metalness: 0.25,
    });

    // Main fairing & frame
    const body = new THREE.Mesh(
      createRoundedBoxGeometry(0.42, 0.38, 1.15, 0.08),
      bodyMat
    );
    body.position.set(0, 0.36, 0);
    body.castShadow = true;
    motoGroup.add(body);

    // Front shield & steering neck
    const frontShield = new THREE.Mesh(
      createRoundedBoxGeometry(0.36, 0.48, 0.24, 0.06),
      bodyMat
    );
    frontShield.position.set(0, 0.52, 0.42);
    frontShield.rotation.x = -0.22;
    frontShield.castShadow = true;
    motoGroup.add(frontShield);

    // Seat
    const seat = new THREE.Mesh(
      createRoundedBoxGeometry(0.32, 0.12, 0.56, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.68 })
    );
    seat.position.set(0, 0.58, -0.14);
    motoGroup.add(seat);

    // Handlebars & mirrors
    const handleBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.58, 8),
      metalMat
    );
    handleBar.rotation.z = Math.PI / 2;
    handleBar.position.set(0, 0.82, 0.34);
    motoGroup.add(handleBar);

    // Headlight
    const headlight = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 10, 10),
      new THREE.MeshStandardMaterial({
        color: 0xfef9c3,
        emissive: 0xfef08a,
        emissiveIntensity: 0.6,
        roughness: 0.2,
      })
    );
    headlight.position.set(0, 0.68, 0.52);
    motoGroup.add(headlight);

    // Chrome exhaust muffler
    const exhaust = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.05, 0.48, 8),
      metalMat
    );
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0.22, 0.22, -0.26);
    motoGroup.add(exhaust);

    // Front & rear wheels + metallic hubs
    for (const wz of [-0.38, 0.42]) {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.19, 0.12, 14),
        tireMat
      );
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(0, 0.19, wz);
      wheel.castShadow = true;
      motoGroup.add(wheel);

      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.1, 0.13, 10),
        metalMat
      );
      hub.rotation.z = Math.PI / 2;
      hub.position.set(0, 0.19, wz);
      motoGroup.add(hub);
    }

    return motoGroup;
  }

  private createLuxuryCarMesh(bodyHex: number): THREE.Group {
    const carGroup = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({
      color: bodyHex,
      metalness: 0.45,
      roughness: 0.26,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.25,
      roughness: 0.14,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.8,
      roughness: 0.22,
    });
    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.88,
    });

    // Lower chassis & hood
    const chassis = new THREE.Mesh(
      createRoundedBoxGeometry(1.42, 0.48, 2.55, 0.1),
      bodyMat
    );
    chassis.position.set(0, 0.42, 0);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    carGroup.add(chassis);

    // Upper SUV cabin
    const cabin = new THREE.Mesh(
      createRoundedBoxGeometry(1.24, 0.44, 1.48, 0.09),
      bodyMat
    );
    cabin.position.set(0, 0.82, -0.15);
    cabin.castShadow = true;
    carGroup.add(cabin);

    // Tinted windshield & rear glass wrap
    const frontWindshield = new THREE.Mesh(
      createRoundedBoxGeometry(1.12, 0.34, 0.08, 0.02),
      glassMat
    );
    frontWindshield.position.set(0, 0.81, 0.58);
    frontWindshield.rotation.x = -0.35;
    carGroup.add(frontWindshield);

    const sideGlass = new THREE.Mesh(
      createRoundedBoxGeometry(1.26, 0.28, 1.18, 0.03),
      glassMat
    );
    sideGlass.position.set(0, 0.82, -0.16);
    carGroup.add(sideGlass);

    // Roof rails
    for (const rx of [-0.46, 0.46]) {
      const rail = new THREE.Mesh(
        createRoundedBoxGeometry(0.05, 0.04, 1.15, 0.01),
        trimMat
      );
      rail.position.set(rx, 1.06, -0.15);
      carGroup.add(rail);
    }

    // Front grille & bumper trim
    const grille = new THREE.Mesh(
      createRoundedBoxGeometry(0.68, 0.18, 0.06, 0.02),
      trimMat
    );
    grille.position.set(0, 0.38, 1.26);
    carGroup.add(grille);

    // Headlights & Taillights
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xfef08a,
      emissiveIntensity: 0.65,
      roughness: 0.2,
    });
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.45,
      roughness: 0.25,
    });
    for (const lx of [-0.48, 0.48]) {
      const head = new THREE.Mesh(
        createRoundedBoxGeometry(0.24, 0.11, 0.06, 0.02),
        headMat
      );
      head.position.set(lx, 0.45, 1.26);
      carGroup.add(head);

      const tail = new THREE.Mesh(
        createRoundedBoxGeometry(0.24, 0.11, 0.06, 0.02),
        tailMat
      );
      tail.position.set(lx, 0.48, -1.26);
      carGroup.add(tail);
    }

    // Side mirrors
    for (const mx of [-0.74, 0.74]) {
      const mirror = new THREE.Mesh(
        createRoundedBoxGeometry(0.12, 0.09, 0.14, 0.02),
        bodyMat
      );
      mirror.position.set(mx, 0.68, 0.38);
      carGroup.add(mirror);
    }

    // 4 wheels with alloy rims
    const wheelOffsets: [number, number][] = [
      [-0.68, 0.76],
      [0.68, 0.76],
      [-0.68, -0.76],
      [0.68, -0.76],
    ];
    for (const [wx, wz] of wheelOffsets) {
      const tire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.18, 16),
        tireMat
      );
      tire.rotation.z = Math.PI / 2;
      tire.position.set(wx, 0.24, wz);
      tire.castShadow = true;
      carGroup.add(tire);

      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.19, 12),
        trimMat
      );
      rim.rotation.z = Math.PI / 2;
      rim.position.set(wx, 0.24, wz);
      carGroup.add(rim);
    }

    return carGroup;
  }

  private disposeGroupChildren(group: THREE.Group) {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        } else if (obj instanceof THREE.Sprite) {
          const mat = obj.material as THREE.SpriteMaterial;
          mat.map?.dispose();
          mat.dispose();
        }
      });
    }
  }

  private rebuildHouseExterior(tier: HomeTier) {
    this.disposeGroupChildren(this.houseRootGroup);
    this.houseExtraLights = [];
    this.houseExtraWindowMats = [];
    this.houseDoorRing = null;
    this.interactables = this.interactables.filter(
      (item) => item.id !== 'nb_house_door'
    );

    const houseGroup = this.houseRootGroup;
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x8a5a36,
      roughness: 0.68,
    });

    this.houseWindowMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0xfef3c7,
      emissiveIntensity: 0.35,
      roughness: 0.25,
    });

    if (tier === 1) {
      // =====================================================
      // LEVEL 1: KOS SEDERHANA (Existing Cozy Facade)
      // =====================================================
      const wallMat = new THREE.MeshStandardMaterial({
        color: 0xf7f2ea,
        roughness: 0.78,
      });
      const roofMat = new THREE.MeshStandardMaterial({
        color: 0xb85437,
        roughness: 0.72,
      });

      const houseBody = new THREE.Mesh(
        createRoundedBoxGeometry(6.2, 2.75, 3.2, 0.06),
        wallMat
      );
      houseBody.position.set(0, 1.38, -4.85);
      houseBody.castShadow = true;
      houseBody.receiveShadow = true;
      houseGroup.add(houseBody);

      const plinth = new THREE.Mesh(
        createRoundedBoxGeometry(6.35, 0.28, 3.35, 0.04),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.82 })
      );
      plinth.position.set(0, 0.14, -4.85);
      plinth.receiveShadow = true;
      houseGroup.add(plinth);

      const roofLower = new THREE.Mesh(
        createRoundedBoxGeometry(6.9, 0.45, 3.9, 0.05),
        roofMat
      );
      roofLower.position.set(0, 2.88, -4.85);
      roofLower.castShadow = true;
      houseGroup.add(roofLower);

      const roofUpper = new THREE.Mesh(
        createRoundedBoxGeometry(5.6, 0.55, 2.7, 0.05),
        new THREE.MeshStandardMaterial({ color: 0xa1452b, roughness: 0.72 })
      );
      roofUpper.position.set(0, 3.28, -4.85);
      roofUpper.castShadow = true;
      houseGroup.add(roofUpper);

      const porchDeck = new THREE.Mesh(
        createRoundedBoxGeometry(4.2, 0.16, 1.3, 0.03),
        new THREE.MeshStandardMaterial({ color: 0xd6be9f, roughness: 0.76 })
      );
      porchDeck.position.set(0, 0.08, -2.65);
      porchDeck.receiveShadow = true;
      houseGroup.add(porchDeck);

      const porchAwning = new THREE.Mesh(
        createRoundedBoxGeometry(3.5, 0.14, 1.25, 0.04),
        roofMat
      );
      porchAwning.position.set(0, 2.25, -2.75);
      porchAwning.rotation.x = 0.14;
      porchAwning.castShadow = true;
      houseGroup.add(porchAwning);

      for (const px of [-1.45, 1.45]) {
        const pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.075, 0.085, 2.15, 10),
          woodMat
        );
        pillar.position.set(px, 1.15, -2.18);
        pillar.castShadow = true;
        houseGroup.add(pillar);
      }

      const doorFrame = new THREE.Mesh(
        createRoundedBoxGeometry(1.22, 1.85, 0.12, 0.03),
        new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.65 })
      );
      doorFrame.position.set(0, 0.98, -3.23);
      houseGroup.add(doorFrame);

      const frontDoor = new THREE.Mesh(
        createRoundedBoxGeometry(1.04, 1.72, 0.08, 0.02),
        new THREE.MeshStandardMaterial({ color: 0x9c6234, roughness: 0.56 })
      );
      frontDoor.position.set(0, 0.96, -3.19);
      houseGroup.add(frontDoor);

      const doorKnob = new THREE.Mesh(
        new THREE.SphereGeometry(0.05, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.8, roughness: 0.2 })
      );
      doorKnob.position.set(0.36, 0.94, -3.12);
      houseGroup.add(doorKnob);

      for (const wx of [-1.95, 1.95]) {
        const winFrame = new THREE.Mesh(
          createRoundedBoxGeometry(1.15, 0.95, 0.1, 0.02),
          woodMat
        );
        winFrame.position.set(wx, 1.38, -3.23);
        houseGroup.add(winFrame);

        const winGlass = new THREE.Mesh(
          createRoundedBoxGeometry(0.95, 0.76, 0.06, 0.02),
          this.houseWindowMat
        );
        winGlass.position.set(wx, 1.38, -3.19);
        houseGroup.add(winGlass);
      }

      const porchBench = new THREE.Mesh(
        createRoundedBoxGeometry(0.95, 0.36, 0.42, 0.03),
        woodMat
      );
      porchBench.position.set(-1.32, 0.34, -2.72);
      porchBench.castShadow = true;
      houseGroup.add(porchBench);

      const porchBenchBack = new THREE.Mesh(
        createRoundedBoxGeometry(0.95, 0.34, 0.08, 0.02),
        woodMat
      );
      porchBenchBack.position.set(-1.32, 0.6, -2.9);
      porchBenchBack.castShadow = true;
      houseGroup.add(porchBenchBack);

      const doormat = new THREE.Mesh(
        createRoundedBoxGeometry(0.86, 0.03, 0.48, 0.01),
        new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.92 })
      );
      doormat.position.set(0, 0.175, -2.42);
      houseGroup.add(doormat);

      for (const px of [-1.05, 1.05]) {
        const pot = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.14, 0.32, 10),
          new THREE.MeshStandardMaterial({ color: 0xc26d48, roughness: 0.78 })
        );
        pot.position.set(px, 0.32, -2.35);
        pot.castShadow = true;
        houseGroup.add(pot);

        const shrub = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.24, 1),
          new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.78 })
        );
        shrub.position.set(px, 0.6, -2.35);
        shrub.castShadow = true;
        houseGroup.add(shrub);
      }

      const fenceMat = new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.78,
      });
      for (const fx of [-3.9, -2.5, 2.5, 3.9]) {
        const fenceSeg = new THREE.Mesh(
          createRoundedBoxGeometry(1.15, 0.52, 0.12, 0.02),
          fenceMat
        );
        fenceSeg.position.set(fx, 0.26, -1.9);
        fenceSeg.castShadow = true;
        houseGroup.add(fenceSeg);
      }

      this.porchLight = new THREE.PointLight(0xfde68a, 0.75, 6.5, 1.6);
      this.porchLight.position.set(0, 2.05, -2.55);
      houseGroup.add(this.porchLight);

      this.houseDoorRing = new THREE.Mesh(
        new THREE.RingGeometry(0.56, 0.68, 30),
        new THREE.MeshBasicMaterial({
          color: 0x10b981,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.52,
        })
      );
      this.houseDoorRing.rotation.x = -Math.PI / 2;
      this.houseDoorRing.position.set(0, 0.17, -2.28);
      houseGroup.add(this.houseDoorRing);

      const houseHitbox = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 2.3, 2.1),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      houseHitbox.position.set(0, 1.15, -2.75);
      houseGroup.add(houseHitbox);

      const houseBadge = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.createLabelTexture('Masuk ke Rumah', '#10b981', 310),
          transparent: true,
          depthTest: false,
        })
      );
      houseBadge.scale.set(1.75, 0.4, 1);
      houseBadge.position.set(0, 2.72, -2.35);
      houseGroup.add(houseBadge);

      this.houseColliders = [
        { minX: -3.25, maxX: 3.25, minZ: -6.5, maxZ: -2.2 },
      ];
      this.interactables.push({
        mesh: houseHitbox,
        type: 'nb_house_door',
        id: 'nb_house_door',
        label: 'Teras Rumah (Kos)',
        actionHint: 'Masuk ke Rumah',
        hoverLabel: 'Klik Pintu: Masuk ke Kos Sederhana',
        interactPos: new THREE.Vector3(0, 0, -1.65),
        lookTarget: new THREE.Vector3(0, 1.0, -3.2),
      });
    } else if (tier === 2) {
      // =====================================================
      // LEVEL 2: RUMAH MINIMALIS NYAMAN (Modern Facade + Carport + 1 Motorcycle)
      // =====================================================
      const wallMat = new THREE.MeshStandardMaterial({
        color: 0xfaf7f0,
        roughness: 0.72,
      });
      const teakMat = new THREE.MeshStandardMaterial({
        color: 0xb47342,
        roughness: 0.58,
      });
      const darkSteelMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        metalness: 0.4,
        roughness: 0.48,
      });

      // Wider modern minimalist main volume
      const mainBody = new THREE.Mesh(
        createRoundedBoxGeometry(5.6, 2.9, 3.1, 0.05),
        wallMat
      );
      mainBody.position.set(0.45, 1.45, -4.8);
      mainBody.castShadow = true;
      mainBody.receiveShadow = true;
      houseGroup.add(mainBody);

      // Warm stone plinth
      const plinth = new THREE.Mesh(
        createRoundedBoxGeometry(5.8, 0.25, 3.3, 0.03),
        new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 })
      );
      plinth.position.set(0.45, 0.125, -4.8);
      plinth.receiveShadow = true;
      houseGroup.add(plinth);

      // Sleek cantilevered flat modern roof with teak soffit accent
      const flatRoof = new THREE.Mesh(
        createRoundedBoxGeometry(6.35, 0.34, 3.85, 0.04),
        darkSteelMat
      );
      flatRoof.position.set(0.45, 3.04, -4.68);
      flatRoof.castShadow = true;
      houseGroup.add(flatRoof);

      const roofTrim = new THREE.Mesh(
        createRoundedBoxGeometry(6.2, 0.1, 3.7, 0.02),
        teakMat
      );
      roofTrim.position.set(0.45, 2.86, -4.68);
      houseGroup.add(roofTrim);

      // Warm teak wood louver accent wall panel on right wing
      for (let lx = 0; lx < 6; lx++) {
        const louver = new THREE.Mesh(
          createRoundedBoxGeometry(0.11, 2.45, 0.1, 0.02),
          teakMat
        );
        louver.position.set(1.25 + lx * 0.26, 1.45, -3.22);
        louver.castShadow = true;
        houseGroup.add(louver);
      }

      // Tiled front porch deck & minimalist canopy overhang
      const porchTile = new THREE.Mesh(
        createRoundedBoxGeometry(4.6, 0.14, 1.35, 0.03),
        new THREE.MeshStandardMaterial({ color: 0xe2ddd5, roughness: 0.68 })
      );
      porchTile.position.set(0.25, 0.07, -2.62);
      porchTile.receiveShadow = true;
      houseGroup.add(porchTile);

      const porchCanopy = new THREE.Mesh(
        createRoundedBoxGeometry(3.4, 0.12, 1.35, 0.03),
        darkSteelMat
      );
      porchCanopy.position.set(0, 2.38, -2.65);
      porchCanopy.castShadow = true;
      houseGroup.add(porchCanopy);

      const canopyWoodSoffit = new THREE.Mesh(
        createRoundedBoxGeometry(3.2, 0.06, 1.2, 0.02),
        teakMat
      );
      canopyWoodSoffit.position.set(0, 2.31, -2.65);
      houseGroup.add(canopyWoodSoffit);

      // Modern teak front door + black frame
      const doorFrame = new THREE.Mesh(
        createRoundedBoxGeometry(1.28, 2.02, 0.12, 0.02),
        darkSteelMat
      );
      doorFrame.position.set(0, 1.08, -3.22);
      houseGroup.add(doorFrame);

      const frontDoor = new THREE.Mesh(
        createRoundedBoxGeometry(1.08, 1.9, 0.08, 0.02),
        teakMat
      );
      frontDoor.position.set(0, 1.06, -3.18);
      houseGroup.add(frontDoor);

      const doorHandle = new THREE.Mesh(
        createRoundedBoxGeometry(0.06, 0.42, 0.06, 0.01),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.82, roughness: 0.2 })
      );
      doorHandle.position.set(0.38, 1.06, -3.11);
      houseGroup.add(doorHandle);

      // Large minimalist window panels
      for (const wx of [-1.45, 2.1]) {
        const winFrame = new THREE.Mesh(
          createRoundedBoxGeometry(1.15, 1.55, 0.1, 0.02),
          darkSteelMat
        );
        winFrame.position.set(wx, 1.35, -3.22);
        houseGroup.add(winFrame);

        const winGlass = new THREE.Mesh(
          createRoundedBoxGeometry(0.96, 1.36, 0.06, 0.02),
          this.houseWindowMat
        );
        winGlass.position.set(wx, 1.35, -3.18);
        houseGroup.add(winGlass);
      }

      // Tiled Carport / Porch Pad on Left + Pergola + 1 Parked Motorcycle
      const carportPad = new THREE.Mesh(
        createRoundedBoxGeometry(2.55, 0.05, 2.75, 0.03),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 })
      );
      carportPad.position.set(-3.28, 0.02, -2.18);
      carportPad.receiveShadow = true;
      houseGroup.add(carportPad);

      const carportBorder = new THREE.Mesh(
        createRoundedBoxGeometry(2.65, 0.03, 2.85, 0.03),
        new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 })
      );
      carportBorder.position.set(-3.28, 0.008, -2.18);
      carportBorder.receiveShadow = true;
      houseGroup.add(carportBorder);

      const carportRoof = new THREE.Mesh(
        createRoundedBoxGeometry(2.65, 0.1, 2.55, 0.03),
        darkSteelMat
      );
      carportRoof.position.set(-3.28, 2.34, -2.28);
      carportRoof.castShadow = true;
      houseGroup.add(carportRoof);

      for (let sx = -1.0; sx <= 1.0; sx += 0.4) {
        const slat = new THREE.Mesh(
          createRoundedBoxGeometry(0.14, 0.06, 2.38, 0.02),
          teakMat
        );
        slat.position.set(-3.28 + sx, 2.28, -2.28);
        houseGroup.add(slat);
      }

      for (const pz of [-3.38, -1.18]) {
        const post = new THREE.Mesh(
          createRoundedBoxGeometry(0.12, 2.3, 0.12, 0.02),
          darkSteelMat
        );
        post.position.set(-4.45, 1.15, pz);
        post.castShadow = true;
        houseGroup.add(post);
      }

      // 1 Parked Motorcycle in the Carport
      const parkedMoto = this.createMotorcycleMesh(0x0284c7);
      parkedMoto.position.set(-3.2, 0.045, -2.12);
      parkedMoto.rotation.y = 0.24;
      houseGroup.add(parkedMoto);

      // Minimalist planter boxes flanking porch
      for (const px of [-1.15, 1.25]) {
        const planter = new THREE.Mesh(
          createRoundedBoxGeometry(0.65, 0.34, 0.42, 0.03),
          new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.78 })
        );
        planter.position.set(px, 0.25, -2.22);
        planter.castShadow = true;
        houseGroup.add(planter);

        const bush = new THREE.Mesh(
          createRoundedBoxGeometry(0.52, 0.32, 0.32, 0.08),
          new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.75 })
        );
        bush.position.set(px, 0.5, -2.22);
        bush.castShadow = true;
        houseGroup.add(bush);
      }

      this.porchLight = new THREE.PointLight(0xfde68a, 0.9, 7.5, 1.5);
      this.porchLight.position.set(0, 2.15, -2.45);
      houseGroup.add(this.porchLight);

      const carportLight = new THREE.PointLight(0xfef3c7, 0.55, 5.5, 1.7);
      carportLight.position.set(-3.28, 2.15, -2.15);
      houseGroup.add(carportLight);
      this.houseExtraLights.push(carportLight);

      this.houseDoorRing = new THREE.Mesh(
        new THREE.RingGeometry(0.56, 0.68, 30),
        new THREE.MeshBasicMaterial({
          color: 0x8b5cf6,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.56,
        })
      );
      this.houseDoorRing.rotation.x = -Math.PI / 2;
      this.houseDoorRing.position.set(0, 0.16, -2.24);
      houseGroup.add(this.houseDoorRing);

      const houseHitbox = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 2.5, 2.2),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      houseHitbox.position.set(0, 1.25, -2.75);
      houseGroup.add(houseHitbox);

      const houseBadge = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.createLabelTexture('Masuk · Rumah Minimalis', '#a78bfa', 360),
          transparent: true,
          depthTest: false,
        })
      );
      houseBadge.scale.set(2.05, 0.42, 1);
      houseBadge.position.set(0, 2.92, -2.35);
      houseGroup.add(houseBadge);

      this.houseColliders = [
        { minX: -2.4, maxX: 3.3, minZ: -6.4, maxZ: -2.15 },
        { minX: -4.55, maxX: -2.35, minZ: -3.55, maxZ: -1.15 },
      ];
      this.interactables.push({
        mesh: houseHitbox,
        type: 'nb_house_door',
        id: 'nb_house_door',
        label: 'Rumah Minimalis Nyaman',
        actionHint: 'Masuk ke Rumah',
        hoverLabel: 'Klik Pintu: Masuk ke Rumah Minimalis Nyaman',
        interactPos: new THREE.Vector3(0, 0, -1.65),
        lookTarget: new THREE.Vector3(0, 1.05, -3.2),
      });
    } else {
      // =====================================================
      // LEVEL 3: EXECUTIVE VILLA (2-Story Luxury + Gated Driveway w/ SUV & Motorcycle)
      // =====================================================
      const stuccoMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.65,
      });
      const travertineMat = new THREE.MeshStandardMaterial({
        color: 0xe7dfd3,
        roughness: 0.72,
      });
      const charcoalMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.35,
        roughness: 0.42,
      });
      const walnutMat = new THREE.MeshStandardMaterial({
        color: 0x7c4a26,
        roughness: 0.52,
      });
      const balconyGlassMat = new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.42,
        roughness: 0.15,
        metalness: 0.15,
      });

      // Ground Floor Luxury Volume
      const groundFloor = new THREE.Mesh(
        createRoundedBoxGeometry(5.55, 2.65, 3.25, 0.05),
        travertineMat
      );
      groundFloor.position.set(0.55, 1.325, -4.85);
      groundFloor.castShadow = true;
      groundFloor.receiveShadow = true;
      houseGroup.add(groundFloor);

      // Ground floor grand wooden double door
      const doorFrame = new THREE.Mesh(
        createRoundedBoxGeometry(1.52, 2.15, 0.14, 0.02),
        charcoalMat
      );
      doorFrame.position.set(0, 1.15, -3.22);
      houseGroup.add(doorFrame);

      const doubleDoor = new THREE.Mesh(
        createRoundedBoxGeometry(1.32, 2.02, 0.09, 0.02),
        walnutMat
      );
      doubleDoor.position.set(0, 1.14, -3.17);
      houseGroup.add(doubleDoor);

      // Vertical gold center door seam & handles
      const doorSeam = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, 1.98, 0.03),
        charcoalMat
      );
      doorSeam.position.set(0, 1.14, -3.12);
      houseGroup.add(doorSeam);

      // Ground floor panoramic glass sidelights
      for (const wx of [-1.42, 1.92]) {
        const frame = new THREE.Mesh(
          createRoundedBoxGeometry(1.12, 2.05, 0.1, 0.02),
          charcoalMat
        );
        frame.position.set(wx, 1.25, -3.22);
        houseGroup.add(frame);

        const glass = new THREE.Mesh(
          createRoundedBoxGeometry(0.94, 1.86, 0.06, 0.02),
          this.houseWindowMat
        );
        glass.position.set(wx, 1.25, -3.18);
        houseGroup.add(glass);
      }

      // Second Story Cantilevered Executive Villa Volume
      const upperFloor = new THREE.Mesh(
        createRoundedBoxGeometry(5.85, 2.25, 3.45, 0.05),
        stuccoMat
      );
      upperFloor.position.set(0.55, 3.78, -4.65);
      upperFloor.castShadow = true;
      upperFloor.receiveShadow = true;
      houseGroup.add(upperFloor);

      // Upper floor walnut wood accent band
      const upperWoodBand = new THREE.Mesh(
        createRoundedBoxGeometry(2.3, 2.05, 0.12, 0.03),
        walnutMat
      );
      upperWoodBand.position.set(2.25, 3.78, -2.92);
      upperWoodBand.castShadow = true;
      houseGroup.add(upperWoodBand);

      // Upper floor panoramic studio window
      const upperWindowMat = new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        emissive: 0xfef08a,
        emissiveIntensity: 0.4,
        roughness: 0.2,
      });
      this.houseExtraWindowMats.push(upperWindowMat);

      const upperWinFrame = new THREE.Mesh(
        createRoundedBoxGeometry(2.65, 1.45, 0.12, 0.02),
        charcoalMat
      );
      upperWinFrame.position.set(-0.35, 3.82, -2.92);
      houseGroup.add(upperWinFrame);

      const upperWinGlass = new THREE.Mesh(
        createRoundedBoxGeometry(2.45, 1.26, 0.06, 0.02),
        upperWindowMat
      );
      upperWinGlass.position.set(-0.35, 3.82, -2.88);
      houseGroup.add(upperWinGlass);

      // Upper floor front balcony slab + glass railing
      const balconySlab = new THREE.Mesh(
        createRoundedBoxGeometry(4.65, 0.18, 0.95, 0.03),
        charcoalMat
      );
      balconySlab.position.set(0.45, 2.72, -2.65);
      balconySlab.castShadow = true;
      houseGroup.add(balconySlab);

      const balconyGlass = new THREE.Mesh(
        createRoundedBoxGeometry(4.52, 0.58, 0.05, 0.01),
        balconyGlassMat
      );
      balconyGlass.position.set(0.45, 3.1, -2.2);
      houseGroup.add(balconyGlass);

      const balconyRail = new THREE.Mesh(
        createRoundedBoxGeometry(4.6, 0.06, 0.08, 0.02),
        charcoalMat
      );
      balconyRail.position.set(0.45, 3.4, -2.2);
      houseGroup.add(balconyRail);

      // Modern Flat Villa Roof with warm soffit overhang
      const villaRoof = new THREE.Mesh(
        createRoundedBoxGeometry(6.45, 0.28, 4.1, 0.04),
        charcoalMat
      );
      villaRoof.position.set(0.55, 5.04, -4.45);
      villaRoof.castShadow = true;
      houseGroup.add(villaRoof);

      const villaRoofWood = new THREE.Mesh(
        createRoundedBoxGeometry(6.25, 0.08, 3.9, 0.02),
        walnutMat
      );
      villaRoofWood.position.set(0.55, 4.88, -4.45);
      houseGroup.add(villaRoofWood);

      // Limestone Front Terrace & Wide Steps
      const terraceDeck = new THREE.Mesh(
        createRoundedBoxGeometry(4.6, 0.16, 1.3, 0.03),
        new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.65 })
      );
      terraceDeck.position.set(0.55, 0.08, -2.62);
      terraceDeck.receiveShadow = true;
      houseGroup.add(terraceDeck);

      const terraceStep = new THREE.Mesh(
        createRoundedBoxGeometry(2.2, 0.08, 0.55, 0.02),
        new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.7 })
      );
      terraceStep.position.set(0, 0.04, -1.85);
      terraceStep.receiveShadow = true;
      houseGroup.add(terraceStep);

      // Gated Granite Driveway & Carport on Left (featuring SUV Car + Motorcycle)
      const drivewaySlab = new THREE.Mesh(
        createRoundedBoxGeometry(2.9, 0.05, 3.55, 0.03),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.72 })
      );
      drivewaySlab.position.set(-3.22, 0.02, -2.28);
      drivewaySlab.receiveShadow = true;
      houseGroup.add(drivewaySlab);

      const drivewayApron = new THREE.Mesh(
        createRoundedBoxGeometry(2.65, 0.04, 0.9, 0.02),
        new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.78 })
      );
      drivewayApron.position.set(-3.22, 0.018, -0.78);
      drivewayApron.receiveShadow = true;
      houseGroup.add(drivewayApron);

      // Carport cantilevered canopy
      const carportRoof = new THREE.Mesh(
        createRoundedBoxGeometry(2.95, 0.12, 3.05, 0.03),
        charcoalMat
      );
      carportRoof.position.set(-3.22, 2.48, -2.55);
      carportRoof.castShadow = true;
      houseGroup.add(carportRoof);

      const carportTrim = new THREE.Mesh(
        createRoundedBoxGeometry(2.8, 0.06, 2.88, 0.02),
        walnutMat
      );
      carportTrim.position.set(-3.22, 2.41, -2.55);
      houseGroup.add(carportTrim);

      for (const pz of [-3.95, -2.55]) {
        const post = new THREE.Mesh(
          createRoundedBoxGeometry(0.14, 2.45, 0.14, 0.02),
          charcoalMat
        );
        post.position.set(-4.58, 1.225, pz);
        post.castShadow = true;
        houseGroup.add(post);
      }

      // Gated Driveway Pillars with warm glowing gate lanterns + retracted sliding gate
      for (const gx of [-4.58, -1.78]) {
        const pillar = new THREE.Mesh(
          createRoundedBoxGeometry(0.32, 1.38, 0.32, 0.03),
          travertineMat
        );
        pillar.position.set(gx, 0.69, -0.95);
        pillar.castShadow = true;
        houseGroup.add(pillar);

        const cap = new THREE.Mesh(
          createRoundedBoxGeometry(0.38, 0.08, 0.38, 0.02),
          charcoalMat
        );
        cap.position.set(gx, 1.4, -0.95);
        houseGroup.add(cap);

        const globe = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 10, 10),
          new THREE.MeshStandardMaterial({
            color: 0xfef3c7,
            emissive: 0xfbbf24,
            emissiveIntensity: 0.8,
            roughness: 0.25,
          })
        );
        globe.position.set(gx, 1.54, -0.95);
        houseGroup.add(globe);
      }

      // Open sliding gate leaf parked along the left side
      const gateFrame = new THREE.Mesh(
        createRoundedBoxGeometry(0.08, 1.08, 1.35, 0.02),
        charcoalMat
      );
      gateFrame.position.set(-4.54, 0.62, -1.68);
      gateFrame.castShadow = true;
      houseGroup.add(gateFrame);

      for (let gz = 0; gz < 4; gz++) {
        const slat = new THREE.Mesh(
          createRoundedBoxGeometry(0.1, 0.92, 0.16, 0.01),
          walnutMat
        );
        slat.position.set(-4.54, 0.62, -2.14 + gz * 0.3);
        houseGroup.add(slat);
      }

      // Parked Luxury Sedan/SUV + Parked Motorcycle in the Villa Driveway
      const parkedCar = this.createLuxuryCarMesh(0x1e293b);
      parkedCar.position.set(-3.62, 0.045, -2.42);
      parkedCar.rotation.y = 0.04;
      houseGroup.add(parkedCar);

      const parkedMoto = this.createMotorcycleMesh(0xdc2626);
      parkedMoto.position.set(-2.32, 0.045, -2.35);
      parkedMoto.rotation.y = 0.14;
      houseGroup.add(parkedMoto);

      // Upgraded Villa Landscaping & Warm Exterior Sconce/Garden Lighting
      for (const px of [-1.18, 1.18]) {
        const planter = new THREE.Mesh(
          createRoundedBoxGeometry(0.55, 0.42, 0.45, 0.03),
          travertineMat
        );
        planter.position.set(px, 0.29, -2.18);
        planter.castShadow = true;
        houseGroup.add(planter);

        const shrub = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.28, 1),
          new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.72 })
        );
        shrub.position.set(px, 0.68, -2.18);
        shrub.castShadow = true;
        houseGroup.add(shrub);
      }

      // Manicured hedge border & warm garden bollards along front right yard
      const hedge = new THREE.Mesh(
        createRoundedBoxGeometry(2.05, 0.46, 0.38, 0.06),
        new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.78 })
      );
      hedge.position.set(2.15, 0.23, -1.65);
      hedge.castShadow = true;
      houseGroup.add(hedge);

      for (const bx of [1.35, 2.95]) {
        const bollard = new THREE.Mesh(
          createRoundedBoxGeometry(0.1, 0.48, 0.1, 0.02),
          charcoalMat
        );
        bollard.position.set(bx, 0.24, -1.3);
        bollard.castShadow = true;
        houseGroup.add(bollard);

        const bollardGlow = new THREE.Mesh(
          createRoundedBoxGeometry(0.11, 0.1, 0.11, 0.01),
          new THREE.MeshStandardMaterial({
            color: 0xfef3c7,
            emissive: 0xfbbf24,
            emissiveIntensity: 0.85,
            roughness: 0.25,
          })
        );
        bollardGlow.position.set(bx, 0.44, -1.3);
        houseGroup.add(bollardGlow);
      }

      this.porchLight = new THREE.PointLight(0xfde68a, 1.05, 8.5, 1.5);
      this.porchLight.position.set(0, 2.35, -2.42);
      houseGroup.add(this.porchLight);

      const drivewayLight = new THREE.PointLight(0xfef3c7, 0.75, 7.0, 1.6);
      drivewayLight.position.set(-3.22, 2.25, -2.1);
      houseGroup.add(drivewayLight);
      this.houseExtraLights.push(drivewayLight);

      const gardenLight = new THREE.PointLight(0xfde68a, 0.6, 5.5, 1.7);
      gardenLight.position.set(2.15, 0.75, -1.35);
      houseGroup.add(gardenLight);
      this.houseExtraLights.push(gardenLight);

      this.houseDoorRing = new THREE.Mesh(
        new THREE.RingGeometry(0.58, 0.7, 30),
        new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.58,
        })
      );
      this.houseDoorRing.rotation.x = -Math.PI / 2;
      this.houseDoorRing.position.set(0, 0.17, -2.22);
      houseGroup.add(this.houseDoorRing);

      const houseHitbox = new THREE.Mesh(
        new THREE.BoxGeometry(3.6, 3.2, 2.4),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      houseHitbox.position.set(0, 1.5, -2.75);
      houseGroup.add(houseHitbox);

      const houseBadge = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.createLabelTexture('Masuk · Executive Villa', '#f59e0b', 360),
          transparent: true,
          depthTest: false,
        })
      );
      houseBadge.scale.set(2.15, 0.44, 1);
      houseBadge.position.set(0, 3.65, -2.18);
      houseGroup.add(houseBadge);

      this.houseColliders = [
        { minX: -2.25, maxX: 3.35, minZ: -6.45, maxZ: -2.05 },
        { minX: -4.68, maxX: -1.92, minZ: -4.25, maxZ: -1.25 },
        { minX: 1.05, maxX: 3.25, minZ: -1.95, maxZ: -1.25 },
        { minX: -1.95, maxX: -1.62, minZ: -1.15, maxZ: -0.78 },
      ];
      this.interactables.push({
        mesh: houseHitbox,
        type: 'nb_house_door',
        id: 'nb_house_door',
        label: 'Executive Villa (2 Lantai)',
        actionHint: 'Masuk ke Rumah',
        hoverLabel: 'Klik Pintu: Masuk ke Executive Villa',
        interactPos: new THREE.Vector3(0, 0, -1.65),
        lookTarget: new THREE.Vector3(0, 1.1, -3.2),
      });
    }
  }

  public setHomeTier(tier: HomeTier) {
    if (this.homeTier === tier && this.houseRootGroup.children.length > 0) {
      return;
    }
    this.homeTier = tier;
    this.rebuildHouseExterior(tier);
    this.obstacles = [...this.staticColliders, ...this.houseColliders];
    this.navMesh = new OfficeNavMesh(this.obstacles, 0.36, NEIGHBORHOOD_BOUNDS);
    this.updateTimeOfDay(this.lastMinutesFromMidnight);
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
    this.clickRing.position.y = 0.032;
    this.scene.add(this.clickRing);

    const pGeom = new THREE.BoxGeometry(0.09, 0.09, 0.09);
    for (let i = 0; i < 20; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true });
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
      sprite.scale.set(1.8, 0.45, 1);
      sprite.visible = false;
      this.scene.add(sprite);
      this.popupPool.push({
        sprite,
        life: 0,
        maxLife: 1.4,
        active: false,
      });
    }
  }

  public spawnAtPorch() {
    this.waypointQueue = [];
    this.waypointSegEnd = null;
    this.waypointOnComplete = null;
    this.playerPos.set(...SPAWN_PORCH);
    this.playerYaw = 0;
    this.syncPlayerMesh();
  }

  public spawnAtBusStop() {
    this.waypointQueue = [];
    this.waypointSegEnd = null;
    this.waypointOnComplete = null;
    this.playerPos.set(...SPAWN_BUS_STOP);
    this.playerYaw = 0.25;
    this.syncPlayerMesh();
  }

  public spawnAtPublicReturn() {
    this.waypointQueue = [];
    this.waypointSegEnd = null;
    this.waypointOnComplete = null;
    this.playerPos.set(...SPAWN_PUBLIC_RETURN);
    this.playerYaw = Math.PI;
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
    this.cameraZoomFactor = aspect < 0.85 ? 1.24 : 1.04;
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
    this.lastMinutesFromMidnight = minutesFromMidnight;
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
    this.keyLight.intensity = 1.05 * (1 - eveningBlend * 0.56);
    this.hemiLight.intensity = 0.72 * (1 - eveningBlend * 0.45);
    this.scene.environmentIntensity = 0.28 * (1 - eveningBlend * 0.48);

    const nightGlow = isNight ? 1.85 : eveningBlend > 0.18 ? 1.15 : 0.25;
    if (this.porchLight) {
      this.porchLight.intensity = nightGlow * 0.85;
    }
    for (const extraLight of this.houseExtraLights) {
      extraLight.intensity = nightGlow * 0.72;
    }
    this.warungLight.intensity = nightGlow * 1.1;
    for (const l of this.streetLights) {
      l.intensity = isNight ? 1.95 : eveningBlend > 0.18 ? 1.1 : 0.15;
    }
    for (const mat of this.lampBulbMats) {
      mat.emissiveIntensity = isNight ? 1.65 : eveningBlend > 0.18 ? 1.05 : 0.2;
    }
    if (this.houseWindowMat) {
      this.houseWindowMat.emissiveIntensity =
        isNight || eveningBlend > 0.3 ? 1.15 : 0.28;
    }
    for (const wMat of this.houseExtraWindowMats) {
      wMat.emissiveIntensity =
        isNight || eveningBlend > 0.3 ? 1.15 : 0.28;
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
      canvas.width = 360;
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
    slot.maxLife = 1.45;
    slot.sprite.visible = true;
    slot.sprite.position.set(this.playerPos.x, 2.0, this.playerPos.z);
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

  private walkToAndInteract(item: NeighborhoodInteractable) {
    const dist = this.playerPos.distanceTo(item.interactPos);
    if (dist < 1.2) {
      this.playerYaw = Math.atan2(
        item.lookTarget.x - this.playerPos.x,
        item.lookTarget.z - this.playerPos.z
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

    this.clickRing.position.set(
      item.interactPos.x,
      0.036,
      item.interactPos.z
    );
    this.clickRingLife = 0.8;

    this.walkPathTo(item.interactPos.x, item.interactPos.z, () => {
      this.playerYaw = Math.atan2(
        item.lookTarget.x - this.playerPos.x,
        item.lookTarget.z - this.playerPos.z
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

  private updatePlayer(dt: number, elapsed: number) {
    let isMoving = false;

    if (this.waypointSegEnd && this.cameraMode === 'playing') {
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
      if (this.stepSoundAccum >= 0.32) {
        this.stepSoundAccum = 0;
        audioSynth.playFootstep();
      }
    } else {
      this.stepSoundAccum = 0.2;
    }

    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.y = this.playerYaw;

    if (isMoving) {
      const stride = this.walkCycleTime * 11.5;
      const swing = Math.sin(stride) * 0.62;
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
        Math.max(0, -swing) * 0.72,
        18,
        dt
      );
      this.playerRig.rightShin.rotation.x = THREE.MathUtils.damp(
        this.playerRig.rightShin.rotation.x,
        Math.max(0, swing) * 0.72,
        18,
        dt
      );
      this.playerRig.bodyGroup.position.y =
        0.46 + Math.abs(Math.sin(stride)) * 0.048;
      this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(
        this.playerRig.leftArm.rotation.x,
        -swing * 0.52,
        16,
        dt
      );
      this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(
        this.playerRig.rightArm.rotation.x,
        swing * 0.52,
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

    // Idle animation on shopkeeper Bu Sari
    this.shopkeeperRig.bodyGroup.position.y =
      0.46 + Math.sin(elapsed * 2.1 + 1.1) * 0.014;
    this.shopkeeperRig.headGroup.rotation.y = Math.sin(elapsed * 0.9) * 0.14;

    const blink = elapsed % 3.4;
    const eyeScale =
      blink < 0.14
        ? 1.18 * (0.12 + 0.88 * Math.abs((blink - 0.07) / 0.07))
        : 1.18;
    this.playerRig.leftEye.scale.y = eyeScale;
    this.playerRig.rightEye.scale.y = eyeScale;

    let bestTarget: InteractionTarget | null = null;
    let bestDist = 2.05;
    for (const item of this.interactables) {
      const dist = this.playerPos.distanceTo(item.interactPos);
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
    if (this.houseDoorRing) {
      const mat = this.houseDoorRing.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.45 + Math.sin(elapsed * 2.8) * 0.18;
    }

    if (this.clickRingLife > 0) {
      this.clickRingLife = Math.max(0, this.clickRingLife - dt);
      const mat = this.clickRing.material as THREE.MeshBasicMaterial;
      mat.opacity = this.clickRingLife * 1.2;
      this.clickRing.scale.setScalar(1 + (0.8 - this.clickRingLife) * 0.7);
    } else {
      (this.clickRing.material as THREE.MeshBasicMaterial).opacity = 0;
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
      const radius = 19;
      _camGoal.set(
        Math.sin(isoAngle) * radius,
        13.5,
        Math.cos(isoAngle) * radius
      );
      _lookGoal.set(0, 0.85, 0.4);
    } else {
      const orbitRadius = 18.2 * this.cameraZoomFactor;
      const horizDist = Math.cos(this.cameraPitchAngle) * orbitRadius;
      const height = 0.9 + Math.sin(this.cameraPitchAngle) * orbitRadius;
      const ox = Math.sin(this.cameraYawOffset) * horizDist;
      const oz = Math.cos(this.cameraYawOffset) * horizDist;

      _camGoal.set(
        this.playerPos.x * 0.65 + ox,
        height,
        this.playerPos.z * 0.65 + oz
      );
      _lookGoal.set(this.playerPos.x * 0.65, 0.85, this.playerPos.z * 0.65);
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
