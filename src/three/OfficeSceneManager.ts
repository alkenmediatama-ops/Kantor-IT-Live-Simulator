import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AMBIENT_ROSTER,
  COFFEE_INTERACT_POS,
  COWORKER_LIST,
  COWORKERS,
  ENTRANCE_POSITION,
  EXEC_PM_DESK_POS,
  EXEC_PM_INTERACT_POS,
  EXEC_PM_SEAT_POS,
  EXEC_PM_SEAT_YAW,
  LOUNGE_T2_COFFEE_INTERACT_POS,
  MEETING_ROOM_INTERACT_POS,
  MEETING_ROOM_TABLE_POS,
  NPC_MOTIVATE_ENERGY_COST,
  NPC_MOTIVATE_PROGRESS_POINTS,
  OFFICE_DOOR_INTERACT_POS,
  OFFICE_TIER_BOUNDS,
  PANTRY_INTERACT_POS,
  PM_DESK_POSITION,
  PM_INTERACT_POS,
  PM_SEAT_POSITION,
  PM_SEAT_YAW,
  SERVER_ROOM_T3_INTERACT_POS,
  WHITEBOARD_INTERACT_POS,
  WORKSTATION_SLOTS,
} from '../data/officeData';
import {
  CoworkerId,
  HiredStaffMember,
  InteractionTarget,
  OfficeTier,
  UpgradeId,
} from '../types/game';
import { audioSynth } from '../utils/audioSynth';
import {
  CharacterRig,
  createCharacterModel,
  createOfficeEnvironment,
  PmHubHandles,
} from './models';
import { NavBounds, NavColliderBox, OfficeNavMesh } from './navmesh';

export interface SceneHoverInfo {
  id: string;
  label: string;
  x: number;
  y: number;
}

export interface SceneCallbacks {
  onInteract: (target: InteractionTarget) => void;
  onNearestTargetChange: (target: InteractionTarget | null) => void;
  onHoverChange?: (hover: SceneHoverInfo | null) => void;
  onPlayerMoveStep?: () => void;
}

interface ParticleItem {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  active: boolean;
}

interface FlyingPacket {
  mesh: THREE.Group;
  start: THREE.Vector3;
  end: THREE.Vector3;
  progress: number;
  onArrive: () => void;
}

interface CoworkerMeta {
  seatPos: THREE.Vector3;
  seatYaw: number;
  interactPos: THREE.Vector3;
  deskPos: THREE.Vector3;
}

interface NpcRelayWalk {
  id: string;
  toTarget: string | 'pm_desk';
  phase: 'step_out' | 'to_target' | 'pause' | 'return_home' | 'sit_down';
  pos: THREE.Vector3;
  yaw: number;
  carryingFolder: boolean;
  segStart: THREE.Vector3;
  segEnd: THREE.Vector3 | null;
  segProgress: number;
  segLength: number;
  pauseTimer: number;
  toTargetQueue: THREE.Vector3[];
  returnQueue: THREE.Vector3[];
  targetDeskPos: THREE.Vector3;
  onDelivered?: () => void;
}

interface WorkerStrollWalk {
  id: string;
  kind: 'hire_enter' | 'facility_stroll';
  phase: 'step_out' | 'to_target' | 'pause' | 'return_home' | 'sit_down';
  pos: THREE.Vector3;
  yaw: number;
  segStart: THREE.Vector3;
  segEnd: THREE.Vector3 | null;
  segProgress: number;
  segLength: number;
  pauseTimer: number;
  toTargetQueue: THREE.Vector3[];
  returnQueue: THREE.Vector3[];
  onDone?: () => void;
}

interface FloatingStatPopupItem {
  sprite: THREE.Sprite;
  life: number;
  maxLife: number;
  active: boolean;
}

interface PmoVisitState {
  phase: 'to_table' | 'sitting' | 'briefing' | 'standing' | 'leaving';
  briefingTimer: number;
  sitProgress: number;
  clientPos: THREE.Vector3;
  clientYaw: number;
  clientApproachPos: THREE.Vector3;
  clientSeatPos: THREE.Vector3;
  clientSeatYaw: number;
  clientSegStart: THREE.Vector3;
  clientSegEnd: THREE.Vector3 | null;
  clientSegProgress: number;
  clientSegLength: number;
  clientQueue: THREE.Vector3[];
  pmoPos: THREE.Vector3;
  pmoYaw: number;
  pmoApproachPos: THREE.Vector3;
  pmoSeatPos: THREE.Vector3;
  pmoSeatYaw: number;
  pmoSegStart: THREE.Vector3;
  pmoSegEnd: THREE.Vector3 | null;
  pmoSegProgress: number;
  pmoSegLength: number;
  pmoQueue: THREE.Vector3[];
  onCompleted: () => void;
  callbackFired: boolean;
}

// Pre-allocated scratch vectors to keep render loop GC-free
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _npcMoveDir = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _groundHit = new THREE.Vector3();
const _tempColor = new THREE.Color();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _otKeyStart = new THREE.Color(0xfb923c);
const _otKeyEnd = new THREE.Color(0x6366f1);
const _otBgStart = new THREE.Color(0x3a2835);
const _otBgEnd = new THREE.Color(0x0b1020);
const _dayKeyMorning = new THREE.Color('#FFF3E0');
const _dayKeyNoon = new THREE.Color('#FFF7EB');
const _dayKeyEvening = new THREE.Color('#FFE4C4');
const _dayBgColor = new THREE.Color('#FAF7F2');

export class OfficeSceneManager {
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

  private playerRig!: CharacterRig;
  private playerPos = new THREE.Vector3(...PM_SEAT_POSITION);
  private playerYaw = PM_SEAT_YAW;
  private isPlayerSeated = true;
  private seatedDeskMode: 'hub' | 'exec' = 'hub';
  private waypointQueue: THREE.Vector3[] = [];
  private waypointSegStart = new THREE.Vector3();
  private waypointSegEnd: THREE.Vector3 | null = null;
  private waypointSegProgress = 0;
  private waypointSegLength = 1;
  private waypointOnComplete: (() => void) | null = null;
  private waypointOnInterrupt: (() => void) | null = null;
  private waypointPauseTimer = 0;

  private keysHeld: Record<string, boolean> = {};
  private stepSoundAccum = 0;
  private walkCycleTime = 0;

  private envPropsGroup!: THREE.Group;
  private navMesh!: OfficeNavMesh;
  private coworkerRigs = new Map<string, CharacterRig>();
  private coworkerMeta = new Map<string, CoworkerMeta>();
  private hiredStaffIds = new Set<string>();
  private hiredHitboxes = new Map<string, THREE.Object3D>();
  private activeNpcRelay: NpcRelayWalk | null = null;
  private workerWalks = new Map<string, WorkerStrollWalk>();
  private strollSpawnTimer = 9;
  private activeWorkingNpcIds: string[] = [];
  private activeWorkingSet = new Set<string>();

  private currentTier: OfficeTier = 1;
  private applyOfficeTierFn!: (tier: OfficeTier) => {
    colliders: NavColliderBox[];
    bounds: NavBounds;
  };
  private shadowTexRef!: THREE.Texture;
  private anisotropyRef = 4;

  private isPlayerCarryingFolder = false;
  private pmPendingDeliverCallback: (() => void) | null = null;

  private progressSprites: THREE.Sprite[] = [];
  private progressCanvas!: HTMLCanvasElement;
  private progressCtx!: CanvasRenderingContext2D;
  private progressTexture!: THREE.CanvasTexture;
  private lastProgressNpcsKey = '';
  private lastProgressLabel = '';
  private lastProgressPercent = -1;
  private lastProgressAccent = '';

  private popupPool: FloatingStatPopupItem[] = [];
  private popupTexCache = new Map<string, THREE.CanvasTexture>();

  private ambientOfficeActive = false;
  private isWeekendSolo = false;
  private weekendOnCallKey = '';
  private weekendOnCallSet = new Set<string>();
  private ambientNpcs: {
    id: string;
    rig: CharacterRig;
    zoneId: string;
    posture: 'seated' | 'standing';
    baseYaw: number;
  }[] = [];
  private serverAmbientSprite!: THREE.Sprite;
  private serverAmbientCanvas!: HTMLCanvasElement;
  private serverAmbientCtx!: CanvasRenderingContext2D;
  private serverAmbientTexture!: THREE.CanvasTexture;
  private lastServerAmbientText = '';
  private itAmbientSprite!: THREE.Sprite;
  private itAmbientCanvas!: HTMLCanvasElement;
  private itAmbientCtx!: CanvasRenderingContext2D;
  private itAmbientTexture!: THREE.CanvasTexture;
  private lastItAmbientText = '';
  private serverLedMaterials: THREE.MeshStandardMaterial[] = [];
  private clientRig!: CharacterRig;
  private pmoBriefingSprite!: THREE.Sprite;
  private pmoBriefingTexture!: THREE.CanvasTexture;
  private pmoVisitState: PmoVisitState | null = null;
  private pmDeskHandles!: PmHubHandles;
  private whiteboardGroup!: THREE.Group;
  private officeDoorGroup!: THREE.Group;
  private setWhiteboardHoveredFn!: (hovered: boolean) => void;
  private setOfficeDoorHoveredFn!: (hovered: boolean) => void;
  private lastHoverId: string | null = null;
  private beaconRing!: THREE.Mesh;
  private beaconBaseY = 2.15;
  private lastBeaconTargetType: 'pm_desk' | 'coworker' | 'none' = 'none';
  private lastBeaconCoworkerId?: string;
  private pmDeskGlowRing!: THREE.Mesh;
  private clickRing!: THREE.Mesh;
  private clickRingLife = 0;

  private obstacles: NavColliderBox[] = [];
  private interactables: {
    mesh: THREE.Object3D;
    characterMesh?: THREE.Object3D;
    type: InteractionTarget['type'];
    id: string;
    label: string;
    interactPos: THREE.Vector3;
    minTier?: OfficeTier;
    maxTier?: OfficeTier;
  }[] = [];

  private raycaster = new THREE.Raycaster();
  private particles: ParticleItem[] = [];
  private activePackets: FlyingPacket[] = [];

  private cameraMode: 'title' | 'playing' = 'title';
  private inputEnabled = true;
  private cameraYawOffset = Math.PI * 0.25;
  private cameraPitchAngle = 0.624;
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

  private currentNearest: InteractionTarget | null = null;
  private currentLookAt = new THREE.Vector3(-0.3, 0.8, -0.3);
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
    return 28;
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
    this.renderer.toneMappingExposure = 0.95;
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
      this.cameraZoomFactor = 1.22;
    }

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#FAF7F2');
    this.scene.fog = new THREE.FogExp2('#FAF7F2', 0.002);

    this.camera = new THREE.PerspectiveCamera(
      this.computeAdaptiveFov(aspect),
      aspect,
      0.1,
      120
    );
    this.camera.position.set(22.5, 16.5, 22.5);

    // Balanced studio environment reflection (keeps warm oak & cream colors rich)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.25;
    pmrem.dispose();

    // Soft Pixar/Chibi Studio Global Illumination & Soft Shadows
    this.hemiLight = new THREE.HemisphereLight('#FFFDF9', '#C68B59', 0.55);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#FFF3E0', 0.95);
    this.keyLight.position.set(-14, 24, 16);
    this.keyLight.castShadow = true;
    const shadowSize = this.isSoftwareGl ? 768 : 1024;
    this.keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.keyLight.shadow.radius = 1.5;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 50;
    this.keyLight.shadow.camera.left = -13;
    this.keyLight.shadow.camera.right = 13;
    this.keyLight.shadow.camera.top = 13;
    this.keyLight.shadow.camera.bottom = -13;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    const fillLight = new THREE.DirectionalLight('#FFFBF5', 0.22);
    fillLight.position.set(12, 14, 10);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#E0F2FE', 0.16);
    rimLight.position.set(-10, 9, -10);
    this.scene.add(rimLight);

    const anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.anisotropyRef = anisotropy;
    const {
      shadowTex,
      envPropsGroup,
      pantryGroup,
      meetingRoomGroup,
      loungeT2TableGroup,
      serverRoomT3Group,
      execPmDeskGroup,
      loungeTableGroup,
      glassPartitionGroup,
      whiteboardGroup,
      officeDoorGroup,
      setWhiteboardHovered,
      setOfficeDoorHovered,
      pmHubHandles,
      serverLedMaterials,
      applyOfficeTier,
    } = createOfficeEnvironment(this.scene, anisotropy, this.isSoftwareGl);

    this.shadowTexRef = shadowTex;
    this.envPropsGroup = envPropsGroup;
    this.whiteboardGroup = whiteboardGroup;
    this.officeDoorGroup = officeDoorGroup;
    this.setWhiteboardHoveredFn = setWhiteboardHovered;
    this.setOfficeDoorHoveredFn = setOfficeDoorHovered;
    this.pmDeskHandles = pmHubHandles;
    this.serverLedMaterials = serverLedMaterials;
    this.applyOfficeTierFn = applyOfficeTier;

    const initialLayout = this.applyOfficeTierFn(1);
    this.obstacles = initialLayout.colliders;

    // Bind Zone E Lounge Coffee Table as Coffee Break interactable (Tier 1 only; replaced by Area Santai + Pantry in Tier 2+)
    this.interactables.push({
      mesh: loungeTableGroup,
      type: 'coffee_bar',
      id: 'coffee_bar',
      label: 'Meja Kopi Lounge (Zone E)',
      interactPos: new THREE.Vector3(...COFFEE_INTERACT_POS),
      maxTier: 1,
    });

    // Bind Tier 2+ Breakout Lounge Coffee Table
    this.interactables.push({
      mesh: loungeT2TableGroup,
      type: 'coffee_bar',
      id: 'coffee_bar_t2',
      label: 'Meja Kopi Area Santai',
      interactPos: new THREE.Vector3(...LOUNGE_T2_COFFEE_INTERACT_POS),
      minTier: 2,
    });

    // Bind Tier 2+ Left-Wall Pantry Station as Coffee/Drink Refresh interactable
    this.interactables.push({
      mesh: pantryGroup,
      type: 'coffee_bar',
      id: 'pantry_bar',
      label: 'Pantry & Kulkas Minuman',
      interactPos: new THREE.Vector3(...PANTRY_INTERACT_POS),
      minTier: 2,
    });

    // Bind Tier 2+ Dedicated Glass Meeting Room as Team Briefing interactable
    this.interactables.push({
      mesh: meetingRoomGroup,
      type: 'meeting_room',
      id: 'meeting_room',
      label: 'Ruang Meeting Kaca',
      interactPos: new THREE.Vector3(...MEETING_ROOM_INTERACT_POS),
      minTier: 2,
    });

    // Bind Tier 3 Glass Server Room as Quality Bonus inspection interactable
    this.interactables.push({
      mesh: serverRoomT3Group,
      type: 'server_room',
      id: 'server_room',
      label: 'Ruang Server Kaca (+15% Kualitas)',
      interactPos: new THREE.Vector3(...SERVER_ROOM_T3_INTERACT_POS),
      minTier: 3,
    });

    // Bind Tier 3 Private Executive PM Desk
    this.interactables.push({
      mesh: execPmDeskGroup,
      type: 'pm_desk',
      id: 'exec_pm_desk',
      label: 'Meja Eksekutif PM',
      interactPos: new THREE.Vector3(...EXEC_PM_INTERACT_POS),
      minTier: 3,
    });

    // Bind Zone B Collaboration Round Table as PM Hub interactable (Tier 1–2 only)
    this.interactables.push({
      mesh: this.pmDeskHandles.tableGroup,
      type: 'pm_desk',
      id: 'pm_desk',
      label: 'Meja Kolaborasi PM (Zone B)',
      interactPos: new THREE.Vector3(...PM_INTERACT_POS),
      maxTier: 2,
    });

    // Bind Glass Flowchart Partition as Reputation Detail interactable
    this.interactables.push({
      mesh: glassPartitionGroup,
      type: 'glass_board',
      id: 'glass_board',
      label: 'Papan Kaca Flowchart',
      interactPos: new THREE.Vector3(-6.0, 0, -2.85),
    });

    // Bind Back-Left Wall Whiteboard as "Ambil Proyek Baru" 3D world trigger
    this.interactables.push({
      mesh: this.whiteboardGroup,
      type: 'wall_whiteboard',
      id: 'wall_whiteboard',
      label: 'Papan Tulis Proyek',
      interactPos: new THREE.Vector3(...WHITEBOARD_INTERACT_POS),
    });

    // Bind 3D Office Entrance/Exit Door on Back-Left Wall
    this.interactables.push({
      mesh: this.officeDoorGroup,
      type: 'office_door',
      id: 'office_door',
      label: 'Pintu Keluar Kantor',
      interactPos: new THREE.Vector3(...OFFICE_DOOR_INTERACT_POS),
    });

    // Spawn 4 Primary Coworkers seated at their Zone A desks (desks & chairs built in models.ts)
    const seatCoords: Record<CoworkerId, [number, number]> = {
      bimo: [-7.65, 3.2],
      naya: [-7.65, 0.7],
      arga: [-2.34, 0.7],
      alya: [-2.34, 3.1],
    };

    COWORKER_LIST.forEach((cw) => {
      const [chairX, chairZ] = seatCoords[cw.id];

      const rig = createCharacterModel({
        shirtColor: cw.shirtColor,
        pantsColor: cw.pantsColor,
        vestColor: cw.vestColor,
        clothingStyle: cw.clothingStyle,
        accentColor: cw.accentColor,
        hairColor: cw.hairColor,
        skinColor: cw.skinColor,
        hairStyle: cw.hairStyle,
        hasRoundGlasses: cw.hasRoundGlasses,
        headsetPlacement: cw.headsetPlacement,
        headsetColor: cw.headsetColor,
        hasBlueCableCoil: cw.hasBlueCableCoil,
        hasCrossbodyBag: cw.hasCrossbodyBag,
        leftHandProp: cw.leftHandProp,
        anisotropy,
        shadowTex,
      });
      rig.group.position.set(chairX, 0, chairZ);
      rig.group.rotation.y = -Math.PI / 2;
      rig.leftLeg.rotation.x = -1.45;
      rig.rightLeg.rotation.x = -1.45;
      rig.leftShin.rotation.x = 1.45;
      rig.rightShin.rotation.x = 1.45;
      rig.bodyGroup.position.y = 0.38;
      rig.leftArm.rotation.x = -0.52;
      rig.rightArm.rotation.x = -0.52;
      rig.leftForearm.rotation.x = -0.78;
      rig.rightForearm.rotation.x = -0.78;
      if (rig.leftHandProp) rig.leftHandProp.visible = false;
      this.scene.add(rig.group);
      this.coworkerRigs.set(cw.id, rig);
      this.coworkerMeta.set(cw.id, {
        seatPos: new THREE.Vector3(chairX, 0, chairZ),
        seatYaw: -Math.PI / 2,
        interactPos: new THREE.Vector3(...cw.interactionPosition),
        deskPos: new THREE.Vector3(...cw.deskPosition),
      });

      const hitbox = new THREE.Mesh(
        new THREE.BoxGeometry(1.85, 1.8, 2.35),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitbox.position.set(cw.deskPosition[0] + 0.18, 0.9, cw.deskPosition[2]);
      this.scene.add(hitbox);

      this.interactables.push({
        mesh: hitbox,
        characterMesh: rig.group,
        type: 'coworker',
        id: cw.id,
        label: `${cw.name} (${cw.role} · ${cw.trait.name})`,
        interactPos: new THREE.Vector3(...cw.interactionPosition),
      });
    });

    // Spawn Remaining 6 Roster Characters (Clara BA, Dimas IT, Clara IT, Sinta IT, Dika Net, Rani Net)
    AMBIENT_ROSTER.forEach((npc) => {
      const rig = createCharacterModel({
        shirtColor: npc.shirtColor,
        pantsColor: npc.pantsColor,
        vestColor: npc.vestColor,
        clothingStyle: npc.clothingStyle,
        accentColor: npc.accentColor,
        hairColor: npc.hairColor,
        skinColor: npc.skinColor,
        hairStyle: npc.hairStyle,
        hasRoundGlasses: npc.hasRoundGlasses,
        headsetPlacement: npc.headsetPlacement,
        headsetColor: npc.headsetColor,
        hasBlueCableCoil: npc.hasBlueCableCoil,
        hasCrossbodyBag: npc.hasCrossbodyBag,
        leftHandProp: npc.leftHandProp,
        anisotropy,
        shadowTex,
      });
      rig.group.position.set(...npc.spawnPosition);
      rig.group.rotation.y = npc.facingYaw;

      if (npc.posture === 'seated') {
        rig.leftLeg.rotation.x = -1.45;
        rig.rightLeg.rotation.x = -1.45;
        rig.leftShin.rotation.x = 1.45;
        rig.rightShin.rotation.x = 1.45;
        rig.bodyGroup.position.y = 0.38;
        rig.leftArm.rotation.x = -0.52;
        rig.rightArm.rotation.x = -0.52;
        rig.leftForearm.rotation.x = -0.78;
        rig.rightForearm.rotation.x = -0.78;
      } else {
        rig.bodyGroup.position.y = 0.46;
        if (npc.leftHandProp) {
          rig.leftArm.rotation.x = -0.35;
          rig.leftForearm.rotation.x = -0.85;
        } else {
          rig.leftForearm.rotation.x = -0.25;
        }
        if (rig.rightHandProp) {
          rig.rightArm.rotation.x = -0.22;
          rig.rightForearm.rotation.x = -0.65;
        } else {
          rig.rightForearm.rotation.x = -0.3;
        }
      }

      this.scene.add(rig.group);
      this.ambientNpcs.push({
        id: npc.id,
        rig,
        zoneId: npc.zoneId,
        posture: npc.posture,
        baseYaw: npc.facingYaw,
      });

      const npcHitbox = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 1.65, 0.85),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      npcHitbox.position.set(
        npc.spawnPosition[0],
        0.82,
        npc.spawnPosition[2]
      );
      this.scene.add(npcHitbox);

      this.interactables.push({
        mesh: npcHitbox,
        type: 'npc',
        id: npc.id,
        label: `${npc.name} (${npc.role})`,
        interactPos: new THREE.Vector3(...npc.interactionPosition),
      });
    });

    // External Client NPC rig (hidden until PMO-Client briefing visit triggers)
    this.clientRig = createCharacterModel({
      shirtColor: 0xf8fafc,
      pantsColor: 0x0f172a,
      vestColor: 0x1e293b,
      clothingStyle: 'blazer',
      accentColor: 0xf59e0b,
      hairColor: 0x27272a,
      skinColor: 0xe6b494,
      hairStyle: 'short_quiff',
      hasRoundGlasses: true,
      leftHandProp: 'tablet',
      anisotropy,
      shadowTex,
    });
    this.clientRig.group.position.set(...ENTRANCE_POSITION);
    this.clientRig.group.visible = false;
    this.scene.add(this.clientRig.group);

    // Generate Walkable Floor NavMesh avoiding all furniture & partition colliders
    this.navMesh = new OfficeNavMesh(this.obstacles, 0.42);

    // Player Character (Project Manager - Kevin Wijaya)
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
      anisotropy,
      shadowTex,
    });
    this.scene.add(this.playerRig.group);
    this.sitAtPmDesk();

    // Objective Beacon Ring (hidden in title mode)
    this.beaconRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.045, 10, 32),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.4,
        roughness: 0.2,
      })
    );
    this.beaconRing.rotation.x = Math.PI / 2;
    this.beaconRing.position.set(PM_DESK_POSITION[0], 2.15, PM_DESK_POSITION[2]);
    this.beaconRing.visible = false;
    this.scene.add(this.beaconRing);

    // PM Hub Floor Highlight Ring (glows when daily PM tasks are pending)
    this.pmDeskGlowRing = new THREE.Mesh(
      new THREE.RingGeometry(1.38, 1.54, 36),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
      })
    );
    this.pmDeskGlowRing.rotation.x = -Math.PI / 2;
    this.pmDeskGlowRing.position.set(
      PM_DESK_POSITION[0],
      0.028,
      PM_DESK_POSITION[2]
    );
    this.pmDeskGlowRing.visible = false;
    this.scene.add(this.pmDeskGlowRing);

    // Click-to-walk destination indicator ring on floor
    this.clickRing = new THREE.Mesh(
      new THREE.RingGeometry(0.22, 0.32, 24),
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

    // Pre-allocate Particle Pool (24 particles)
    const partGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
    for (let i = 0; i < 24; i++) {
      const partMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xf59e0b : 0x10b981,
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
        maxLife: 0.8,
        active: false,
      });
    }

    // Floating 3D NPC Progress Bar Sprites (pool of 12 sharing texture for parallel roles + hired staff)
    this.progressCanvas = document.createElement('canvas');
    this.progressCanvas.width = 480;
    this.progressCanvas.height = 104;
    this.progressCtx = this.progressCanvas.getContext('2d')!;
    this.progressTexture = new THREE.CanvasTexture(this.progressCanvas);
    this.progressTexture.colorSpace = THREE.SRGBColorSpace;
    for (let i = 0; i < 12; i++) {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.progressTexture,
          transparent: true,
          depthTest: false,
        })
      );
      sprite.scale.set(2.8, 0.61, 1);
      sprite.renderOrder = 22;
      sprite.visible = false;
      this.scene.add(sprite);
      this.progressSprites.push(sprite);
    }

    // Subtle Ambient Status Badges for Zone D (Server Techs) & Zone C (IT Support)
    this.serverAmbientCanvas = document.createElement('canvas');
    this.serverAmbientCanvas.width = 320;
    this.serverAmbientCanvas.height = 64;
    this.serverAmbientCtx = this.serverAmbientCanvas.getContext('2d')!;
    this.serverAmbientTexture = new THREE.CanvasTexture(
      this.serverAmbientCanvas
    );
    this.serverAmbientTexture.colorSpace = THREE.SRGBColorSpace;
    this.serverAmbientSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.serverAmbientTexture,
        transparent: true,
        depthTest: false,
        opacity: 0.9,
      })
    );
    this.serverAmbientSprite.scale.set(2.05, 0.41, 1);
    this.serverAmbientSprite.position.set(5.65, 2.38, -4.35);
    this.serverAmbientSprite.renderOrder = 18;
    this.serverAmbientSprite.visible = false;
    this.scene.add(this.serverAmbientSprite);

    this.itAmbientCanvas = document.createElement('canvas');
    this.itAmbientCanvas.width = 320;
    this.itAmbientCanvas.height = 64;
    this.itAmbientCtx = this.itAmbientCanvas.getContext('2d')!;
    this.itAmbientTexture = new THREE.CanvasTexture(this.itAmbientCanvas);
    this.itAmbientTexture.colorSpace = THREE.SRGBColorSpace;
    this.itAmbientSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.itAmbientTexture,
        transparent: true,
        depthTest: false,
        opacity: 0.9,
      })
    );
    this.itAmbientSprite.scale.set(2.15, 0.43, 1);
    this.itAmbientSprite.position.set(5.55, 2.35, 1.5);
    this.itAmbientSprite.renderOrder = 18;
    this.itAmbientSprite.visible = false;
    this.scene.add(this.itAmbientSprite);

    // Floating PMO & Client Briefing Status Sprite above Zone B Round Table
    const pmoCanvas = document.createElement('canvas');
    pmoCanvas.width = 520;
    pmoCanvas.height = 92;
    const pmoCtx = pmoCanvas.getContext('2d')!;
    pmoCtx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    pmoCtx.beginPath();
    pmoCtx.roundRect(10, 10, pmoCanvas.width - 20, pmoCanvas.height - 20, 20);
    pmoCtx.fill();
    pmoCtx.lineWidth = 3.5;
    pmoCtx.strokeStyle = '#a855f7';
    pmoCtx.stroke();
    pmoCtx.fillStyle = '#c084fc';
    pmoCtx.beginPath();
    pmoCtx.arc(40, pmoCanvas.height / 2, 9, 0, Math.PI * 2);
    pmoCtx.fill();
    pmoCtx.font = '800 24px system-ui, -apple-system, sans-serif';
    pmoCtx.fillStyle = '#f8fafc';
    pmoCtx.textBaseline = 'middle';
    pmoCtx.textAlign = 'left';
    pmoCtx.fillText('PMO & Client: Briefing Proyek...', 62, pmoCanvas.height / 2 + 1);
    this.pmoBriefingTexture = new THREE.CanvasTexture(pmoCanvas);
    this.pmoBriefingTexture.colorSpace = THREE.SRGBColorSpace;
    this.pmoBriefingSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.pmoBriefingTexture,
        transparent: true,
        depthTest: false,
      })
    );
    this.pmoBriefingSprite.scale.set(3.25, 0.58, 1);
    this.pmoBriefingSprite.position.set(PM_DESK_POSITION[0], 2.4, PM_DESK_POSITION[2]);
    this.pmoBriefingSprite.renderOrder = 24;
    this.pmoBriefingSprite.visible = false;
    this.scene.add(this.pmoBriefingSprite);

    // Pre-allocated Floating Stat Popup Sprites (pool of 12)
    for (let i = 0; i < 12; i++) {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          transparent: true,
          depthTest: false,
          opacity: 1,
        })
      );
      sprite.scale.set(1.65, 0.44, 1);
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
      this.clearWaypoints(true);
      this.flushPendingPmDelivery();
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
      if (
        e.pointerType === 'touch' ||
        e.button === 0 ||
        e.button === 2 ||
        e.button === 1 ||
        e.shiftKey
      ) {
        this.isDraggingCamera = true;
        this.dragStartX = e.clientX;
        this.dragStartY = e.clientY;
      }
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
        0.18,
        1.38
      );
      this.clearHoverState();
    }
  };

  private clearHoverState() {
    this.setWhiteboardHoveredFn?.(false);
    this.setOfficeDoorHoveredFn?.(false);
    if (this.renderer?.domElement) {
      this.renderer.domElement.style.cursor = 'default';
    }
    if (this.lastHoverId !== null) {
      this.lastHoverId = null;
      this.callbacks.onHoverChange?.(null);
    }
  }

  private handleDomPointerLeave = () => {
    this.clearHoverState();
  };

  private handleDomHoverMove = (e: PointerEvent) => {
    if (
      this.disposed ||
      this.cameraMode !== 'playing' ||
      !this.inputEnabled ||
      this.isDraggingCamera ||
      this.pinchActive ||
      this.activePointers.size > 0 ||
      e.pointerType === 'touch'
    ) {
      return;
    }

    const rect = this.renderer.domElement.getBoundingClientRect();
    _rayMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _rayMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_rayMouse, this.camera);

    const hoverHits = this.raycaster.intersectObjects(
      [this.whiteboardGroup, this.officeDoorGroup],
      true
    );

    if (hoverHits.length > 0) {
      let cur: THREE.Object3D | null = hoverHits[0].object;
      let hitWb = false;
      let hitDoor = false;
      while (cur) {
        if (cur === this.whiteboardGroup) {
          hitWb = true;
          break;
        }
        if (cur === this.officeDoorGroup) {
          hitDoor = true;
          break;
        }
        cur = cur.parent;
      }

      if (hitWb || hitDoor) {
        this.setWhiteboardHoveredFn(hitWb);
        this.setOfficeDoorHoveredFn(hitDoor);
        this.renderer.domElement.style.cursor = 'pointer';
        const id = hitWb ? 'wall_whiteboard' : 'office_door';
        const label = hitWb
          ? 'Klik Papan Tulis: Ambil Proyek Baru'
          : 'Pintu Keluar Kantor';
        this.lastHoverId = id;
        this.callbacks.onHoverChange?.({
          id,
          label,
          x: e.clientX,
          y: e.clientY,
        });
        return;
      }
    }

    this.setWhiteboardHoveredFn(false);
    this.setOfficeDoorHoveredFn(false);
    if (this.lastHoverId !== null) {
      this.lastHoverId = null;
      this.callbacks.onHoverChange?.(null);
    }

    // Subtle pointer cursor for other interactable props/NPCs
    const activeInteractables = this.interactables.filter(
      (item) =>
        (!item.minTier || this.currentTier >= item.minTier) &&
        (!item.maxTier || this.currentTier <= item.maxTier) &&
        (!this.isWeekendSolo ||
          (item.type !== 'npc' &&
            (item.type !== 'coworker' || this.weekendOnCallSet.has(item.id))))
    );
    const anyHits = this.raycaster.intersectObjects(
      activeInteractables.map((i) => i.mesh),
      true
    );
    this.renderer.domElement.style.cursor =
      anyHits.length > 0 ? 'pointer' : 'default';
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
      (e.pointerType === 'touch' || e.button === 0) &&
      e.target === this.renderer.domElement;

    this.isDraggingCamera = false;
    if (this.activePointers.size === 0) {
      this.pinchActive = false;
      this.pinchLastDist = 0;
    }

    if (canTap) {
      this.handleSceneClick(e);
    }
  };

  private handlePointerCancel = (e: PointerEvent) => {
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size === 0) {
      this.isDraggingCamera = false;
      this.pinchActive = false;
      this.pinchLastDist = 0;
    }
  };

  private handleSceneClick(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _rayMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _rayMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(_rayMouse, this.camera);

    // Check interactable desks/NPCs/coffee table first (filter by active tier and weekend solo mode)
    const activeInteractables = this.interactables.filter(
      (item) =>
        (!item.minTier || this.currentTier >= item.minTier) &&
        (!item.maxTier || this.currentTier <= item.maxTier) &&
        (!this.isWeekendSolo ||
          (item.type !== 'npc' &&
            (item.type !== 'coworker' || this.weekendOnCallSet.has(item.id))))
    );

    // 1. Prioritize direct raycast against exact NPC character meshes so multi-worker roles target ONLY the clicked NPC
    const charMeshes = activeInteractables
      .map((item) => item.characterMesh)
      .filter((m): m is THREE.Object3D => Boolean(m));
    const charHits =
      charMeshes.length > 0
        ? this.raycaster.intersectObjects(charMeshes, true)
        : [];
    if (charHits.length > 0) {
      const hitCharObj = charHits[0].object;
      const foundChar = activeInteractables.find((item) => {
        if (!item.characterMesh) return false;
        let cur: THREE.Object3D | null = hitCharObj;
        while (cur) {
          if (cur === item.characterMesh) return true;
          cur = cur.parent;
        }
        return false;
      });
      if (foundChar) {
        this.walkToAndInteract(foundChar.type, foundChar.id);
        return;
      }
    }

    // 2. Fallback to desk hitboxes / glass board / coffee bar
    const clickableMeshes = activeInteractables.map((item) => item.mesh);
    const hits = this.raycaster.intersectObjects(clickableMeshes, true);

    if (hits.length > 0) {
      const hitObj = hits[0].object;
      const found = activeInteractables.find((item) => {
        let cur: THREE.Object3D | null = hitObj;
        while (cur) {
          if (cur === item.mesh) return true;
          cur = cur.parent;
        }
        return false;
      });

      if (found) {
        if (found.type === 'glass_board') {
          this.triggerInteract(
            found.type,
            found.id,
            found.label,
            this.playerPos.distanceTo(found.interactPos)
          );
          return;
        }
        this.walkToAndInteract(found.type, found.id);
        return;
      }
    }

    // Otherwise intersect floor plane for NavMesh click-to-walk
    if (this.raycaster.ray.intersectPlane(_groundPlane, _groundHit)) {
      this.flushPendingPmDelivery();
      this.standUpIfSeated();
      const bounds = this.navMesh.getBounds();
      const clampedX = THREE.MathUtils.clamp(
        _groundHit.x,
        bounds.minX,
        bounds.maxX
      );
      const clampedZ = THREE.MathUtils.clamp(
        _groundHit.z,
        bounds.minZ,
        bounds.maxZ
      );
      const [wx, wz] = this.navMesh.nearestWalkable(clampedX, clampedZ);
      const path = this.navMesh.findPath(
        this.playerPos.x,
        this.playerPos.z,
        wx,
        wz
      );
      this.startWaypointSequence(path);
      this.clickRing.position.set(wx, 0.03, wz);
      this.clickRingLife = 0.7;
    }
  }

  private getActivePmDeskCoords(): {
    deskPos: [number, number, number];
    interactPos: [number, number, number];
    deskKind: 'hub' | 'exec';
  } {
    if (this.currentTier >= 3) {
      return {
        deskPos: EXEC_PM_DESK_POS,
        interactPos: EXEC_PM_INTERACT_POS,
        deskKind: 'exec',
      };
    }
    return {
      deskPos: PM_DESK_POSITION,
      interactPos: PM_INTERACT_POS,
      deskKind: 'hub',
    };
  }

  public sitAtPmDesk(deskKind?: 'hub' | 'exec') {
    const resolvedKind = deskKind ?? (this.currentTier >= 3 ? 'exec' : 'hub');
    const useExec = resolvedKind === 'exec' && this.currentTier >= 3;
    this.seatedDeskMode = useExec ? 'exec' : 'hub';
    this.isPlayerSeated = true;
    this.clearWaypoints(false);
    if (useExec) {
      this.playerPos.set(...EXEC_PM_SEAT_POS);
      this.playerYaw = EXEC_PM_SEAT_YAW;
    } else {
      this.playerPos.set(...PM_SEAT_POSITION);
      this.playerYaw = PM_SEAT_YAW;
    }
    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.y = this.playerYaw;
  }

  public walkToPrimaryPmDesk(onArrived?: () => void) {
    const { interactPos, deskKind } = this.getActivePmDeskCoords();
    if (this.isPlayerSeated && this.seatedDeskMode === deskKind) {
      onArrived?.();
      return;
    }
    const targetVec = new THREE.Vector3(...interactPos);
    const dist =
      deskKind === 'exec'
        ? Math.min(
            this.playerPos.distanceTo(targetVec),
            Math.hypot(
              this.playerPos.x -
                THREE.MathUtils.clamp(this.playerPos.x, 14.85, 17.1),
              this.playerPos.z -
                THREE.MathUtils.clamp(this.playerPos.z, 8.5, 11.1)
            )
          )
        : this.playerPos.distanceTo(targetVec);
    if (dist < 1.2) {
      this.sitAtPmDesk(deskKind);
      onArrived?.();
      return;
    }
    this.standUpIfSeated();
    const [wx, wz] = this.navMesh.nearestWalkable(interactPos[0], interactPos[2]);
    const path = this.navMesh.findPath(
      this.playerPos.x,
      this.playerPos.z,
      wx,
      wz
    );
    this.clickRing.position.set(wx, 0.03, wz);
    this.clickRingLife = 0.75;
    this.startWaypointSequence(path, () => {
      this.sitAtPmDesk(deskKind);
      onArrived?.();
    });
  }

  private standUpIfSeated() {
    if (!this.isPlayerSeated) return;
    this.isPlayerSeated = false;
    if (this.seatedDeskMode === 'exec' && this.currentTier >= 3) {
      this.playerPos.set(EXEC_PM_INTERACT_POS[0], 0, EXEC_PM_INTERACT_POS[2]);
    } else {
      this.playerPos.set(PM_INTERACT_POS[0], 0, PM_INTERACT_POS[2]);
    }
    this.seatedDeskMode = 'hub';
    this.playerRig.group.position.copy(this.playerPos);
  }

  public walkToAndInteract(type: InteractionTarget['type'], id: string) {
    const found = this.interactables.find(
      (i) => i.type === type && i.id === id
    );
    if (!found) return;
    const deskKind: 'hub' | 'exec' =
      found.id === 'exec_pm_desk' ? 'exec' : 'hub';

    const dist =
      found.id === 'exec_pm_desk'
        ? Math.min(
            this.playerPos.distanceTo(found.interactPos),
            Math.hypot(
              this.playerPos.x -
                THREE.MathUtils.clamp(this.playerPos.x, 14.85, 17.1),
              this.playerPos.z -
                THREE.MathUtils.clamp(this.playerPos.z, 8.5, 11.1)
            )
          )
        : this.playerPos.distanceTo(found.interactPos);
    if (dist < 1.2) {
      if (found.type === 'pm_desk') {
        this.sitAtPmDesk(deskKind);
      }
      this.triggerInteract(found.type, found.id, found.label, dist);
    } else {
      this.standUpIfSeated();
      const [wx, wz] = this.navMesh.nearestWalkable(
        found.interactPos.x,
        found.interactPos.z
      );
      const path = this.navMesh.findPath(
        this.playerPos.x,
        this.playerPos.z,
        wx,
        wz
      );
      this.startWaypointSequence(path, () => {
        if (found.type === 'pm_desk') {
          this.sitAtPmDesk(deskKind);
        }
        this.triggerInteract(found.type, found.id, found.label, 0);
      });
      this.clickRing.position.set(wx, 0.03, wz);
      this.clickRingLife = 0.8;
    }
  }

  private triggerInteract(
    type: InteractionTarget['type'],
    id: string,
    label: string,
    distance: number
  ) {
    if (type === 'coworker' || type === 'npc') {
      this.playerInteractTimer = 1.05;
    }
    this.callbacks.onInteract({
      type,
      id,
      label,
      actionHint: '',
      distance,
    });
  }

  public setMode(mode: 'title' | 'playing') {
    this.cameraMode = mode;
    if (mode === 'playing') {
      this.keysHeld = {};
    }
  }

  public setVirtualJoystick(x: number, z: number) {
    if (!this.inputEnabled) return;
    this.virtualStickX = THREE.MathUtils.clamp(x, -1, 1);
    this.virtualStickZ = THREE.MathUtils.clamp(z, -1, 1);
    if (Math.hypot(this.virtualStickX, this.virtualStickZ) > 0.15) {
      this.clearWaypoints(true);
      this.flushPendingPmDelivery();
    }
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
      this.clearHoverState();
    }
  }

  public resetCamera() {
    this.cameraYawOffset = Math.PI * 0.25;
    this.cameraPitchAngle = 0.624;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.cameraZoomFactor = width / Math.max(1, height) < 0.85 ? 1.22 : 1.0;
  }

  public resetPlayerPosition() {
    this.isPlayerSeated = false;
    this.seatedDeskMode = 'hub';
    this.playerPos.set(...ENTRANCE_POSITION);
    this.playerYaw = Math.PI * 0.45;
    this.clearWaypoints(false);
    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.y = this.playerYaw;
  }

  public setPmUpgrades(ownedIds: UpgradeId[]) {
    this.pmDeskHandles.applyUpgrades(new Set(ownedIds));
  }

  public setOfficeTier(tier: OfficeTier) {
    if (tier === this.currentTier && this.navMesh) return;
    this.currentTier = tier;
    const { colliders, bounds } = this.applyOfficeTierFn(tier);
    this.obstacles = colliders;
    this.navMesh = new OfficeNavMesh(this.obstacles, 0.42, bounds);

    // Update shadow camera frustum to cover expanded floor dimensions cleanly
    const cx = (bounds.minX + bounds.maxX) * 0.5;
    const cz = (bounds.minZ + bounds.maxZ) * 0.5;
    const halfSpan = tier === 1 ? 13.5 : tier === 2 ? 18.5 : 22.5;
    this.keyLight.position.set(cx - 13.5, tier === 1 ? 24 : tier === 2 ? 27 : 30, cz + 16);
    this.keyLight.target.position.set(cx, 0, cz);
    this.keyLight.target.updateMatrixWorld();
    this.keyLight.shadow.camera.left = -halfSpan;
    this.keyLight.shadow.camera.right = halfSpan;
    this.keyLight.shadow.camera.top = halfSpan;
    this.keyLight.shadow.camera.bottom = -halfSpan;
    this.keyLight.shadow.camera.far = 65;
    this.keyLight.shadow.camera.updateProjectionMatrix();

    // Migrate PM desk glow ring, objective beacon, and seated PM position to active workstation
    const activePm = this.getActivePmDeskCoords();
    this.pmDeskGlowRing.position.set(
      activePm.deskPos[0],
      0.028,
      activePm.deskPos[2]
    );
    if (this.lastBeaconTargetType === 'pm_desk') {
      this.updateObjectiveBeacon('pm_desk');
    } else if (
      this.lastBeaconTargetType === 'coworker' &&
      this.lastBeaconCoworkerId
    ) {
      this.updateObjectiveBeacon('coworker', this.lastBeaconCoworkerId);
    }
    if (this.isPlayerSeated && this.seatedDeskMode !== activePm.deskKind) {
      this.sitAtPmDesk(activePm.deskKind);
    }
  }

  public syncHiredStaff(
    staff: HiredStaffMember[],
    animateNewEntrants = false
  ) {
    const desiredIds = new Set(staff.map((m) => m.id));

    // Remove staff no longer in roster (e.g. on career reset)
    for (const existingId of Array.from(this.hiredStaffIds)) {
      if (!desiredIds.has(existingId)) {
        const rig = this.coworkerRigs.get(existingId);
        if (rig) {
          this.scene.remove(rig.group);
          this.coworkerRigs.delete(existingId);
        }
        const hitbox = this.hiredHitboxes.get(existingId);
        if (hitbox) {
          this.scene.remove(hitbox);
          this.hiredHitboxes.delete(existingId);
        }
        this.coworkerMeta.delete(existingId);
        this.workerWalks.delete(existingId);
        this.hiredStaffIds.delete(existingId);
        this.interactables = this.interactables.filter(
          (item) => item.id !== existingId
        );
      }
    }

    // Spawn newly hired staff at Entrance (if live) or seated at their assigned slot
    for (const member of staff) {
      if (this.hiredStaffIds.has(member.id)) continue;
      const slot = WORKSTATION_SLOTS.find((s) => s.id === member.deskId);
      if (!slot) continue;

      const rig = createCharacterModel({
        shirtColor: member.shirtColor,
        pantsColor: member.pantsColor,
        clothingStyle: member.clothingStyle,
        accentColor: member.accentColor,
        hairColor: member.hairColor,
        skinColor: member.skinColor,
        hairStyle: member.hairStyle,
        hasRoundGlasses: member.hasRoundGlasses,
        headsetPlacement: member.headsetPlacement,
        headsetColor: member.headsetColor,
        leftHandProp: member.leftHandProp,
        anisotropy: this.anisotropyRef,
        shadowTex: this.shadowTexRef,
      });

      const seatPos = new THREE.Vector3(...slot.seatPosition);
      const interactPos = new THREE.Vector3(...slot.interactionPosition);
      const deskPos = new THREE.Vector3(...slot.deskPosition);

      this.coworkerRigs.set(member.id, rig);
      this.coworkerMeta.set(member.id, {
        seatPos,
        seatYaw: slot.seatYaw,
        interactPos,
        deskPos,
      });
      this.hiredStaffIds.add(member.id);

      const hitbox = new THREE.Mesh(
        new THREE.BoxGeometry(1.85, 1.8, 2.35),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitbox.position.set(slot.deskPosition[0], 0.9, slot.deskPosition[2]);
      this.scene.add(hitbox);
      this.hiredHitboxes.set(member.id, hitbox);

      this.interactables.push({
        mesh: hitbox,
        characterMesh: rig.group,
        type: 'coworker',
        id: member.id,
        label: `${member.name} (${member.roleLabel}${member.trait ? ` · ${member.trait.name}` : ''})`,
        interactPos,
      });

      rig.group.visible =
        !this.isWeekendSolo || this.weekendOnCallSet.has(member.id);
      if (animateNewEntrants) {
        const startPos = new THREE.Vector3(...ENTRANCE_POSITION);
        rig.group.position.copy(startPos);
        rig.group.rotation.y = Math.PI * 0.45;
        rig.bodyGroup.position.y = 0.46;
        if (rig.leftHandProp) rig.leftHandProp.visible = false;
        this.scene.add(rig.group);

        const path = this.navMesh
          .findPath(
            ENTRANCE_POSITION[0],
            ENTRANCE_POSITION[2],
            interactPos.x,
            interactPos.z
          )
          .map((p) => new THREE.Vector3(p[0], 0, p[2]));

        const firstPt = path.shift() ?? interactPos.clone();
        this.workerWalks.set(member.id, {
          id: member.id,
          kind: 'hire_enter',
          phase: 'to_target',
          pos: startPos.clone(),
          yaw: Math.PI * 0.45,
          segStart: startPos.clone(),
          segEnd: firstPt,
          segProgress: 0,
          segLength: Math.max(0.01, startPos.distanceTo(firstPt)),
          pauseTimer: 0,
          toTargetQueue: path,
          returnQueue: [],
          onDone: () => {
            this.triggerNpcCheer(member.id);
          },
        });
      } else {
        rig.group.position.copy(seatPos);
        rig.group.rotation.y = slot.seatYaw;
        rig.leftLeg.rotation.x = -1.45;
        rig.rightLeg.rotation.x = -1.45;
        rig.leftShin.rotation.x = 1.45;
        rig.rightShin.rotation.x = 1.45;
        rig.bodyGroup.position.y = 0.38;
        rig.leftArm.rotation.x = -0.52;
        rig.rightArm.rotation.x = -0.52;
        rig.leftForearm.rotation.x = -0.78;
        rig.rightForearm.rotation.x = -0.78;
        if (rig.leftHandProp) rig.leftHandProp.visible = false;
        this.scene.add(rig.group);
      }
    }
  }

  private clearWaypoints(invokeInterrupt = true) {
    const interruptCb = this.waypointOnInterrupt;
    this.waypointQueue = [];
    this.waypointSegEnd = null;
    this.waypointOnComplete = null;
    this.waypointOnInterrupt = null;
    this.waypointPauseTimer = 0;
    if (invokeInterrupt) {
      interruptCb?.();
    }
  }

  private startWaypointSequence(
    points: [number, number, number][],
    onComplete?: () => void,
    onInterrupt?: () => void
  ) {
    this.clearWaypoints(true);
    this.standUpIfSeated();
    this.waypointPauseTimer = 0;
    this.waypointQueue = points.map((p) => new THREE.Vector3(p[0], 0, p[2]));
    this.waypointOnComplete = onComplete ?? null;
    this.waypointOnInterrupt = onInterrupt ?? null;
    this.advanceNextWaypoint();
  }

  private advanceNextWaypoint(): boolean {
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
    const done = this.waypointOnComplete;
    this.waypointOnComplete = null;
    this.waypointOnInterrupt = null;
    done?.();
    return false;
  }

  public startCommuteToPmDesk(
    onArrived?: () => void,
    onInterrupted?: () => void
  ) {
    this.resetPlayerPosition();
    const { interactPos, deskKind } = this.getActivePmDeskCoords();
    const [wx, wz] = this.navMesh.nearestWalkable(interactPos[0], interactPos[2]);
    const path = this.navMesh.findPath(
      ENTRANCE_POSITION[0],
      ENTRANCE_POSITION[2],
      wx,
      wz
    );
    this.startWaypointSequence(
      path,
      () => {
        this.sitAtPmDesk(deskKind);
        onArrived?.();
      },
      onInterrupted
    );
  }

  public walkToOfficeExitDoor(onArrived: () => void) {
    this.flushPendingPmDelivery();
    const dist = this.playerPos.distanceTo(
      new THREE.Vector3(...OFFICE_DOOR_INTERACT_POS)
    );
    if (dist < 1.15) {
      this.playerYaw = -Math.PI * 0.5;
      this.playerRig.group.rotation.y = this.playerYaw;
      onArrived();
      return;
    }
    this.standUpIfSeated();
    const [wx, wz] = this.navMesh.nearestWalkable(
      OFFICE_DOOR_INTERACT_POS[0],
      OFFICE_DOOR_INTERACT_POS[2]
    );
    const path = this.navMesh.findPath(
      this.playerPos.x,
      this.playerPos.z,
      wx,
      wz
    );
    this.clickRing.position.set(wx, 0.03, wz);
    this.clickRingLife = 0.85;
    this.startWaypointSequence(path, () => {
      this.playerYaw = -Math.PI * 0.5;
      this.playerRig.group.rotation.y = this.playerYaw;
      onArrived();
    });
  }

  private flushPendingPmDelivery() {
    this.isPlayerCarryingFolder = false;
    if (this.pmPendingDeliverCallback) {
      const cb = this.pmPendingDeliverCallback;
      this.pmPendingDeliverCallback = null;
      cb();
    }
  }

  public performHandoffWalk(
    coworkerId: CoworkerId,
    onDelivered?: () => void
  ) {
    const cw = COWORKERS[coworkerId];
    const target = cw.interactionPosition;
    this.standUpIfSeated();
    const startX = this.playerPos.x;
    const startZ = this.playerPos.z;
    const toCoworker = this.navMesh.findPath(
      startX,
      startZ,
      target[0],
      target[2]
    );

    this.isPlayerCarryingFolder = true;
    this.pmPendingDeliverCallback = onDelivered ?? null;

    this.startWaypointSequence(toCoworker, () => {
      this.isPlayerCarryingFolder = false;
      this.playerInteractTimer = 0.85;
      this.triggerHandoffEffect(coworkerId);
      const cb = this.pmPendingDeliverCallback;
      this.pmPendingDeliverCallback = null;
      cb?.();
      this.waypointPauseTimer = 0.75;

      const activePm = this.getActivePmDeskCoords();
      const [backX, backZ] = this.navMesh.nearestWalkable(
        activePm.interactPos[0],
        activePm.interactPos[2]
      );
      const backToDesk = this.navMesh.findPath(
        target[0],
        target[2],
        backX,
        backZ
      );

      this.waypointQueue = backToDesk.map(
        (p) => new THREE.Vector3(p[0], 0, p[2])
      );
      this.waypointOnComplete = () => {
        this.sitAtPmDesk(activePm.deskKind);
      };
    });
  }

  public performNpcRelayWalk(
    fromId: string,
    toTarget: string | 'pm_desk',
    onDelivered?: () => void
  ) {
    // Cancel any idle stroll for the relay walker so they perform the handoff cleanly
    const stroll = this.workerWalks.get(fromId);
    if (stroll) {
      this.workerWalks.delete(fromId);
      const m = this.coworkerMeta.get(fromId);
      const r = this.coworkerRigs.get(fromId);
      if (m && r) {
        r.group.position.copy(m.seatPos);
        r.group.rotation.y = m.seatYaw;
      }
    }

    // Snap any previous relay walker cleanly back to their seat first and flush callback
    if (this.activeNpcRelay) {
      const prevMeta = this.coworkerMeta.get(this.activeNpcRelay.id);
      const prevRig = this.coworkerRigs.get(this.activeNpcRelay.id);
      const prevCb = this.activeNpcRelay.onDelivered;
      if (prevMeta && prevRig) {
        prevRig.group.position.copy(prevMeta.seatPos);
        prevRig.group.rotation.y = prevMeta.seatYaw;
        if (prevRig.carryFolderProp) prevRig.carryFolderProp.visible = false;
      }
      this.activeNpcRelay = null;
      prevCb?.();
    }

    const fromMeta = this.coworkerMeta.get(fromId);
    const fromRig = this.coworkerRigs.get(fromId);
    if (!fromMeta || !fromRig) {
      onDelivered?.();
      return;
    }

    const targetMeta =
      toTarget === 'pm_desk' ? null : this.coworkerMeta.get(toTarget);
    const activePm = this.getActivePmDeskCoords();
    const targetInteract: [number, number, number] = targetMeta
      ? [
          targetMeta.interactPos.x,
          targetMeta.interactPos.y,
          targetMeta.interactPos.z,
        ]
      : activePm.interactPos;
    const targetDeskPos = targetMeta
      ? targetMeta.deskPos.clone()
      : new THREE.Vector3(...activePm.deskPos);

    const toTargetPath = this.navMesh
      .findPath(
        fromMeta.interactPos.x,
        fromMeta.interactPos.z,
        targetInteract[0],
        targetInteract[2]
      )
      .map((p) => new THREE.Vector3(p[0], 0, p[2]));

    const returnPath = this.navMesh
      .findPath(
        targetInteract[0],
        targetInteract[2],
        fromMeta.interactPos.x,
        fromMeta.interactPos.z
      )
      .map((p) => new THREE.Vector3(p[0], 0, p[2]));

    this.activeNpcRelay = {
      id: fromId,
      toTarget,
      phase: 'step_out',
      pos: fromMeta.seatPos.clone(),
      yaw: fromMeta.seatYaw,
      carryingFolder: true,
      segStart: fromMeta.seatPos.clone(),
      segEnd: fromMeta.interactPos.clone(),
      segProgress: 0,
      segLength: Math.max(
        0.01,
        fromMeta.seatPos.distanceTo(fromMeta.interactPos)
      ),
      pauseTimer: 0,
      toTargetQueue: toTargetPath,
      returnQueue: returnPath,
      targetDeskPos,
      onDelivered,
    };
  }

  public cancelAllRelays() {
    this.isPlayerCarryingFolder = false;
    this.pmPendingDeliverCallback = null;
    if (this.activeNpcRelay) {
      const meta = this.coworkerMeta.get(this.activeNpcRelay.id);
      const rig = this.coworkerRigs.get(this.activeNpcRelay.id);
      if (meta && rig) {
        rig.group.position.copy(meta.seatPos);
        rig.group.rotation.y = meta.seatYaw;
        if (rig.carryFolderProp) rig.carryFolderProp.visible = false;
      }
      this.activeNpcRelay = null;
    }
    this.workerWalks.forEach((walk) => {
      const meta = this.coworkerMeta.get(walk.id);
      const rig = this.coworkerRigs.get(walk.id);
      if (meta && rig) {
        rig.group.position.copy(meta.seatPos);
        rig.group.rotation.y = meta.seatYaw;
      }
    });
    this.workerWalks.clear();
    this.cancelPmoClientVisit();
    this.setActiveWorkingNpcs([]);
    for (const item of this.popupPool) {
      item.active = false;
      item.sprite.visible = false;
    }
  }

  public isPmoClientVisitActive(): boolean {
    return this.pmoVisitState !== null;
  }

  public cancelPmoClientVisit() {
    if (!this.pmoVisitState && !this.clientRig?.group.visible) return;
    this.pmoVisitState = null;
    if (this.clientRig) {
      this.clientRig.group.visible = false;
      this.clientRig.group.position.set(...ENTRANCE_POSITION);
      this.clientRig.bodyGroup.position.y = 0.46;
      this.clientRig.bodyGroup.rotation.set(0, 0, 0);
      this.clientRig.leftLeg.rotation.x = 0;
      this.clientRig.rightLeg.rotation.x = 0;
      this.clientRig.leftShin.rotation.x = 0;
      this.clientRig.rightShin.rotation.x = 0;
    }
    if (this.pmoBriefingSprite) {
      this.pmoBriefingSprite.visible = false;
    }
    const claraNpc = this.ambientNpcs.find((n) => n.id === 'clara_ba');
    const claraRoster = AMBIENT_ROSTER.find((a) => a.id === 'clara_ba');
    if (claraNpc && claraRoster) {
      claraNpc.rig.group.position.set(...claraRoster.spawnPosition);
      claraNpc.rig.group.rotation.y = claraRoster.facingYaw;
      claraNpc.rig.bodyGroup.position.y = 0.46;
      claraNpc.rig.bodyGroup.rotation.set(0, 0, 0);
      claraNpc.rig.leftLeg.rotation.x = 0;
      claraNpc.rig.rightLeg.rotation.x = 0;
      claraNpc.rig.leftShin.rotation.x = 0;
      claraNpc.rig.rightShin.rotation.x = 0;
    }
  }

  public startPmoClientVisit(onCompleted: () => void): boolean {
    if (
      this.disposed ||
      this.isWeekendSolo ||
      this.pmoVisitState !== null
    ) {
      return false;
    }
    const claraNpc = this.ambientNpcs.find((n) => n.id === 'clara_ba');
    if (!claraNpc) return false;

    const useMeetingRoom = this.currentTier >= 2;
    const pmoSeatPos = useMeetingRoom
      ? new THREE.Vector3(-4.42, 0, 10.15)
      : new THREE.Vector3(-4.52, 0, -3.68);
    const clientSeatPos = useMeetingRoom
      ? new THREE.Vector3(-3.1, 0, 9.23)
      : new THREE.Vector3(-2.48, 0, -3.68);
    const pmoSeatYaw = useMeetingRoom ? Math.PI * 0.5 : Math.PI * 0.62;
    const clientSeatYaw = useMeetingRoom ? 0 : -Math.PI * 0.62;

    const [pAppX, pAppZ] = useMeetingRoom
      ? this.navMesh.nearestWalkable(-4.95, 9.05)
      : this.navMesh.nearestWalkable(-4.95, -2.75);
    const [cAppX, cAppZ] = useMeetingRoom
      ? this.navMesh.nearestWalkable(-3.95, 8.45)
      : this.navMesh.nearestWalkable(-2.05, -2.75);
    const pmoApproachPos = new THREE.Vector3(pAppX, 0, pAppZ);
    const clientApproachPos = new THREE.Vector3(cAppX, 0, cAppZ);

    const clientStart = new THREE.Vector3(...ENTRANCE_POSITION);
    const clientQueue = this.navMesh
      .findPath(clientStart.x, clientStart.z, clientApproachPos.x, clientApproachPos.z)
      .map((p) => new THREE.Vector3(p[0], 0, p[2]));
    const firstClientPt = clientQueue.shift() ?? clientApproachPos.clone();

    const pmoStart = claraNpc.rig.group.position.clone();
    pmoStart.y = 0;
    const pmoQueue = this.navMesh
      .findPath(pmoStart.x, pmoStart.z, pmoApproachPos.x, pmoApproachPos.z)
      .map((p) => new THREE.Vector3(p[0], 0, p[2]));
    const firstPmoPt = pmoQueue.shift() ?? pmoApproachPos.clone();

    this.clientRig.group.position.copy(clientStart);
    this.clientRig.bodyGroup.position.y = 0.46;
    this.clientRig.leftLeg.rotation.x = 0;
    this.clientRig.rightLeg.rotation.x = 0;
    this.clientRig.leftShin.rotation.x = 0;
    this.clientRig.rightShin.rotation.x = 0;
    this.clientRig.group.visible = true;
    this.pmoBriefingSprite.visible = false;

    this.pmoVisitState = {
      phase: 'to_table',
      briefingTimer: 5.0,
      sitProgress: 0,
      clientPos: clientStart.clone(),
      clientYaw: Math.PI * 0.5,
      clientApproachPos,
      clientSeatPos,
      clientSeatYaw,
      clientSegStart: clientStart.clone(),
      clientSegEnd: firstClientPt,
      clientSegProgress: 0,
      clientSegLength: Math.max(0.01, clientStart.distanceTo(firstClientPt)),
      clientQueue,
      pmoPos: pmoStart.clone(),
      pmoYaw: claraNpc.baseYaw,
      pmoApproachPos,
      pmoSeatPos,
      pmoSeatYaw,
      pmoSegStart: pmoStart.clone(),
      pmoSegEnd: firstPmoPt,
      pmoSegProgress: 0,
      pmoSegLength: Math.max(0.01, pmoStart.distanceTo(firstPmoPt)),
      pmoQueue,
      onCompleted,
      callbackFired: false,
    };

    return true;
  }

  public setAmbientOfficeActive(active: boolean) {
    this.ambientOfficeActive = active && !this.isWeekendSolo;
  }

  public setWeekendSoloMode(solo: boolean, onCallNpcIds: string[] = []) {
    const nextKey = solo ? onCallNpcIds.join(',') : '';
    if (this.isWeekendSolo === solo && this.weekendOnCallKey === nextKey) return;
    const enteringSolo = !this.isWeekendSolo && solo;
    this.isWeekendSolo = solo;
    this.weekendOnCallKey = nextKey;
    this.weekendOnCallSet = new Set(solo ? onCallNpcIds : []);
    if (enteringSolo) {
      this.cancelAllRelays();
      this.ambientOfficeActive = false;
      this.serverAmbientSprite.visible = false;
      this.itAmbientSprite.visible = false;
    }
    this.coworkerRigs.forEach((rig, id) => {
      rig.group.visible = !solo || this.weekendOnCallSet.has(id);
    });
    for (const npc of this.ambientNpcs) {
      npc.rig.group.visible = !solo;
    }
  }

  public setActiveWorkingNpcs(
    npcIds: string[],
    label = '',
    progress = 0,
    accentHex = '#38bdf8'
  ) {
    const npcsKey = npcIds.join(',');
    const pct = npcIds.length === 0 ? -1 : Math.max(0, Math.min(100, Math.round(progress)));
    if (
      npcsKey === this.lastProgressNpcsKey &&
      label === this.lastProgressLabel &&
      accentHex === this.lastProgressAccent &&
      (pct === this.lastProgressPercent ||
        (pct > 0 && pct < 100 && Math.abs(pct - this.lastProgressPercent) < 3))
    ) {
      return;
    }

    this.activeWorkingNpcIds = npcIds;
    this.activeWorkingSet.clear();
    for (const id of npcIds) {
      this.activeWorkingSet.add(id);
      // If a worker was strolling to Lounge/Pantry when their stage became active, snap them back to their desk
      const stroll = this.workerWalks.get(id);
      if (stroll && stroll.kind === 'facility_stroll') {
        this.workerWalks.delete(id);
        const m = this.coworkerMeta.get(id);
        const r = this.coworkerRigs.get(id);
        if (m && r) {
          r.group.position.copy(m.seatPos);
          r.group.rotation.y = m.seatYaw;
        }
      }
    }

    if (npcIds.length === 0) {
      for (const sprite of this.progressSprites) {
        sprite.visible = false;
      }
      this.lastProgressNpcsKey = '';
      this.lastProgressLabel = '';
      this.lastProgressPercent = -1;
      this.lastProgressAccent = '';
      return;
    }

    for (let i = 0; i < this.progressSprites.length; i++) {
      this.progressSprites[i].visible = i < npcIds.length;
    }

    this.lastProgressNpcsKey = npcsKey;
    this.lastProgressLabel = label;
    this.lastProgressPercent = pct;
    this.lastProgressAccent = accentHex;

    const ctx = this.progressCtx;
    const w = this.progressCanvas.width;
    const h = this.progressCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Rounded dark card background
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.beginPath();
    ctx.roundRect(8, 8, w - 16, h - 16, 18);
    ctx.fill();

    ctx.lineWidth = 3.5;
    ctx.strokeStyle = accentHex;
    ctx.stroke();

    // Label + percentage
    ctx.font = '700 22px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(label, 24, 38);

    ctx.font = '800 22px ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = accentHex;
    ctx.textAlign = 'right';
    ctx.fillText(`${pct}%`, w - 24, 38);

    // Progress bar track
    const barX = 24;
    const barY = 62;
    const barW = w - 48;
    const barH = 18;
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, 9);
    ctx.fill();

    // Progress bar fill
    if (pct > 0) {
      const fillW = Math.max(14, (barW * pct) / 100);
      ctx.fillStyle = accentHex;
      ctx.beginPath();
      ctx.roundRect(barX, barY, fillW, barH, 9);
      ctx.fill();
    }

    this.progressTexture.needsUpdate = true;
  }

  private drawAmbientBadge(
    ctx: CanvasRenderingContext2D,
    canvas: HTMLCanvasElement,
    texture: THREE.CanvasTexture,
    text: string,
    dotHex: string
  ) {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.beginPath();
    ctx.roundRect(12, 10, w - 24, h - 20, 22);
    ctx.fill();

    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.stroke();

    ctx.fillStyle = dotHex;
    ctx.beginPath();
    ctx.arc(36, h / 2, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '700 20px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(text, 54, h / 2 + 1);

    texture.needsUpdate = true;
  }

  private getOrCreatePopupTexture(
    text: string,
    colorHex: string
  ): THREE.CanvasTexture {
    const key = `${text}|${colorHex}`;
    const cached = this.popupTexCache.get(key);
    if (cached) return cached;

    const canvas = document.createElement('canvas');
    canvas.width = 280;
    canvas.height = 72;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.beginPath();
    ctx.roundRect(14, 10, canvas.width - 28, canvas.height - 20, 16);
    ctx.fill();

    ctx.lineWidth = 3;
    ctx.strokeStyle = colorHex;
    ctx.stroke();

    ctx.font = '800 26px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = colorHex;
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.popupTexCache.set(key, tex);
    return tex;
  }

  public spawnStatPopup(
    target: string | 'pm',
    text: string,
    colorHex = '#38bdf8'
  ) {
    let basePos: THREE.Vector3;
    if (target === 'pm') {
      basePos = this.playerPos;
    } else {
      const rig = this.coworkerRigs.get(target);
      basePos = rig ? rig.group.position : this.playerPos;
    }

    let slot = this.popupPool.find((p) => !p.active);
    if (!slot) {
      slot = this.popupPool.reduce((oldest, curr) =>
        curr.life > oldest.life ? curr : oldest
      );
    }

    const tex = this.getOrCreatePopupTexture(text, colorHex);
    const mat = slot.sprite.material as THREE.SpriteMaterial;
    const hadMap = mat.map !== null;
    mat.map = tex;
    mat.opacity = 1;
    if (!hadMap) {
      mat.needsUpdate = true;
    }

    slot.active = true;
    slot.life = 0;
    slot.maxLife = 1.45;
    slot.sprite.visible = true;
    slot.sprite.position.set(
      basePos.x + (Math.random() - 0.5) * 0.35,
      1.95,
      basePos.z + (Math.random() - 0.5) * 0.25
    );
  }

  public triggerNpcCheer(coworkerId: string) {
    const rig = this.coworkerRigs.get(coworkerId);
    if (rig) {
      rig.celebrateTimer = 1.25;
      this.spawnBurst(
        new THREE.Vector3(
          rig.group.position.x,
          1.35,
          rig.group.position.z
        )
      );
    }
  }

  public setPmDeskPendingHighlight(hasPendingTasks: boolean) {
    this.pmDeskGlowRing.visible = hasPendingTasks;
  }

  public updateObjectiveBeacon(
    targetType: 'pm_desk' | 'coworker' | 'none',
    coworkerId?: string
  ) {
    this.lastBeaconTargetType = targetType;
    this.lastBeaconCoworkerId = coworkerId;
    if (targetType === 'none') {
      this.beaconRing.visible = false;
      return;
    }
    this.beaconRing.visible = true;
    const mat = this.beaconRing.material as THREE.MeshStandardMaterial;
    if (targetType === 'pm_desk') {
      const { deskPos } = this.getActivePmDeskCoords();
      this.beaconBaseY = 2.15;
      this.beaconRing.position.set(deskPos[0], 2.15, deskPos[2]);
      mat.color.setHex(0xf59e0b);
      mat.emissive.setHex(0xf59e0b);
    } else if (targetType === 'coworker' && coworkerId) {
      const meta = this.coworkerMeta.get(coworkerId);
      if (meta) {
        this.beaconBaseY = 2.25;
        this.beaconRing.position.set(meta.deskPos.x, 2.25, meta.deskPos.z);
      }
      mat.color.setHex(0x10b981);
      mat.emissive.setHex(0x10b981);
    }
  }

  public updateTimeOfDay(minutesFromMidnight: number, isOvertime = false) {
    this.pmDeskHandles.setOvertimeLamp(isOvertime);

    if (isOvertime) {
      // 17:00 (1020) -> 21:00 (1260): Sunset warm amber -> Cozy Indigo Night
      const ot = THREE.MathUtils.clamp((minutesFromMidnight - 1020) / 240, 0, 1);
      this.keyLight.color.copy(_otKeyStart).lerp(_otKeyEnd, ot);
      this.keyLight.intensity = 1.0 - ot * 0.48;
      this.hemiLight.intensity = 0.6 - ot * 0.25;

      _tempColor.copy(_otBgStart).lerp(_otBgEnd, ot);
      (this.scene.background as THREE.Color).copy(_tempColor);
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.copy(_tempColor);
        this.scene.fog.density = 0.015;
      }
      return;
    }

    // 09:00 (540) -> 17:00 (1020): Warm non-overexposed Pixar/chibi studio lighting on #FAF7F2 canvas
    const t = THREE.MathUtils.clamp((minutesFromMidnight - 540) / 480, 0, 1);
    if (t < 0.5) {
      this.keyLight.color.copy(_dayKeyMorning).lerp(_dayKeyNoon, t * 2);
      this.keyLight.intensity = 0.92 + t * 0.08;
    } else {
      this.keyLight.color.copy(_dayKeyNoon).lerp(_dayKeyEvening, (t - 0.5) * 2);
      this.keyLight.intensity = 0.96 - (t - 0.5) * 0.08;
    }
    this.hemiLight.intensity = 0.55;
    (this.scene.background as THREE.Color).copy(_dayBgColor);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(_dayBgColor);
      this.scene.fog.density = 0.002;
    }
  }

  public triggerCoffeeEffect() {
    const origin = this.playerPos.clone().add(new THREE.Vector3(0, 1.55, 0));
    let spawned = 0;
    for (const p of this.particles) {
      if (!p.active) {
        p.active = true;
        p.life = 0;
        p.maxLife = 0.9 + Math.random() * 0.35;
        p.mesh.visible = true;
        p.mesh.position.set(
          origin.x + (Math.random() - 0.5) * 0.35,
          origin.y,
          origin.z + (Math.random() - 0.5) * 0.35
        );
        p.vel.set(
          (Math.random() - 0.5) * 0.9,
          1.8 + Math.random() * 1.4,
          (Math.random() - 0.5) * 0.9
        );
        const mat = p.mesh.material as THREE.MeshBasicMaterial;
        mat.color.setHex(spawned % 2 === 0 ? 0xfef3c7 : 0xf59e0b);
        mat.opacity = 1;
        spawned++;
        if (spawned >= 14) break;
      }
    }
  }

  public triggerHandoffEffect(coworkerId: CoworkerId) {
    const cw = COWORKERS[coworkerId];
    const packetGroup = new THREE.Group();
    const doc = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.08, 0.24),
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x10b981,
        emissiveIntensity: 0.7,
        roughness: 0.3,
      })
    );
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.09, 0.06),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        roughness: 0.25,
        metalness: 0.6,
      })
    );
    packetGroup.add(doc, band);
    this.scene.add(packetGroup);

    const start = this.playerPos.clone().add(new THREE.Vector3(0, 1.25, 0));
    const end = new THREE.Vector3(
      cw.deskPosition[0],
      1.05,
      cw.deskPosition[2]
    );

    this.activePackets.push({
      mesh: packetGroup,
      start,
      end,
      progress: 0,
      onArrive: () => {
        const rig = this.coworkerRigs.get(coworkerId);
        if (rig) {
          rig.celebrateTimer = 1.4;
        }
        this.spawnBurst(end);
      },
    });
  }

  private spawnBurst(origin: THREE.Vector3) {
    let spawned = 0;
    for (const p of this.particles) {
      if (!p.active) {
        p.active = true;
        p.life = 0;
        p.maxLife = 0.75 + Math.random() * 0.35;
        p.mesh.visible = true;
        p.mesh.position.copy(origin);
        p.vel.set(
          (Math.random() - 0.5) * 3.8,
          2.4 + Math.random() * 2.2,
          (Math.random() - 0.5) * 3.8
        );
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = 1;
        spawned++;
        if (spawned >= 16) break;
      }
    }
  }

  private resolveCollisions(nextX: number, nextZ: number): [number, number] {
    const bounds = this.navMesh.getBounds();
    let x = THREE.MathUtils.clamp(nextX, bounds.minX, bounds.maxX);
    let z = THREE.MathUtils.clamp(nextZ, bounds.minZ, bounds.maxZ);
    const radius = 0.42;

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
    let vx = 0;
    let vz = 0;

    if (this.cameraMode === 'playing' && this.inputEnabled) {
      if (this.keysHeld['KeyW'] || this.keysHeld['ArrowUp']) vz -= 1;
      if (this.keysHeld['KeyS'] || this.keysHeld['ArrowDown']) vz += 1;
      if (this.keysHeld['KeyA'] || this.keysHeld['ArrowLeft']) vx -= 1;
      if (this.keysHeld['KeyD'] || this.keysHeld['ArrowRight']) vx += 1;

      if (Math.hypot(this.virtualStickX, this.virtualStickZ) > 0.15) {
        vx += this.virtualStickX;
        vz += this.virtualStickZ;
      }
    }

    let isMoving = false;
    const speed = 4.6;

    if (Math.hypot(vx, vz) > 0.05) {
      // Manual keyboard/joystick input stands character up & cancels scripted waypoint walk
      this.standUpIfSeated();
      this.clearWaypoints(true);

      _moveDir.set(vx, 0, vz).normalize();
      if (this.cameraYawOffset !== 0) {
        _moveDir.applyAxisAngle(_upAxis, this.cameraYawOffset);
      }
      const nextX = this.playerPos.x + _moveDir.x * speed * dt;
      const nextZ = this.playerPos.z + _moveDir.z * speed * dt;
      const [rx, rz] = this.resolveCollisions(nextX, nextZ);
      this.playerPos.set(rx, 0, rz);
      isMoving = true;
    } else if (this.waypointPauseTimer > 0) {
      this.waypointPauseTimer = Math.max(0, this.waypointPauseTimer - dt);
      if (this.waypointPauseTimer === 0 && this.waypointQueue.length > 0) {
        this.advanceNextWaypoint();
      }
    } else if (this.waypointSegEnd) {
      // Smooth continuous linear interpolation across NavMesh floor waypoints (carries leftover distance across corners)
      let remainingDist = speed * dt;
      while (this.waypointSegEnd && remainingDist > 0.0001) {
        isMoving = true;
        const segRemainingDist =
          (1 - this.waypointSegProgress) * this.waypointSegLength;
        const dx = this.waypointSegEnd.x - this.waypointSegStart.x;
        const dz = this.waypointSegEnd.z - this.waypointSegStart.z;
        if (dx * dx + dz * dz > 0.0001) {
          _moveDir.set(dx, 0, dz).normalize();
        }
        if (remainingDist >= segRemainingDist) {
          this.playerPos.copy(this.waypointSegEnd);
          remainingDist -= segRemainingDist;
          this.advanceNextWaypoint();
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
    }

    this.playerRig.group.position.copy(this.playerPos);

    if (this.playerRig.carryFolderProp) {
      this.playerRig.carryFolderProp.visible = this.isPlayerCarryingFolder;
    }

    if (isMoving) {
      this.walkCycleTime += dt;
      this.playerInteractTimer = 0;
      const targetYaw = Math.atan2(_moveDir.x, _moveDir.z);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, dt * 14);
      this.playerRig.group.rotation.y = this.playerYaw;

      // Mode 2: Dynamic Run / Walk (with bent elbows, trailing knee flex, hip/shoulder twist & cross-body arm swing)
      if (this.playerRig.leftHandProp) {
        this.playerRig.leftHandProp.visible = false;
      }
      const phase = this.walkCycleTime * 13;
      const thighSwing = Math.sin(phase) * 0.75;
      const armSwing = Math.sin(phase) * 0.65;
      const leftForward = Math.max(0, Math.sin(phase));
      const rightForward = Math.max(0, -Math.sin(phase));

      this.playerRig.bodyGroup.rotation.x = THREE.MathUtils.damp(
        this.playerRig.bodyGroup.rotation.x,
        0.16,
        12,
        dt
      );
      this.playerRig.bodyGroup.rotation.y = THREE.MathUtils.damp(
        this.playerRig.bodyGroup.rotation.y,
        Math.sin(phase) * 0.14,
        14,
        dt
      );
      this.playerRig.bodyGroup.rotation.z = THREE.MathUtils.damp(
        this.playerRig.bodyGroup.rotation.z,
        Math.cos(phase) * 0.06,
        14,
        dt
      );
      this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(
        this.playerRig.leftLeg.rotation.x,
        thighSwing,
        16,
        dt
      );
      this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(
        this.playerRig.rightLeg.rotation.x,
        -thighSwing,
        16,
        dt
      );
      this.playerRig.leftShin.rotation.x = THREE.MathUtils.damp(
        this.playerRig.leftShin.rotation.x,
        Math.max(0, -Math.sin(phase)) * 0.95,
        16,
        dt
      );
      this.playerRig.rightShin.rotation.x = THREE.MathUtils.damp(
        this.playerRig.rightShin.rotation.x,
        Math.max(0, Math.sin(phase)) * 0.95,
        16,
        dt
      );
      this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(
        this.playerRig.leftArm.rotation.x,
        -armSwing,
        16,
        dt
      );
      this.playerRig.leftArm.rotation.y = THREE.MathUtils.damp(
        this.playerRig.leftArm.rotation.y,
        leftForward * 0.24,
        14,
        dt
      );
      this.playerRig.leftArm.rotation.z = THREE.MathUtils.damp(
        this.playerRig.leftArm.rotation.z,
        -0.08 + leftForward * 0.18,
        14,
        dt
      );
      this.playerRig.leftForearm.rotation.x = THREE.MathUtils.damp(
        this.playerRig.leftForearm.rotation.x,
        -1.15,
        16,
        dt
      );
      this.playerRig.leftForearm.rotation.z = THREE.MathUtils.damp(
        this.playerRig.leftForearm.rotation.z,
        0,
        12,
        dt
      );

      if (this.isPlayerCarryingFolder) {
        // Cradle glowing project blueprint folder steadily while briskly walking
        this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(
          this.playerRig.rightArm.rotation.x,
          -0.48,
          14,
          dt
        );
        this.playerRig.rightArm.rotation.y = THREE.MathUtils.damp(
          this.playerRig.rightArm.rotation.y,
          -0.12,
          14,
          dt
        );
        this.playerRig.rightArm.rotation.z = THREE.MathUtils.damp(
          this.playerRig.rightArm.rotation.z,
          -0.12,
          14,
          dt
        );
        this.playerRig.rightForearm.rotation.x = THREE.MathUtils.damp(
          this.playerRig.rightForearm.rotation.x,
          -0.88,
          14,
          dt
        );
        this.playerRig.rightForearm.rotation.z = THREE.MathUtils.damp(
          this.playerRig.rightForearm.rotation.z,
          -0.1,
          14,
          dt
        );
      } else {
        this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(
          this.playerRig.rightArm.rotation.x,
          armSwing,
          16,
          dt
        );
        this.playerRig.rightArm.rotation.y = THREE.MathUtils.damp(
          this.playerRig.rightArm.rotation.y,
          -rightForward * 0.24,
          14,
          dt
        );
        this.playerRig.rightArm.rotation.z = THREE.MathUtils.damp(
          this.playerRig.rightArm.rotation.z,
          0.08 - rightForward * 0.18,
          14,
          dt
        );
        this.playerRig.rightForearm.rotation.x = THREE.MathUtils.damp(
          this.playerRig.rightForearm.rotation.x,
          -1.15,
          16,
          dt
        );
        this.playerRig.rightForearm.rotation.z = THREE.MathUtils.damp(
          this.playerRig.rightForearm.rotation.z,
          0,
          12,
          dt
        );
      }
      this.playerRig.bodyGroup.position.y =
        0.46 + Math.abs(Math.sin(phase)) * 0.055;
      this.playerRig.headGroup.rotation.x = THREE.MathUtils.damp(
        this.playerRig.headGroup.rotation.x,
        -0.12 + Math.abs(Math.sin(phase)) * 0.04,
        12,
        dt
      );
      this.playerRig.headGroup.rotation.y = THREE.MathUtils.damp(
        this.playerRig.headGroup.rotation.y,
        Math.sin(this.walkCycleTime * 6.5) * 0.05,
        10,
        dt
      );
      this.playerRig.leftEye.scale.y = 1.18;
      this.playerRig.rightEye.scale.y = 1.18;

      this.stepSoundAccum += dt;
      if (this.stepSoundAccum > 0.34) {
        this.stepSoundAccum = 0;
        audioSynth.playFootstep();
        this.callbacks.onPlayerMoveStep?.();
      }
    } else if (this.isPlayerSeated) {
      // Mode 3: Seated Work Mode (Zone B NW Yellow Chair — bent knees, holding & tapping tablet)
      if (this.playerRig.leftHandProp) {
        this.playerRig.leftHandProp.visible = true;
      }
      const targetSeatYaw =
        this.seatedDeskMode === 'exec' && this.currentTier >= 3
          ? EXEC_PM_SEAT_YAW
          : PM_SEAT_YAW;
      let yawDiff = targetSeatYaw - this.playerRig.group.rotation.y;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      this.playerRig.group.rotation.y += yawDiff * Math.min(1, dt * 10);
      this.playerRig.bodyGroup.rotation.x = THREE.MathUtils.damp(
        this.playerRig.bodyGroup.rotation.x,
        0,
        10,
        dt
      );
      this.playerRig.bodyGroup.rotation.y = THREE.MathUtils.damp(
        this.playerRig.bodyGroup.rotation.y,
        0,
        10,
        dt
      );
      this.playerRig.bodyGroup.rotation.z = THREE.MathUtils.damp(
        this.playerRig.bodyGroup.rotation.z,
        0,
        10,
        dt
      );
      this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(
        this.playerRig.leftLeg.rotation.x,
        -1.45,
        10,
        dt
      );
      this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(
        this.playerRig.rightLeg.rotation.x,
        -1.45,
        10,
        dt
      );
      this.playerRig.leftShin.rotation.x = THREE.MathUtils.damp(
        this.playerRig.leftShin.rotation.x,
        1.45,
        10,
        dt
      );
      this.playerRig.rightShin.rotation.x = THREE.MathUtils.damp(
        this.playerRig.rightShin.rotation.x,
        1.45,
        10,
        dt
      );
      this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(
        this.playerRig.leftArm.rotation.x,
        -0.65,
        10,
        dt
      );
      this.playerRig.leftArm.rotation.y = THREE.MathUtils.damp(
        this.playerRig.leftArm.rotation.y,
        0,
        10,
        dt
      );
      this.playerRig.leftArm.rotation.z = THREE.MathUtils.damp(
        this.playerRig.leftArm.rotation.z,
        0.18,
        10,
        dt
      );
      this.playerRig.leftForearm.rotation.x = THREE.MathUtils.damp(
        this.playerRig.leftForearm.rotation.x,
        -0.85,
        10,
        dt
      );
      this.playerRig.leftForearm.rotation.z = THREE.MathUtils.damp(
        this.playerRig.leftForearm.rotation.z,
        0.08,
        10,
        dt
      );
      this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(
        this.playerRig.rightArm.rotation.x,
        -0.55,
        10,
        dt
      );
      this.playerRig.rightArm.rotation.y = THREE.MathUtils.damp(
        this.playerRig.rightArm.rotation.y,
        0,
        10,
        dt
      );
      this.playerRig.rightArm.rotation.z = THREE.MathUtils.damp(
        this.playerRig.rightArm.rotation.z,
        -0.22,
        10,
        dt
      );
      this.playerRig.rightForearm.rotation.x = THREE.MathUtils.damp(
        this.playerRig.rightForearm.rotation.x,
        -0.95 + Math.sin(elapsed * 10) * 0.12,
        12,
        dt
      );
      this.playerRig.rightForearm.rotation.z = THREE.MathUtils.damp(
        this.playerRig.rightForearm.rotation.z,
        -0.18,
        10,
        dt
      );
      this.playerRig.bodyGroup.position.y = THREE.MathUtils.damp(
        this.playerRig.bodyGroup.position.y,
        0.38,
        10,
        dt
      );
      this.playerRig.headGroup.rotation.x = THREE.MathUtils.damp(
        this.playerRig.headGroup.rotation.x,
        0.06,
        8,
        dt
      );
      this.playerRig.headGroup.rotation.y = THREE.MathUtils.damp(
        this.playerRig.headGroup.rotation.y,
        Math.sin(elapsed * 0.8) * 0.06,
        8,
        dt
      );
      const seatBlinkCycle = elapsed % 3.5;
      const seatEyeScaleY =
        seatBlinkCycle < 0.14
          ? 1.18 * (0.12 + 0.88 * Math.abs((seatBlinkCycle - 0.07) / 0.07))
          : 1.18;
      this.playerRig.leftEye.scale.y = seatEyeScaleY;
      this.playerRig.rightEye.scale.y = seatEyeScaleY;
    } else {
      // Mode 1: Idle Mode (gentle weight shift sway, periodic eye blink & Standing Handoff/Interact)
      this.playerRig.bodyGroup.rotation.x = THREE.MathUtils.damp(
        this.playerRig.bodyGroup.rotation.x,
        0,
        10,
        dt
      );
      this.playerRig.bodyGroup.rotation.y = THREE.MathUtils.damp(
        this.playerRig.bodyGroup.rotation.y,
        0,
        8,
        dt
      );
      this.playerRig.bodyGroup.rotation.z = THREE.MathUtils.damp(
        this.playerRig.bodyGroup.rotation.z,
        Math.sin(elapsed * 1.6) * 0.025,
        6,
        dt
      );
      this.playerRig.leftArm.rotation.y = THREE.MathUtils.damp(
        this.playerRig.leftArm.rotation.y,
        0,
        8,
        dt
      );
      this.playerRig.rightArm.rotation.y = THREE.MathUtils.damp(
        this.playerRig.rightArm.rotation.y,
        0,
        8,
        dt
      );
      this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(
        this.playerRig.leftLeg.rotation.x,
        0,
        10,
        dt
      );
      this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(
        this.playerRig.rightLeg.rotation.x,
        0,
        10,
        dt
      );
      this.playerRig.leftShin.rotation.x = THREE.MathUtils.damp(
        this.playerRig.leftShin.rotation.x,
        0,
        10,
        dt
      );
      this.playerRig.rightShin.rotation.x = THREE.MathUtils.damp(
        this.playerRig.rightShin.rotation.x,
        0,
        10,
        dt
      );

      const blinkCycle = elapsed % 3.5;
      const eyeScaleY =
        blinkCycle < 0.14
          ? 1.18 * (0.12 + 0.88 * Math.abs((blinkCycle - 0.07) / 0.07))
          : 1.18;
      this.playerRig.leftEye.scale.y = eyeScaleY;
      this.playerRig.rightEye.scale.y = eyeScaleY;

      if (this.playerInteractTimer > 0) {
        if (this.playerRig.leftHandProp) {
          this.playerRig.leftHandProp.visible = true;
        }
        this.playerInteractTimer = Math.max(0, this.playerInteractTimer - dt);
        this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(
          this.playerRig.leftArm.rotation.x,
          -0.45,
          10,
          dt
        );
        this.playerRig.leftArm.rotation.z = THREE.MathUtils.damp(
          this.playerRig.leftArm.rotation.z,
          0.16,
          10,
          dt
        );
        this.playerRig.leftForearm.rotation.x = THREE.MathUtils.damp(
          this.playerRig.leftForearm.rotation.x,
          -0.85,
          10,
          dt
        );
        this.playerRig.leftForearm.rotation.z = THREE.MathUtils.damp(
          this.playerRig.leftForearm.rotation.z,
          0.06,
          10,
          dt
        );
        this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(
          this.playerRig.rightArm.rotation.x,
          -0.85 + Math.sin(elapsed * 14) * 0.18,
          12,
          dt
        );
        this.playerRig.rightArm.rotation.z = THREE.MathUtils.damp(
          this.playerRig.rightArm.rotation.z,
          0.24,
          10,
          dt
        );
        this.playerRig.rightForearm.rotation.x = THREE.MathUtils.damp(
          this.playerRig.rightForearm.rotation.x,
          -0.65,
          10,
          dt
        );
        this.playerRig.rightForearm.rotation.z = THREE.MathUtils.damp(
          this.playerRig.rightForearm.rotation.z,
          0,
          10,
          dt
        );
        this.playerRig.headGroup.rotation.x = THREE.MathUtils.damp(
          this.playerRig.headGroup.rotation.x,
          -0.12 + Math.sin(elapsed * 8) * 0.08,
          10,
          dt
        );
        this.playerRig.headGroup.rotation.y = THREE.MathUtils.damp(
          this.playerRig.headGroup.rotation.y,
          0,
          10,
          dt
        );
      } else {
        // Kevin Idle Signature Pose: Right hand tucked in blazer pocket, left hand relaxed at side
        if (this.playerRig.leftHandProp) {
          this.playerRig.leftHandProp.visible = false;
        }
        this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(
          this.playerRig.leftArm.rotation.x,
          0.05,
          8,
          dt
        );
        this.playerRig.leftArm.rotation.z = THREE.MathUtils.damp(
          this.playerRig.leftArm.rotation.z,
          -0.08,
          8,
          dt
        );
        this.playerRig.leftForearm.rotation.x = THREE.MathUtils.damp(
          this.playerRig.leftForearm.rotation.x,
          -0.18,
          8,
          dt
        );
        this.playerRig.leftForearm.rotation.z = THREE.MathUtils.damp(
          this.playerRig.leftForearm.rotation.z,
          0.04,
          8,
          dt
        );
        this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(
          this.playerRig.rightArm.rotation.x,
          0.42,
          8,
          dt
        );
        this.playerRig.rightArm.rotation.z = THREE.MathUtils.damp(
          this.playerRig.rightArm.rotation.z,
          0.24,
          8,
          dt
        );
        this.playerRig.rightForearm.rotation.x = THREE.MathUtils.damp(
          this.playerRig.rightForearm.rotation.x,
          -0.78,
          8,
          dt
        );
        this.playerRig.rightForearm.rotation.z = THREE.MathUtils.damp(
          this.playerRig.rightForearm.rotation.z,
          -0.28,
          8,
          dt
        );
        this.playerRig.headGroup.rotation.y = THREE.MathUtils.damp(
          this.playerRig.headGroup.rotation.y,
          Math.sin(elapsed * 0.85) * 0.15,
          6,
          dt
        );
        this.playerRig.headGroup.rotation.x = THREE.MathUtils.damp(
          this.playerRig.headGroup.rotation.x,
          -0.12 + Math.sin(elapsed * 1.8) * 0.03,
          6,
          dt
        );
      }

      this.playerRig.bodyGroup.position.y =
        0.46 + Math.sin(elapsed * 2.2) * 0.012;
    }

    // Check nearest interactable target (respecting active tier and weekend solo mode)
    let nearest: InteractionTarget | null = null;
    let bestDist = 2.05;
    for (const item of this.interactables) {
      if (item.minTier && this.currentTier < item.minTier) continue;
      if (item.maxTier && this.currentTier > item.maxTier) continue;
      if (
        this.isWeekendSolo &&
        (item.type === 'npc' ||
          (item.type === 'coworker' && !this.weekendOnCallSet.has(item.id)))
      ) {
        continue;
      }
      const d =
        item.id === 'exec_pm_desk'
          ? Math.hypot(
              this.playerPos.x -
                THREE.MathUtils.clamp(this.playerPos.x, 14.85, 17.1),
              this.playerPos.z -
                THREE.MathUtils.clamp(this.playerPos.z, 8.5, 11.1)
            )
          : this.playerPos.distanceTo(item.interactPos);
      if (d < bestDist) {
        bestDist = d;
        nearest = {
          type: item.type,
          id: item.id,
          label: item.label,
          actionHint:
            item.type === 'pm_desk'
              ? 'Duduk di Meja PM'
              : item.type === 'meeting_room'
                ? 'Briefing Tim (+10% Kecepatan Tim, -10% Energi)'
                : item.type === 'server_room'
                  ? 'Cek Ruang Server Kaca (+15% Kualitas)'
                  : item.type === 'wall_whiteboard'
                    ? 'Ambil Proyek Baru'
                    : item.type === 'office_door'
                      ? 'Pulang ke Rumah'
                      : item.type === 'glass_board'
                        ? 'Lihat Detail Reputasi'
                        : item.type === 'coffee_bar'
                          ? 'Beli Kopi (+30% Energi)'
                          : item.type === 'npc'
                            ? 'Sapa Rekan'
                            : this.activeWorkingSet.has(item.id)
                              ? `Beri Semangat (+${NPC_MOTIVATE_PROGRESS_POINTS} Progres, -${NPC_MOTIVATE_ENERGY_COST}% Energi)`
                              : 'Bicara',
          distance: d,
        };
      }
    }

    if (
      nearest?.id !== this.currentNearest?.id ||
      (nearest && !this.currentNearest) ||
      (!nearest && this.currentNearest)
    ) {
      this.currentNearest = nearest;
      this.callbacks.onNearestTargetChange(nearest);
    }
  }

  private updateActiveNpcRelay(dt: number, elapsed: number) {
    const relay = this.activeNpcRelay;
    if (!relay) return;

    const rig = this.coworkerRigs.get(relay.id);
    const meta = this.coworkerMeta.get(relay.id);
    if (!rig || !meta) {
      this.activeNpcRelay = null;
      return;
    }

    const walkSpeed = 3.9;
    let isWalking = false;

    if (relay.phase === 'pause') {
      relay.pauseTimer = Math.max(0, relay.pauseTimer - dt);
      if (relay.pauseTimer === 0) {
        relay.phase = 'return_home';
        const nextPt = relay.returnQueue.shift();
        if (nextPt) {
          relay.segStart.copy(relay.pos);
          relay.segEnd = nextPt;
          relay.segProgress = 0;
          relay.segLength = Math.max(0.01, relay.segStart.distanceTo(nextPt));
        } else {
          relay.phase = 'sit_down';
          relay.segStart.copy(relay.pos);
          relay.segEnd = meta.seatPos.clone();
          relay.segProgress = 0;
          relay.segLength = Math.max(
            0.01,
            relay.segStart.distanceTo(meta.seatPos)
          );
        }
      }
    } else if (relay.segEnd) {
      const speed =
        relay.phase === 'step_out' || relay.phase === 'sit_down'
          ? 2.8
          : walkSpeed;
      relay.segProgress = Math.min(
        1,
        relay.segProgress + (speed * dt) / relay.segLength
      );
      _npcMoveDir.subVectors(relay.segEnd, relay.segStart);
      if (_npcMoveDir.lengthSq() > 0.0001) {
        _npcMoveDir.normalize();
      }
      relay.pos.lerpVectors(relay.segStart, relay.segEnd, relay.segProgress);
      isWalking = true;

      if (relay.segProgress >= 1) {
        if (relay.phase === 'step_out') {
          relay.phase = 'to_target';
          const nextPt = relay.toTargetQueue.shift();
          if (nextPt) {
            relay.segStart.copy(relay.pos);
            relay.segEnd = nextPt;
            relay.segProgress = 0;
            relay.segLength = Math.max(0.01, relay.segStart.distanceTo(nextPt));
          } else {
            relay.segEnd = null;
          }
        } else if (relay.phase === 'to_target') {
          const nextPt = relay.toTargetQueue.shift();
          if (nextPt) {
            relay.segStart.copy(relay.pos);
            relay.segEnd = nextPt;
            relay.segProgress = 0;
            relay.segLength = Math.max(0.01, relay.segStart.distanceTo(nextPt));
          } else {
            // Arrived at target desk — deliver baton!
            relay.segEnd = null;
            relay.carryingFolder = false;
            this.spawnBurst(relay.targetDeskPos.clone().setY(1.1));
            if (relay.toTarget !== 'pm_desk') {
              const targetRig = this.coworkerRigs.get(relay.toTarget);
              if (targetRig) targetRig.celebrateTimer = 1.2;
            }
            const cb = relay.onDelivered;
            relay.onDelivered = undefined;
            cb?.();
            relay.phase = 'pause';
            relay.pauseTimer = 0.55;
          }
        } else if (relay.phase === 'return_home') {
          const nextPt = relay.returnQueue.shift();
          if (nextPt) {
            relay.segStart.copy(relay.pos);
            relay.segEnd = nextPt;
            relay.segProgress = 0;
            relay.segLength = Math.max(0.01, relay.segStart.distanceTo(nextPt));
          } else {
            relay.phase = 'sit_down';
            relay.segStart.copy(relay.pos);
            relay.segEnd = meta.seatPos.clone();
            relay.segProgress = 0;
            relay.segLength = Math.max(
              0.01,
              relay.segStart.distanceTo(meta.seatPos)
            );
          }
        } else if (relay.phase === 'sit_down') {
          rig.group.position.copy(meta.seatPos);
          rig.group.rotation.y = meta.seatYaw;
          if (rig.carryFolderProp) rig.carryFolderProp.visible = false;
          this.activeNpcRelay = null;
          return;
        }
      }
    }

    rig.group.position.copy(relay.pos);
    if (rig.carryFolderProp) {
      rig.carryFolderProp.visible = relay.carryingFolder;
    }
    if (rig.leftHandProp) {
      rig.leftHandProp.visible = false;
    }

    if (isWalking) {
      const targetYaw = Math.atan2(_npcMoveDir.x, _npcMoveDir.z);
      let diff = targetYaw - relay.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      relay.yaw += diff * Math.min(1, dt * 12);
      rig.group.rotation.y = relay.yaw;

      const phase = elapsed * 12.2;
      const thighSwing = Math.sin(phase) * 0.72;
      const armSwing = Math.sin(phase) * 0.6;
      const leftForward = Math.max(0, Math.sin(phase));
      const rightForward = Math.max(0, -Math.sin(phase));

      rig.bodyGroup.position.y = 0.46 + Math.abs(Math.sin(phase)) * 0.05;
      rig.bodyGroup.rotation.x = THREE.MathUtils.damp(
        rig.bodyGroup.rotation.x,
        0.14,
        12,
        dt
      );
      rig.bodyGroup.rotation.y = THREE.MathUtils.damp(
        rig.bodyGroup.rotation.y,
        Math.sin(phase) * 0.12,
        14,
        dt
      );
      rig.bodyGroup.rotation.z = THREE.MathUtils.damp(
        rig.bodyGroup.rotation.z,
        Math.cos(phase) * 0.05,
        14,
        dt
      );
      rig.leftLeg.rotation.x = THREE.MathUtils.damp(
        rig.leftLeg.rotation.x,
        thighSwing,
        16,
        dt
      );
      rig.rightLeg.rotation.x = THREE.MathUtils.damp(
        rig.rightLeg.rotation.x,
        -thighSwing,
        16,
        dt
      );
      rig.leftShin.rotation.x = THREE.MathUtils.damp(
        rig.leftShin.rotation.x,
        Math.max(0, -Math.sin(phase)) * 0.9,
        16,
        dt
      );
      rig.rightShin.rotation.x = THREE.MathUtils.damp(
        rig.rightShin.rotation.x,
        Math.max(0, Math.sin(phase)) * 0.9,
        16,
        dt
      );
      rig.leftArm.rotation.x = THREE.MathUtils.damp(
        rig.leftArm.rotation.x,
        -armSwing,
        16,
        dt
      );
      rig.leftArm.rotation.y = THREE.MathUtils.damp(
        rig.leftArm.rotation.y,
        leftForward * 0.22,
        14,
        dt
      );
      rig.leftArm.rotation.z = THREE.MathUtils.damp(
        rig.leftArm.rotation.z,
        -0.08 + leftForward * 0.16,
        14,
        dt
      );
      rig.leftForearm.rotation.x = THREE.MathUtils.damp(
        rig.leftForearm.rotation.x,
        -1.1,
        16,
        dt
      );

      if (relay.carryingFolder) {
        rig.rightArm.rotation.x = THREE.MathUtils.damp(
          rig.rightArm.rotation.x,
          -0.48,
          14,
          dt
        );
        rig.rightArm.rotation.y = THREE.MathUtils.damp(
          rig.rightArm.rotation.y,
          -0.12,
          14,
          dt
        );
        rig.rightArm.rotation.z = THREE.MathUtils.damp(
          rig.rightArm.rotation.z,
          -0.12,
          14,
          dt
        );
        rig.rightForearm.rotation.x = THREE.MathUtils.damp(
          rig.rightForearm.rotation.x,
          -0.88,
          14,
          dt
        );
      } else {
        rig.rightArm.rotation.x = THREE.MathUtils.damp(
          rig.rightArm.rotation.x,
          armSwing,
          16,
          dt
        );
        rig.rightArm.rotation.y = THREE.MathUtils.damp(
          rig.rightArm.rotation.y,
          -rightForward * 0.22,
          14,
          dt
        );
        rig.rightArm.rotation.z = THREE.MathUtils.damp(
          rig.rightArm.rotation.z,
          0.08 - rightForward * 0.16,
          14,
          dt
        );
        rig.rightForearm.rotation.x = THREE.MathUtils.damp(
          rig.rightForearm.rotation.x,
          -1.1,
          16,
          dt
        );
      }
      rig.headGroup.rotation.x = THREE.MathUtils.damp(
        rig.headGroup.rotation.x,
        -0.12,
        12,
        dt
      );
      rig.headGroup.rotation.y = THREE.MathUtils.damp(
        rig.headGroup.rotation.y,
        0,
        10,
        dt
      );
    } else {
      // Pause pose at target desk while handing off folder
      rig.bodyGroup.position.y = THREE.MathUtils.damp(
        rig.bodyGroup.position.y,
        0.46,
        10,
        dt
      );
      rig.bodyGroup.rotation.set(0, 0, 0);
      rig.leftLeg.rotation.x = THREE.MathUtils.damp(
        rig.leftLeg.rotation.x,
        0,
        10,
        dt
      );
      rig.rightLeg.rotation.x = THREE.MathUtils.damp(
        rig.rightLeg.rotation.x,
        0,
        10,
        dt
      );
      rig.leftShin.rotation.x = THREE.MathUtils.damp(
        rig.leftShin.rotation.x,
        0,
        10,
        dt
      );
      rig.rightShin.rotation.x = THREE.MathUtils.damp(
        rig.rightShin.rotation.x,
        0,
        10,
        dt
      );
      rig.leftArm.rotation.x = THREE.MathUtils.damp(
        rig.leftArm.rotation.x,
        -0.1,
        10,
        dt
      );
      rig.rightArm.rotation.x = THREE.MathUtils.damp(
        rig.rightArm.rotation.x,
        -0.75 + Math.sin(elapsed * 12) * 0.15,
        12,
        dt
      );
    }
  }

  private updateWorkerStrollsAndHires(dt: number, elapsed: number) {
    // Periodically send an idle seated worker to enjoy unlocked facility spots (Pantry / Lounge)
    if (this.ambientOfficeActive && this.cameraMode === 'playing') {
      this.strollSpawnTimer -= dt;
      if (this.strollSpawnTimer <= 0) {
        this.strollSpawnTimer = 11 + Math.random() * 5;
        if (this.workerWalks.size < 2) {
          const idleCandidates: string[] = [];
          this.coworkerMeta.forEach((_, id) => {
            if (
              !this.activeWorkingSet.has(id) &&
              this.activeNpcRelay?.id !== id &&
              !this.workerWalks.has(id)
            ) {
              idleCandidates.push(id);
            }
          });
          if (idleCandidates.length > 0) {
            const pickedId =
              idleCandidates[Math.floor(Math.random() * idleCandidates.length)];
            const meta = this.coworkerMeta.get(pickedId);
            if (meta) {
              const spots: [number, number][] =
                this.currentTier >= 2
                  ? [
                      [PANTRY_INTERACT_POS[0], PANTRY_INTERACT_POS[2]],
                      [4.4, 10.0],
                      [3.35, 9.2],
                      [MEETING_ROOM_INTERACT_POS[0], MEETING_ROOM_INTERACT_POS[2]],
                    ]
                  : [[0.1, 4.15]];
              if (this.currentTier >= 3) {
                spots.push(
                  [SERVER_ROOM_T3_INTERACT_POS[0], SERVER_ROOM_T3_INTERACT_POS[2]],
                  [14.35, 9.8]
                );
              }
              const [gx, gz] = spots[Math.floor(Math.random() * spots.length)];
              const toSpot = this.navMesh
                .findPath(meta.interactPos.x, meta.interactPos.z, gx, gz)
                .map((p) => new THREE.Vector3(p[0], 0, p[2]));
              const backHome = this.navMesh
                .findPath(gx, gz, meta.interactPos.x, meta.interactPos.z)
                .map((p) => new THREE.Vector3(p[0], 0, p[2]));

              this.workerWalks.set(pickedId, {
                id: pickedId,
                kind: 'facility_stroll',
                phase: 'step_out',
                pos: meta.seatPos.clone(),
                yaw: meta.seatYaw,
                segStart: meta.seatPos.clone(),
                segEnd: meta.interactPos.clone(),
                segProgress: 0,
                segLength: Math.max(
                  0.01,
                  meta.seatPos.distanceTo(meta.interactPos)
                ),
                pauseTimer: 0,
                toTargetQueue: toSpot,
                returnQueue: backHome,
              });
            }
          }
        }
      }
    }

    // Advance active worker walks (newly hired entrants + facility strolls)
    this.workerWalks.forEach((walk, id) => {
      const rig = this.coworkerRigs.get(id);
      const meta = this.coworkerMeta.get(id);
      if (!rig || !meta) {
        this.workerWalks.delete(id);
        return;
      }

      let isWalking = false;
      if (walk.phase === 'pause') {
        walk.pauseTimer = Math.max(0, walk.pauseTimer - dt);
        if (walk.pauseTimer === 0) {
          walk.phase = 'return_home';
          const nextPt = walk.returnQueue.shift();
          if (nextPt) {
            walk.segStart.copy(walk.pos);
            walk.segEnd = nextPt;
            walk.segProgress = 0;
            walk.segLength = Math.max(0.01, walk.segStart.distanceTo(nextPt));
          } else {
            walk.phase = 'sit_down';
            walk.segStart.copy(walk.pos);
            walk.segEnd = meta.seatPos.clone();
            walk.segProgress = 0;
            walk.segLength = Math.max(
              0.01,
              walk.segStart.distanceTo(meta.seatPos)
            );
          }
        }
      } else if (walk.segEnd) {
        const speed =
          walk.phase === 'step_out' || walk.phase === 'sit_down' ? 2.8 : 3.6;
        walk.segProgress = Math.min(
          1,
          walk.segProgress + (speed * dt) / walk.segLength
        );
        _npcMoveDir.subVectors(walk.segEnd, walk.segStart);
        if (_npcMoveDir.lengthSq() > 0.0001) {
          _npcMoveDir.normalize();
        }
        walk.pos.lerpVectors(walk.segStart, walk.segEnd, walk.segProgress);
        isWalking = true;

        if (walk.segProgress >= 1) {
          if (walk.phase === 'step_out') {
            walk.phase = 'to_target';
            const nextPt = walk.toTargetQueue.shift();
            if (nextPt) {
              walk.segStart.copy(walk.pos);
              walk.segEnd = nextPt;
              walk.segProgress = 0;
              walk.segLength = Math.max(0.01, walk.segStart.distanceTo(nextPt));
            } else {
              walk.segEnd = null;
            }
          } else if (walk.phase === 'to_target') {
            const nextPt = walk.toTargetQueue.shift();
            if (nextPt) {
              walk.segStart.copy(walk.pos);
              walk.segEnd = nextPt;
              walk.segProgress = 0;
              walk.segLength = Math.max(0.01, walk.segStart.distanceTo(nextPt));
            } else if (walk.kind === 'hire_enter') {
              walk.phase = 'sit_down';
              walk.segStart.copy(walk.pos);
              walk.segEnd = meta.seatPos.clone();
              walk.segProgress = 0;
              walk.segLength = Math.max(
                0.01,
                walk.segStart.distanceTo(meta.seatPos)
              );
            } else {
              walk.segEnd = null;
              walk.phase = 'pause';
              walk.pauseTimer = 3.8;
            }
          } else if (walk.phase === 'return_home') {
            const nextPt = walk.returnQueue.shift();
            if (nextPt) {
              walk.segStart.copy(walk.pos);
              walk.segEnd = nextPt;
              walk.segProgress = 0;
              walk.segLength = Math.max(0.01, walk.segStart.distanceTo(nextPt));
            } else {
              walk.phase = 'sit_down';
              walk.segStart.copy(walk.pos);
              walk.segEnd = meta.seatPos.clone();
              walk.segProgress = 0;
              walk.segLength = Math.max(
                0.01,
                walk.segStart.distanceTo(meta.seatPos)
              );
            }
          } else if (walk.phase === 'sit_down') {
            rig.group.position.copy(meta.seatPos);
            rig.group.rotation.y = meta.seatYaw;
            const done = walk.onDone;
            this.workerWalks.delete(id);
            done?.();
            return;
          }
        }
      }

      rig.group.position.copy(walk.pos);
      if (rig.leftHandProp) rig.leftHandProp.visible = false;
      if (rig.carryFolderProp) rig.carryFolderProp.visible = false;

      if (isWalking) {
        const targetYaw = Math.atan2(_npcMoveDir.x, _npcMoveDir.z);
        let diff = targetYaw - walk.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        walk.yaw += diff * Math.min(1, dt * 12);
        rig.group.rotation.y = walk.yaw;

        const phase = elapsed * 11.5;
        const thighSwing = Math.sin(phase) * 0.68;
        const armSwing = Math.sin(phase) * 0.56;
        rig.bodyGroup.position.y = 0.46 + Math.abs(Math.sin(phase)) * 0.045;
        rig.bodyGroup.rotation.x = THREE.MathUtils.damp(
          rig.bodyGroup.rotation.x,
          0.12,
          12,
          dt
        );
        rig.bodyGroup.rotation.y = THREE.MathUtils.damp(
          rig.bodyGroup.rotation.y,
          Math.sin(phase) * 0.1,
          12,
          dt
        );
        rig.bodyGroup.rotation.z = THREE.MathUtils.damp(
          rig.bodyGroup.rotation.z,
          Math.cos(phase) * 0.04,
          12,
          dt
        );
        rig.leftLeg.rotation.x = THREE.MathUtils.damp(
          rig.leftLeg.rotation.x,
          thighSwing,
          14,
          dt
        );
        rig.rightLeg.rotation.x = THREE.MathUtils.damp(
          rig.rightLeg.rotation.x,
          -thighSwing,
          14,
          dt
        );
        rig.leftShin.rotation.x = THREE.MathUtils.damp(
          rig.leftShin.rotation.x,
          Math.max(0, -Math.sin(phase)) * 0.85,
          14,
          dt
        );
        rig.rightShin.rotation.x = THREE.MathUtils.damp(
          rig.rightShin.rotation.x,
          Math.max(0, Math.sin(phase)) * 0.85,
          14,
          dt
        );
        rig.leftArm.rotation.x = THREE.MathUtils.damp(
          rig.leftArm.rotation.x,
          -armSwing,
          14,
          dt
        );
        rig.leftForearm.rotation.x = THREE.MathUtils.damp(
          rig.leftForearm.rotation.x,
          -1.05,
          14,
          dt
        );
        rig.rightArm.rotation.x = THREE.MathUtils.damp(
          rig.rightArm.rotation.x,
          armSwing,
          14,
          dt
        );
        rig.rightForearm.rotation.x = THREE.MathUtils.damp(
          rig.rightForearm.rotation.x,
          -1.05,
          14,
          dt
        );
        rig.headGroup.rotation.x = -0.12;
      } else {
        // Relaxed standing pause at Pantry / Lounge facility
        rig.bodyGroup.position.y = 0.46 + Math.sin(elapsed * 2.1) * 0.012;
        rig.bodyGroup.rotation.set(0, 0, Math.sin(elapsed * 1.5) * 0.025);
        rig.leftLeg.rotation.x = THREE.MathUtils.damp(
          rig.leftLeg.rotation.x,
          0,
          10,
          dt
        );
        rig.rightLeg.rotation.x = THREE.MathUtils.damp(
          rig.rightLeg.rotation.x,
          0,
          10,
          dt
        );
        rig.leftShin.rotation.x = THREE.MathUtils.damp(
          rig.leftShin.rotation.x,
          0,
          10,
          dt
        );
        rig.rightShin.rotation.x = THREE.MathUtils.damp(
          rig.rightShin.rotation.x,
          0,
          10,
          dt
        );
        rig.leftArm.rotation.x = THREE.MathUtils.damp(
          rig.leftArm.rotation.x,
          -0.08,
          10,
          dt
        );
        rig.leftForearm.rotation.x = THREE.MathUtils.damp(
          rig.leftForearm.rotation.x,
          -0.35,
          10,
          dt
        );
        rig.rightArm.rotation.x = THREE.MathUtils.damp(
          rig.rightArm.rotation.x,
          -0.12,
          10,
          dt
        );
        rig.rightForearm.rotation.x = THREE.MathUtils.damp(
          rig.rightForearm.rotation.x,
          -0.35,
          10,
          dt
        );
        rig.headGroup.rotation.y = Math.sin(elapsed * 0.9) * 0.2;
      }
    });
  }

  private animateWalkerRig(
    rig: CharacterRig,
    pos: THREE.Vector3,
    yaw: number,
    isWalking: boolean,
    elapsed: number,
    dt: number,
    talkPhaseOffset = 0
  ) {
    rig.group.position.copy(pos);
    rig.group.rotation.y = yaw;
    if (isWalking) {
      const phase = elapsed * 11.2 + talkPhaseOffset;
      const thighSwing = Math.sin(phase) * 0.65;
      const armSwing = Math.sin(phase) * 0.52;
      rig.bodyGroup.position.y = 0.46 + Math.abs(Math.sin(phase)) * 0.04;
      rig.bodyGroup.rotation.x = THREE.MathUtils.damp(rig.bodyGroup.rotation.x, 0.1, 12, dt);
      rig.bodyGroup.rotation.y = THREE.MathUtils.damp(rig.bodyGroup.rotation.y, Math.sin(phase) * 0.08, 12, dt);
      rig.bodyGroup.rotation.z = THREE.MathUtils.damp(rig.bodyGroup.rotation.z, Math.cos(phase) * 0.04, 12, dt);
      rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, thighSwing, 14, dt);
      rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -thighSwing, 14, dt);
      rig.leftShin.rotation.x = THREE.MathUtils.damp(rig.leftShin.rotation.x, Math.max(0, -Math.sin(phase)) * 0.85, 14, dt);
      rig.rightShin.rotation.x = THREE.MathUtils.damp(rig.rightShin.rotation.x, Math.max(0, Math.sin(phase)) * 0.85, 14, dt);
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -armSwing, 14, dt);
      rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, -0.9, 14, dt);
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, armSwing, 14, dt);
      rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, -0.9, 14, dt);
      rig.headGroup.rotation.y = THREE.MathUtils.damp(rig.headGroup.rotation.y, 0, 10, dt);
      rig.headGroup.rotation.x = -0.1;
    } else {
      const talk = elapsed * 4.2 + talkPhaseOffset;
      rig.bodyGroup.position.y = 0.46 + Math.sin(elapsed * 2.2 + talkPhaseOffset) * 0.012;
      rig.bodyGroup.rotation.set(0, 0, Math.sin(talk * 0.5) * 0.02);
      rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 12, dt);
      rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 12, dt);
      rig.leftShin.rotation.x = THREE.MathUtils.damp(rig.leftShin.rotation.x, 0, 12, dt);
      rig.rightShin.rotation.x = THREE.MathUtils.damp(rig.rightShin.rotation.x, 0, 12, dt);
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.42, 10, dt);
      rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, -0.82, 10, dt);
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.52 + Math.sin(talk) * 0.2, 10, dt);
      rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, -0.88 + Math.cos(talk) * 0.14, 10, dt);
      rig.headGroup.rotation.y = Math.sin(talk * 0.65) * 0.14;
      rig.headGroup.rotation.x = -0.06 + Math.sin(talk * 1.1) * 0.06;
    }
  }

  private advancePathAgent(
    pos: THREE.Vector3,
    yaw: number,
    segStart: THREE.Vector3,
    segEnd: THREE.Vector3 | null,
    segProgress: number,
    segLength: number,
    queue: THREE.Vector3[],
    speed: number,
    dt: number
  ): {
    segEnd: THREE.Vector3 | null;
    segProgress: number;
    segLength: number;
    yaw: number;
    walking: boolean;
  } {
    if (!segEnd) {
      return { segEnd: null, segProgress: 1, segLength, yaw, walking: false };
    }
    let nextProgress = Math.min(1, segProgress + (speed * dt) / Math.max(0.01, segLength));
    _npcMoveDir.subVectors(segEnd, segStart);
    if (_npcMoveDir.lengthSq() > 0.0001) {
      _npcMoveDir.normalize();
      const targetYaw = Math.atan2(_npcMoveDir.x, _npcMoveDir.z);
      let diff = targetYaw - yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      yaw += diff * Math.min(1, dt * 12);
    }
    pos.lerpVectors(segStart, segEnd, nextProgress);

    let nextEnd: THREE.Vector3 | null = segEnd;
    let nextLen = segLength;
    if (nextProgress >= 1) {
      const nextPt = queue.shift();
      if (nextPt) {
        segStart.copy(pos);
        nextEnd = nextPt;
        nextProgress = 0;
        nextLen = Math.max(0.01, segStart.distanceTo(nextPt));
      } else {
        nextEnd = null;
      }
    }
    return {
      segEnd: nextEnd,
      segProgress: nextProgress,
      segLength: nextLen,
      yaw,
      walking: true,
    };
  }

  private animateSeatedBriefingRig(
    rig: CharacterRig,
    pos: THREE.Vector3,
    yaw: number,
    sitBlend: number,
    elapsed: number,
    dt: number,
    talkPhaseOffset = 0,
    isBriefing = true
  ) {
    rig.group.position.copy(pos);
    let diff = yaw - rig.group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    rig.group.rotation.y += diff * Math.min(1, dt * 10);

    const talk = elapsed * 4.4 + talkPhaseOffset;
    rig.bodyGroup.position.y = THREE.MathUtils.lerp(0.46, 0.38, sitBlend);
    rig.bodyGroup.rotation.x = THREE.MathUtils.damp(rig.bodyGroup.rotation.x, 0.04 * sitBlend, 10, dt);
    rig.bodyGroup.rotation.y = THREE.MathUtils.damp(
      rig.bodyGroup.rotation.y,
      isBriefing ? Math.sin(talk * 0.45) * 0.06 : 0,
      10,
      dt
    );
    rig.bodyGroup.rotation.z = THREE.MathUtils.damp(rig.bodyGroup.rotation.z, 0, 10, dt);

    rig.leftLeg.rotation.x = THREE.MathUtils.lerp(0, -1.45, sitBlend);
    rig.rightLeg.rotation.x = THREE.MathUtils.lerp(0, -1.45, sitBlend);
    rig.leftShin.rotation.x = THREE.MathUtils.lerp(0, 1.45, sitBlend);
    rig.rightShin.rotation.x = THREE.MathUtils.lerp(0, 1.45, sitBlend);

    if (isBriefing) {
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.52, 10, dt);
      rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, -0.82, 10, dt);
      rig.rightArm.rotation.x = THREE.MathUtils.damp(
        rig.rightArm.rotation.x,
        -0.58 + Math.sin(talk) * 0.18,
        10,
        dt
      );
      rig.rightForearm.rotation.x = THREE.MathUtils.damp(
        rig.rightForearm.rotation.x,
        -0.88 + Math.cos(talk) * 0.16,
        10,
        dt
      );
      rig.headGroup.rotation.y = Math.sin(talk * 0.6) * 0.22;
      rig.headGroup.rotation.x = -0.05 + Math.sin(talk * 1.15) * 0.07;
    } else {
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.25, 10, dt);
      rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, -0.55, 10, dt);
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.25, 10, dt);
      rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, -0.55, 10, dt);
      rig.headGroup.rotation.y = THREE.MathUtils.damp(rig.headGroup.rotation.y, 0, 10, dt);
      rig.headGroup.rotation.x = THREE.MathUtils.damp(rig.headGroup.rotation.x, -0.08, 10, dt);
    }
  }

  private updatePmoClientVisit(dt: number, elapsed: number) {
    const state = this.pmoVisitState;
    if (!state) return;

    const claraNpc = this.ambientNpcs.find((n) => n.id === 'clara_ba');
    const claraRoster = AMBIENT_ROSTER.find((a) => a.id === 'clara_ba');
    if (!claraNpc || !claraRoster) {
      this.cancelPmoClientVisit();
      return;
    }

    if (state.phase === 'to_table') {
      const cStep = this.advancePathAgent(
        state.clientPos,
        state.clientYaw,
        state.clientSegStart,
        state.clientSegEnd,
        state.clientSegProgress,
        state.clientSegLength,
        state.clientQueue,
        3.3,
        dt
      );
      state.clientSegEnd = cStep.segEnd;
      state.clientSegProgress = cStep.segProgress;
      state.clientSegLength = cStep.segLength;
      state.clientYaw = cStep.yaw;

      const pStep = this.advancePathAgent(
        state.pmoPos,
        state.pmoYaw,
        state.pmoSegStart,
        state.pmoSegEnd,
        state.pmoSegProgress,
        state.pmoSegLength,
        state.pmoQueue,
        2.9,
        dt
      );
      state.pmoSegEnd = pStep.segEnd;
      state.pmoSegProgress = pStep.segProgress;
      state.pmoSegLength = pStep.segLength;
      state.pmoYaw = pStep.yaw;

      if (!cStep.walking) {
        state.clientYaw = Math.atan2(
          state.clientSeatPos.x - state.clientPos.x,
          state.clientSeatPos.z - state.clientPos.z
        );
      }
      if (!pStep.walking) {
        state.pmoYaw = Math.atan2(
          state.pmoSeatPos.x - state.pmoPos.x,
          state.pmoSeatPos.z - state.pmoPos.z
        );
      }

      this.animateWalkerRig(this.clientRig, state.clientPos, state.clientYaw, cStep.walking, elapsed, dt, 0);
      this.animateWalkerRig(claraNpc.rig, state.pmoPos, state.pmoYaw, pStep.walking, elapsed, dt, 1.8);

      if (!state.clientSegEnd && !state.pmoSegEnd) {
        state.phase = 'sitting';
        state.sitProgress = 0;
      }
    } else if (state.phase === 'sitting') {
      state.sitProgress = Math.min(1, state.sitProgress + dt / 0.45);
      const ease = state.sitProgress * state.sitProgress * (3 - 2 * state.sitProgress);
      state.clientPos.lerpVectors(state.clientApproachPos, state.clientSeatPos, ease);
      state.pmoPos.lerpVectors(state.pmoApproachPos, state.pmoSeatPos, ease);

      this.animateSeatedBriefingRig(
        this.clientRig,
        state.clientPos,
        state.clientSeatYaw,
        ease,
        elapsed,
        dt,
        0,
        false
      );
      this.animateSeatedBriefingRig(
        claraNpc.rig,
        state.pmoPos,
        state.pmoSeatYaw,
        ease,
        elapsed,
        dt,
        1.8,
        false
      );

      if (state.sitProgress >= 1) {
        state.phase = 'briefing';
        state.briefingTimer = 5.0;
        this.pmoBriefingSprite.visible = true;
      }
    } else if (state.phase === 'briefing') {
      state.briefingTimer = Math.max(0, state.briefingTimer - dt);
      const badgeAnchor =
        this.currentTier >= 2 ? MEETING_ROOM_TABLE_POS : PM_DESK_POSITION;
      this.pmoBriefingSprite.position.set(
        badgeAnchor[0],
        2.42 + Math.sin(elapsed * 3.2) * 0.035,
        badgeAnchor[2]
      );
      this.animateSeatedBriefingRig(
        this.clientRig,
        state.clientSeatPos,
        state.clientSeatYaw,
        1,
        elapsed,
        dt,
        0,
        true
      );
      this.animateSeatedBriefingRig(
        claraNpc.rig,
        state.pmoSeatPos,
        state.pmoSeatYaw,
        1,
        elapsed,
        dt,
        1.8,
        true
      );

      if (state.briefingTimer <= 0) {
        this.pmoBriefingSprite.visible = false;
        state.phase = 'standing';
        state.sitProgress = 1;
      }
    } else if (state.phase === 'standing') {
      state.sitProgress = Math.max(0, state.sitProgress - dt / 0.4);
      const ease = state.sitProgress * state.sitProgress * (3 - 2 * state.sitProgress);
      state.clientPos.lerpVectors(state.clientApproachPos, state.clientSeatPos, ease);
      state.pmoPos.lerpVectors(state.pmoApproachPos, state.pmoSeatPos, ease);

      this.animateSeatedBriefingRig(
        this.clientRig,
        state.clientPos,
        state.clientSeatYaw,
        ease,
        elapsed,
        dt,
        0,
        false
      );
      this.animateSeatedBriefingRig(
        claraNpc.rig,
        state.pmoPos,
        state.pmoSeatYaw,
        ease,
        elapsed,
        dt,
        1.8,
        false
      );

      if (state.sitProgress <= 0) {
        state.phase = 'leaving';
        state.clientPos.copy(state.clientApproachPos);
        state.pmoPos.copy(state.pmoApproachPos);

        const exitGoal = new THREE.Vector3(...ENTRANCE_POSITION);
        state.clientQueue = this.navMesh
          .findPath(state.clientPos.x, state.clientPos.z, exitGoal.x, exitGoal.z)
          .map((p) => new THREE.Vector3(p[0], 0, p[2]));
        state.clientSegStart.copy(state.clientPos);
        state.clientSegEnd = state.clientQueue.shift() ?? exitGoal;
        state.clientSegProgress = 0;
        state.clientSegLength = Math.max(0.01, state.clientSegStart.distanceTo(state.clientSegEnd));

        const pmoHome = new THREE.Vector3(...claraRoster.spawnPosition);
        pmoHome.y = 0;
        state.pmoQueue = this.navMesh
          .findPath(state.pmoPos.x, state.pmoPos.z, pmoHome.x, pmoHome.z)
          .map((p) => new THREE.Vector3(p[0], 0, p[2]));
        state.pmoSegStart.copy(state.pmoPos);
        state.pmoSegEnd = state.pmoQueue.shift() ?? pmoHome;
        state.pmoSegProgress = 0;
        state.pmoSegLength = Math.max(0.01, state.pmoSegStart.distanceTo(state.pmoSegEnd));

        if (!state.callbackFired) {
          state.callbackFired = true;
          state.onCompleted();
        }
      }
    } else if (state.phase === 'leaving') {
      const cStep = this.advancePathAgent(
        state.clientPos,
        state.clientYaw,
        state.clientSegStart,
        state.clientSegEnd,
        state.clientSegProgress,
        state.clientSegLength,
        state.clientQueue,
        3.4,
        dt
      );
      state.clientSegEnd = cStep.segEnd;
      state.clientSegProgress = cStep.segProgress;
      state.clientSegLength = cStep.segLength;
      state.clientYaw = cStep.yaw;

      const pStep = this.advancePathAgent(
        state.pmoPos,
        state.pmoYaw,
        state.pmoSegStart,
        state.pmoSegEnd,
        state.pmoSegProgress,
        state.pmoSegLength,
        state.pmoQueue,
        2.9,
        dt
      );
      state.pmoSegEnd = pStep.segEnd;
      state.pmoSegProgress = pStep.segProgress;
      state.pmoSegLength = pStep.segLength;
      state.pmoYaw = pStep.yaw;

      if (cStep.walking) {
        this.animateWalkerRig(this.clientRig, state.clientPos, state.clientYaw, true, elapsed, dt, 0);
      } else {
        this.clientRig.group.visible = false;
      }

      if (pStep.walking) {
        this.animateWalkerRig(claraNpc.rig, state.pmoPos, state.pmoYaw, true, elapsed, dt, 1.8);
      } else {
        claraNpc.rig.group.position.set(...claraRoster.spawnPosition);
        claraNpc.rig.group.rotation.y = claraRoster.facingYaw;
        claraNpc.rig.bodyGroup.position.y = 0.46;
        claraNpc.rig.bodyGroup.rotation.set(0, 0, 0);
        claraNpc.rig.leftLeg.rotation.x = 0;
        claraNpc.rig.rightLeg.rotation.x = 0;
        claraNpc.rig.leftShin.rotation.x = 0;
        claraNpc.rig.rightShin.rotation.x = 0;
      }

      if (!state.clientSegEnd && !state.pmoSegEnd) {
        this.clientRig.group.visible = false;
        this.pmoVisitState = null;
      }
    }
  }

  private updateCoworkersAndEffects(dt: number, elapsed: number) {
    this.updateActiveNpcRelay(dt, elapsed);
    this.updateWorkerStrollsAndHires(dt, elapsed);
    this.updatePmoClientVisit(dt, elapsed);

    // Work / Celebrate animations for seated coworkers
    let idx = 0;
    this.coworkerRigs.forEach((rig, cwId) => {
      idx++;
      if (this.activeNpcRelay?.id === cwId || this.workerWalks.has(cwId)) {
        return;
      }

      if (rig.carryFolderProp) {
        rig.carryFolderProp.visible = false;
      }
      rig.bodyGroup.position.y = THREE.MathUtils.damp(
        rig.bodyGroup.position.y,
        0.38,
        10,
        dt
      );
      rig.bodyGroup.rotation.x = THREE.MathUtils.damp(
        rig.bodyGroup.rotation.x,
        0,
        10,
        dt
      );
      rig.bodyGroup.rotation.y = THREE.MathUtils.damp(
        rig.bodyGroup.rotation.y,
        0,
        10,
        dt
      );
      rig.bodyGroup.rotation.z = THREE.MathUtils.damp(
        rig.bodyGroup.rotation.z,
        0,
        10,
        dt
      );
      rig.leftArm.rotation.y = THREE.MathUtils.damp(
        rig.leftArm.rotation.y,
        0,
        10,
        dt
      );
      rig.leftArm.rotation.z = THREE.MathUtils.damp(
        rig.leftArm.rotation.z,
        0,
        10,
        dt
      );
      rig.rightArm.rotation.y = THREE.MathUtils.damp(
        rig.rightArm.rotation.y,
        0,
        10,
        dt
      );
      rig.rightArm.rotation.z = THREE.MathUtils.damp(
        rig.rightArm.rotation.z,
        0,
        10,
        dt
      );
      rig.leftLeg.rotation.x = THREE.MathUtils.damp(
        rig.leftLeg.rotation.x,
        -1.45,
        10,
        dt
      );
      rig.rightLeg.rotation.x = THREE.MathUtils.damp(
        rig.rightLeg.rotation.x,
        -1.45,
        10,
        dt
      );
      rig.leftShin.rotation.x = THREE.MathUtils.damp(
        rig.leftShin.rotation.x,
        1.45,
        10,
        dt
      );
      rig.rightShin.rotation.x = THREE.MathUtils.damp(
        rig.rightShin.rotation.x,
        1.45,
        10,
        dt
      );

      if (rig.celebrateTimer > 0) {
        rig.celebrateTimer = Math.max(0, rig.celebrateTimer - dt);
        if (rig.leftHandProp) rig.leftHandProp.visible = true;
        rig.leftArm.rotation.x = THREE.MathUtils.damp(
          rig.leftArm.rotation.x,
          -0.45,
          12,
          dt
        );
        rig.leftForearm.rotation.x = THREE.MathUtils.damp(
          rig.leftForearm.rotation.x,
          -0.85,
          12,
          dt
        );
        rig.rightArm.rotation.x = THREE.MathUtils.damp(
          rig.rightArm.rotation.x,
          -1.25 + Math.sin(elapsed * 16) * 0.2,
          14,
          dt
        );
        rig.rightForearm.rotation.x = THREE.MathUtils.damp(
          rig.rightForearm.rotation.x,
          -0.85,
          14,
          dt
        );
        rig.headGroup.rotation.y = Math.sin(elapsed * 10) * 0.18;
        rig.headGroup.rotation.x = -0.12 + Math.sin(elapsed * 8) * 0.08;
      } else {
        const isFocusWorking = this.activeWorkingSet.has(cwId);
        const typeSpeed = isFocusWorking ? 14 : 10;
        const amp = isFocusWorking ? 0.095 : 0.06;
        if (rig.leftHandProp) rig.leftHandProp.visible = false;
        rig.leftArm.rotation.x = THREE.MathUtils.damp(
          rig.leftArm.rotation.x,
          -0.52 + Math.sin(elapsed * typeSpeed + idx) * amp,
          12,
          dt
        );
        rig.leftForearm.rotation.x = THREE.MathUtils.damp(
          rig.leftForearm.rotation.x,
          -0.78 + Math.sin(elapsed * typeSpeed + idx) * (amp + 0.02),
          12,
          dt
        );
        rig.rightArm.rotation.x = THREE.MathUtils.damp(
          rig.rightArm.rotation.x,
          -0.52 + Math.cos(elapsed * typeSpeed + idx) * amp,
          12,
          dt
        );
        rig.rightForearm.rotation.x = THREE.MathUtils.damp(
          rig.rightForearm.rotation.x,
          -0.78 + Math.cos(elapsed * typeSpeed + idx) * (amp + 0.02),
          12,
          dt
        );
        rig.headGroup.rotation.y = Math.sin(elapsed * 0.9 + idx * 1.7) * 0.12;
        rig.headGroup.rotation.x =
          -0.1 + Math.sin(elapsed * 2.1 + idx * 1.3) * 0.04;
      }

      const cwBlinkCycle = (elapsed + idx * 0.85) % 3.5;
      const cwEyeScaleY =
        cwBlinkCycle < 0.14
          ? 1.18 * (0.12 + 0.88 * Math.abs((cwBlinkCycle - 0.07) / 0.07))
          : 1.18;
      rig.leftEye.scale.y = cwEyeScaleY;
      rig.rightEye.scale.y = cwEyeScaleY;
    });

    // Update Floating 3D Progress Bar Sprites above active working NPCs
    for (let i = 0; i < this.progressSprites.length; i++) {
      const sprite = this.progressSprites[i];
      const npcId = this.activeWorkingNpcIds[i];
      if (!sprite.visible || !npcId) continue;
      const workRig = this.coworkerRigs.get(npcId);
      if (workRig) {
        sprite.position.set(
          workRig.group.position.x,
          2.36 + Math.sin(elapsed * 3 + i * 0.8) * 0.03,
          workRig.group.position.z
        );
      }
    }

    // Animate Floating Stat Popups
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

    // Ambient NPC idle / active working animations (BA, IT Support, Network Engineers)
    const showAmbientBadges =
      this.ambientOfficeActive && this.cameraMode === 'playing';
    this.serverAmbientSprite.visible = showAmbientBadges;
    this.itAmbientSprite.visible = showAmbientBadges;

    if (showAmbientBadges) {
      const serverMsg =
        Math.floor(elapsed / 5.5) % 2 === 0
          ? 'Cek Server...'
          : 'Optimasi Jaringan';
      if (serverMsg !== this.lastServerAmbientText) {
        this.lastServerAmbientText = serverMsg;
        this.drawAmbientBadge(
          this.serverAmbientCtx,
          this.serverAmbientCanvas,
          this.serverAmbientTexture,
          serverMsg,
          '#38bdf8'
        );
      }

      const itMsg =
        Math.floor((elapsed + 2.7) / 5.5) % 2 === 0
          ? 'Menangani Tiket IT...'
          : 'Monitoring Sistem';
      if (itMsg !== this.lastItAmbientText) {
        this.lastItAmbientText = itMsg;
        this.drawAmbientBadge(
          this.itAmbientCtx,
          this.itAmbientCanvas,
          this.itAmbientTexture,
          itMsg,
          '#34d399'
        );
      }
    }

    for (let i = 0; i < this.ambientNpcs.length; i++) {
      const npc = this.ambientNpcs[i];
      if (npc.id === 'clara_ba' && this.pmoVisitState) {
        continue;
      }
      const npcBlinkCycle = (elapsed + i * 1.1 + 0.4) % 3.5;
      const npcEyeScaleY =
        npcBlinkCycle < 0.14
          ? 1.18 * (0.12 + 0.88 * Math.abs((npcBlinkCycle - 0.07) / 0.07))
          : 1.18;
      npc.rig.leftEye.scale.y = npcEyeScaleY;
      npc.rig.rightEye.scale.y = npcEyeScaleY;

      if (npc.id === 'dimas_it' && this.ambientOfficeActive) {
        // Seated IT Support: brisk typing + periodic headset call gesture + dual-monitor scanning
        const callCycle = elapsed % 7.5;
        const onHeadsetCall = callCycle > 4.6;
        npc.rig.leftLeg.rotation.x = -1.45;
        npc.rig.rightLeg.rotation.x = -1.45;
        npc.rig.leftShin.rotation.x = 1.45;
        npc.rig.rightShin.rotation.x = 1.45;
        npc.rig.bodyGroup.position.y = 0.38;
        npc.rig.leftArm.rotation.x = THREE.MathUtils.damp(
          npc.rig.leftArm.rotation.x,
          -0.52 + Math.sin(elapsed * 11.5) * 0.07,
          12,
          dt
        );
        npc.rig.leftForearm.rotation.x = THREE.MathUtils.damp(
          npc.rig.leftForearm.rotation.x,
          -0.8 + Math.sin(elapsed * 11.5) * 0.09,
          12,
          dt
        );
        if (onHeadsetCall) {
          npc.rig.rightArm.rotation.x = THREE.MathUtils.damp(
            npc.rig.rightArm.rotation.x,
            -0.98 + Math.sin(elapsed * 5) * 0.04,
            10,
            dt
          );
          npc.rig.rightForearm.rotation.x = THREE.MathUtils.damp(
            npc.rig.rightForearm.rotation.x,
            -1.22,
            10,
            dt
          );
        } else {
          npc.rig.rightArm.rotation.x = THREE.MathUtils.damp(
            npc.rig.rightArm.rotation.x,
            -0.52 + Math.cos(elapsed * 11.5) * 0.07,
            12,
            dt
          );
          npc.rig.rightForearm.rotation.x = THREE.MathUtils.damp(
            npc.rig.rightForearm.rotation.x,
            -0.8 + Math.cos(elapsed * 11.5) * 0.09,
            12,
            dt
          );
        }
        npc.rig.headGroup.rotation.y = Math.sin(elapsed * 1.15) * 0.24;
        npc.rig.headGroup.rotation.x =
          -0.1 + (onHeadsetCall ? Math.sin(elapsed * 6.5) * 0.06 : 0);
      } else if (npc.posture === 'seated') {
        npc.rig.leftLeg.rotation.x = -1.45;
        npc.rig.rightLeg.rotation.x = -1.45;
        npc.rig.leftShin.rotation.x = 1.45;
        npc.rig.rightShin.rotation.x = 1.45;
        npc.rig.leftArm.rotation.x =
          -0.52 + Math.sin(elapsed * 9 + i * 2) * 0.06;
        npc.rig.leftForearm.rotation.x =
          -0.78 + Math.sin(elapsed * 9 + i * 2) * 0.08;
        npc.rig.rightArm.rotation.x =
          -0.52 + Math.cos(elapsed * 9 + i * 2) * 0.06;
        npc.rig.rightForearm.rotation.x =
          -0.78 + Math.cos(elapsed * 9 + i * 2) * 0.08;
        npc.rig.headGroup.rotation.y =
          Math.sin(elapsed * 0.8 + i * 2.1) * 0.14;
        npc.rig.headGroup.rotation.x =
          -0.1 + Math.sin(elapsed * 2.0 + i * 1.6) * 0.04;
      } else if (npc.id === 'dika_net' && this.ambientOfficeActive) {
        // Zone D Server Tech 1: turns toward server rack 1, reaches alternating server blade heights
        npc.rig.leftShin.rotation.x = 0;
        npc.rig.rightShin.rotation.x = 0;
        npc.rig.group.rotation.y =
          npc.baseYaw + Math.sin(elapsed * 0.65) * 0.34;
        npc.rig.bodyGroup.position.y =
          0.46 + Math.sin(elapsed * 2.2) * 0.015;
        npc.rig.bodyGroup.rotation.z = Math.sin(elapsed * 1.4) * 0.03;
        npc.rig.leftArm.rotation.x = THREE.MathUtils.damp(
          npc.rig.leftArm.rotation.x,
          -0.72 + Math.sin(elapsed * 1.6) * 0.32,
          8,
          dt
        );
        npc.rig.leftForearm.rotation.x = THREE.MathUtils.damp(
          npc.rig.leftForearm.rotation.x,
          -0.65 + Math.cos(elapsed * 2.1) * 0.22,
          8,
          dt
        );
        npc.rig.rightArm.rotation.x = THREE.MathUtils.damp(
          npc.rig.rightArm.rotation.x,
          -0.45 + Math.cos(elapsed * 1.3) * 0.16,
          8,
          dt
        );
        npc.rig.rightForearm.rotation.x = THREE.MathUtils.damp(
          npc.rig.rightForearm.rotation.x,
          -0.75,
          8,
          dt
        );
        npc.rig.headGroup.rotation.y = Math.sin(elapsed * 1.1) * 0.24;
        npc.rig.headGroup.rotation.x =
          -0.14 + Math.sin(elapsed * 1.7) * 0.14;
      } else if (npc.id === 'rani_net' && this.ambientOfficeActive) {
        // Zone D Server Tech 2: alternates between typing diagnostic tablet & checking server rack 2 blades
        const inspectPhase = (elapsed + 1.8) % 6.8 > 4.1;
        npc.rig.leftShin.rotation.x = 0;
        npc.rig.rightShin.rotation.x = 0;
        npc.rig.group.rotation.y =
          npc.baseYaw + Math.sin(elapsed * 0.58 + 1.1) * 0.28;
        npc.rig.bodyGroup.position.y =
          0.46 + Math.sin(elapsed * 2.1 + 1.0) * 0.014;
        npc.rig.bodyGroup.rotation.z = Math.sin(elapsed * 1.3 + 0.6) * 0.025;
        if (npc.rig.leftHandProp) npc.rig.leftHandProp.visible = true;
        npc.rig.leftArm.rotation.x = THREE.MathUtils.damp(
          npc.rig.leftArm.rotation.x,
          -0.48,
          10,
          dt
        );
        npc.rig.leftForearm.rotation.x = THREE.MathUtils.damp(
          npc.rig.leftForearm.rotation.x,
          -0.88,
          10,
          dt
        );
        if (inspectPhase) {
          npc.rig.rightArm.rotation.x = THREE.MathUtils.damp(
            npc.rig.rightArm.rotation.x,
            -0.96 + Math.sin(elapsed * 2.8) * 0.14,
            10,
            dt
          );
          npc.rig.rightForearm.rotation.x = THREE.MathUtils.damp(
            npc.rig.rightForearm.rotation.x,
            -0.55,
            10,
            dt
          );
          npc.rig.headGroup.rotation.x = -0.18;
        } else {
          npc.rig.rightArm.rotation.x = THREE.MathUtils.damp(
            npc.rig.rightArm.rotation.x,
            -0.46,
            10,
            dt
          );
          npc.rig.rightForearm.rotation.x = THREE.MathUtils.damp(
            npc.rig.rightForearm.rotation.x,
            -0.92 + Math.sin(elapsed * 9.5) * 0.12,
            12,
            dt
          );
          npc.rig.headGroup.rotation.x = 0.08;
        }
        npc.rig.headGroup.rotation.y = Math.sin(elapsed * 0.95 + 0.5) * 0.2;
      } else if (npc.id === 'clara_it' && this.ambientOfficeActive) {
        // Zone C IT Support: holds tablet in left hand and actively taps support tickets
        npc.rig.leftShin.rotation.x = 0;
        npc.rig.rightShin.rotation.x = 0;
        npc.rig.group.rotation.y =
          npc.baseYaw + Math.sin(elapsed * 0.5) * 0.16;
        npc.rig.bodyGroup.position.y =
          0.46 + Math.sin(elapsed * 2.0 + 0.7) * 0.012;
        npc.rig.bodyGroup.rotation.z = Math.sin(elapsed * 1.4 + 0.4) * 0.02;
        if (npc.rig.leftHandProp) npc.rig.leftHandProp.visible = true;
        npc.rig.leftArm.rotation.x = THREE.MathUtils.damp(
          npc.rig.leftArm.rotation.x,
          -0.46,
          10,
          dt
        );
        npc.rig.leftForearm.rotation.x = THREE.MathUtils.damp(
          npc.rig.leftForearm.rotation.x,
          -0.88,
          10,
          dt
        );
        npc.rig.rightArm.rotation.x = THREE.MathUtils.damp(
          npc.rig.rightArm.rotation.x,
          -0.48,
          10,
          dt
        );
        npc.rig.rightForearm.rotation.x = THREE.MathUtils.damp(
          npc.rig.rightForearm.rotation.x,
          -0.92 + Math.sin(elapsed * 9.0) * 0.11,
          12,
          dt
        );
        npc.rig.headGroup.rotation.y = Math.sin(elapsed * 0.9 + 1.1) * 0.22;
        npc.rig.headGroup.rotation.x =
          0.02 + Math.sin(elapsed * 1.8) * 0.06;
      } else if (npc.id === 'sinta_it' && this.ambientOfficeActive) {
        // Zone C IT Support: periodic headset call gesture + scanning helpdesk monitors
        const sintaCall = (elapsed + 2.2) % 8.0 > 4.8;
        npc.rig.leftShin.rotation.x = 0;
        npc.rig.rightShin.rotation.x = 0;
        npc.rig.group.rotation.y =
          npc.baseYaw + Math.sin(elapsed * 0.55 + 2.0) * 0.18;
        npc.rig.bodyGroup.position.y =
          0.46 + Math.sin(elapsed * 2.1 + 1.4) * 0.012;
        npc.rig.bodyGroup.rotation.z = Math.sin(elapsed * 1.5 + 1.2) * 0.022;
        if (npc.rig.leftHandProp) npc.rig.leftHandProp.visible = true;
        npc.rig.leftArm.rotation.x = -0.35 + Math.sin(elapsed * 1.6) * 0.04;
        npc.rig.leftForearm.rotation.x =
          -0.85 + Math.sin(elapsed * 1.6) * 0.03;
        if (sintaCall) {
          npc.rig.rightArm.rotation.x = THREE.MathUtils.damp(
            npc.rig.rightArm.rotation.x,
            -1.02 + Math.sin(elapsed * 5.2) * 0.04,
            10,
            dt
          );
          npc.rig.rightForearm.rotation.x = THREE.MathUtils.damp(
            npc.rig.rightForearm.rotation.x,
            -1.2,
            10,
            dt
          );
          npc.rig.headGroup.rotation.x =
            -0.1 + Math.sin(elapsed * 6.0) * 0.06;
        } else {
          npc.rig.rightArm.rotation.x = THREE.MathUtils.damp(
            npc.rig.rightArm.rotation.x,
            -0.38 + Math.cos(elapsed * 7.5) * 0.07,
            10,
            dt
          );
          npc.rig.rightForearm.rotation.x = THREE.MathUtils.damp(
            npc.rig.rightForearm.rotation.x,
            -0.78 + Math.cos(elapsed * 7.5) * 0.07,
            10,
            dt
          );
          npc.rig.headGroup.rotation.x =
            -0.1 + Math.sin(elapsed * 1.8) * 0.04;
        }
        npc.rig.headGroup.rotation.y = Math.sin(elapsed * 0.95 + 1.9) * 0.24;
      } else {
        const holdsLeftProp = Boolean(npc.rig.leftHandProp);
        const holdsRightProp = Boolean(npc.rig.rightHandProp);
        npc.rig.group.rotation.y = npc.baseYaw;
        npc.rig.leftShin.rotation.x = 0;
        npc.rig.rightShin.rotation.x = 0;
        npc.rig.bodyGroup.position.y =
          0.46 + Math.sin(elapsed * 2.1 + i * 1.3) * 0.012;
        npc.rig.bodyGroup.rotation.z =
          Math.sin(elapsed * 1.5 + i * 1.2) * 0.022;
        npc.rig.leftArm.rotation.x = holdsLeftProp
          ? -0.35 + Math.sin(elapsed * 1.6 + i) * 0.04
          : -0.06 + Math.sin(elapsed * 1.3 + i * 1.7) * 0.06;
        npc.rig.leftForearm.rotation.x = holdsLeftProp
          ? -0.85 + Math.sin(elapsed * 1.6 + i) * 0.03
          : -0.25 + Math.sin(elapsed * 1.3 + i * 1.7) * 0.04;
        npc.rig.rightArm.rotation.x = holdsRightProp
          ? -0.22 + Math.cos(elapsed * 1.5 + i * 1.1) * 0.06
          : -0.14 + Math.cos(elapsed * 1.5 + i * 1.1) * 0.06;
        npc.rig.rightForearm.rotation.x = holdsRightProp
          ? -0.65 + Math.cos(elapsed * 1.5 + i * 1.1) * 0.04
          : -0.3 + Math.cos(elapsed * 1.5 + i * 1.1) * 0.04;
        npc.rig.headGroup.rotation.y =
          Math.sin(elapsed * 0.85 + i * 1.9) * 0.2;
        npc.rig.headGroup.rotation.x =
          -0.12 + Math.sin(elapsed * 1.9 + i * 1.4) * 0.04;
      }
    }

    // Subtle blinking server rack LEDs in Zone D
    for (let i = 0; i < this.serverLedMaterials.length; i++) {
      const mat = this.serverLedMaterials[i];
      const pulse = Math.sin(elapsed * (3.2 + (i % 5) * 0.7) + i * 1.4) > 0;
      mat.emissiveIntensity = pulse ? 1.5 : 0.35;
    }

    // Beacon bob & spin
    if (this.beaconRing.visible) {
      this.beaconRing.rotation.z = elapsed * 1.8;
      this.beaconRing.position.y = this.beaconBaseY + Math.sin(elapsed * 3.5) * 0.06;
    }

    // Click ring fade
    if (this.clickRingLife > 0) {
      this.clickRingLife = Math.max(0, this.clickRingLife - dt);
      const mat = this.clickRing.material as THREE.MeshBasicMaterial;
      mat.opacity = this.clickRingLife * 1.2;
      const scale = 1 + (0.8 - this.clickRingLife) * 0.8;
      this.clickRing.scale.setScalar(scale);
    } else {
      (this.clickRing.material as THREE.MeshBasicMaterial).opacity = 0;
    }

    // Flying handoff packets
    for (let i = this.activePackets.length - 1; i >= 0; i--) {
      const pkt = this.activePackets[i];
      pkt.progress += dt * 1.75;
      const t = Math.min(1, pkt.progress);
      pkt.mesh.position.lerpVectors(pkt.start, pkt.end, t);
      pkt.mesh.position.y += Math.sin(t * Math.PI) * 1.6;
      pkt.mesh.rotation.y += dt * 7;

      if (t >= 1) {
        this.scene.remove(pkt.mesh);
        pkt.mesh.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.geometry.dispose();
            (child.material as THREE.Material).dispose();
          }
        });
        pkt.onArrive();
        this.activePackets.splice(i, 1);
      }
    }

    // Particle burst pool
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vel.y -= 9.2 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 6;
      p.mesh.rotation.y += dt * 5;
      (p.mesh.material as THREE.MeshBasicMaterial).opacity =
        1 - p.life / p.maxLife;
    }
  }

  private updateCamera(dt: number, elapsed: number) {
    if (this.cameraMode === 'title') {
      // Fixed 3/4 isometric cutaway view scaled cleanly to current office tier
      const bounds = OFFICE_TIER_BOUNDS[this.currentTier];
      const cx = (bounds.minX + bounds.maxX) * 0.5;
      const cz = (bounds.minZ + bounds.maxZ) * 0.5;
      const breath = Math.sin(elapsed * 0.45) * 0.015;
      const isoAngle = Math.PI * 0.25 + breath;
      const radius =
        this.currentTier === 1 ? 23.5 : this.currentTier === 2 ? 29.5 : 34.5;
      const camY =
        this.currentTier === 1 ? 16.2 : this.currentTier === 2 ? 19.6 : 22.8;
      _camGoal.set(
        cx + Math.sin(isoAngle) * radius,
        camY,
        cz + Math.cos(isoAngle) * radius
      );
      _lookGoal.set(cx, 0.9, cz);
      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        _camGoal.x,
        4.0,
        dt
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        _camGoal.y,
        4.0,
        dt
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        _camGoal.z,
        4.0,
        dt
      );
    } else {
      const orbitRadius = 21.6 * this.cameraZoomFactor;
      const horizDist = Math.cos(this.cameraPitchAngle) * orbitRadius;
      const height = 0.9 + Math.sin(this.cameraPitchAngle) * orbitRadius;
      const ox = Math.sin(this.cameraYawOffset) * horizDist;
      const oz = Math.cos(this.cameraYawOffset) * horizDist;

      _camGoal.set(
        this.playerPos.x + ox,
        height,
        this.playerPos.z + oz
      );
      _lookGoal.set(this.playerPos.x, 0.9, this.playerPos.z - 0.35);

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
    }

    const lookDamp = this.cameraMode === 'title' ? 7.0 : 7.5;
    this.currentLookAt.x = THREE.MathUtils.damp(
      this.currentLookAt.x,
      _lookGoal.x,
      lookDamp,
      dt
    );
    this.currentLookAt.y = THREE.MathUtils.damp(
      this.currentLookAt.y,
      _lookGoal.y,
      lookDamp,
      dt
    );
    this.currentLookAt.z = THREE.MathUtils.damp(
      this.currentLookAt.z,
      _lookGoal.z,
      lookDamp,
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
    this.updateCoworkersAndEffects(dt, elapsed);
    this.updateCamera(dt, elapsed);

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public getCurrentNearest(): InteractionTarget | null {
    return this.currentNearest;
  }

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

    this.progressTexture?.dispose();
    this.serverAmbientTexture?.dispose();
    this.itAmbientTexture?.dispose();
    this.pmoBriefingTexture?.dispose();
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
