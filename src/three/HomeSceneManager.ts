import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HomeTier, InteractionTarget } from '../types/game';
import { audioSynth } from '../utils/audioSynth';
import {
  CharacterRig,
  createCharacterModel,
  createRoundedBoxGeometry,
} from './models';
import { NavBounds, NavColliderBox, OfficeNavMesh } from './navmesh';
import {
  createContactShadowTexture,
  createMonitorScreenTexture,
  createOakWoodTexture,
  woodPlankTexture,
} from './textures';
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

export interface HomeRemoteProjectStatus {
  hasProject: boolean;
  label: string;
  progress: number;
  accentHex: string;
  isPausedByNight?: boolean;
  isPausedByWeekend?: boolean;
}

type HomeInteractableType =
  | 'home_bed'
  | 'home_bathroom'
  | 'home_kitchen'
  | 'home_door'
  | 'home_desk'
  | 'home_tv'
  | 'home_pool';

interface HomeInteractable {
  mesh: THREE.Object3D;
  type: HomeInteractableType;
  id: string;
  label: string;
  actionHint: string;
  interactPos: THREE.Vector3;
  zoneBounds?: { minX: number; maxX: number; minZ: number; maxZ: number };
  lookTarget: THREE.Vector3;
  floor: 'ground' | 'mezz';
}

const TIER1_BOUNDS: NavBounds = { minX: -4.2, maxX: 4.2, minZ: -3.6, maxZ: 3.6 };
const TIER2_BOUNDS: NavBounds = { minX: -5.3, maxX: 5.3, minZ: -4.1, maxZ: 4.1 };
const TIER3_GROUND_BOUNDS: NavBounds = {
  minX: -6.2,
  maxX: 6.2,
  minZ: -4.8,
  maxZ: 5.0,
};
const TIER3_MEZZ_BOUNDS: NavBounds = {
  minX: -6.1,
  maxX: 6.0,
  minZ: -4.7,
  maxZ: -1.35,
};
const TIER3_MEZZ_Y = 2.05;
const TIER3_STAIR_X_MIN = 4.5;
const TIER3_STAIR_X_MAX = 5.95;
const TIER3_STAIR_Z_TOP = -1.35;
const TIER3_STAIR_Z_BOTTOM = 1.4;

const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _mezzPlane = new THREE.Plane(
  new THREE.Vector3(0, 1, 0),
  -TIER3_MEZZ_Y
);
const _groundHit = new THREE.Vector3();
const _tempColor = new THREE.Color();
const _dawnBgColor = new THREE.Color('#fef3c7');
const _nightBgColor = new THREE.Color('#131b2e');
const _dayBgColor = new THREE.Color('#FAF7F2');
const _dayKeyColor = new THREE.Color('#FFF3E0');
const _dawnKeyColor = new THREE.Color('#fed7aa');
const _nightKeyColor = new THREE.Color('#64748b');

export class HomeSceneManager {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private timer = new THREE.Timer();
  private isSoftwareGl = false;
  private frameId = 0;
  private disposed = false;
  private anisotropy = 4;

  private keyLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private worldGroup = new THREE.Group();

  private bedsideLampLights: THREE.PointLight[] = [];
  private lampShadeMats: THREE.MeshStandardMaterial[] = [];
  private windowGlassMats: THREE.MeshStandardMaterial[] = [];
  private worldTextures: THREE.Texture[] = [];
  private doorHighlightRing: THREE.Mesh | null = null;
  private poolWaterMesh: THREE.Mesh | null = null;

  private homeTier: HomeTier = 1;
  private currentMinutes = 7 * 60;
  private bedSpawnPoint = new THREE.Vector3(-1.1, 0, 1.55);
  private bedSpawnYaw = Math.PI * 0.5;
  private doorSpawnPoint = new THREE.Vector3(2.65, 0, 2.35);
  private doorSpawnYaw = Math.PI;
  private bathroomEffectOrigin = new THREE.Vector3(-2.6, 1.15, -2.55);
  private kitchenEffectOrigin = new THREE.Vector3(0.75, 1.05, -2.95);
  private tvEffectOrigin = new THREE.Vector3(1.1, 0.9, 2.65);
  private poolEffectOrigin = new THREE.Vector3(3.8, 0.45, 3.6);
  private deskProgressPos = new THREE.Vector3(3.85, 2.22, 0.35);

  private playerRig!: CharacterRig;
  private playerPos = new THREE.Vector3(-1.1, 0, 1.55);
  private playerYaw = Math.PI * 0.5;
  private waypointQueue: THREE.Vector3[] = [];
  private waypointSegStart = new THREE.Vector3();
  private waypointSegEnd: THREE.Vector3 | null = null;
  private waypointSegProgress = 0;
  private waypointSegLength = 1;
  private waypointOnComplete: (() => void) | null = null;

  private keysHeld: Record<string, boolean> = {};
  private stepSoundAccum = 0;
  private walkCycleTime = 0;

  private groundObstacles: NavColliderBox[] = [];
  private mezzObstacles: NavColliderBox[] = [];
  private groundNavMesh!: OfficeNavMesh;
  private mezzNavMesh: OfficeNavMesh | null = null;
  private groundFloorHitMesh: THREE.Mesh | null = null;
  private mezzFloorHitMesh: THREE.Mesh | null = null;
  private stairHitMesh: THREE.Mesh | null = null;

  private interactables: HomeInteractable[] = [];
  private raycaster = new THREE.Raycaster();
  private particles: ParticleItem[] = [];
  private popupPool: FloatingStatPopupItem[] = [];
  private popupTexCache = new Map<string, THREE.CanvasTexture>();

  private remoteProgressCanvas!: HTMLCanvasElement;
  private remoteProgressCtx!: CanvasRenderingContext2D;
  private remoteProgressTexture!: THREE.CanvasTexture;
  private remoteProgressSprite!: THREE.Sprite;
  private lastRemoteRenderKey = '';

  private clickRing!: THREE.Mesh;
  private clickRingLife = 0;

  private cameraMode: 'title' | 'playing' = 'playing';
  private inputEnabled = true;
  private cameraYawOffset = Math.PI * 0.25;
  private cameraPitchAngle = 0.64;
  private cameraZoomFactor = 1.0;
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
  private hoveredInteractableId: string | null = null;

  private currentNearest: InteractionTarget | null = null;
  private currentLookAt = new THREE.Vector3(0, 0.85, 0);
  private playerInteractTimer = 0;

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
    if (aspect < 1.05) return 35;
    return 29;
  }

  private createLabelTexture(
    title: string,
    accentHex: string
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 288;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect(10, 8, canvas.width - 20, canvas.height - 16, 16);
    ctx.fill();

    ctx.lineWidth = 2.5;
    ctx.strokeStyle = accentHex;
    ctx.stroke();

    ctx.font = '700 20px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, canvas.width / 2, canvas.height / 2 + 1);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createTileFloorTexture(
    anisotropy: number,
    baseColor = '#e5eef4',
    lineColor = '#cbd5e1'
  ): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, size, size);

    const step = 64;
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 2;
    for (let i = 0; i <= size; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = anisotropy;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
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
    this.renderer.toneMappingExposure = 0.96;
    const maxRatio = 1.75;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, maxRatio)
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
      this.cameraZoomFactor = 1.2;
    }

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#FAF7F2');
    this.scene.fog = new THREE.FogExp2('#FAF7F2', 0.002);

    this.camera = new THREE.PerspectiveCamera(
      this.computeAdaptiveFov(aspect),
      aspect,
      0.1,
      100
    );
    this.camera.position.set(11.5, 10.5, 11.5);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.25;
    pmrem.dispose();

    this.hemiLight = new THREE.HemisphereLight('#FFFDF9', '#C68B59', 0.58);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#FFF3E0', 0.92);
    this.keyLight.position.set(-10, 18, 12);
    this.keyLight.castShadow = true;
    const shadowSize = this.isSoftwareGl || this.isCoarsePointer ? 1024 : 1536;
    this.keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.keyLight.shadow.radius = this.isSoftwareGl ? 1.6 : 2.1;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 45;
    this.keyLight.shadow.camera.left = -10;
    this.keyLight.shadow.camera.right = 10;
    this.keyLight.shadow.camera.top = 10;
    this.keyLight.shadow.camera.bottom = -10;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    const fillLight = new THREE.DirectionalLight('#FFFBF5', 0.24);
    fillLight.position.set(9, 10, 8);
    this.scene.add(fillLight);

    this.scene.add(this.worldGroup);
    this.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const shadowTex = createContactShadowTexture();

    this.rebuildHomeWorld(1);

    // Player Character (Kevin Wijaya)
    this.playerRig = createCharacterModel({
      shirtColor: 0x3b5998,
      pantsColor: 0xd6bfa6,
      clothingStyle: 'blazer',
      accentColor: 0x60a5fa,
      hairColor: 0x6b442a,
      skinColor: 0xe6b494,
      isPlayer: true,
      hairStyle: 'short_quiff',
      hasRoundGlasses: true,
      leftHandProp: 'tablet',
      anisotropy: this.anisotropy,
      shadowTex,
    });
    this.scene.add(this.playerRig.group);
    this.spawnAtBed();

    // Click-to-walk destination indicator ring
    this.clickRing = new THREE.Mesh(
      new THREE.RingGeometry(0.2, 0.3, 24),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
      })
    );
    this.clickRing.rotation.x = -Math.PI / 2;
    this.clickRing.position.y = 0.03;
    this.scene.add(this.clickRing);

    // Floating 3D Remote Team Progress Bar above Home Office / Executive Studio Desk
    this.remoteProgressCanvas = document.createElement('canvas');
    this.remoteProgressCanvas.width = 512;
    this.remoteProgressCanvas.height = 116;
    this.remoteProgressCtx = this.remoteProgressCanvas.getContext('2d')!;
    this.remoteProgressTexture = new THREE.CanvasTexture(
      this.remoteProgressCanvas
    );
    this.remoteProgressTexture.colorSpace = THREE.SRGBColorSpace;
    this.remoteProgressSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.remoteProgressTexture,
        transparent: true,
        depthTest: false,
      })
    );
    this.remoteProgressSprite.scale.set(2.95, 0.67, 1);
    this.remoteProgressSprite.renderOrder = 23;
    this.remoteProgressSprite.visible = false;
    this.scene.add(this.remoteProgressSprite);

    // Particle burst pool (water droplets / steam / sparkles)
    const partGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
    for (let i = 0; i < 24; i++) {
      const partMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(partGeo, partMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.85,
        active: false,
      });
    }

    // Floating Stat Popup Sprites
    for (let i = 0; i < 8; i++) {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          transparent: true,
          depthTest: false,
          opacity: 1,
        })
      );
      sprite.scale.set(1.75, 0.46, 1);
      sprite.renderOrder = 25;
      sprite.visible = false;
      this.scene.add(sprite);
      this.popupPool.push({
        sprite,
        life: 0,
        maxLife: 1.45,
        active: false,
      });
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.tick();
  }

  public setHomeTier(tier: HomeTier) {
    if (tier === this.homeTier && this.worldGroup.children.length > 0) return;
    this.homeTier = tier;
    this.waypointQueue = [];
    this.waypointSegEnd = null;
    this.waypointOnComplete = null;
    this.rebuildHomeWorld(tier);
    this.updateTimeOfDay(this.currentMinutes);
    this.spawnAtBed();
  }

  public setRemoteProjectStatus(status: HomeRemoteProjectStatus) {
    if (this.homeTier < 2 || !status.hasProject) {
      this.remoteProgressSprite.visible = false;
      return;
    }

    const roundedProg = Math.round(status.progress);
    const isPaused = Boolean(status.isPausedByWeekend || status.isPausedByNight);
    const key = `${this.homeTier}|${status.label}|${roundedProg}|${status.accentHex}|${Boolean(status.isPausedByWeekend)}|${Boolean(status.isPausedByNight)}`;
    this.remoteProgressSprite.visible = true;
    if (key === this.lastRemoteRenderKey) return;
    this.lastRemoteRenderKey = key;

    const ctx = this.remoteProgressCtx;
    const w = this.remoteProgressCanvas.width;
    const h = this.remoteProgressCanvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.beginPath();
    ctx.roundRect(10, 8, w - 20, h - 16, 20);
    ctx.fill();

    const borderColor = isPaused ? '#f59e0b' : status.accentHex;
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = borderColor;
    ctx.stroke();

    ctx.font = '800 22px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = isPaused ? '#fde68a' : '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (status.isPausedByWeekend) {
      ctx.fillText(
        'Akhir Pekan: Tim NPC Libur (Lanjut Senin 09:00)',
        w / 2,
        40
      );
    } else if (status.isPausedByNight) {
      ctx.fillText(
        'Malam Hari: Progres Tim Dijeda (Lanjut 09:00)',
        w / 2,
        40
      );
    } else {
      ctx.fillText(`${status.label} · ${roundedProg}%`, w / 2, 40);
    }

    const barX = 32;
    const barY = 70;
    const barW = w - 64;
    const barH = 20;
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, 10);
    ctx.fill();

    const pct = Math.max(0.03, Math.min(1, status.progress / 100));
    ctx.fillStyle = isPaused ? '#64748b' : status.accentHex;
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW * pct, barH, 10);
    ctx.fill();

    this.remoteProgressTexture.needsUpdate = true;
  }

  private clearWorldGroup() {
    this.interactables = [];
    this.bedsideLampLights = [];
    this.lampShadeMats = [];
    this.windowGlassMats = [];
    this.doorHighlightRing = null;
    this.poolWaterMesh = null;
    this.groundFloorHitMesh = null;
    this.mezzFloorHitMesh = null;
    this.stairHitMesh = null;
    this.mezzNavMesh = null;
    this.mezzObstacles = [];
    this.currentNearest = null;
    this.hoveredInteractableId = null;
    this.callbacks.onHoverChange?.(null);
    this.callbacks.onNearestTargetChange(null);

    this.worldTextures.forEach((tex) => tex.dispose());
    this.worldTextures = [];

    while (this.worldGroup.children.length > 0) {
      const child = this.worldGroup.children.pop()!;
      this.worldGroup.remove(child);
      child.traverse((obj) => {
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
    }
  }

  private rebuildHomeWorld(tier: HomeTier) {
    this.clearWorldGroup();
    if (tier === 1) {
      this.buildTier1Kos();
    } else if (tier === 2) {
      this.buildTier2MinimalistHouse();
    } else {
      this.buildTier3ExecutiveVilla();
    }

    const halfSpan = tier === 1 ? 8.5 : tier === 2 ? 10.5 : 12.5;
    this.keyLight.shadow.camera.left = -halfSpan;
    this.keyLight.shadow.camera.right = halfSpan;
    this.keyLight.shadow.camera.top = halfSpan;
    this.keyLight.shadow.camera.bottom = -halfSpan;
    this.keyLight.shadow.camera.updateProjectionMatrix();
  }

  private addBadgeSprite(
    parent: THREE.Object3D,
    title: string,
    accentHex: string,
    x: number,
    y: number,
    z: number,
    width = 1.5
  ) {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.createLabelTexture(title, accentHex),
        transparent: true,
        depthTest: false,
      })
    );
    sprite.scale.set(width, width * 0.23, 1);
    sprite.position.set(x, y, z);
    parent.add(sprite);
  }

  private addPottedPlant(
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    scale = 1
  ) {
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18 * scale, 0.14 * scale, 0.28 * scale, 12),
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.75 })
    );
    pot.position.set(x, y + 0.14 * scale, z);
    pot.castShadow = true;
    parent.add(pot);

    const leavesMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      roughness: 0.72,
    });
    const bush1 = new THREE.Mesh(
      new THREE.SphereGeometry(0.24 * scale, 10, 10),
      leavesMat
    );
    bush1.position.set(x, y + 0.42 * scale, z);
    bush1.castShadow = true;
    parent.add(bush1);

    const bush2 = new THREE.Mesh(
      new THREE.SphereGeometry(0.17 * scale, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.7 })
    );
    bush2.position.set(x + 0.1 * scale, y + 0.54 * scale, z - 0.06 * scale);
    parent.add(bush2);
  }

  // =====================================================================
  // TIER 1: KOS SEDERHANA (DEFAULT)
  // =====================================================================
  private buildTier1Kos() {
    const colliders: NavColliderBox[] = [];
    const woodTex = woodPlankTexture(this.anisotropy, 1.8, 1.5);
    const oakTex = createOakWoodTexture(this.anisotropy);
    const tileTex = this.createTileFloorTexture(this.anisotropy);

    const roomW = 8.4;
    const roomD = 7.2;

    const floorSlab = new THREE.Mesh(
      new THREE.BoxGeometry(roomW + 0.35, 0.24, roomD + 0.35),
      new THREE.MeshStandardMaterial({
        map: woodTex,
        roughness: 0.72,
        metalness: 0.03,
      })
    );
    floorSlab.position.set(0, -0.12, 0);
    floorSlab.receiveShadow = true;
    this.worldGroup.add(floorSlab);
    this.groundFloorHitMesh = floorSlab;

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(roomW + 0.46, 0.16, roomD + 0.46),
      new THREE.MeshStandardMaterial({ color: 0x7c5335, roughness: 0.82 })
    );
    plinth.position.set(0, -0.26, 0);
    this.worldGroup.add(plinth);

    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xfaf5ee,
      roughness: 0.84,
      metalness: 0.02,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x9c6b43,
      roughness: 0.72,
    });

    const backWall = new THREE.Mesh(
      createRoundedBoxGeometry(roomW + 0.35, 2.35, 0.24, 0.04),
      wallMat
    );
    backWall.position.set(0, 1.175, -roomD / 2 - 0.06);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    this.worldGroup.add(backWall);

    const backBaseboard = new THREE.Mesh(
      new THREE.BoxGeometry(roomW + 0.3, 0.12, 0.05),
      trimMat
    );
    backBaseboard.position.set(0, 0.06, -roomD / 2 + 0.07);
    this.worldGroup.add(backBaseboard);

    const leftWall = new THREE.Mesh(
      createRoundedBoxGeometry(0.24, 2.35, roomD + 0.35, 0.04),
      wallMat
    );
    leftWall.position.set(-roomW / 2 - 0.06, 1.175, 0);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    this.worldGroup.add(leftWall);

    const leftBaseboard = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.12, roomD + 0.3),
      trimMat
    );
    leftBaseboard.position.set(-roomW / 2 + 0.07, 0.06, 0);
    this.worldGroup.add(leftBaseboard);

    const winFrame = new THREE.Mesh(
      createRoundedBoxGeometry(0.1, 1.05, 1.55, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x7c5335, roughness: 0.65 })
    );
    winFrame.position.set(-roomW / 2 + 0.04, 1.48, 1.45);
    this.worldGroup.add(winFrame);

    const winGlassMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0xe0f2fe,
      emissiveIntensity: 0.35,
      roughness: 0.18,
    });
    this.windowGlassMats.push(winGlassMat);
    const winGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.88, 1.38),
      winGlassMat
    );
    winGlass.position.set(-roomW / 2 + 0.07, 1.48, 1.45);
    this.worldGroup.add(winGlass);

    const lowRightEdge = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.24, roomD + 0.24),
      wallMat
    );
    lowRightEdge.position.set(roomW / 2 + 0.04, 0.12, 0);
    this.worldGroup.add(lowRightEdge);

    const lowFrontEdge = new THREE.Mesh(
      new THREE.BoxGeometry(roomW + 0.24, 0.24, 0.16),
      wallMat
    );
    lowFrontEdge.position.set(0, 0.12, roomD / 2 + 0.04);
    this.worldGroup.add(lowFrontEdge);

    const oakMat = new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.65 });
    const frameDarkMat = new THREE.MeshStandardMaterial({
      color: 0x8b5a3c,
      roughness: 0.68,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.72,
      roughness: 0.25,
    });

    // 1. BED AREA
    const bedGroup = new THREE.Group();
    const bedRug = new THREE.Mesh(
      createRoundedBoxGeometry(3.0, 0.025, 2.75, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xe7dcc8, roughness: 0.92 })
    );
    bedRug.position.set(-2.45, 0.014, 1.75);
    bedRug.receiveShadow = true;
    bedGroup.add(bedRug);

    const bedBase = new THREE.Mesh(
      createRoundedBoxGeometry(2.25, 0.28, 1.35, 0.05),
      frameDarkMat
    );
    bedBase.position.set(-2.95, 0.18, 1.65);
    bedBase.castShadow = true;
    bedGroup.add(bedBase);

    const headboard = new THREE.Mesh(
      createRoundedBoxGeometry(0.14, 0.88, 1.38, 0.04),
      frameDarkMat
    );
    headboard.position.set(-4.0, 0.48, 1.65);
    headboard.castShadow = true;
    bedGroup.add(headboard);

    const mattress = new THREE.Mesh(
      createRoundedBoxGeometry(2.12, 0.22, 1.24, 0.07),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.82 })
    );
    mattress.position.set(-2.92, 0.39, 1.65);
    mattress.castShadow = true;
    bedGroup.add(mattress);

    const blanket = new THREE.Mesh(
      createRoundedBoxGeometry(1.42, 0.24, 1.26, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x6366f1, roughness: 0.78 })
    );
    blanket.position.set(-2.55, 0.405, 1.65);
    blanket.castShadow = true;
    bedGroup.add(blanket);

    const pillow = new THREE.Mesh(
      createRoundedBoxGeometry(0.42, 0.14, 0.84, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 })
    );
    pillow.position.set(-3.66, 0.54, 1.65);
    pillow.castShadow = true;
    bedGroup.add(pillow);

    const nightstand = new THREE.Mesh(
      createRoundedBoxGeometry(0.56, 0.52, 0.56, 0.05),
      oakMat
    );
    nightstand.position.set(-3.75, 0.26, 0.58);
    nightstand.castShadow = true;
    bedGroup.add(nightstand);

    const lampBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.12, 0.16, 14),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4 })
    );
    lampBase.position.set(-3.75, 0.6, 0.58);
    bedGroup.add(lampBase);

    const shadeMat1 = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.25,
      roughness: 0.45,
    });
    this.lampShadeMats.push(shadeMat1);
    const lampShade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.18, 0.22, 16),
      shadeMat1
    );
    lampShade.position.set(-3.75, 0.77, 0.58);
    bedGroup.add(lampShade);

    const lampLight1 = new THREE.PointLight('#fbbf24', 0.4, 5.2, 1.6);
    lampLight1.position.set(-3.55, 1.0, 0.58);
    bedGroup.add(lampLight1);
    this.bedsideLampLights.push(lampLight1);

    const bedHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 1.1, 2.2),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    bedHitbox.position.set(-3.05, 0.55, 1.35);
    bedGroup.add(bedHitbox);

    this.addBadgeSprite(bedGroup, 'Kasur & Tidur', '#818cf8', -2.95, 1.45, 1.65, 1.45);
    this.worldGroup.add(bedGroup);
    colliders.push({ minX: -4.15, maxX: -1.78, minZ: 0.25, maxZ: 2.38 });
    this.interactables.push({
      mesh: bedHitbox,
      type: 'home_bed',
      id: 'home_bed',
      label: 'Kasur & Meja Tidur',
      actionHint: 'Tidur Sampai Pagi',
      interactPos: new THREE.Vector3(-1.1, 0, 1.55),
      lookTarget: new THREE.Vector3(-3.0, 0.5, 1.6),
      floor: 'ground',
    });

    // 2. BATHROOM CORNER
    const bathGroup = new THREE.Group();
    const bathTileFloor = new THREE.Mesh(
      new THREE.BoxGeometry(2.95, 0.03, 2.5),
      new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.55 })
    );
    bathTileFloor.position.set(-2.65, 0.015, -2.3);
    bathTileFloor.receiveShadow = true;
    bathGroup.add(bathTileFloor);

    const bathWall = new THREE.Mesh(
      createRoundedBoxGeometry(0.16, 1.65, 1.55, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.65 })
    );
    bathWall.position.set(-1.18, 0.825, -2.75);
    bathWall.castShadow = true;
    bathGroup.add(bathWall);

    const showerTray = new THREE.Mesh(
      createRoundedBoxGeometry(1.15, 0.08, 1.15, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38 })
    );
    showerTray.position.set(-3.45, 0.05, -2.88);
    bathGroup.add(showerTray);

    const showerGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 1.5, 1.05),
      new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.42,
        roughness: 0.15,
      })
    );
    showerGlass.position.set(-2.85, 0.8, -2.9);
    bathGroup.add(showerGlass);

    const showerPipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 1.4, 10),
      chromeMat
    );
    showerPipe.position.set(-3.92, 1.0, -2.92);
    bathGroup.add(showerPipe);

    const showerHead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.06, 0.06, 14),
      chromeMat
    );
    showerHead.position.set(-3.72, 1.68, -2.92);
    showerHead.rotation.z = -0.3;
    bathGroup.add(showerHead);

    const vanity = new THREE.Mesh(
      createRoundedBoxGeometry(0.85, 0.68, 0.56, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 })
    );
    vanity.position.set(-2.05, 0.34, -3.12);
    vanity.castShadow = true;
    bathGroup.add(vanity);

    const basin = new THREE.Mesh(
      createRoundedBoxGeometry(0.56, 0.1, 0.38, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 })
    );
    basin.position.set(-2.05, 0.71, -3.1);
    bathGroup.add(basin);

    const mirrorFrame = new THREE.Mesh(
      createRoundedBoxGeometry(0.7, 0.68, 0.05, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45 })
    );
    mirrorFrame.position.set(-2.05, 1.38, -3.44);
    bathGroup.add(mirrorFrame);

    const mirrorGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.58, 0.03),
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        metalness: 0.65,
        roughness: 0.1,
      })
    );
    mirrorGlass.position.set(-2.05, 1.38, -3.42);
    bathGroup.add(mirrorGlass);

    const bathMat = new THREE.Mesh(
      createRoundedBoxGeometry(0.75, 0.02, 0.48, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.88 })
    );
    bathMat.position.set(-2.55, 0.035, -2.05);
    bathGroup.add(bathMat);

    const bathHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(2.75, 1.5, 2.2),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    bathHitbox.position.set(-2.65, 0.75, -2.4);
    bathGroup.add(bathHitbox);

    this.addBadgeSprite(bathGroup, 'Kamar Mandi', '#38bdf8', -2.55, 1.95, -2.75, 1.4);
    this.worldGroup.add(bathGroup);
    colliders.push({ minX: -4.15, maxX: -1.1, minZ: -3.55, maxZ: -2.2 });
    this.interactables.push({
      mesh: bathHitbox,
      type: 'home_bathroom',
      id: 'home_bathroom',
      label: 'Kamar Mandi',
      actionHint: 'Mandi (+15 Menit)',
      interactPos: new THREE.Vector3(-2.1, 0, -1.45),
      lookTarget: new THREE.Vector3(-2.6, 0.9, -2.85),
      floor: 'ground',
    });

    // 3. KITCHENETTE & FRIDGE
    const kitchenGroup = new THREE.Group();
    const counterBase = new THREE.Mesh(
      createRoundedBoxGeometry(2.15, 0.78, 0.78, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.58 })
    );
    counterBase.position.set(1.25, 0.39, -3.02);
    counterBase.castShadow = true;
    kitchenGroup.add(counterBase);

    const counterTop = new THREE.Mesh(
      createRoundedBoxGeometry(2.22, 0.07, 0.84, 0.03),
      oakMat
    );
    counterTop.position.set(1.25, 0.81, -3.02);
    counterTop.castShadow = true;
    kitchenGroup.add(counterTop);

    const stovePlate = new THREE.Mesh(
      createRoundedBoxGeometry(0.68, 0.035, 0.5, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35 })
    );
    stovePlate.position.set(0.75, 0.86, -3.0);
    kitchenGroup.add(stovePlate);

    const potBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.13, 0.14, 16),
      chromeMat
    );
    potBody.position.set(0.66, 0.95, -3.0);
    potBody.castShadow = true;
    kitchenGroup.add(potBody);

    const fridgeBody = new THREE.Mesh(
      createRoundedBoxGeometry(0.84, 1.72, 0.82, 0.07),
      new THREE.MeshStandardMaterial({ color: 0xd1fae5, roughness: 0.42 })
    );
    fridgeBody.position.set(3.15, 0.86, -2.98);
    fridgeBody.castShadow = true;
    kitchenGroup.add(fridgeBody);

    const diningTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.56, 0.06, 20),
      oakMat
    );
    diningTop.position.set(2.45, 0.72, -1.25);
    diningTop.castShadow = true;
    kitchenGroup.add(diningTop);

    const diningLeg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.08, 0.7, 12),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 })
    );
    diningLeg.position.set(2.45, 0.35, -1.25);
    kitchenGroup.add(diningLeg);

    const chairSeat = new THREE.Mesh(
      createRoundedBoxGeometry(0.42, 0.06, 0.42, 0.03),
      frameDarkMat
    );
    chairSeat.position.set(3.18, 0.44, -1.25);
    chairSeat.castShadow = true;
    kitchenGroup.add(chairSeat);

    const shadeMat2 = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.25,
      roughness: 0.4,
    });
    this.lampShadeMats.push(shadeMat2);
    const kitchenLamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 14, 14),
      shadeMat2
    );
    kitchenLamp.position.set(1.8, 2.05, -2.55);
    kitchenGroup.add(kitchenLamp);

    const kitchenLight1 = new THREE.PointLight('#fde68a', 0.35, 6.2, 1.6);
    kitchenLight1.position.set(1.8, 1.9, -2.3);
    kitchenGroup.add(kitchenLight1);
    this.bedsideLampLights.push(kitchenLight1);

    const kitchenHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 1.75, 2.3),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    kitchenHitbox.position.set(1.95, 0.85, -2.35);
    kitchenGroup.add(kitchenHitbox);

    this.addBadgeSprite(kitchenGroup, 'Dapur & Kulkas', '#f59e0b', 1.95, 2.02, -2.85, 1.45);
    this.worldGroup.add(kitchenGroup);
    colliders.push({ minX: 0.1, maxX: 3.7, minZ: -3.55, maxZ: -2.42 });
    colliders.push({ minX: 1.85, maxX: 3.5, minZ: -1.85, maxZ: -0.68 });
    this.interactables.push({
      mesh: kitchenHitbox,
      type: 'home_kitchen',
      id: 'home_kitchen',
      label: 'Dapur & Kulkas',
      actionHint: 'Masak & Makan',
      interactPos: new THREE.Vector3(1.15, 0, -1.75),
      lookTarget: new THREE.Vector3(1.95, 0.9, -2.95),
      floor: 'ground',
    });

    // 4. FRONT DOOR (Bottom-Right)
    this.buildCutawayDoor(2.75, 3.5, 2.38, 'Pintu Keluar Kos', colliders);
    const shoeRack = new THREE.Mesh(
      createRoundedBoxGeometry(0.75, 0.36, 0.34, 0.03),
      oakMat
    );
    shoeRack.position.set(1.4, 0.18, 3.25);
    shoeRack.castShadow = true;
    this.worldGroup.add(shoeRack);
    colliders.push({ minX: 0.95, maxX: 1.85, minZ: 2.95, maxZ: 3.55 });

    this.bedSpawnPoint.set(-1.1, 0, 1.55);
    this.bedSpawnYaw = Math.PI * 0.5;
    this.doorSpawnPoint.set(2.65, 0, 2.35);
    this.doorSpawnYaw = Math.PI;
    this.bathroomEffectOrigin.set(-2.6, 1.15, -2.55);
    this.kitchenEffectOrigin.set(0.75, 1.05, -2.95);

    this.groundObstacles = colliders;
    this.groundNavMesh = new OfficeNavMesh(colliders, 0.36, TIER1_BOUNDS);
  }

  // =====================================================================
  // TIER 2: RUMAH MINIMALIS NYAMAN (Rp 3.500.000)
  // =====================================================================
  private buildTier2MinimalistHouse() {
    const colliders: NavColliderBox[] = [];
    const woodTex = woodPlankTexture(this.anisotropy, 2.4, 1.9);
    const oakTex = createOakWoodTexture(this.anisotropy);
    const tileTex = this.createTileFloorTexture(this.anisotropy);
    const laptopTex = createMonitorScreenTexture('pm', this.anisotropy);

    const roomW = 10.6;
    const roomD = 8.2;

    const floorSlab = new THREE.Mesh(
      new THREE.BoxGeometry(roomW + 0.4, 0.24, roomD + 0.4),
      new THREE.MeshStandardMaterial({
        map: woodTex,
        roughness: 0.68,
        metalness: 0.03,
      })
    );
    floorSlab.position.set(0, -0.12, 0);
    floorSlab.receiveShadow = true;
    this.worldGroup.add(floorSlab);
    this.groundFloorHitMesh = floorSlab;

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(roomW + 0.54, 0.18, roomD + 0.54),
      new THREE.MeshStandardMaterial({ color: 0x6b442a, roughness: 0.84 })
    );
    plinth.position.set(0, -0.27, 0);
    this.worldGroup.add(plinth);

    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xfdf8f0,
      roughness: 0.82,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x8b5a3c,
      roughness: 0.7,
    });
    const oakMat = new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.62 });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.72,
      roughness: 0.24,
    });

    const backWall = new THREE.Mesh(
      createRoundedBoxGeometry(roomW + 0.38, 2.5, 0.24, 0.04),
      wallMat
    );
    backWall.position.set(0, 1.25, -roomD / 2 - 0.06);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    this.worldGroup.add(backWall);

    const leftWall = new THREE.Mesh(
      createRoundedBoxGeometry(0.24, 2.5, roomD + 0.38, 0.04),
      wallMat
    );
    leftWall.position.set(-roomW / 2 - 0.06, 1.25, 0);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    this.worldGroup.add(leftWall);

    // Wide sunny window on Left Wall
    const winFrame = new THREE.Mesh(
      createRoundedBoxGeometry(0.1, 1.15, 2.1, 0.03),
      trimMat
    );
    winFrame.position.set(-roomW / 2 + 0.04, 1.55, -0.35);
    this.worldGroup.add(winFrame);

    const winGlassMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0xe0f2fe,
      emissiveIntensity: 0.35,
      roughness: 0.18,
    });
    this.windowGlassMats.push(winGlassMat);
    const winGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.96, 1.9),
      winGlassMat
    );
    winGlass.position.set(-roomW / 2 + 0.07, 1.55, -0.35);
    this.worldGroup.add(winGlass);

    const lowRightEdge = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.24, roomD + 0.24),
      wallMat
    );
    lowRightEdge.position.set(roomW / 2 + 0.04, 0.12, 0);
    this.worldGroup.add(lowRightEdge);

    const lowFrontEdge = new THREE.Mesh(
      new THREE.BoxGeometry(roomW + 0.24, 0.24, 0.16),
      wallMat
    );
    lowFrontEdge.position.set(0, 0.12, roomD / 2 + 0.04);
    this.worldGroup.add(lowFrontEdge);

    // 1. LEFT: KASUR & TIDUR (Double bed with warm mustard blanket)
    const bedGroup = new THREE.Group();
    const bedRug = new THREE.Mesh(
      createRoundedBoxGeometry(3.2, 0.025, 3.0, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xefe3ce, roughness: 0.92 })
    );
    bedRug.position.set(-3.55, 0.015, -0.35);
    bedRug.receiveShadow = true;
    bedGroup.add(bedRug);

    const bedBase = new THREE.Mesh(
      createRoundedBoxGeometry(2.45, 0.3, 1.9, 0.06),
      oakMat
    );
    bedBase.position.set(-3.85, 0.19, -0.35);
    bedBase.castShadow = true;
    bedGroup.add(bedBase);

    const headboard = new THREE.Mesh(
      createRoundedBoxGeometry(0.16, 0.98, 1.95, 0.05),
      trimMat
    );
    headboard.position.set(-5.0, 0.54, -0.35);
    headboard.castShadow = true;
    bedGroup.add(headboard);

    const mattress = new THREE.Mesh(
      createRoundedBoxGeometry(2.3, 0.22, 1.78, 0.07),
      new THREE.MeshStandardMaterial({ color: 0xfafaf9, roughness: 0.82 })
    );
    mattress.position.set(-3.82, 0.42, -0.35);
    mattress.castShadow = true;
    bedGroup.add(mattress);

    const mustardBlanket = new THREE.Mesh(
      createRoundedBoxGeometry(1.55, 0.24, 1.82, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.78 })
    );
    mustardBlanket.position.set(-3.42, 0.435, -0.35);
    mustardBlanket.castShadow = true;
    bedGroup.add(mustardBlanket);

    [-0.78, 0.08].forEach((pz) => {
      const pillow = new THREE.Mesh(
        createRoundedBoxGeometry(0.45, 0.14, 0.68, 0.06),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 })
      );
      pillow.position.set(-4.65, 0.56, pz);
      pillow.castShadow = true;
      bedGroup.add(pillow);
    });

    const nightstand = new THREE.Mesh(
      createRoundedBoxGeometry(0.56, 0.54, 0.56, 0.05),
      oakMat
    );
    nightstand.position.set(-4.65, 0.27, -1.68);
    nightstand.castShadow = true;
    bedGroup.add(nightstand);

    const shadeMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.3,
      roughness: 0.45,
    });
    this.lampShadeMats.push(shadeMat);
    const lampShade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.19, 0.24, 16),
      shadeMat
    );
    lampShade.position.set(-4.65, 0.75, -1.68);
    bedGroup.add(lampShade);

    const bedLight = new THREE.PointLight('#fbbf24', 0.45, 5.8, 1.6);
    bedLight.position.set(-4.35, 1.0, -1.55);
    bedGroup.add(bedLight);
    this.bedsideLampLights.push(bedLight);

    const bedHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(2.7, 1.15, 2.7),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    bedHitbox.position.set(-3.9, 0.58, -0.5);
    bedGroup.add(bedHitbox);

    this.addBadgeSprite(bedGroup, 'Kasur & Tidur', '#eab308', -3.85, 1.55, -0.35, 1.55);
    this.worldGroup.add(bedGroup);
    colliders.push({ minX: -5.2, maxX: -2.5, minZ: -2.02, maxZ: 0.72 });
    this.interactables.push({
      mesh: bedHitbox,
      type: 'home_bed',
      id: 'home_bed',
      label: 'Kasur Double Nyaman',
      actionHint: 'Tidur Sampai Pagi',
      interactPos: new THREE.Vector3(-1.85, 0, -0.35),
      lookTarget: new THREE.Vector3(-3.85, 0.5, -0.35),
      floor: 'ground',
    });

    // 2. TOP-CENTER: KAMAR MANDI
    const bathGroup = new THREE.Group();
    const bathFloor = new THREE.Mesh(
      new THREE.BoxGeometry(2.9, 0.03, 2.2),
      new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.52 })
    );
    bathFloor.position.set(-0.85, 0.016, -2.95);
    bathFloor.receiveShadow = true;
    bathGroup.add(bathFloor);

    const bathPartitionLeft = new THREE.Mesh(
      createRoundedBoxGeometry(0.14, 1.7, 1.7, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.62 })
    );
    bathPartitionLeft.position.set(-2.25, 0.85, -3.2);
    bathPartitionLeft.castShadow = true;
    bathGroup.add(bathPartitionLeft);

    const bathPartitionRight = new THREE.Mesh(
      createRoundedBoxGeometry(0.14, 1.7, 1.7, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.62 })
    );
    bathPartitionRight.position.set(0.55, 0.85, -3.2);
    bathPartitionRight.castShadow = true;
    bathGroup.add(bathPartitionRight);

    const showerTray = new THREE.Mesh(
      createRoundedBoxGeometry(1.1, 0.08, 1.1, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 })
    );
    showerTray.position.set(-1.55, 0.05, -3.45);
    bathGroup.add(showerTray);

    const showerGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 1.55, 1.0),
      new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.44,
        roughness: 0.12,
      })
    );
    showerGlass.position.set(-0.98, 0.82, -3.45);
    bathGroup.add(showerGlass);

    const vanity = new THREE.Mesh(
      createRoundedBoxGeometry(0.92, 0.72, 0.56, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 })
    );
    vanity.position.set(-0.2, 0.36, -3.65);
    vanity.castShadow = true;
    bathGroup.add(vanity);

    const mirror = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.62, 0.04),
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        metalness: 0.68,
        roughness: 0.1,
      })
    );
    mirror.position.set(-0.2, 1.38, -3.98);
    bathGroup.add(mirror);

    const bathHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 1.6, 2.0),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    bathHitbox.position.set(-0.85, 0.8, -3.0);
    bathGroup.add(bathHitbox);

    this.addBadgeSprite(bathGroup, 'Kamar Mandi', '#38bdf8', -0.85, 2.02, -3.15, 1.45);
    this.worldGroup.add(bathGroup);
    colliders.push({ minX: -2.35, maxX: 0.65, minZ: -4.05, maxZ: -2.42 });
    this.interactables.push({
      mesh: bathHitbox,
      type: 'home_bathroom',
      id: 'home_bathroom',
      label: 'Kamar Mandi',
      actionHint: 'Mandi (+15 Menit)',
      interactPos: new THREE.Vector3(-0.85, 0, -1.8),
      lookTarget: new THREE.Vector3(-0.85, 0.9, -3.25),
      floor: 'ground',
    });

    // 3. TOP-RIGHT: DAPUR & KULKAS (Kitchen counter, stove, large pastel fridge)
    const kitchenGroup = new THREE.Group();
    const counterBase = new THREE.Mesh(
      createRoundedBoxGeometry(2.6, 0.8, 0.82, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 })
    );
    counterBase.position.set(2.45, 0.4, -3.55);
    counterBase.castShadow = true;
    kitchenGroup.add(counterBase);

    const counterTop = new THREE.Mesh(
      createRoundedBoxGeometry(2.68, 0.07, 0.88, 0.03),
      oakMat
    );
    counterTop.position.set(2.45, 0.83, -3.55);
    counterTop.castShadow = true;
    kitchenGroup.add(counterTop);

    const stove = new THREE.Mesh(
      createRoundedBoxGeometry(0.75, 0.035, 0.52, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35 })
    );
    stove.position.set(1.9, 0.88, -3.52);
    kitchenGroup.add(stove);

    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.14, 0.15, 16),
      chromeMat
    );
    pot.position.set(1.85, 0.97, -3.52);
    pot.castShadow = true;
    kitchenGroup.add(pot);

    const pastelFridge = new THREE.Mesh(
      createRoundedBoxGeometry(0.95, 1.88, 0.88, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xa7f3d0, roughness: 0.4 })
    );
    pastelFridge.position.set(4.45, 0.94, -3.52);
    pastelFridge.castShadow = true;
    kitchenGroup.add(pastelFridge);

    const fridgeHandle = new THREE.Mesh(
      createRoundedBoxGeometry(0.05, 0.52, 0.06, 0.02),
      chromeMat
    );
    fridgeHandle.position.set(4.12, 1.2, -3.06);
    kitchenGroup.add(fridgeHandle);

    const shadeMatKitchen = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.28,
      roughness: 0.4,
    });
    this.lampShadeMats.push(shadeMatKitchen);
    const kLamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 14, 14),
      shadeMatKitchen
    );
    kLamp.position.set(2.8, 2.12, -3.1);
    kitchenGroup.add(kLamp);

    const kLight = new THREE.PointLight('#fde68a', 0.4, 6.8, 1.6);
    kLight.position.set(2.8, 1.95, -2.8);
    kitchenGroup.add(kLight);
    this.bedsideLampLights.push(kLight);

    const kitchenHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 1.85, 1.9),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    kitchenHitbox.position.set(3.15, 0.9, -3.25);
    kitchenGroup.add(kitchenHitbox);

    this.addBadgeSprite(kitchenGroup, 'Dapur & Kulkas', '#f59e0b', 3.15, 2.15, -3.45, 1.55);
    this.worldGroup.add(kitchenGroup);
    colliders.push({ minX: 1.1, maxX: 5.1, minZ: -4.05, maxZ: -2.85 });
    this.interactables.push({
      mesh: kitchenHitbox,
      type: 'home_kitchen',
      id: 'home_kitchen',
      label: 'Dapur & Kulkas Pastel',
      actionHint: 'Masak & Makan',
      interactPos: new THREE.Vector3(2.85, 0, -2.1),
      lookTarget: new THREE.Vector3(2.85, 0.9, -3.55),
      floor: 'ground',
    });

    // 4. CENTER-RIGHT: MEJA KERJA HOME OFFICE (Minimalist wooden desk + laptop + chair)
    const deskGroup = new THREE.Group();
    const deskTop = new THREE.Mesh(
      createRoundedBoxGeometry(0.95, 0.07, 1.75, 0.03),
      oakMat
    );
    deskTop.position.set(4.15, 0.78, 0.15);
    deskTop.castShadow = true;
    deskGroup.add(deskTop);

    [
      [3.78, -0.58],
      [4.52, -0.58],
      [3.78, 0.88],
      [4.52, 0.88],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.03, 0.75, 10),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45 })
      );
      leg.position.set(lx, 0.375, lz);
      leg.castShadow = true;
      deskGroup.add(leg);
    });

    // Laptop facing West (-X) toward chair
    const laptopBase = new THREE.Mesh(
      createRoundedBoxGeometry(0.32, 0.025, 0.44, 0.01),
      chromeMat
    );
    laptopBase.position.set(4.1, 0.83, 0.15);
    deskGroup.add(laptopBase);

    const laptopLid = new THREE.Mesh(
      createRoundedBoxGeometry(0.025, 0.3, 0.44, 0.01),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 })
    );
    laptopLid.position.set(4.26, 0.97, 0.15);
    laptopLid.rotation.z = -0.18;
    deskGroup.add(laptopLid);

    const laptopScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.4, 0.25),
      new THREE.MeshStandardMaterial({
        map: laptopTex,
        emissive: 0xffffff,
        emissiveMap: laptopTex,
        emissiveIntensity: 0.45,
      })
    );
    laptopScreen.position.set(4.24, 0.97, 0.15);
    laptopScreen.rotation.y = -Math.PI / 2;
    deskGroup.add(laptopScreen);

    // Minimalist desk chair
    const dChairSeat = new THREE.Mesh(
      createRoundedBoxGeometry(0.48, 0.07, 0.48, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 })
    );
    dChairSeat.position.set(3.38, 0.46, 0.15);
    dChairSeat.castShadow = true;
    deskGroup.add(dChairSeat);

    const dChairBack = new THREE.Mesh(
      createRoundedBoxGeometry(0.07, 0.46, 0.44, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.55 })
    );
    dChairBack.position.set(3.16, 0.7, 0.15);
    deskGroup.add(dChairBack);

    const deskHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(1.85, 1.5, 2.0),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    deskHitbox.position.set(3.95, 0.75, 0.15);
    deskGroup.add(deskHitbox);

    this.addBadgeSprite(
      deskGroup,
      'Meja Kerja Home Office',
      '#38bdf8',
      4.05,
      1.68,
      0.15,
      1.95
    );
    this.worldGroup.add(deskGroup);
    colliders.push({ minX: 2.95, maxX: 4.95, minZ: -0.82, maxZ: 1.12 });
    this.interactables.push({
      mesh: deskHitbox,
      type: 'home_desk',
      id: 'home_desk',
      label: 'Meja Kerja Home Office',
      actionHint: 'Kerjakan Tugas PM',
      interactPos: new THREE.Vector3(2.35, 0, 0.15),
      lookTarget: new THREE.Vector3(4.1, 0.85, 0.15),
      floor: 'ground',
    });

    this.deskProgressPos.set(4.05, 2.25, 0.15);
    this.remoteProgressSprite.position.copy(this.deskProgressPos);

    // 5. BOTTOM-CENTER: RUANG TV & SANTAI (Blue sofa, coffee table, flat-screen TV)
    const tvGroup = new THREE.Group();
    const loungeRug = new THREE.Mesh(
      createRoundedBoxGeometry(3.4, 0.025, 2.5, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9 })
    );
    loungeRug.position.set(1.15, 0.015, 2.65);
    loungeRug.receiveShadow = true;
    tvGroup.add(loungeRug);

    const sofaMat = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      roughness: 0.75,
    });
    const sofaSeat = new THREE.Mesh(
      createRoundedBoxGeometry(0.88, 0.34, 1.88, 0.07),
      sofaMat
    );
    sofaSeat.position.set(-0.05, 0.22, 2.65);
    sofaSeat.castShadow = true;
    tvGroup.add(sofaSeat);

    const sofaBack = new THREE.Mesh(
      createRoundedBoxGeometry(0.24, 0.62, 1.88, 0.07),
      sofaMat
    );
    sofaBack.position.set(-0.4, 0.48, 2.65);
    sofaBack.castShadow = true;
    tvGroup.add(sofaBack);

    const coffeeTable = new THREE.Mesh(
      createRoundedBoxGeometry(0.62, 0.32, 1.1, 0.04),
      oakMat
    );
    coffeeTable.position.set(1.05, 0.2, 2.65);
    coffeeTable.castShadow = true;
    tvGroup.add(coffeeTable);

    const tvConsole = new THREE.Mesh(
      createRoundedBoxGeometry(0.45, 0.44, 1.7, 0.04),
      oakMat
    );
    tvConsole.position.set(2.35, 0.24, 2.65);
    tvConsole.castShadow = true;
    tvGroup.add(tvConsole);

    const tvPanel = new THREE.Mesh(
      createRoundedBoxGeometry(0.08, 0.82, 1.45, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3 })
    );
    tvPanel.position.set(2.38, 0.92, 2.65);
    tvPanel.castShadow = true;
    tvGroup.add(tvPanel);

    const tvScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.32, 0.7),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.45,
        roughness: 0.2,
      })
    );
    tvScreen.position.set(2.32, 0.92, 2.65);
    tvScreen.rotation.y = -Math.PI / 2;
    tvGroup.add(tvScreen);

    this.addPottedPlant(tvGroup, 2.45, 0, 3.65, 0.95);

    const tvHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 1.4, 2.2),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    tvHitbox.position.set(1.15, 0.7, 2.65);
    tvGroup.add(tvHitbox);

    this.addBadgeSprite(
      tvGroup,
      'Ruang TV & Santai',
      '#60a5fa',
      1.15,
      1.68,
      2.65,
      1.75
    );
    this.worldGroup.add(tvGroup);
    colliders.push({ minX: -0.62, maxX: 2.7, minZ: 1.65, maxZ: 3.72 });
    this.interactables.push({
      mesh: tvHitbox,
      type: 'home_tv',
      id: 'home_tv',
      label: 'Ruang TV & Santai',
      actionHint: 'Nonton TV & Bersantai (-25% Stress)',
      interactPos: new THREE.Vector3(1.05, 0, 1.1),
      lookTarget: new THREE.Vector3(1.15, 0.7, 2.65),
      floor: 'ground',
    });

    // 6. BOTTOM-LEFT: PINTU KELUAR
    this.buildCutawayDoor(-3.65, 4.02, 2.95, 'Pintu Keluar Rumah', colliders);

    this.bedSpawnPoint.set(-1.85, 0, -0.35);
    this.bedSpawnYaw = Math.PI * 0.5;
    this.doorSpawnPoint.set(-3.65, 0, 2.95);
    this.doorSpawnYaw = Math.PI;
    this.bathroomEffectOrigin.set(-0.85, 1.2, -3.15);
    this.kitchenEffectOrigin.set(2.15, 1.1, -3.45);
    this.tvEffectOrigin.set(1.15, 0.95, 2.65);

    this.groundObstacles = colliders;
    this.groundNavMesh = new OfficeNavMesh(colliders, 0.36, TIER2_BOUNDS);
  }

  // =====================================================================
  // TIER 3: EXECUTIVE APARTMENT / VILLA (Rp 8.500.000, 2-STORY MEZZANINE)
  // =====================================================================
  private buildTier3ExecutiveVilla() {
    const groundColliders: NavColliderBox[] = [];
    const mezzColliders: NavColliderBox[] = [];

    const woodTex = woodPlankTexture(this.anisotropy, 2.8, 2.2);
    const oakTex = createOakWoodTexture(this.anisotropy);
    const tileTex = this.createTileFloorTexture(
      this.anisotropy,
      '#f1f5f9',
      '#cbd5e1'
    );
    const poolTileTex = this.createTileFloorTexture(
      this.anisotropy,
      '#bae6fd',
      '#7dd3fc'
    );
    const ultrawideTex = createMonitorScreenTexture('pm', this.anisotropy);
    const codeTex = createMonitorScreenTexture('code_badge', this.anisotropy);

    const roomW = 12.4;
    const roomD = 9.8; // z: -4.8 .. 5.0 (center z = 0.1)
    const centerZ = 0.1;

    // Ground Floor Slab
    const floorSlab = new THREE.Mesh(
      new THREE.BoxGeometry(roomW + 0.42, 0.26, roomD + 0.42),
      new THREE.MeshStandardMaterial({
        map: woodTex,
        roughness: 0.64,
        metalness: 0.04,
      })
    );
    floorSlab.position.set(0, -0.13, centerZ);
    floorSlab.receiveShadow = true;
    this.worldGroup.add(floorSlab);
    this.groundFloorHitMesh = floorSlab;

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(roomW + 0.56, 0.2, roomD + 0.56),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 })
    );
    plinth.position.set(0, -0.3, centerZ);
    this.worldGroup.add(plinth);

    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.78,
    });
    const walnutMat = new THREE.MeshStandardMaterial({
      color: 0x5c3d28,
      roughness: 0.62,
    });
    const oakMat = new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.6 });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.76,
      roughness: 0.22,
    });

    // Tall Back Wall (-Z) & Left Wall (-X) framing 2-story Villa
    const backWall = new THREE.Mesh(
      createRoundedBoxGeometry(roomW + 0.4, 4.3, 0.26, 0.04),
      wallMat
    );
    backWall.position.set(0, 2.15, -4.86);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    this.worldGroup.add(backWall);

    const leftWall = new THREE.Mesh(
      createRoundedBoxGeometry(0.26, 4.3, roomD + 0.4, 0.04),
      wallMat
    );
    leftWall.position.set(-roomW / 2 - 0.08, 2.15, centerZ);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    this.worldGroup.add(leftWall);

    // Tall Panoramic Villa Windows on Left Wall
    const winGlassMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0xe0f2fe,
      emissiveIntensity: 0.38,
      roughness: 0.15,
    });
    this.windowGlassMats.push(winGlassMat);
    [-0.1, 1.75].forEach((wz) => {
      const wFrame = new THREE.Mesh(
        createRoundedBoxGeometry(0.1, 2.4, 1.5, 0.03),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45 })
      );
      wFrame.position.set(-roomW / 2 + 0.04, 1.5, wz);
      this.worldGroup.add(wFrame);
      const wGlass = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 2.2, 1.32),
        winGlassMat
      );
      wGlass.position.set(-roomW / 2 + 0.07, 1.5, wz);
      this.worldGroup.add(wGlass);
    });

    const lowRightEdge = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.26, roomD + 0.26),
      wallMat
    );
    lowRightEdge.position.set(roomW / 2 + 0.05, 0.13, centerZ);
    this.worldGroup.add(lowRightEdge);

    const lowFrontEdge = new THREE.Mesh(
      new THREE.BoxGeometry(roomW + 0.26, 0.26, 0.18),
      wallMat
    );
    lowFrontEdge.position.set(0, 0.13, 5.05);
    this.worldGroup.add(lowFrontEdge);

    // =====================================================
    // UPPER MEZZANINE FLOOR & RIGHT WOODEN STAIRCASE
    // Mezzanine spans z: -4.75 .. -1.35, x: -6.1 .. 4.45
    // =====================================================
    const mezzW = 10.6;
    const mezzD = 3.45;
    const mezzSlab = new THREE.Mesh(
      createRoundedBoxGeometry(mezzW, 0.22, mezzD, 0.04),
      oakMat
    );
    mezzSlab.position.set(-0.85, TIER3_MEZZ_Y - 0.11, -3.05);
    mezzSlab.castShadow = true;
    mezzSlab.receiveShadow = true;
    this.worldGroup.add(mezzSlab);

    // Mezzanine top hit surface (y = TIER3_MEZZ_Y)
    const mezzHitSurface = new THREE.Mesh(
      new THREE.BoxGeometry(mezzW + 1.4, 0.04, mezzD),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    mezzHitSurface.position.set(-0.15, TIER3_MEZZ_Y, -3.05);
    this.worldGroup.add(mezzHitSurface);
    this.mezzFloorHitMesh = mezzHitSurface;

    // Mezzanine Landing at top of stairs (x: 4.45..6.05, z: -4.75..-1.35)
    const stairLanding = new THREE.Mesh(
      createRoundedBoxGeometry(1.6, 0.22, mezzD, 0.03),
      oakMat
    );
    stairLanding.position.set(5.25, TIER3_MEZZ_Y - 0.11, -3.05);
    stairLanding.castShadow = true;
    stairLanding.receiveShadow = true;
    this.worldGroup.add(stairLanding);

    // Architectural under-mezzanine partition wall (closes ground floor at z = -1.38 cleanly)
    const underMezzWall = new THREE.Mesh(
      new THREE.BoxGeometry(10.55, TIER3_MEZZ_Y - 0.18, 0.22),
      wallMat
    );
    underMezzWall.position.set(-0.85, (TIER3_MEZZ_Y - 0.18) / 2, -1.42);
    underMezzWall.receiveShadow = true;
    this.worldGroup.add(underMezzWall);

    // Glass & oak balcony railing along mezzanine front edge (x: -6.0 .. 4.45)
    const railGlass = new THREE.Mesh(
      new THREE.BoxGeometry(10.45, 0.68, 0.05),
      new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.36,
        roughness: 0.12,
      })
    );
    railGlass.position.set(-0.85, TIER3_MEZZ_Y + 0.34, -1.36);
    this.worldGroup.add(railGlass);

    const railTop = new THREE.Mesh(
      createRoundedBoxGeometry(10.5, 0.06, 0.09, 0.02),
      walnutMat
    );
    railTop.position.set(-0.85, TIER3_MEZZ_Y + 0.7, -1.36);
    this.worldGroup.add(railTop);

    // Wooden Staircase along Right Wall (x: 4.55..5.9, z: 1.40 -> -1.35)
    const stepCount = 10;
    for (let i = 0; i < stepCount; i++) {
      const t = (i + 0.5) / stepCount;
      const sy = t * TIER3_MEZZ_Y;
      const sz = THREE.MathUtils.lerp(
        TIER3_STAIR_Z_BOTTOM,
        TIER3_STAIR_Z_TOP,
        t
      );
      const step = new THREE.Mesh(
        createRoundedBoxGeometry(1.32, 0.14, 0.32, 0.02),
        oakMat
      );
      step.position.set(5.22, sy - 0.06, sz);
      step.castShadow = true;
      step.receiveShadow = true;
      this.worldGroup.add(step);
    }

    // Sleek staircase stringer handrail & end posts aligned to stair slope
    const stairRun = TIER3_STAIR_Z_BOTTOM - TIER3_STAIR_Z_TOP;
    const stairMidZ = (TIER3_STAIR_Z_BOTTOM + TIER3_STAIR_Z_TOP) * 0.5;
    const stairRailLen = Math.hypot(stairRun, TIER3_MEZZ_Y) + 0.25;
    const railSlope = new THREE.Mesh(
      createRoundedBoxGeometry(0.08, 0.07, stairRailLen, 0.02),
      walnutMat
    );
    railSlope.position.set(4.55, TIER3_MEZZ_Y * 0.5 + 0.62, stairMidZ);
    railSlope.rotation.x = Math.atan2(TIER3_MEZZ_Y, stairRun);
    this.worldGroup.add(railSlope);

    const topPost = new THREE.Mesh(
      createRoundedBoxGeometry(0.08, 0.72, 0.08, 0.02),
      walnutMat
    );
    topPost.position.set(4.55, TIER3_MEZZ_Y + 0.34, TIER3_STAIR_Z_TOP);
    this.worldGroup.add(topPost);

    const bottomPost = new THREE.Mesh(
      createRoundedBoxGeometry(0.08, 0.72, 0.08, 0.02),
      walnutMat
    );
    bottomPost.position.set(4.55, 0.34, TIER3_STAIR_Z_BOTTOM);
    this.worldGroup.add(bottomPost);

    // Invisible sloped click/hover hitbox covering the staircase
    const stairHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 0.48, stairRailLen),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    stairHitbox.position.set(5.22, TIER3_MEZZ_Y * 0.5, stairMidZ);
    stairHitbox.rotation.x = Math.atan2(TIER3_MEZZ_Y, stairRun);
    this.worldGroup.add(stairHitbox);
    this.stairHitMesh = stairHitbox;

    // Ground colliders blocking under mezzanine & under staircase while leaving bottom stair landing open (z >= 1.41)
    groundColliders.push({ minX: -6.2, maxX: 4.45, minZ: -4.8, maxZ: -1.28 });
    groundColliders.push({ minX: 4.48, maxX: 6.2, minZ: -4.8, maxZ: 1.05 });
    // Mezzanine railing end block without pinching the top stair landing row (z = -1.95)
    mezzColliders.push({ minX: 4.38, maxX: 4.56, minZ: -1.45, maxZ: -1.3 });

    // =====================================================
    // GROUND FLOOR LEFT: RUANG KELUARGA & SMART TV (Plush sofa set, marble table, console & 65" Smart TV)
    // =====================================================
    const livingGroup = new THREE.Group();
    const livingRug = new THREE.Mesh(
      createRoundedBoxGeometry(3.5, 0.025, 3.1, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xf1e8d8, roughness: 0.92 })
    );
    livingRug.position.set(-4.15, 0.015, 0.55);
    livingRug.receiveShadow = true;
    livingGroup.add(livingRug);

    const plushSofaMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.76,
    });
    const lSofaMain = new THREE.Mesh(
      createRoundedBoxGeometry(0.92, 0.36, 2.05, 0.07),
      plushSofaMat
    );
    lSofaMain.position.set(-5.25, 0.22, 0.72);
    lSofaMain.castShadow = true;
    livingGroup.add(lSofaMain);

    const lSofaBack = new THREE.Mesh(
      createRoundedBoxGeometry(0.24, 0.68, 2.05, 0.07),
      plushSofaMat
    );
    lSofaBack.position.set(-5.6, 0.5, 0.72);
    lSofaBack.castShadow = true;
    livingGroup.add(lSofaBack);

    const lSofaChaise = new THREE.Mesh(
      createRoundedBoxGeometry(1.55, 0.36, 0.84, 0.07),
      plushSofaMat
    );
    lSofaChaise.position.set(-4.62, 0.22, 1.38);
    lSofaChaise.castShadow = true;
    livingGroup.add(lSofaChaise);

    const marbleTable = new THREE.Mesh(
      createRoundedBoxGeometry(0.96, 0.34, 0.72, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28 })
    );
    marbleTable.position.set(-4.1, 0.2, 0.35);
    marbleTable.castShadow = true;
    livingGroup.add(marbleTable);

    // Walnut Media Console + Soundbar + 65" Smart TV mounted along under-mezzanine partition wall (facing +Z)
    const tvConsole3 = new THREE.Mesh(
      createRoundedBoxGeometry(2.05, 0.42, 0.42, 0.04),
      walnutMat
    );
    tvConsole3.position.set(-4.2, 0.21, -1.04);
    tvConsole3.castShadow = true;
    tvConsole3.receiveShadow = true;
    livingGroup.add(tvConsole3);

    const soundbar = new THREE.Mesh(
      createRoundedBoxGeometry(1.25, 0.08, 0.12, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.3 })
    );
    soundbar.position.set(-4.2, 0.46, -0.98);
    livingGroup.add(soundbar);

    const tvFrame3 = new THREE.Mesh(
      createRoundedBoxGeometry(1.76, 0.96, 0.07, 0.025),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.28, metalness: 0.25 })
    );
    tvFrame3.position.set(-4.2, 1.16, -1.24);
    tvFrame3.castShadow = true;
    livingGroup.add(tvFrame3);

    const tvCanvas = document.createElement('canvas');
    tvCanvas.width = 512;
    tvCanvas.height = 288;
    const tvCtx = tvCanvas.getContext('2d')!;
    const tvGrad = tvCtx.createLinearGradient(0, 0, 512, 288);
    tvGrad.addColorStop(0, '#0f172a');
    tvGrad.addColorStop(0.55, '#1e3a8a');
    tvGrad.addColorStop(1, '#0e7490');
    tvCtx.fillStyle = tvGrad;
    tvCtx.fillRect(0, 0, 512, 288);
    tvCtx.fillStyle = '#38bdf8';
    tvCtx.beginPath();
    tvCtx.roundRect(28, 28, 280, 152, 16);
    tvCtx.fill();
    tvCtx.fillStyle = '#f8fafc';
    tvCtx.beginPath();
    tvCtx.moveTo(154, 86);
    tvCtx.lineTo(154, 124);
    tvCtx.lineTo(188, 105);
    tvCtx.closePath();
    tvCtx.fill();
    tvCtx.fillStyle = 'rgba(255,255,255,0.16)';
    for (let ti = 0; ti < 3; ti++) {
      tvCtx.beginPath();
      tvCtx.roundRect(326, 28 + ti * 54, 156, 42, 10);
      tvCtx.fill();
    }
    tvCtx.fillStyle = 'rgba(15,23,42,0.75)';
    tvCtx.beginPath();
    tvCtx.roundRect(28, 200, 454, 62, 12);
    tvCtx.fill();
    tvCtx.font = '700 22px system-ui, sans-serif';
    tvCtx.fillStyle = '#e0f2fe';
    tvCtx.fillText('Cinema Lounge · Nonton Santai 4K', 46, 238);
    const tvCanvasTex = new THREE.CanvasTexture(tvCanvas);
    tvCanvasTex.colorSpace = THREE.SRGBColorSpace;
    tvCanvasTex.anisotropy = this.anisotropy;
    this.worldTextures.push(tvCanvasTex);

    const tvScreen3 = new THREE.Mesh(
      new THREE.PlaneGeometry(1.64, 0.84),
      new THREE.MeshStandardMaterial({
        map: tvCanvasTex,
        emissive: 0xffffff,
        emissiveMap: tvCanvasTex,
        emissiveIntensity: 0.62,
        roughness: 0.16,
      })
    );
    tvScreen3.position.set(-4.2, 1.16, -1.2);
    livingGroup.add(tvScreen3);

    const tvHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 1.65, 2.95),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    tvHitbox.position.set(-4.25, 0.82, 0.35);
    livingGroup.add(tvHitbox);

    this.addPottedPlant(livingGroup, -5.55, 0, 2.08, 1.12);
    this.addPottedPlant(livingGroup, -2.8, 0, -0.96, 0.92);
    this.addBadgeSprite(
      livingGroup,
      'Ruang Keluarga & TV',
      '#60a5fa',
      -4.2,
      1.92,
      -0.45,
      1.85
    );
    this.worldGroup.add(livingGroup);
    groundColliders.push({ minX: -5.9, maxX: -3.45, minZ: -1.25, maxZ: 2.15 });
    this.interactables.push({
      mesh: tvHitbox,
      type: 'home_tv',
      id: 'home_tv',
      label: 'Ruang Keluarga & Smart TV',
      actionHint: 'Nonton TV & Bersantai (-25% Stress)',
      interactPos: new THREE.Vector3(-2.75, 0, 0.55),
      zoneBounds: { minX: -4.9, maxX: -2.4, minZ: -1.15, maxZ: 2.1 },
      lookTarget: new THREE.Vector3(-4.2, 1.1, -1.2),
      floor: 'ground',
    });

    // =====================================================
    // GROUND FLOOR TOP-CENTER: KAMAR MANDI (Modern glass-partition bathroom)
    // =====================================================
    const bathGroup = new THREE.Group();
    const bathTileFloor = new THREE.Mesh(
      new THREE.BoxGeometry(3.0, 0.03, 2.25),
      new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.48 })
    );
    bathTileFloor.position.set(-0.65, 0.016, -0.05);
    bathTileFloor.receiveShadow = true;
    bathGroup.add(bathTileFloor);

    const glassWallMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.4,
      roughness: 0.12,
    });
    const gSideLeft = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 1.72, 1.9),
      glassWallMat
    );
    gSideLeft.position.set(-2.12, 0.86, -0.15);
    bathGroup.add(gSideLeft);

    const gSideRight = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 1.72, 1.9),
      glassWallMat
    );
    gSideRight.position.set(0.82, 0.86, -0.15);
    bathGroup.add(gSideRight);

    const showerBase = new THREE.Mesh(
      createRoundedBoxGeometry(1.18, 0.08, 1.15, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 })
    );
    showerBase.position.set(-1.42, 0.05, -0.52);
    bathGroup.add(showerBase);

    const rainShower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.04, 16),
      chromeMat
    );
    rainShower.position.set(-1.42, 1.7, -0.78);
    bathGroup.add(rainShower);

    const luxVanity = new THREE.Mesh(
      createRoundedBoxGeometry(1.05, 0.74, 0.56, 0.04),
      walnutMat
    );
    luxVanity.position.set(0.1, 0.37, -0.78);
    luxVanity.castShadow = true;
    bathGroup.add(luxVanity);

    const luxBasin = new THREE.Mesh(
      createRoundedBoxGeometry(0.62, 0.12, 0.4, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 })
    );
    luxBasin.position.set(0.1, 0.77, -0.76);
    bathGroup.add(luxBasin);

    const bathHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(2.9, 1.7, 2.1),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    bathHitbox.position.set(-0.65, 0.85, -0.1);
    bathGroup.add(bathHitbox);

    this.addBadgeSprite(bathGroup, 'Kamar Mandi', '#38bdf8', -0.65, 2.02, -0.25, 1.5);
    this.worldGroup.add(bathGroup);
    groundColliders.push({ minX: -2.2, maxX: 0.9, minZ: -1.25, maxZ: 0.95 });
    this.interactables.push({
      mesh: bathHitbox,
      type: 'home_bathroom',
      id: 'home_bathroom',
      label: 'Kamar Mandi Kaca Modern',
      actionHint: 'Mandi (+15 Menit)',
      interactPos: new THREE.Vector3(-0.65, 0, 1.48),
      lookTarget: new THREE.Vector3(-0.65, 0.9, -0.25),
      floor: 'ground',
    });

    // =====================================================
    // GROUND FLOOR RIGHT: DAPUR MEWAH (Modern kitchen with island counter & bar stools)
    // =====================================================
    const kitchenGroup = new THREE.Group();
    const backCounter = new THREE.Mesh(
      createRoundedBoxGeometry(2.15, 0.82, 0.75, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45 })
    );
    backCounter.position.set(2.35, 0.41, -0.78);
    backCounter.castShadow = true;
    kitchenGroup.add(backCounter);

    const marbleTop = new THREE.Mesh(
      createRoundedBoxGeometry(2.22, 0.07, 0.8, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 })
    );
    marbleTop.position.set(2.35, 0.85, -0.78);
    kitchenGroup.add(marbleTop);

    const steelFridge = new THREE.Mesh(
      createRoundedBoxGeometry(0.86, 1.78, 0.78, 0.06),
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        metalness: 0.45,
        roughness: 0.32,
      })
    );
    steelFridge.position.set(3.92, 0.89, -0.78);
    steelFridge.castShadow = true;
    kitchenGroup.add(steelFridge);

    // Island Counter + 2 Bar Stools
    const islandBase = new THREE.Mesh(
      createRoundedBoxGeometry(2.05, 0.84, 0.78, 0.04),
      walnutMat
    );
    islandBase.position.set(2.75, 0.42, 0.75);
    islandBase.castShadow = true;
    kitchenGroup.add(islandBase);

    const islandTop = new THREE.Mesh(
      createRoundedBoxGeometry(2.18, 0.07, 0.9, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22 })
    );
    islandTop.position.set(2.75, 0.87, 0.75);
    islandTop.castShadow = true;
    kitchenGroup.add(islandTop);

    [2.25, 3.25].forEach((sx) => {
      const stoolPole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.05, 0.56, 10),
        chromeMat
      );
      stoolPole.position.set(sx, 0.28, 1.32);
      kitchenGroup.add(stoolPole);
      const stoolPad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.2, 0.08, 14),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6 })
      );
      stoolPad.position.set(sx, 0.58, 1.32);
      stoolPad.castShadow = true;
      kitchenGroup.add(stoolPad);
    });

    const kitchenHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(3.1, 1.8, 2.55),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    kitchenHitbox.position.set(2.9, 0.9, 0.18);
    kitchenGroup.add(kitchenHitbox);

    this.addBadgeSprite(kitchenGroup, 'Dapur Mewah', '#f59e0b', 2.85, 2.02, 0.25, 1.55);
    this.worldGroup.add(kitchenGroup);
    groundColliders.push({ minX: 1.25, maxX: 4.35, minZ: -1.22, maxZ: -0.25 });
    groundColliders.push({ minX: 1.65, maxX: 3.85, minZ: 0.25, maxZ: 1.58 });
    this.interactables.push({
      mesh: kitchenHitbox,
      type: 'home_kitchen',
      id: 'home_kitchen',
      label: 'Dapur Mewah & Island Bar',
      actionHint: 'Masak & Makan',
      interactPos: new THREE.Vector3(1.22, 0, 1.25),
      zoneBounds: { minX: 0.95, maxX: 4.35, minZ: -0.25, maxZ: 1.9 },
      lookTarget: new THREE.Vector3(2.75, 0.9, 0.75),
      floor: 'ground',
    });

    // =====================================================
    // GROUND FLOOR BOTTOM-LEFT: PINTU KELUAR
    // =====================================================
    this.buildCutawayDoor(-4.2, 4.92, 3.85, 'Pintu Keluar Villa', groundColliders);

    // =====================================================
    // GROUND FLOOR BOTTOM-RIGHT: PLUNGE POOL & 2 WOODEN LOUNGE CHAIRS
    // =====================================================
    const poolGroup = new THREE.Group();
    const deck = new THREE.Mesh(
      createRoundedBoxGeometry(5.6, 0.08, 2.55, 0.05),
      oakMat
    );
    deck.position.set(2.9, 0.04, 3.65);
    deck.receiveShadow = true;
    poolGroup.add(deck);

    // Coping rim around pool
    const poolRim = new THREE.Mesh(
      createRoundedBoxGeometry(3.45, 0.18, 2.18, 0.04),
      new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.4 })
    );
    poolRim.position.set(3.85, 0.1, 3.65);
    poolRim.receiveShadow = true;
    poolGroup.add(poolRim);

    const poolBasin = new THREE.Mesh(
      new THREE.BoxGeometry(3.15, 0.14, 1.88),
      new THREE.MeshStandardMaterial({ map: poolTileTex, roughness: 0.35 })
    );
    poolBasin.position.set(3.85, 0.14, 3.65);
    poolGroup.add(poolBasin);

    this.poolWaterMesh = new THREE.Mesh(
      new THREE.BoxGeometry(3.12, 0.06, 1.85),
      new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.22,
        transparent: true,
        opacity: 0.78,
        roughness: 0.12,
        metalness: 0.12,
      })
    );
    this.poolWaterMesh.position.set(3.85, 0.21, 3.65);
    poolGroup.add(this.poolWaterMesh);

    // 2 Wooden Lounge Chairs beside pool
    [3.12, 4.15].forEach((lz) => {
      const loungerFrame = new THREE.Mesh(
        createRoundedBoxGeometry(1.25, 0.14, 0.62, 0.03),
        oakMat
      );
      loungerFrame.position.set(1.05, 0.18, lz);
      loungerFrame.castShadow = true;
      poolGroup.add(loungerFrame);

      const cushion = new THREE.Mesh(
        createRoundedBoxGeometry(1.18, 0.08, 0.56, 0.03),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8 })
      );
      cushion.position.set(1.05, 0.27, lz);
      poolGroup.add(cushion);

      const backrest = new THREE.Mesh(
        createRoundedBoxGeometry(0.45, 0.08, 0.56, 0.03),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8 })
      );
      backrest.position.set(0.58, 0.42, lz);
      backrest.rotation.z = 0.52;
      poolGroup.add(backrest);
    });

    const poolHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(5.5, 1.0, 2.4),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    poolHitbox.position.set(2.9, 0.5, 3.65);
    poolGroup.add(poolHitbox);

    this.addBadgeSprite(
      poolGroup,
      'Plunge Pool',
      '#06b6d4',
      3.55,
      1.35,
      3.65,
      1.5
    );
    this.worldGroup.add(poolGroup);
    groundColliders.push({ minX: 0.25, maxX: 5.7, minZ: 2.48, maxZ: 4.9 });
    this.interactables.push({
      mesh: poolHitbox,
      type: 'home_pool',
      id: 'home_pool',
      label: 'Plunge Pool Pribadi',
      actionHint: 'Berenang / Santai (-50% Stress)',
      interactPos: new THREE.Vector3(3.15, 0, 2.18),
      zoneBounds: { minX: 0.25, maxX: 5.7, minZ: 2.08, maxZ: 4.9 },
      lookTarget: new THREE.Vector3(3.5, 0.25, 3.65),
      floor: 'ground',
    });

    // =====================================================
    // UPPER MEZZANINE LEFT: MASTER BEDROOM (100% Energy & Hygiene)
    // =====================================================
    const mBedGroup = new THREE.Group();
    const mRug = new THREE.Mesh(
      createRoundedBoxGeometry(3.8, 0.025, 2.75, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xf3e8d2, roughness: 0.92 })
    );
    mRug.position.set(-3.65, TIER3_MEZZ_Y + 0.015, -3.15);
    mRug.receiveShadow = true;
    mBedGroup.add(mRug);

    const kingBase = new THREE.Mesh(
      createRoundedBoxGeometry(2.55, 0.3, 2.1, 0.06),
      walnutMat
    );
    kingBase.position.set(-4.3, TIER3_MEZZ_Y + 0.18, -3.25);
    kingBase.castShadow = true;
    mBedGroup.add(kingBase);

    const kingHead = new THREE.Mesh(
      createRoundedBoxGeometry(0.18, 1.05, 2.2, 0.05),
      walnutMat
    );
    kingHead.position.set(-5.52, TIER3_MEZZ_Y + 0.56, -3.25);
    kingHead.castShadow = true;
    mBedGroup.add(kingHead);

    const kingMattress = new THREE.Mesh(
      createRoundedBoxGeometry(2.4, 0.22, 1.98, 0.07),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 })
    );
    kingMattress.position.set(-4.28, TIER3_MEZZ_Y + 0.42, -3.25);
    kingMattress.castShadow = true;
    mBedGroup.add(kingMattress);

    const kingQuilt = new THREE.Mesh(
      createRoundedBoxGeometry(1.62, 0.24, 2.02, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.74 })
    );
    kingQuilt.position.set(-3.86, TIER3_MEZZ_Y + 0.435, -3.25);
    kingQuilt.castShadow = true;
    mBedGroup.add(kingQuilt);

    [-3.75, -2.75].forEach((pz) => {
      const pil = new THREE.Mesh(
        createRoundedBoxGeometry(0.46, 0.14, 0.72, 0.06),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 })
      );
      pil.position.set(-5.15, TIER3_MEZZ_Y + 0.57, pz);
      mBedGroup.add(pil);
    });

    const mShadeMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.35,
      roughness: 0.4,
    });
    this.lampShadeMats.push(mShadeMat);
    const mLamp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.2, 0.24, 14),
      mShadeMat
    );
    mLamp.position.set(-5.15, TIER3_MEZZ_Y + 0.74, -4.45);
    mBedGroup.add(mLamp);

    const mLight = new THREE.PointLight('#fbbf24', 0.5, 6.2, 1.6);
    mLight.position.set(-4.8, TIER3_MEZZ_Y + 1.0, -4.1);
    mBedGroup.add(mLight);
    this.bedsideLampLights.push(mLight);

    const mBedHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(2.9, 1.25, 2.5),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    mBedHitbox.position.set(-4.3, TIER3_MEZZ_Y + 0.6, -3.25);
    mBedGroup.add(mBedHitbox);

    this.addBadgeSprite(
      mBedGroup,
      'Master Bedroom',
      '#f59e0b',
      -4.2,
      TIER3_MEZZ_Y + 1.6,
      -3.25,
      1.75
    );
    this.worldGroup.add(mBedGroup);
    mezzColliders.push({ minX: -5.85, maxX: -3.05, minZ: -4.55, maxZ: -2.2 });
    this.interactables.push({
      mesh: mBedHitbox,
      type: 'home_bed',
      id: 'home_bed',
      label: 'Master Bedroom',
      actionHint: 'Tidur Sampai Pagi (100% Energi & Segar)',
      interactPos: new THREE.Vector3(-2.5, TIER3_MEZZ_Y, -2.85),
      lookTarget: new THREE.Vector3(-4.3, TIER3_MEZZ_Y + 0.5, -3.25),
      floor: 'mezz',
    });

    // =====================================================
    // UPPER MEZZANINE RIGHT: EXECUTIVE STUDIO (Ultrawide Dual Monitor + Speakers)
    // =====================================================
    const studioGroup = new THREE.Group();
    const studioDesk = new THREE.Mesh(
      createRoundedBoxGeometry(2.35, 0.08, 0.92, 0.03),
      walnutMat
    );
    studioDesk.position.set(1.85, TIER3_MEZZ_Y + 0.78, -3.75);
    studioDesk.castShadow = true;
    studioGroup.add(studioDesk);

    [
      [0.82, -4.1],
      [2.88, -4.1],
      [0.82, -3.4],
      [2.88, -3.4],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.035, 0.76, 10),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 })
      );
      leg.position.set(lx, TIER3_MEZZ_Y + 0.38, lz);
      studioGroup.add(leg);
    });

    // Dual Ultrawide Monitors
    const monitorMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.3,
    });
    const monLeft = new THREE.Mesh(
      createRoundedBoxGeometry(0.95, 0.52, 0.05, 0.02),
      monitorMat
    );
    monLeft.position.set(1.32, TIER3_MEZZ_Y + 1.18, -3.96);
    monLeft.rotation.y = 0.16;
    monLeft.castShadow = true;
    studioGroup.add(monLeft);

    const screenLeft = new THREE.Mesh(
      new THREE.PlaneGeometry(0.88, 0.44),
      new THREE.MeshStandardMaterial({
        map: ultrawideTex,
        emissive: 0xffffff,
        emissiveMap: ultrawideTex,
        emissiveIntensity: 0.48,
      })
    );
    screenLeft.position.set(1.33, TIER3_MEZZ_Y + 1.18, -3.93);
    screenLeft.rotation.y = 0.16;
    studioGroup.add(screenLeft);

    const monRight = new THREE.Mesh(
      createRoundedBoxGeometry(0.95, 0.52, 0.05, 0.02),
      monitorMat
    );
    monRight.position.set(2.38, TIER3_MEZZ_Y + 1.18, -3.96);
    monRight.rotation.y = -0.16;
    monRight.castShadow = true;
    studioGroup.add(monRight);

    const screenRight = new THREE.Mesh(
      new THREE.PlaneGeometry(0.88, 0.44),
      new THREE.MeshStandardMaterial({
        map: codeTex,
        emissive: 0xffffff,
        emissiveMap: codeTex,
        emissiveIntensity: 0.45,
      })
    );
    screenRight.position.set(2.37, TIER3_MEZZ_Y + 1.18, -3.93);
    screenRight.rotation.y = -0.16;
    studioGroup.add(screenRight);

    // Dual Studio Speakers
    [0.72, 2.98].forEach((sx) => {
      const spk = new THREE.Mesh(
        createRoundedBoxGeometry(0.2, 0.32, 0.22, 0.02),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
      );
      spk.position.set(sx, TIER3_MEZZ_Y + 0.98, -3.92);
      studioGroup.add(spk);
    });

    // Executive Ergonomic Chair
    const exChairSeat = new THREE.Mesh(
      createRoundedBoxGeometry(0.54, 0.08, 0.52, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 })
    );
    exChairSeat.position.set(1.85, TIER3_MEZZ_Y + 0.46, -2.92);
    exChairSeat.castShadow = true;
    studioGroup.add(exChairSeat);

    const exChairBack = new THREE.Mesh(
      createRoundedBoxGeometry(0.5, 0.62, 0.08, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.48 })
    );
    exChairBack.position.set(1.85, TIER3_MEZZ_Y + 0.8, -2.68);
    studioGroup.add(exChairBack);

    const studioHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.5, 1.65),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    studioHitbox.position.set(1.85, TIER3_MEZZ_Y + 0.8, -3.5);
    studioGroup.add(studioHitbox);

    this.addBadgeSprite(
      studioGroup,
      'Executive Studio',
      '#f59e0b',
      1.85,
      TIER3_MEZZ_Y + 1.85,
      -3.85,
      1.85
    );
    this.worldGroup.add(studioGroup);
    mezzColliders.push({ minX: 0.55, maxX: 3.15, minZ: -4.35, maxZ: -2.45 });
    this.interactables.push({
      mesh: studioHitbox,
      type: 'home_desk',
      id: 'home_desk',
      label: 'Executive Studio (Hint Otomatis)',
      actionHint: 'Kerjakan Tugas PM',
      interactPos: new THREE.Vector3(1.85, TIER3_MEZZ_Y, -1.95),
      lookTarget: new THREE.Vector3(1.85, TIER3_MEZZ_Y + 0.9, -3.75),
      floor: 'mezz',
    });

    this.deskProgressPos.set(1.85, TIER3_MEZZ_Y + 2.45, -3.85);
    this.remoteProgressSprite.position.copy(this.deskProgressPos);

    // Spawn points (Master Bedroom upstairs & Front Door downstairs)
    this.bedSpawnPoint.set(-2.5, TIER3_MEZZ_Y, -2.85);
    this.bedSpawnYaw = -Math.PI * 0.5;
    this.doorSpawnPoint.set(-4.2, 0, 3.85);
    this.doorSpawnYaw = Math.PI;
    this.bathroomEffectOrigin.set(-0.65, 1.25, -0.25);
    this.kitchenEffectOrigin.set(2.75, 1.15, 0.75);
    this.tvEffectOrigin.set(-4.2, 1.05, -0.95);
    this.poolEffectOrigin.set(3.85, 0.45, 3.65);

    this.groundObstacles = groundColliders;
    this.mezzObstacles = mezzColliders;
    this.groundNavMesh = new OfficeNavMesh(
      groundColliders,
      0.36,
      TIER3_GROUND_BOUNDS
    );
    this.mezzNavMesh = new OfficeNavMesh(
      mezzColliders,
      0.34,
      TIER3_MEZZ_BOUNDS
    );
  }

  private buildCutawayDoor(
    doorX: number,
    doorZ: number,
    interactZ: number,
    label: string,
    colliders: NavColliderBox[]
  ) {
    const doorGroup = new THREE.Group();
    const doormat = new THREE.Mesh(
      createRoundedBoxGeometry(1.18, 0.03, 0.72, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xb47b48, roughness: 0.92 })
    );
    doormat.position.set(doorX, 0.018, doorZ - 0.55);
    doormat.receiveShadow = true;
    doorGroup.add(doormat);

    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x5c3d28,
      roughness: 0.65,
    });
    const postLeft = new THREE.Mesh(
      createRoundedBoxGeometry(0.12, 1.45, 0.14, 0.03),
      frameMat
    );
    postLeft.position.set(doorX - 0.61, 0.725, doorZ - 0.02);
    postLeft.castShadow = true;
    doorGroup.add(postLeft);

    const postRight = new THREE.Mesh(
      createRoundedBoxGeometry(0.12, 1.45, 0.14, 0.03),
      frameMat
    );
    postRight.position.set(doorX + 0.61, 0.725, doorZ - 0.02);
    postRight.castShadow = true;
    doorGroup.add(postRight);

    const doorPanel = new THREE.Mesh(
      createRoundedBoxGeometry(1.12, 1.38, 0.08, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x9c6234, roughness: 0.58 })
    );
    doorPanel.position.set(doorX, 0.7, doorZ);
    doorPanel.castShadow = true;
    doorGroup.add(doorPanel);

    const brassHandle = new THREE.Mesh(
      new THREE.SphereGeometry(0.05, 12, 12),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        metalness: 0.75,
        roughness: 0.25,
      })
    );
    brassHandle.position.set(doorX - 0.4, 0.76, doorZ - 0.08);
    doorGroup.add(brassHandle);

    this.doorHighlightRing = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.74, 32),
      new THREE.MeshBasicMaterial({
        color: 0x10b981,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
      })
    );
    this.doorHighlightRing.rotation.x = -Math.PI / 2;
    this.doorHighlightRing.position.set(doorX, 0.032, doorZ - 0.55);
    doorGroup.add(this.doorHighlightRing);

    const doorHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 1.5, 1.25),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    doorHitbox.position.set(doorX, 0.75, doorZ - 0.42);
    doorGroup.add(doorHitbox);

    this.addBadgeSprite(
      doorGroup,
      'Pintu Keluar',
      '#10b981',
      doorX,
      1.72,
      doorZ - 0.2,
      1.45
    );
    this.worldGroup.add(doorGroup);
    colliders.push({
      minX: doorX - 0.75,
      maxX: doorX + 0.75,
      minZ: doorZ - 0.25,
      maxZ: doorZ + 0.25,
    });
    this.interactables.push({
      mesh: doorHitbox,
      type: 'home_door',
      id: 'home_door',
      label,
      actionHint: 'Keluar ke Teras',
      interactPos: new THREE.Vector3(doorX, 0, interactZ),
      lookTarget: new THREE.Vector3(doorX, 0.8, doorZ - 0.05),
      floor: 'ground',
    });
  }

  public spawnAtBed() {
    this.waypointQueue = [];
    this.waypointSegEnd = null;
    this.waypointOnComplete = null;
    this.playerPos.copy(this.bedSpawnPoint);
    this.playerYaw = this.bedSpawnYaw;
    this.syncPlayerMesh();
  }

  public spawnAtDoor() {
    this.waypointQueue = [];
    this.waypointSegEnd = null;
    this.waypointOnComplete = null;
    this.playerPos.copy(this.doorSpawnPoint);
    this.playerYaw = this.doorSpawnYaw;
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
      this.hoveredInteractableId = null;
      this.callbacks.onHoverChange?.(null);
    }
  }

  public resetCamera() {
    const aspect =
      (this.container.clientWidth || window.innerWidth) /
      Math.max(1, this.container.clientHeight || window.innerHeight);
    this.cameraYawOffset = Math.PI * 0.25;
    this.cameraPitchAngle = 0.64;
    this.cameraZoomFactor = aspect < 0.85 ? 1.2 : 1.0;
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
    this.currentMinutes = minutesFromMidnight;
    const isNight = minutesFromMidnight >= 19 * 60;
    const eveningBlend =
      minutesFromMidnight >= 17 * 60
        ? THREE.MathUtils.clamp((minutesFromMidnight - 17 * 60) / 150, 0, 1)
        : 0;
    const dawnBlend =
      minutesFromMidnight < 8 * 60
        ? THREE.MathUtils.clamp((8 * 60 - minutesFromMidnight) / 120, 0, 1)
        : 0;

    if (eveningBlend > 0) {
      _tempColor.copy(_dayBgColor).lerp(_nightBgColor, eveningBlend);
    } else {
      _tempColor.copy(_dayBgColor).lerp(_dawnBgColor, dawnBlend * 0.32);
    }
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(_tempColor);
    } else {
      this.scene.background = _tempColor.clone();
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(_tempColor);
    }

    if (eveningBlend > 0) {
      this.keyLight.color.copy(_dayKeyColor).lerp(_nightKeyColor, eveningBlend);
    } else {
      this.keyLight.color.copy(_dayKeyColor).lerp(_dawnKeyColor, dawnBlend * 0.45);
    }
    this.keyLight.intensity = 0.92 * (1 - eveningBlend * 0.52);

    this.hemiLight.intensity = 0.58 * (1 - eveningBlend * 0.4);
    this.scene.environmentIntensity = 0.25 * (1 - eveningBlend * 0.45);

    const lampIntensity = isNight ? 1.8 : eveningBlend > 0.2 ? 1.2 : 0.35;
    for (const light of this.bedsideLampLights) {
      light.intensity = lampIntensity;
    }
    const shadeEmissive = isNight ? 1.4 : eveningBlend > 0.2 ? 0.95 : 0.25;
    for (const mat of this.lampShadeMats) {
      mat.emissiveIntensity = shadeEmissive;
    }

    for (const glassMat of this.windowGlassMats) {
      if (isNight || eveningBlend > 0.5) {
        glassMat.color.set('#1e293b');
        glassMat.emissive.set('#334155');
        glassMat.emissiveIntensity = 0.25;
      } else {
        glassMat.color.set('#bae6fd');
        glassMat.emissive.set('#e0f2fe');
        glassMat.emissiveIntensity = 0.35 + dawnBlend * 0.25;
      }
    }
  }

  public triggerBathroomEffect() {
    this.playerInteractTimer = 0.45;
    this.spawnBurst(this.bathroomEffectOrigin, [0x38bdf8, 0xe0f2fe, 0x7dd3fc]);
  }

  public triggerKitchenEffect() {
    this.playerInteractTimer = 0.45;
    this.spawnBurst(this.kitchenEffectOrigin, [0xfbbf24, 0xfef3c7, 0xf97316]);
  }

  public triggerTvRelaxEffect() {
    this.playerInteractTimer = 0.45;
    this.spawnBurst(this.tvEffectOrigin, [0x60a5fa, 0x38bdf8, 0xa78bfa]);
  }

  public triggerPoolEffect() {
    this.playerInteractTimer = 0.55;
    this.spawnBurst(this.poolEffectOrigin, [0x06b6d4, 0x38bdf8, 0xe0f2fe]);
  }

  private spawnBurst(origin: THREE.Vector3, palette: number[]) {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.7 + Math.random() * 0.35;
      p.mesh.visible = true;
      p.mesh.position.copy(origin);
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.9 + Math.random() * 1.4;
      p.vel.set(
        Math.cos(angle) * speed,
        1.8 + Math.random() * 1.6,
        Math.sin(angle) * speed
      );
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(palette[spawned % palette.length]);
      mat.opacity = 1;
      spawned++;
      if (spawned >= 14) break;
    }
  }

  private getOrCreatePopupTexture(
    text: string,
    colorHex: string
  ): THREE.CanvasTexture {
    const key = `${text}|${colorHex}`;
    const cached = this.popupTexCache.get(key);
    if (cached) return cached;

    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 72;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.beginPath();
    ctx.roundRect(12, 10, canvas.width - 24, canvas.height - 20, 16);
    ctx.fill();

    ctx.lineWidth = 3;
    ctx.strokeStyle = colorHex;
    ctx.stroke();

    ctx.font = '800 22px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = colorHex;
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.popupTexCache.set(key, tex);
    return tex;
  }

  public spawnStatPopup(text: string, colorHex = '#38bdf8') {
    let slot = this.popupPool.find((p) => !p.active);
    if (!slot) {
      slot = this.popupPool.reduce((oldest, curr) =>
        curr.life > oldest.life ? curr : oldest
      );
    }
    const tex = this.getOrCreatePopupTexture(text, colorHex);
    const mat = slot.sprite.material as THREE.SpriteMaterial;
    mat.map = tex;
    mat.opacity = 1;
    mat.needsUpdate = true;

    slot.active = true;
    slot.life = 0;
    slot.maxLife = 1.45;
    slot.sprite.visible = true;
    slot.sprite.position.set(
      this.playerPos.x + (Math.random() - 0.5) * 0.3,
      this.playerPos.y + 1.95,
      this.playerPos.z + (Math.random() - 0.5) * 0.25
    );
  }

  private getCurrentFloor(): 'ground' | 'mezz' {
    if (this.homeTier < 3) return 'ground';
    return this.playerPos.y >= TIER3_MEZZ_Y * 0.5 ? 'mezz' : 'ground';
  }

  private walkCrossFloorTo(
    targetX: number,
    targetZ: number,
    targetFloor: 'ground' | 'mezz',
    onComplete?: () => void
  ) {
    if (this.homeTier < 3 || !this.mezzNavMesh) {
      const pts = this.groundNavMesh.findPath(
        this.playerPos.x,
        this.playerPos.z,
        targetX,
        targetZ
      );
      this.waypointQueue = pts.map((p) => new THREE.Vector3(p[0], 0, p[2]));
      this.waypointSegEnd = null;
      this.waypointOnComplete = onComplete ?? null;
      this.advanceWaypointSegment();
      return;
    }

    const currentFloor = this.getCurrentFloor();
    const queue: THREE.Vector3[] = [];
    const stairX = 5.22;
    const stairBottomZ = 1.9;
    const stairTopZ = -1.95;
    const isOnStairs =
      this.playerPos.y > 0.06 &&
      this.playerPos.y < TIER3_MEZZ_Y - 0.06 &&
      this.playerPos.x >= TIER3_STAIR_X_MIN - 0.25 &&
      this.playerPos.x <= TIER3_STAIR_X_MAX + 0.25;

    if (isOnStairs) {
      if (targetFloor === 'mezz') {
        queue.push(new THREE.Vector3(stairX, TIER3_MEZZ_Y, TIER3_STAIR_Z_TOP));
        queue.push(new THREE.Vector3(stairX, TIER3_MEZZ_Y, stairTopZ));
        const onMezz = this.mezzNavMesh.findPath(
          stairX,
          stairTopZ,
          targetX,
          targetZ
        );
        for (const p of onMezz) {
          queue.push(new THREE.Vector3(p[0], TIER3_MEZZ_Y, p[2]));
        }
      } else {
        queue.push(new THREE.Vector3(stairX, 0, TIER3_STAIR_Z_BOTTOM));
        queue.push(new THREE.Vector3(stairX, 0, stairBottomZ));
        const onGround = this.groundNavMesh.findPath(
          stairX,
          stairBottomZ,
          targetX,
          targetZ
        );
        for (const p of onGround) {
          queue.push(new THREE.Vector3(p[0], 0, p[2]));
        }
      }
    } else if (currentFloor === targetFloor) {
      const activeMesh =
        targetFloor === 'mezz' ? this.mezzNavMesh : this.groundNavMesh;
      const yVal = targetFloor === 'mezz' ? TIER3_MEZZ_Y : 0;
      const pts = activeMesh.findPath(
        this.playerPos.x,
        this.playerPos.z,
        targetX,
        targetZ
      );
      for (const p of pts) {
        queue.push(new THREE.Vector3(p[0], yVal, p[2]));
      }
    } else if (currentFloor === 'ground' && targetFloor === 'mezz') {
      const toStair = this.groundNavMesh.findPath(
        this.playerPos.x,
        this.playerPos.z,
        stairX,
        stairBottomZ
      );
      for (const p of toStair) {
        queue.push(new THREE.Vector3(p[0], 0, p[2]));
      }
      queue.push(new THREE.Vector3(stairX, 0, TIER3_STAIR_Z_BOTTOM));
      queue.push(new THREE.Vector3(stairX, TIER3_MEZZ_Y, TIER3_STAIR_Z_TOP));
      queue.push(new THREE.Vector3(stairX, TIER3_MEZZ_Y, stairTopZ));

      const onMezz = this.mezzNavMesh.findPath(
        stairX,
        stairTopZ,
        targetX,
        targetZ
      );
      for (const p of onMezz) {
        queue.push(new THREE.Vector3(p[0], TIER3_MEZZ_Y, p[2]));
      }
    } else {
      const toStairTop = this.mezzNavMesh.findPath(
        this.playerPos.x,
        this.playerPos.z,
        stairX,
        stairTopZ
      );
      for (const p of toStairTop) {
        queue.push(new THREE.Vector3(p[0], TIER3_MEZZ_Y, p[2]));
      }
      queue.push(new THREE.Vector3(stairX, TIER3_MEZZ_Y, TIER3_STAIR_Z_TOP));
      queue.push(new THREE.Vector3(stairX, 0, TIER3_STAIR_Z_BOTTOM));
      queue.push(new THREE.Vector3(stairX, 0, stairBottomZ));

      const onGround = this.groundNavMesh.findPath(
        stairX,
        stairBottomZ,
        targetX,
        targetZ
      );
      for (const p of onGround) {
        queue.push(new THREE.Vector3(p[0], 0, p[2]));
      }
    }

    this.waypointQueue = queue;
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

  private walkToAndInteract(item: HomeInteractable) {
    const dist = this.playerPos.distanceTo(item.interactPos);
    if (dist < 1.15 && Math.abs(this.playerPos.y - item.interactPos.y) < 0.45) {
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
      item.interactPos.y + 0.032,
      item.interactPos.z
    );
    this.clickRingLife = 0.8;

    this.walkCrossFloorTo(
      item.interactPos.x,
      item.interactPos.z,
      item.floor,
      () => {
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
      }
    );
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
      1.65
    );
  };

  private getPinchDistance(): number {
    const pts = Array.from(this.activePointers.values());
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  private handleDomHoverMove = (e: PointerEvent) => {
    if (
      this.cameraMode !== 'playing' ||
      !this.inputEnabled ||
      this.isCoarsePointer ||
      this.activePointers.size > 0
    ) {
      return;
    }

    const rect = this.renderer.domElement.getBoundingClientRect();
    _rayMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _rayMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_rayMouse, this.camera);

    const hits = this.raycaster.intersectObjects(
      this.interactables.map((item) => item.mesh),
      false
    );
    if (hits.length > 0) {
      const found = this.interactables.find((i) => i.mesh === hits[0].object);
      if (found) {
        this.hoveredInteractableId = found.id;
        this.renderer.domElement.style.cursor = 'pointer';
        const hoverInfo: SceneHoverInfo = {
          id: found.id,
          label: `${found.label} · ${found.actionHint}`,
          x: e.clientX,
          y: e.clientY,
        };
        this.callbacks.onHoverChange?.(hoverInfo);
        return;
      }
    }

    if (
      this.homeTier === 3 &&
      this.stairHitMesh &&
      this.raycaster.intersectObject(this.stairHitMesh, false).length > 0
    ) {
      const goingDown = this.getCurrentFloor() === 'mezz';
      this.hoveredInteractableId = 'tier3_stairs';
      this.renderer.domElement.style.cursor = 'pointer';
      this.callbacks.onHoverChange?.({
        id: 'tier3_stairs',
        label: goingDown
          ? 'Tangga Mezzanine · Turun ke Lantai Dasar'
          : 'Tangga Mezzanine · Naik ke Lantai Atas',
        x: e.clientX,
        y: e.clientY,
      });
      return;
    }

    if (this.hoveredInteractableId !== null) {
      this.hoveredInteractableId = null;
      this.renderer.domElement.style.cursor = 'default';
      this.callbacks.onHoverChange?.(null);
    }
  };

  private handleDomPointerLeave = () => {
    this.hoveredInteractableId = null;
    this.renderer.domElement.style.cursor = 'default';
    this.callbacks.onHoverChange?.(null);
  };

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
          1.65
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
        0.22,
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

    if (
      this.homeTier === 3 &&
      this.stairHitMesh &&
      this.raycaster.intersectObject(this.stairHitMesh, false).length > 0
    ) {
      audioSynth.playUiSelect();
      if (this.getCurrentFloor() === 'mezz') {
        this.clickRing.position.set(5.22, 0.032, 1.9);
        this.clickRingLife = 0.8;
        this.walkCrossFloorTo(5.22, 1.9, 'ground');
      } else {
        this.clickRing.position.set(5.22, TIER3_MEZZ_Y + 0.032, -1.95);
        this.clickRingLife = 0.8;
        this.walkCrossFloorTo(5.22, -1.95, 'mezz');
      }
      return;
    }

    if (
      this.homeTier === 3 &&
      this.mezzFloorHitMesh &&
      this.mezzNavMesh &&
      this.raycaster.intersectObject(this.mezzFloorHitMesh, false).length > 0
    ) {
      if (this.raycaster.ray.intersectPlane(_mezzPlane, _groundHit)) {
        const [wx, wz] = this.mezzNavMesh.nearestWalkable(
          _groundHit.x,
          _groundHit.z
        );
        this.clickRing.position.set(wx, TIER3_MEZZ_Y + 0.032, wz);
        this.clickRingLife = 0.8;
        this.walkCrossFloorTo(wx, wz, 'mezz');
        return;
      }
    }

    if (this.raycaster.ray.intersectPlane(_groundPlane, _groundHit)) {
      const [wx, wz] = this.groundNavMesh.nearestWalkable(
        _groundHit.x,
        _groundHit.z
      );
      this.clickRing.position.set(wx, 0.032, wz);
      this.clickRingLife = 0.8;
      this.walkCrossFloorTo(wx, wz, 'ground');
    }
  };

  private handlePointerCancel = (e: PointerEvent) => {
    this.activePointers.delete(e.pointerId);
    this.isDraggingCamera = false;
    if (this.activePointers.size === 0) this.pinchActive = false;
  };

  private resolveCollisionsForFloor(
    nextX: number,
    nextZ: number,
    floor: 'ground' | 'mezz'
  ): [number, number] {
    const activeMesh =
      floor === 'mezz' && this.mezzNavMesh ? this.mezzNavMesh : this.groundNavMesh;
    const obstacles =
      floor === 'mezz' && this.mezzNavMesh
        ? this.mezzObstacles
        : this.groundObstacles;
    const bounds = activeMesh.getBounds();
    let x = THREE.MathUtils.clamp(nextX, bounds.minX, bounds.maxX);
    let z = THREE.MathUtils.clamp(nextZ, bounds.minZ, bounds.maxZ);
    const radius = 0.34;

    for (let pass = 0; pass < 2; pass++) {
      for (const box of obstacles) {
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
      const walkSpeed = 4.2;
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
        const speed = 4.2;
        const nextX = this.playerPos.x + _moveDir.x * speed * dt;
        const nextZ = this.playerPos.z + _moveDir.z * speed * dt;

        const inStairCorridor =
          this.homeTier === 3 &&
          ((nextX >= TIER3_STAIR_X_MIN &&
            nextX <= TIER3_STAIR_X_MAX &&
            nextZ >= TIER3_STAIR_Z_TOP - 0.5 &&
            nextZ <= TIER3_STAIR_Z_BOTTOM + 0.3) ||
            (this.playerPos.y > 0.08 &&
              this.playerPos.y < TIER3_MEZZ_Y - 0.08 &&
              this.playerPos.x >= TIER3_STAIR_X_MIN - 0.1));

        if (inStairCorridor) {
          const clampedX = THREE.MathUtils.clamp(
            nextX,
            TIER3_STAIR_X_MIN + 0.16,
            TIER3_STAIR_X_MAX - 0.16
          );
          const clampedZ = THREE.MathUtils.clamp(
            nextZ,
            TIER3_STAIR_Z_TOP - 0.5,
            TIER3_STAIR_Z_BOTTOM + 0.3
          );
          const stairT = THREE.MathUtils.clamp(
            (TIER3_STAIR_Z_BOTTOM - clampedZ) /
              (TIER3_STAIR_Z_BOTTOM - TIER3_STAIR_Z_TOP),
            0,
            1
          );
          this.playerPos.set(clampedX, stairT * TIER3_MEZZ_Y, clampedZ);
        } else {
          const curFloor = this.getCurrentFloor();
          const [rx, rz] = this.resolveCollisionsForFloor(
            nextX,
            nextZ,
            curFloor
          );
          this.playerPos.set(rx, curFloor === 'mezz' ? TIER3_MEZZ_Y : 0, rz);
        }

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
      this.playerRig.leftForearm.rotation.x = THREE.MathUtils.damp(
        this.playerRig.leftForearm.rotation.x,
        -0.55,
        14,
        dt
      );
      this.playerRig.rightForearm.rotation.x = THREE.MathUtils.damp(
        this.playerRig.rightForearm.rotation.x,
        -0.55,
        14,
        dt
      );
      this.playerRig.headGroup.rotation.y = THREE.MathUtils.damp(
        this.playerRig.headGroup.rotation.y,
        Math.sin(stride * 0.5) * 0.05,
        10,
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
      if (this.playerInteractTimer > 0) {
        this.playerInteractTimer = Math.max(0, this.playerInteractTimer - dt);
        this.playerRig.rightArm.rotation.x = -0.95;
        this.playerRig.rightForearm.rotation.x = -0.4;
      } else {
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
        this.playerRig.leftForearm.rotation.x = -0.75;
        this.playerRig.rightForearm.rotation.x = -0.3;
      }
      this.playerRig.headGroup.rotation.y = Math.sin(elapsed * 0.8) * 0.1;
    }

    const blink = elapsed % 3.4;
    const eyeScale =
      blink < 0.14
        ? 1.18 * (0.12 + 0.88 * Math.abs((blink - 0.07) / 0.07))
        : 1.18;
    this.playerRig.leftEye.scale.y = eyeScale;
    this.playerRig.rightEye.scale.y = eyeScale;

    let bestTarget: InteractionTarget | null = null;
    let bestDist = 1.95;
    for (const item of this.interactables) {
      if (Math.abs(this.playerPos.y - item.interactPos.y) > 0.7) continue;
      const dist = item.zoneBounds
        ? Math.hypot(
            Math.max(
              0,
              item.zoneBounds.minX - this.playerPos.x,
              this.playerPos.x - item.zoneBounds.maxX
            ),
            Math.max(
              0,
              item.zoneBounds.minZ - this.playerPos.z,
              this.playerPos.z - item.zoneBounds.maxZ
            )
          )
        : this.playerPos.distanceTo(item.interactPos);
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
    if (this.doorHighlightRing) {
      const ringMat = this.doorHighlightRing.material as THREE.MeshBasicMaterial;
      ringMat.opacity = 0.42 + Math.sin(elapsed * 2.8) * 0.18;
    }

    if (this.poolWaterMesh) {
      const pMat = this.poolWaterMesh.material as THREE.MeshStandardMaterial;
      pMat.emissiveIntensity = 0.18 + Math.sin(elapsed * 2.2) * 0.08;
    }

    if (this.remoteProgressSprite.visible) {
      this.remoteProgressSprite.position.y =
        this.deskProgressPos.y + Math.sin(elapsed * 2.6) * 0.035;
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

    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vel.y -= 7.8 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 5;
      p.mesh.rotation.y += dt * 4;
      (p.mesh.material as THREE.MeshBasicMaterial).opacity =
        1 - p.life / p.maxLife;
    }
  }

  private updateCamera(dt: number, elapsed: number) {
    const tierDistScale =
      this.homeTier === 1 ? 1.0 : this.homeTier === 2 ? 1.18 : 1.36;

    if (this.cameraMode === 'title') {
      const breath = Math.sin(elapsed * 0.45) * 0.02;
      const isoAngle = Math.PI * 0.25 + breath;
      const radius = 14.5 * tierDistScale;
      _camGoal.set(
        Math.sin(isoAngle) * radius,
        10.5 * tierDistScale,
        Math.cos(isoAngle) * radius
      );
      _lookGoal.set(0, 0.95, 0);
    } else {
      const orbitRadius = 13.8 * tierDistScale * this.cameraZoomFactor;
      const horizDist = Math.cos(this.cameraPitchAngle) * orbitRadius;
      const height =
        this.playerPos.y * 0.55 +
        0.9 +
        Math.sin(this.cameraPitchAngle) * orbitRadius;
      const ox = Math.sin(this.cameraYawOffset) * horizDist;
      const oz = Math.cos(this.cameraYawOffset) * horizDist;

      _camGoal.set(
        this.playerPos.x * 0.55 + ox,
        height,
        this.playerPos.z * 0.55 + oz
      );
      _lookGoal.set(
        this.playerPos.x * 0.55,
        0.85 + this.playerPos.y * 0.55,
        this.playerPos.z * 0.55
      );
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

    this.remoteProgressTexture?.dispose();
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
