import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  CharacterClothingStyle,
  CharacterHandProp,
  ChibiHairStyle,
  OfficeTier,
  UpgradeId,
} from '../types/game';
import {
  EXEC_PM_DESK_POS,
  EXEC_PM_SEAT_POS,
  MEETING_ROOM_TABLE_POS,
  OFFICE_TIER_BOUNDS,
  WORKSTATION_SLOTS,
} from '../data/officeData';
import {
  createAreaRugTexture,
  createClipboardTexture,
  createClockFaceTexture,
  createContactShadowTexture,
  createCorkboardTexture,
  createGlassFlowchartTexture,
  createKanbanBoardTexture,
  createMeetingScreenTexture,
  createMonitorScreenTexture,
  createOakWoodTexture,
  createPresentationScreenTexture,
  createWhiteboardTexture,
  woodPlankTexture,
} from './textures';
import { NavBounds, NavColliderBox } from './navmesh';

export interface PropRegistration {
  assetName: string;
  zoneId: string;
  mesh: THREE.Object3D;
  hasCollider: boolean;
  collider?: NavColliderBox;
  waypoint?: { x: number; y: number; z: number; facingRotation: number };
}

export interface CharacterRig {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  headGroup: THREE.Group;
  bodyGroup: THREE.Group;
  leftHandProp?: THREE.Group;
  rightHandProp?: THREE.Group;
  carryFolderProp?: THREE.Group;
  celebrateTimer: number;
}

// Soft matte clay/plastic rounded box geometry (Pixar/chibi diorama style, rounded on all 3 axes)
export function createRoundedBoxGeometry(
  width: number,
  height: number,
  depth: number,
  radius = 0.06,
  segments = 2
): THREE.BufferGeometry {
  const r = Math.min(radius, width * 0.42, height * 0.42, depth * 0.42);
  if (r <= 0.002) {
    return new THREE.BoxGeometry(width, height, depth);
  }
  return new RoundedBoxGeometry(
    width,
    height,
    depth,
    Math.max(1, Math.min(2, segments)),
    r
  );
}

interface SharedCharacterAssets {
  shadowPlaneGeo: THREE.PlaneGeometry;
  thighGeo: THREE.CapsuleGeometry;
  kneeGeo: THREE.SphereGeometry;
  shinGeo: THREE.CapsuleGeometry;
  cuffGeo: THREE.CylinderGeometry;
  shoeGeo: THREE.BufferGeometry;
  torsoGeo: THREE.BufferGeometry;
  neckGeo: THREE.CylinderGeometry;
  shoulderGeo: THREE.SphereGeometry;
  upperArmGeo: THREE.CapsuleGeometry;
  elbowGeo: THREE.SphereGeometry;
  forearmGeo: THREE.CapsuleGeometry;
  palmGeo: THREE.BufferGeometry;
  thumbGeo: THREE.BufferGeometry;
  headGeo: THREE.SphereGeometry;
  earGeo: THREE.SphereGeometry;
  noseGeo: THREE.SphereGeometry;
  cheekGeo: THREE.SphereGeometry;
  eyeGeo: THREE.SphereGeometry;
  glintGeo: THREE.SphereGeometry;
  browGeo: THREE.BufferGeometry;
  smileGeo: THREE.TorusGeometry;
  hairBaseGeo: THREE.SphereGeometry;
  backHairGeo: THREE.SphereGeometry;
  strandGeo: THREE.CapsuleGeometry;
  lanyardGeo: THREE.TorusGeometry;
  badgeGeo: THREE.BufferGeometry;
  badgeTagGeo: THREE.BufferGeometry;
  beltGeo: THREE.BufferGeometry;
  buckleGeo: THREE.BufferGeometry;
  whiteClothMat: THREE.MeshStandardMaterial;
  shoeMat: THREE.MeshStandardMaterial;
  blushMat: THREE.MeshStandardMaterial;
  eyeMat: THREE.MeshStandardMaterial;
  glintMat: THREE.MeshBasicMaterial;
  smileMat: THREE.MeshStandardMaterial;
  beltMat: THREE.MeshStandardMaterial;
  buckleMat: THREE.MeshStandardMaterial;
  placketMat: THREE.MeshStandardMaterial;
}

let sharedCharAssetsCache: SharedCharacterAssets | null = null;

function markShared<T extends THREE.BufferGeometry | THREE.Material>(asset: T): T {
  asset.userData.shared = true;
  return asset;
}

function getSharedCharAssets(): SharedCharacterAssets {
  if (sharedCharAssetsCache) return sharedCharAssetsCache;
  sharedCharAssetsCache = {
    shadowPlaneGeo: markShared(new THREE.PlaneGeometry(1.12, 1.12)),
    thighGeo: markShared(new THREE.CapsuleGeometry(0.098, 0.12, 5, 10)),
    kneeGeo: markShared(new THREE.SphereGeometry(0.085, 10, 10)),
    shinGeo: markShared(new THREE.CapsuleGeometry(0.092, 0.08, 5, 10)),
    cuffGeo: markShared(new THREE.CylinderGeometry(0.112, 0.116, 0.055, 10)),
    shoeGeo: markShared(createRoundedBoxGeometry(0.19, 0.11, 0.27, 0.04, 2)),
    torsoGeo: markShared(createRoundedBoxGeometry(0.54, 0.45, 0.34, 0.14, 2)),
    neckGeo: markShared(new THREE.CylinderGeometry(0.082, 0.108, 0.14, 10)),
    shoulderGeo: markShared(new THREE.SphereGeometry(0.088, 10, 10)),
    upperArmGeo: markShared(new THREE.CapsuleGeometry(0.082, 0.13, 5, 10)),
    elbowGeo: markShared(new THREE.SphereGeometry(0.072, 10, 10)),
    forearmGeo: markShared(new THREE.CapsuleGeometry(0.074, 0.11, 5, 10)),
    palmGeo: markShared(createRoundedBoxGeometry(0.086, 0.1, 0.092, 0.036, 2)),
    thumbGeo: markShared(createRoundedBoxGeometry(0.036, 0.054, 0.038, 0.016, 2)),
    headGeo: markShared(new THREE.SphereGeometry(0.285, 18, 16)),
    earGeo: markShared(new THREE.SphereGeometry(0.058, 8, 8)),
    noseGeo: markShared(new THREE.SphereGeometry(0.032, 8, 8)),
    cheekGeo: markShared(new THREE.SphereGeometry(0.042, 8, 8)),
    eyeGeo: markShared(new THREE.SphereGeometry(0.034, 10, 10)),
    glintGeo: markShared(new THREE.SphereGeometry(0.011, 6, 6)),
    browGeo: markShared(createRoundedBoxGeometry(0.068, 0.016, 0.016, 0.006, 1)),
    smileGeo: markShared(new THREE.TorusGeometry(0.036, 0.008, 5, 10, Math.PI)),
    hairBaseGeo: markShared(
      new THREE.SphereGeometry(0.302, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.58)
    ),
    backHairGeo: markShared(new THREE.SphereGeometry(0.285, 14, 12)),
    strandGeo: markShared(new THREE.CapsuleGeometry(0.044, 0.095, 4, 8)),
    lanyardGeo: markShared(new THREE.TorusGeometry(0.115, 0.014, 5, 12, Math.PI)),
    badgeGeo: markShared(createRoundedBoxGeometry(0.1, 0.125, 0.035, 0.012, 1)),
    badgeTagGeo: markShared(createRoundedBoxGeometry(0.07, 0.05, 0.015, 0.006, 1)),
    beltGeo: markShared(createRoundedBoxGeometry(0.556, 0.05, 0.356, 0.02, 1)),
    buckleGeo: markShared(createRoundedBoxGeometry(0.082, 0.06, 0.03, 0.008, 1)),
    whiteClothMat: markShared(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.72,
        metalness: 0.03,
      })
    ),
    shoeMat: markShared(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.45,
        metalness: 0.1,
      })
    ),
    blushMat: markShared(
      new THREE.MeshStandardMaterial({
        color: 0xfda4af,
        roughness: 0.72,
        metalness: 0.02,
      })
    ),
    eyeMat: markShared(
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.18,
        metalness: 0.1,
      })
    ),
    glintMat: markShared(new THREE.MeshBasicMaterial({ color: 0xffffff })),
    smileMat: markShared(
      new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.5 })
    ),
    beltMat: markShared(
      new THREE.MeshStandardMaterial({
        color: 0x4a3222,
        roughness: 0.55,
        metalness: 0.08,
      })
    ),
    buckleMat: markShared(
      new THREE.MeshStandardMaterial({
        color: 0xd1d5db,
        roughness: 0.24,
        metalness: 0.76,
      })
    ),
    placketMat: markShared(
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 })
    ),
  };
  return sharedCharAssetsCache;
}

export function createCharacterModel(options: {
  shirtColor: number;
  pantsColor?: number;
  vestColor?: number;
  clothingStyle?: CharacterClothingStyle;
  accentColor: number;
  hairColor: number;
  skinColor: number;
  isPlayer?: boolean;
  hairStyle?: ChibiHairStyle;
  hasRoundGlasses?: boolean;
  headsetPlacement?: 'head' | 'neck';
  headsetColor?: number;
  hasBlueCableCoil?: boolean;
  hasCrossbodyBag?: boolean;
  leftHandProp?: CharacterHandProp;
  anisotropy?: number;
  shadowTex: THREE.Texture;
}): CharacterRig {
  const shared = getSharedCharAssets();
  const group = new THREE.Group();

  const shadowMat = new THREE.MeshBasicMaterial({
    map: options.shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.42,
  });
  const shadowPlane = new THREE.Mesh(shared.shadowPlaneGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.015;
  group.add(shadowPlane);

  const pantsMat = new THREE.MeshStandardMaterial({
    color: options.pantsColor ?? 0x334155,
    roughness: 0.78,
    metalness: 0.05,
  });
  const shoeMat = shared.shoeMat;
  const shirtMat = new THREE.MeshStandardMaterial({
    color: options.shirtColor,
    roughness: 0.75,
    metalness: 0.05,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: options.accentColor,
    roughness: 0.48,
    metalness: 0.18,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: options.skinColor,
    roughness: 0.62,
    metalness: 0.03,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: options.hairColor,
    roughness: 0.78,
    metalness: 0.04,
  });

  const makeLeg = (xOffset: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, 0.46, 0);

    // Thigh segment (hip -> knee at y = -0.24)
    const thighMesh = new THREE.Mesh(shared.thighGeo, pantsMat);
    thighMesh.position.y = -0.11;
    thighMesh.castShadow = true;
    legPivot.add(thighMesh);

    // Knee joint pivot (smooth knee sphere + shin + rolled cuff + shoe)
    const shinPivot = new THREE.Group();
    shinPivot.position.set(0, -0.24, 0);
    legPivot.add(shinPivot);

    const kneeJoint = new THREE.Mesh(shared.kneeGeo, pantsMat);
    shinPivot.add(kneeJoint);

    const shinMesh = new THREE.Mesh(shared.shinGeo, pantsMat);
    shinMesh.position.y = -0.07;
    shinPivot.add(shinMesh);

    // Rolled pants cuff above shoe
    const cuff = new THREE.Mesh(shared.cuffGeo, pantsMat);
    cuff.position.y = -0.105;
    shinPivot.add(cuff);

    const shoe = new THREE.Mesh(shared.shoeGeo, shoeMat);
    shoe.position.set(0, -0.165, 0.05);
    shoe.castShadow = true;
    shinPivot.add(shoe);

    return { legPivot, shinPivot };
  };

  const leftLegParts = makeLeg(-0.145);
  const rightLegParts = makeLeg(0.145);
  const leftLeg = leftLegParts.legPivot;
  const rightLeg = rightLegParts.legPivot;
  const leftShin = leftLegParts.shinPivot;
  const rightShin = rightLegParts.shinPivot;
  group.add(leftLeg, rightLeg);

  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, 0.46, 0);
  group.add(bodyGroup);

  const torso = new THREE.Mesh(shared.torsoGeo, shirtMat);
  torso.position.y = 0.225;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  const style: CharacterClothingStyle =
    options.clothingStyle ??
    (options.isPlayer
      ? 'blazer'
      : options.vestColor !== undefined
        ? 'vest'
        : 'shirt');

  const whiteClothMat = shared.whiteClothMat;

  // Outer field vest (Dika & Rani)
  if (options.vestColor !== undefined) {
    const vestMat = new THREE.MeshStandardMaterial({
      color: options.vestColor,
      roughness: 0.74,
      metalness: 0.04,
    });
    const vestBack = new THREE.Mesh(
      createRoundedBoxGeometry(0.57, 0.42, 0.2, 0.08, 2),
      vestMat
    );
    vestBack.position.set(0, 0.22, -0.09);
    vestBack.castShadow = true;
    vestBack.receiveShadow = true;
    bodyGroup.add(vestBack);

    [-0.17, 0.17].forEach((vx) => {
      const vestPanel = new THREE.Mesh(
        createRoundedBoxGeometry(0.21, 0.42, 0.24, 0.07, 2),
        vestMat
      );
      vestPanel.position.set(vx, 0.22, 0.065);
      bodyGroup.add(vestPanel);

      const pocket = new THREE.Mesh(
        createRoundedBoxGeometry(0.1, 0.075, 0.025, 0.01, 1),
        vestMat
      );
      pocket.position.set(vx * 0.95, 0.13, 0.185);
      bodyGroup.add(pocket);
    });
  }

  // Smooth tapered neck connecting torso cleanly to head
  const neck = new THREE.Mesh(shared.neckGeo, skinMat);
  neck.position.set(0, 0.468, 0.008);
  bodyGroup.add(neck);

  // Layered Collar & V-Neck Opening Details merging cleanly toward shoulders
  if (style === 'blazer') {
    const innerShirt = new THREE.Mesh(
      createRoundedBoxGeometry(0.175, 0.34, 0.045, 0.018, 2),
      whiteClothMat
    );
    innerShirt.position.set(0, 0.27, 0.155);

    const collarBack = new THREE.Mesh(
      new THREE.TorusGeometry(0.118, 0.025, 8, 16, Math.PI * 1.15),
      shirtMat
    );
    collarBack.rotation.x = Math.PI * 0.48;
    collarBack.rotation.z = Math.PI * 0.925;
    collarBack.position.set(0, 0.442, -0.01);
    bodyGroup.add(collarBack);

    [-0.072, 0.072].forEach((cx) => {
      const collarTab = new THREE.Mesh(
        createRoundedBoxGeometry(0.108, 0.048, 0.095, 0.018, 2),
        whiteClothMat
      );
      collarTab.position.set(cx, 0.438, 0.075);
      collarTab.rotation.set(0.24, cx < 0 ? 0.34 : -0.34, cx < 0 ? -0.26 : 0.26);
      bodyGroup.add(collarTab);
    });

    const lapelMat = new THREE.MeshStandardMaterial({
      color: 0x2c4578,
      roughness: 0.7,
      metalness: 0.06,
    });
    [-0.095, 0.095].forEach((lx) => {
      const lapel = new THREE.Mesh(
        createRoundedBoxGeometry(0.078, 0.27, 0.032, 0.012, 2),
        lapelMat
      );
      lapel.position.set(lx, 0.3, 0.168);
      lapel.rotation.z = lx < 0 ? 0.2 : -0.2;
      bodyGroup.add(lapel);
    });

    const seamLine = new THREE.Mesh(
      createRoundedBoxGeometry(0.016, 0.18, 0.02, 0.004, 2),
      lapelMat
    );
    seamLine.position.set(0, 0.12, 0.172);
    bodyGroup.add(innerShirt, seamLine);
  } else if (style === 'hoodie') {
    const hoodRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.205, 0.044, 8, 20),
      shirtMat
    );
    hoodRim.rotation.x = Math.PI * 0.48;
    hoodRim.position.set(0, 0.448, -0.015);
    bodyGroup.add(hoodRim);

    [-0.055, 0.055].forEach((dx) => {
      const cord = new THREE.Mesh(
        new THREE.CylinderGeometry(0.01, 0.01, 0.15, 6),
        whiteClothMat
      );
      cord.position.set(dx, 0.33, 0.178);
      bodyGroup.add(cord);
    });
  } else {
    // Collared shirt or inner shirt under field vest with smooth V-neck collar wrap
    const vCollar = new THREE.Mesh(
      createRoundedBoxGeometry(0.145, 0.17, 0.042, 0.016, 2),
      whiteClothMat
    );
    vCollar.position.set(0, 0.36, 0.155);
    bodyGroup.add(vCollar);

    const collarMat = style === 'vest' ? whiteClothMat : shirtMat;
    const collarBack = new THREE.Mesh(
      new THREE.TorusGeometry(0.116, 0.024, 8, 16, Math.PI * 1.15),
      collarMat
    );
    collarBack.rotation.x = Math.PI * 0.48;
    collarBack.rotation.z = Math.PI * 0.925;
    collarBack.position.set(0, 0.442, -0.01);
    bodyGroup.add(collarBack);

    [-0.072, 0.072].forEach((cx) => {
      const tab = new THREE.Mesh(
        createRoundedBoxGeometry(0.108, 0.048, 0.095, 0.018, 2),
        collarMat
      );
      tab.position.set(cx, 0.438, 0.075);
      tab.rotation.set(0.24, cx < 0 ? 0.34 : -0.34, cx < 0 ? -0.26 : 0.26);
      bodyGroup.add(tab);
    });

    const placket = new THREE.Mesh(
      createRoundedBoxGeometry(0.018, 0.34, 0.018, 0.005, 1),
      shared.placketMat
    );
    placket.position.set(0, 0.21, 0.172);
    bodyGroup.add(placket);
  }

  // Lanyard strap around neck + ID badge
  const lanyard = new THREE.Mesh(shared.lanyardGeo, accentMat);
  lanyard.rotation.z = Math.PI;
  lanyard.position.set(0, 0.415, 0.165);
  bodyGroup.add(lanyard);

  // Waist belt with metallic silver buckle (y = 0.04 on bodyGroup)
  if (style !== 'hoodie') {
    const belt = new THREE.Mesh(shared.beltGeo, shared.beltMat);
    belt.position.set(0, 0.04, 0);
    const buckle = new THREE.Mesh(shared.buckleGeo, shared.buckleMat);
    buckle.position.set(0, 0.04, 0.174);
    bodyGroup.add(belt, buckle);
  }

  // Crossbody brown sling bag (Clara BA, Dimas, Clara IT, Sinta)
  if (options.hasCrossbodyBag) {
    const bagMat = new THREE.MeshStandardMaterial({
      color: 0x5c3a21,
      roughness: 0.65,
      metalness: 0.06,
    });
    const strap = new THREE.Mesh(
      createRoundedBoxGeometry(0.055, 0.44, 0.37, 0.02, 1),
      bagMat
    );
    strap.position.set(-0.02, 0.23, 0);
    strap.rotation.z = 0.56;
    const pouch = new THREE.Mesh(
      createRoundedBoxGeometry(0.13, 0.2, 0.24, 0.04, 2),
      bagMat
    );
    pouch.position.set(-0.28, 0.09, 0.05);
    pouch.castShadow = true;
    bodyGroup.add(strap, pouch);
  }

  const badge = new THREE.Mesh(shared.badgeGeo, whiteClothMat);
  badge.position.set(0.08, 0.23, 0.182);
  const badgeTag = new THREE.Mesh(shared.badgeTagGeo, accentMat);
  badgeTag.position.set(0.08, 0.21, 0.198);
  bodyGroup.add(badge, badgeTag);

  // Headphone worn around neck (Arga dark, Alya white-pink)
  if (options.headsetPlacement === 'neck') {
    const cupColor = options.headsetColor ?? 0x334155;
    const isPink = cupColor === 0xf472b6;
    const hsBandMat = new THREE.MeshStandardMaterial({
      color: isPink ? 0xf8fafc : 0x334155,
      roughness: 0.42,
      metalness: 0.2,
    });
    const hsCupMat = new THREE.MeshStandardMaterial({
      color: cupColor,
      roughness: 0.45,
      metalness: 0.18,
    });
    const neckBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.205, 0.026, 8, 18, Math.PI * 1.25),
      hsBandMat
    );
    neckBand.rotation.x = Math.PI * 0.52;
    neckBand.rotation.z = -Math.PI * 0.125;
    neckBand.position.set(0, 0.46, 0.02);
    bodyGroup.add(neckBand);

    [-0.17, 0.17].forEach((cx) => {
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.056, 0.056, 0.045, 10),
        hsCupMat
      );
      cup.rotation.z = Math.PI / 2;
      cup.rotation.y = cx < 0 ? 0.35 : -0.35;
      cup.position.set(cx, 0.42, 0.15);
      bodyGroup.add(cup);
    });
  }

  let leftHandProp: THREE.Group | undefined;
  let rightHandProp: THREE.Group | undefined;
  let carryFolderProp: THREE.Group | undefined;

  const buildLeftHandProp = (propKind: CharacterHandProp): THREE.Group => {
    const propGroup = new THREE.Group();
    if (propKind === 'tablet') {
      propGroup.position.set(0.08, -0.17, 0.11);
      propGroup.rotation.set(-0.28, 0.24, -0.1);
      const body = new THREE.Mesh(
        createRoundedBoxGeometry(0.22, 0.28, 0.018, 0.008, 2),
        new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          roughness: 0.38,
          metalness: 0.25,
        })
      );
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.18, 0.24),
        new THREE.MeshStandardMaterial({
          color: 0x334155,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.28,
          roughness: 0.2,
        })
      );
      screen.position.z = -0.01;
      screen.rotation.y = Math.PI;
      propGroup.add(body, screen);
    } else if (propKind === 'laptop') {
      propGroup.position.set(0.1, -0.17, 0.11);
      propGroup.rotation.set(0.18, 0.2, 0);
      const metalMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.35,
        metalness: 0.35,
      });
      const base = new THREE.Mesh(
        createRoundedBoxGeometry(0.24, 0.016, 0.18, 0.007, 2),
        metalMat
      );
      const lid = new THREE.Mesh(
        createRoundedBoxGeometry(0.24, 0.17, 0.014, 0.007, 2),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4 })
      );
      lid.position.set(0, 0.085, 0.08);
      lid.rotation.x = 0.25;
      const screenTex = createMonitorScreenTexture(
        'code_badge',
        options.anisotropy ?? 4
      );
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.21, 0.14),
        new THREE.MeshStandardMaterial({
          map: screenTex,
          emissive: 0xffffff,
          emissiveMap: screenTex,
          emissiveIntensity: 0.42,
        })
      );
      screen.position.set(0, 0.085, 0.071);
      screen.rotation.x = 0.25;
      screen.rotation.y = Math.PI;
      propGroup.add(base, lid, screen);
    } else if (propKind === 'clipboard') {
      propGroup.position.set(0.08, -0.17, 0.1);
      propGroup.rotation.set(-0.24, 0.2, -0.08);
      const board = new THREE.Mesh(
        createRoundedBoxGeometry(0.21, 0.27, 0.016, 0.007, 2),
        new THREE.MeshStandardMaterial({ color: 0x8c5a3c, roughness: 0.68 })
      );
      const paper = new THREE.Mesh(
        createRoundedBoxGeometry(0.17, 0.21, 0.008, 0.003, 2),
        whiteClothMat
      );
      paper.position.z = -0.009;
      const clip = new THREE.Mesh(
        createRoundedBoxGeometry(0.07, 0.028, 0.022, 0.006, 2),
        new THREE.MeshStandardMaterial({
          color: 0x94a3b8,
          metalness: 0.6,
          roughness: 0.3,
        })
      );
      clip.position.set(0, 0.12, -0.006);
      propGroup.add(board, paper, clip);
    } else {
      // takeaway coffee_cup (Sinta)
      propGroup.position.set(0.02, -0.16, 0.08);
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.036, 0.125, 14),
        new THREE.MeshStandardMaterial({ color: 0xa17652, roughness: 0.72 })
      );
      const sleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(0.047, 0.042, 0.05, 14),
        whiteClothMat
      );
      const lid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.052, 0.052, 0.022, 14),
        whiteClothMat
      );
      lid.position.y = 0.07;
      propGroup.add(cup, sleeve, lid);
    }
    return propGroup;
  };

  const makeArm = (xOffset: number, side: 'left' | 'right') => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xOffset, 0.41, 0);

    // Smooth shoulder joint sphere (radius 0.088) bridging torso & upper arm
    const shoulderJoint = new THREE.Mesh(shared.shoulderGeo, shirtMat);
    armPivot.add(shoulderJoint);

    // Upper arm segment (shoulder -> elbow at y = -0.22)
    const upperArm = new THREE.Mesh(shared.upperArmGeo, shirtMat);
    upperArm.position.y = -0.105;
    upperArm.castShadow = true;
    armPivot.add(upperArm);

    // Elbow joint pivot (smooth elbow sphere + forearm + soft hand + held prop)
    const forearmPivot = new THREE.Group();
    forearmPivot.position.set(0, -0.22, 0);
    armPivot.add(forearmPivot);

    const elbowJoint = new THREE.Mesh(shared.elbowGeo, shirtMat);
    forearmPivot.add(elbowJoint);

    const forearmMesh = new THREE.Mesh(shared.forearmGeo, shirtMat);
    forearmMesh.position.y = -0.08;
    forearmPivot.add(forearmMesh);

    // Soft rounded fist/mitt hand with cute thumb
    const handGroup = new THREE.Group();
    handGroup.position.y = -0.178;
    const palm = new THREE.Mesh(shared.palmGeo, skinMat);
    const thumb = new THREE.Mesh(shared.thumbGeo, skinMat);
    thumb.position.set(side === 'left' ? 0.036 : -0.036, 0.012, 0.034);
    thumb.rotation.set(-0.35, 0, side === 'left' ? -0.34 : 0.34);
    handGroup.add(palm, thumb);
    forearmPivot.add(handGroup);

    if (side === 'left' && options.leftHandProp) {
      leftHandProp = buildLeftHandProp(options.leftHandProp);
      forearmPivot.add(leftHandProp);
    }

    if (side === 'right') {
      if (options.hasBlueCableCoil) {
        const coilMat = new THREE.MeshStandardMaterial({
          color: 0x3b82f6,
          roughness: 0.45,
          metalness: 0.08,
        });
        const coilHolder = new THREE.Group();
        coilHolder.position.set(0.04, -0.16, 0.07);
        coilHolder.rotation.z = Math.PI * 0.42;
        for (let i = 0; i < 3; i++) {
          const loop = new THREE.Mesh(
            new THREE.TorusGeometry(0.115 - i * 0.008, 0.022, 6, 14),
            coilMat
          );
          loop.position.z = (i - 1) * 0.026;
          coilHolder.add(loop);
        }
        rightHandProp = coilHolder;
        forearmPivot.add(coilHolder);
      }

      // Glowing project blueprint folder carried during relay handoffs
      const folderGroup = new THREE.Group();
      folderGroup.position.set(-0.04, -0.17, 0.14);
      folderGroup.rotation.set(0.28, 0.15, -0.08);
      const folderCover = new THREE.Mesh(
        createRoundedBoxGeometry(0.26, 0.034, 0.21, 0.01, 1),
        new THREE.MeshStandardMaterial({
          color: 0x0ea5e9,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.72,
          roughness: 0.26,
          metalness: 0.12,
        })
      );
      const blueprintSheet = new THREE.Mesh(
        createRoundedBoxGeometry(0.22, 0.014, 0.17, 0.005, 1),
        new THREE.MeshStandardMaterial({
          color: 0xf8fafc,
          emissive: 0xe0f2fe,
          emissiveIntensity: 0.45,
          roughness: 0.4,
        })
      );
      blueprintSheet.position.set(0, 0.018, 0.012);
      const goldBand = new THREE.Mesh(
        createRoundedBoxGeometry(0.27, 0.042, 0.048, 0.008, 1),
        new THREE.MeshStandardMaterial({
          color: 0xfbbf24,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.48,
          roughness: 0.25,
          metalness: 0.45,
        })
      );
      folderGroup.add(folderCover, blueprintSheet, goldBand);
      folderGroup.visible = false;
      carryFolderProp = folderGroup;
      forearmPivot.add(folderGroup);
    }

    return { armPivot, forearmPivot };
  };

  const leftArmParts = makeArm(-0.28, 'left');
  const rightArmParts = makeArm(0.28, 'right');
  const leftArm = leftArmParts.armPivot;
  const rightArm = rightArmParts.armPivot;
  const leftForearm = leftArmParts.forearmPivot;
  const rightForearm = rightArmParts.forearmPivot;
  bodyGroup.add(leftArm, rightArm);

  // Expressive Chibi Head Group (chunky Pixar-style 1 : 1.8 toy proportion, tilted slightly up for isometric camera)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.5, 0);
  headGroup.rotation.x = -0.12;
  headGroup.scale.set(1.26, 1.22, 1.26);
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(shared.headGeo, skinMat);
  head.scale.set(1.04, 0.98, 1.0);
  head.position.y = 0.255;
  head.castShadow = true;
  head.receiveShadow = true;
  headGroup.add(head);

  // Soft chibi ears
  [-0.28, 0.28].forEach((ex) => {
    const ear = new THREE.Mesh(shared.earGeo, skinMat);
    ear.scale.set(0.65, 1.0, 0.8);
    ear.position.set(ex, 0.245, -0.01);
    headGroup.add(ear);
  });

  // Cute button nose
  const nose = new THREE.Mesh(shared.noseGeo, skinMat);
  nose.position.set(0, 0.23, 0.285);
  headGroup.add(nose);

  // Rosy cheek blushes
  [-0.145, 0.145].forEach((bx) => {
    const cheek = new THREE.Mesh(shared.cheekGeo, shared.blushMat);
    cheek.scale.set(1.2, 0.75, 0.45);
    cheek.position.set(bx, 0.205, 0.242);
    headGroup.add(cheek);
  });

  // Expressive eyes with glossy white catchlights (child of eye for blink sync) + soft eyebrows
  let leftEye!: THREE.Mesh;
  let rightEye!: THREE.Mesh;
  [-0.095, 0.095].forEach((ex) => {
    const eye = new THREE.Mesh(shared.eyeGeo, shared.eyeMat);
    eye.scale.set(1.0, 1.18, 0.75);
    eye.position.set(ex, 0.268, 0.262);
    const glint = new THREE.Mesh(shared.glintGeo, shared.glintMat);
    glint.position.set(0.011, 0.012, 0.032);
    eye.add(glint);

    if (ex < 0) leftEye = eye;
    else rightEye = eye;

    const brow = new THREE.Mesh(shared.browGeo, hairMat);
    brow.position.set(ex, 0.335, 0.26);
    brow.rotation.z = ex < 0 ? 0.08 : -0.08;
    headGroup.add(eye, brow);
  });

  // Friendly curved smile
  const smile = new THREE.Mesh(shared.smileGeo, shared.smileMat);
  smile.position.set(0, 0.175, 0.268);
  smile.rotation.z = Math.PI;
  headGroup.add(smile);

  // Voluminous Multi-Part Chibi Hair with Layered Bangs
  const hairStyle = options.hairStyle ?? 'short_quiff';
  const hairBase = new THREE.Mesh(shared.hairBaseGeo, hairMat);
  hairBase.position.set(0, 0.285, -0.02);
  hairBase.rotation.x = -0.22;
  hairBase.castShadow = true;
  headGroup.add(hairBase);

  const backHair = new THREE.Mesh(shared.backHairGeo, hairMat);
  backHair.scale.set(1.04, 0.92, 0.8);
  backHair.position.set(0, 0.25, -0.09);
  backHair.castShadow = true;
  headGroup.add(backHair);

  const addForeheadStrand = (
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    sx: number,
    sy: number,
    sz: number
  ) => {
    const strand = new THREE.Mesh(shared.strandGeo, hairMat);
    strand.scale.set(sx, sy, sz);
    strand.position.set(x, y, z);
    strand.rotation.set(rx, ry, rz);
    headGroup.add(strand);
  };

  if (hairStyle === 'short_quiff') {
    const quiff = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 12, 10),
      hairMat
    );
    quiff.scale.set(1.38, 0.68, 1.08);
    quiff.position.set(0.03, 0.515, 0.1);
    quiff.rotation.x = 0.24;

    // Layered swept bangs across forehead & crown waves
    addForeheadStrand(-0.15, 0.415, 0.215, 0.35, -0.25, 0.55, 0.95, 1.0, 0.72);
    addForeheadStrand(-0.075, 0.445, 0.245, 0.48, -0.1, 0.38, 1.05, 1.1, 0.75);
    addForeheadStrand(0.015, 0.465, 0.25, 0.52, 0.08, 0.22, 1.05, 1.15, 0.78);
    addForeheadStrand(0.095, 0.45, 0.238, 0.46, 0.18, -0.34, 1.0, 1.05, 0.74);
    addForeheadStrand(0.165, 0.415, 0.205, 0.34, 0.3, -0.56, 0.92, 0.95, 0.7);
    addForeheadStrand(-0.06, 0.545, 0.02, 1.25, 0, 0.2, 1.15, 1.3, 0.8);
    addForeheadStrand(0.07, 0.545, 0.01, 1.25, 0, -0.22, 1.15, 1.3, 0.8);

    const lockL = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 10, 10),
      hairMat
    );
    lockL.scale.set(0.82, 1.15, 0.75);
    lockL.position.set(-0.22, 0.34, 0.12);
    const lockR = lockL.clone();
    lockR.position.x = 0.22;
    headGroup.add(quiff, lockL, lockR);
  } else if (hairStyle === 'parted_soft') {
    [-0.085, 0.085].forEach((fx) => {
      const bang = new THREE.Mesh(
        new THREE.SphereGeometry(0.105, 12, 10),
        hairMat
      );
      bang.scale.set(1.05, 0.7, 0.85);
      bang.position.set(fx, 0.46, 0.16);
      bang.rotation.z = fx < 0 ? 0.25 : -0.25;
      bang.castShadow = true;
      headGroup.add(bang);
    });
    // Layered parted bangs fanning from center part
    addForeheadStrand(-0.175, 0.395, 0.21, 0.28, -0.3, 0.48, 0.92, 1.05, 0.72);
    addForeheadStrand(-0.105, 0.43, 0.245, 0.42, -0.18, 0.34, 0.96, 1.1, 0.74);
    addForeheadStrand(-0.038, 0.455, 0.255, 0.5, -0.08, 0.24, 0.9, 1.05, 0.72);
    addForeheadStrand(0.038, 0.455, 0.255, 0.5, 0.08, -0.24, 0.9, 1.05, 0.72);
    addForeheadStrand(0.105, 0.43, 0.245, 0.42, 0.18, -0.34, 0.96, 1.1, 0.74);
    addForeheadStrand(0.175, 0.395, 0.21, 0.28, 0.3, -0.48, 0.92, 1.05, 0.72);
  } else if (hairStyle === 'bob_ponytail') {
    const sideL = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 12, 12),
      hairMat
    );
    sideL.scale.set(0.75, 1.35, 0.95);
    sideL.position.set(-0.23, 0.25, 0.02);
    const sideR = sideL.clone();
    sideR.position.x = 0.23;

    // Layered fringed bangs across forehead
    addForeheadStrand(-0.155, 0.405, 0.22, 0.32, -0.25, 0.36, 0.9, 1.05, 0.72);
    addForeheadStrand(-0.075, 0.435, 0.25, 0.45, -0.1, 0.16, 0.95, 1.05, 0.74);
    addForeheadStrand(0, 0.445, 0.258, 0.48, 0, 0, 0.98, 1.05, 0.74);
    addForeheadStrand(0.075, 0.435, 0.25, 0.45, 0.1, -0.16, 0.95, 1.05, 0.74);
    addForeheadStrand(0.155, 0.405, 0.22, 0.32, 0.25, -0.36, 0.9, 1.05, 0.72);

    const ponytail = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.095, 0.18, 6, 12),
      hairMat
    );
    ponytail.position.set(0, 0.24, -0.34);
    ponytail.rotation.x = 0.38;
    ponytail.castShadow = true;
    const tie = new THREE.Mesh(
      new THREE.TorusGeometry(0.075, 0.018, 8, 16),
      accentMat
    );
    tie.position.set(0, 0.32, -0.29);
    headGroup.add(sideL, sideR, ponytail, tie);
  } else {
    // bun_bangs with layered arched bangs & side curls
    addForeheadStrand(-0.155, 0.405, 0.218, 0.32, -0.25, 0.38, 0.9, 1.05, 0.72);
    addForeheadStrand(-0.075, 0.435, 0.248, 0.44, -0.12, 0.18, 0.95, 1.05, 0.74);
    addForeheadStrand(0, 0.445, 0.256, 0.48, 0, 0, 0.96, 1.05, 0.74);
    addForeheadStrand(0.075, 0.435, 0.248, 0.44, 0.12, -0.18, 0.95, 1.05, 0.74);
    addForeheadStrand(0.155, 0.405, 0.218, 0.32, 0.25, -0.38, 0.9, 1.05, 0.72);
    addForeheadStrand(-0.225, 0.31, 0.12, 0.12, -0.2, 0.1, 0.75, 1.1, 0.7);
    addForeheadStrand(0.225, 0.31, 0.12, 0.12, 0.2, -0.1, 0.75, 1.1, 0.7);

    const topBun = new THREE.Mesh(
      new THREE.SphereGeometry(0.125, 14, 14),
      hairMat
    );
    topBun.position.set(0, 0.54, -0.14);
    topBun.castShadow = true;
    const bunRibbon = new THREE.Mesh(
      new THREE.TorusGeometry(0.105, 0.018, 8, 16),
      accentMat
    );
    bunRibbon.rotation.x = Math.PI / 2 - 0.3;
    bunRibbon.position.set(0, 0.48, -0.11);
    headGroup.add(topBun, bunRibbon);
  }

  // Round Glasses (Bimo, Kevin, Naya, Rani)
  if (options.hasRoundGlasses) {
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.28,
      metalness: 0.68,
    });
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      roughness: 0.1,
      metalness: 0.05,
      transparent: true,
      opacity: 0.28,
    });
    [-0.095, 0.095].forEach((gx) => {
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.058, 0.0085, 8, 20),
        frameMat
      );
      rim.position.set(gx, 0.268, 0.292);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.053, 18), lensMat);
      lens.position.set(gx, 0.268, 0.29);
      headGroup.add(rim, lens);
    });
    const bridge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.007, 0.007, 0.078, 8),
      frameMat
    );
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, 0.275, 0.294);
    headGroup.add(bridge);
  }

  // Head-worn Headphones (Dimas dark, Sinta white/silver)
  if (options.headsetPlacement === 'head') {
    const hsCupColor = options.headsetColor ?? 0x1e293b;
    const hsMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.35,
      metalness: 0.35,
    });
    const hsAccentMat = new THREE.MeshStandardMaterial({
      color: hsCupColor,
      roughness: 0.38,
      metalness: 0.22,
    });
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.024, 10, 22, Math.PI),
      hsMat
    );
    band.position.set(0, 0.28, 0);
    band.rotation.y = Math.PI / 2;
    const earL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.072, 0.052, 14),
      hsAccentMat
    );
    earL.rotation.z = Math.PI / 2;
    earL.position.set(-0.315, 0.25, 0);
    const earR = earL.clone();
    earR.position.x = 0.315;
    const boom = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.009, 0.2, 6),
      hsMat
    );
    boom.rotation.x = Math.PI / 2.2;
    boom.position.set(-0.26, 0.18, 0.15);
    headGroup.add(band, earL, earR, boom);
  }

  // Core silhouette meshes already specify castShadow/receiveShadow above (avoids ~30 micro-shadow draw calls per character)
  return {
    group,
    leftLeg,
    rightLeg,
    leftShin,
    rightShin,
    leftArm,
    rightArm,
    leftForearm,
    rightForearm,
    leftEye,
    rightEye,
    headGroup,
    bodyGroup,
    leftHandProp,
    rightHandProp,
    carryFolderProp,
    celebrateTimer: 0,
  };
}

function createStudioSwivelChair(
  seatColor: number,
  trimColor?: number
): THREE.Group {
  const chair = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0xd6d3cd,
    roughness: 0.4,
    metalness: 0.35,
  });
  const cushionMat = new THREE.MeshStandardMaterial({
    color: seatColor,
    roughness: 0.78,
    metalness: 0.04,
  });

  // 5-star caster hub
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.07, 0.06, 12),
    baseMat
  );
  hub.position.y = 0.08;
  chair.add(hub);

  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    const arm = new THREE.Mesh(
      createRoundedBoxGeometry(0.045, 0.035, 0.28, 0.012),
      baseMat
    );
    arm.position.set(Math.sin(ang) * 0.14, 0.06, Math.cos(ang) * 0.14);
    arm.rotation.y = ang;
    chair.add(arm);

    const wheel = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 })
    );
    wheel.position.set(Math.sin(ang) * 0.26, 0.032, Math.cos(ang) * 0.26);
    chair.add(wheel);
  }

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.036, 0.36, 10),
    baseMat
  );
  stem.position.y = 0.26;
  chair.add(stem);

  const seat = new THREE.Mesh(
    createRoundedBoxGeometry(0.5, 0.1, 0.48, 0.04),
    cushionMat
  );
  seat.position.y = 0.46;
  seat.castShadow = true;
  chair.add(seat);

  const back = new THREE.Mesh(
    createRoundedBoxGeometry(0.46, 0.48, 0.1, 0.045),
    cushionMat
  );
  back.position.set(0, 0.74, 0.2);
  back.castShadow = true;
  chair.add(back);

  // Soft rounded armrests
  const armMat = new THREE.MeshStandardMaterial({
    color: 0xe7e1d8,
    roughness: 0.58,
    metalness: 0.06,
  });
  [-0.26, 0.26].forEach((ax) => {
    const armRest = new THREE.Mesh(
      createRoundedBoxGeometry(0.055, 0.18, 0.32, 0.022),
      armMat
    );
    armRest.position.set(ax, 0.58, 0.04);
    chair.add(armRest);
  });

  if (trimColor !== undefined) {
    const trim = new THREE.Mesh(
      createRoundedBoxGeometry(0.42, 0.075, 0.11, 0.028),
      new THREE.MeshStandardMaterial({
        color: trimColor,
        roughness: 0.4,
        metalness: 0.2,
      })
    );
    trim.position.set(0, 0.98, 0.2);
    chair.add(trim);
  }

  return chair;
}

function createRoundedHeadsetStand(
  metalMat: THREE.Material,
  creamMat: THREE.Material,
  padMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.082, 0.022, 14),
    creamMat
  );
  base.position.y = 0.011;
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.018, 0.24, 10),
    metalMat
  );
  pole.position.y = 0.13;
  const headband = new THREE.Mesh(
    new THREE.TorusGeometry(0.085, 0.022, 10, 18, Math.PI),
    metalMat
  );
  headband.position.y = 0.25;
  const cupL = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.048, 0.036, 12),
    padMat
  );
  cupL.rotation.z = Math.PI / 2;
  cupL.position.set(-0.085, 0.22, 0);
  const cupR = cupL.clone();
  cupR.position.x = 0.085;
  const micBoom = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006, 0.006, 0.13, 6),
    metalMat
  );
  micBoom.rotation.x = Math.PI / 2.4;
  micBoom.position.set(-0.085, 0.19, 0.07);
  g.add(base, pole, headband, cupL, cupR, micBoom);
  return g;
}

export interface WorkstationParts {
  deskGroup: THREE.Group;
  chairGroup: THREE.Group;
}

export function createWorkstationModel(options: {
  roleKind: 'pm' | 'bimo' | 'naya' | 'arga' | 'alya';
  accentHex: string;
  woodTex: THREE.Texture;
  anisotropy: number;
  shadowTex: THREE.Texture;
  chairColor?: number;
  hasGamepadAndTablet?: boolean;
  hasDrawerPedestal?: boolean;
}): WorkstationParts {
  const deskGroup = new THREE.Group();

  const creamFrameMat = new THREE.MeshStandardMaterial({
    color: 0xf7f4ef,
    roughness: 0.78,
    metalness: 0.04,
  });
  const bezelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.42,
    metalness: 0.35,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: options.woodTex,
    roughness: 0.78,
    metalness: 0.04,
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.28,
    metalness: 0.65,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: options.accentHex,
    roughness: 0.45,
    metalness: 0.15,
  });

  // Soft warm contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.65, 1.5),
    new THREE.MeshBasicMaterial({
      map: options.shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.28,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  deskGroup.add(shadow);

  // Rounded Oak Tabletop
  const tabletop = new THREE.Mesh(
    createRoundedBoxGeometry(2.3, 0.08, 1.08, 0.032),
    woodMat
  );
  tabletop.position.set(0, 0.76, 0);
  tabletop.castShadow = true;
  tabletop.receiveShadow = true;
  deskGroup.add(tabletop);

  // Rounded Cream-White Slab Side Legs
  [-1.04, 1.04].forEach((lx) => {
    const legPanel = new THREE.Mesh(
      createRoundedBoxGeometry(0.085, 0.74, 0.96, 0.03),
      creamFrameMat
    );
    legPanel.position.set(lx, 0.37, 0);
    legPanel.castShadow = true;
    legPanel.receiveShadow = true;
    deskGroup.add(legPanel);
  });

  if (options.hasDrawerPedestal !== false) {
    const drawerUnit = new THREE.Mesh(
      createRoundedBoxGeometry(0.46, 0.66, 0.78, 0.035),
      new THREE.MeshStandardMaterial({ color: 0xe5e0d8, roughness: 0.7 })
    );
    drawerUnit.position.set(0.74, 0.34, 0.04);
    drawerUnit.castShadow = true;
    deskGroup.add(drawerUnit);
  }

  // Dual Monitors (Left: role/code UI, Right: crisp </> badge)
  const leftTex = createMonitorScreenTexture(options.roleKind, options.anisotropy);
  const rightTex = createMonitorScreenTexture('code_badge', options.anisotropy);

  const addMonitor = (xPos: number, yRot: number, tex: THREE.Texture) => {
    const mon = new THREE.Group();
    mon.position.set(xPos, 0.8, -0.26);
    mon.rotation.y = yRot;

    const standBase = new THREE.Mesh(
      createRoundedBoxGeometry(0.28, 0.022, 0.18, 0.008),
      bezelMat
    );
    standBase.position.y = 0.01;
    const neck = new THREE.Mesh(
      createRoundedBoxGeometry(0.055, 0.22, 0.045, 0.015),
      bezelMat
    );
    neck.position.set(0, 0.12, -0.04);
    const frame = new THREE.Mesh(
      createRoundedBoxGeometry(0.74, 0.46, 0.042, 0.018),
      bezelMat
    );
    frame.position.set(0, 0.33, -0.02);
    frame.castShadow = true;

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.67, 0.39),
      new THREE.MeshStandardMaterial({
        map: tex,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.38,
        roughness: 0.22,
      })
    );
    screen.position.set(0, 0.33, 0.002);

    mon.add(standBase, neck, frame, screen);
    deskGroup.add(mon);
  };

  addMonitor(-0.42, 0.08, leftTex);
  addMonitor(0.38, -0.08, rightTex);

  // Mechanical Keyboard & Mouse
  const keyboard = new THREE.Mesh(
    createRoundedBoxGeometry(0.46, 0.024, 0.16, 0.008),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55 })
  );
  keyboard.position.set(-0.04, 0.812, 0.14);
  deskGroup.add(keyboard);

  const mouse = new THREE.Mesh(
    createRoundedBoxGeometry(0.075, 0.026, 0.11, 0.01),
    silverMat
  );
  mouse.position.set(0.3, 0.812, 0.15);
  deskGroup.add(mouse);

  // QA Testing Props: Gamepad + QA Tablet for Back-Left Desks (Zone A Wall)
  if (options.hasGamepadAndTablet) {
    const padGroup = new THREE.Group();
    padGroup.position.set(-0.5, 0.816, 0.16);
    padGroup.rotation.y = 0.22;
    const padBody = new THREE.Mesh(
      createRoundedBoxGeometry(0.22, 0.032, 0.12, 0.014),
      new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.45 })
    );
    const btnA = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.014, 8),
      new THREE.MeshStandardMaterial({ color: 0x7ba4db })
    );
    btnA.position.set(0.06, 0.018, -0.01);
    const btnB = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.014, 8),
      new THREE.MeshStandardMaterial({ color: 0xf2c96b })
    );
    btnB.position.set(0.08, 0.018, 0.02);
    padGroup.add(padBody, btnA, btnB);
    deskGroup.add(padGroup);

    const qaTablet = new THREE.Mesh(
      createRoundedBoxGeometry(0.24, 0.018, 0.17, 0.008),
      new THREE.MeshStandardMaterial({ color: 0x7ba4db, roughness: 0.35 })
    );
    qaTablet.position.set(0.68, 0.81, 0.12);
    qaTablet.rotation.y = -0.18;
    deskGroup.add(qaTablet);
  }

  // Pen Cup + Coffee Mug
  const penCup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.038, 0.11, 10),
    accentMat
  );
  penCup.position.set(-0.82, 0.85, 0.06);
  deskGroup.add(penCup);

  const mug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.042, 0.1, 10),
    new THREE.MeshStandardMaterial({ color: 0xf2c96b, roughness: 0.45 })
  );
  mug.position.set(0.88, 0.845, 0.18);
  deskGroup.add(mug);

  // Separated Swivel Chair Object
  const chairGroup = createStudioSwivelChair(options.chairColor ?? 0xcab9a4);

  return { deskGroup, chairGroup };
}

export interface PmHubHandles {
  tableGroup: THREE.Group;
  chairs: THREE.Group[];
  applyUpgrades: (owned: Set<UpgradeId>) => void;
  setOvertimeLamp: (active: boolean) => void;
}

// Zone C: IT Support Helpdesk Counter (Strict Reference Image Parity: 1 Yellow Chair, 2 Headsets, Diagnostic Tools, 1 Desktop Monitor)
export function createItSupportCounter(options: {
  woodTex: THREE.Texture;
  anisotropy: number;
  shadowTex: THREE.Texture;
}): { counterGroup: THREE.Group; chairGroup: THREE.Group } {
  const counterGroup = new THREE.Group();

  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xf7f4ef,
    roughness: 0.78,
    metalness: 0.04,
  });
  const skyBlueMat = new THREE.MeshStandardMaterial({
    color: 0x7ba4db,
    roughness: 0.78,
    metalness: 0.04,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.34,
    metalness: 0.58,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: options.woodTex,
    roughness: 0.78,
    metalness: 0.04,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.25,
    metalness: 0.72,
  });
  const yellowMat = new THREE.MeshStandardMaterial({
    color: 0xf2c96b,
    roughness: 0.5,
    metalness: 0.1,
  });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.3, 1.9),
    new THREE.MeshBasicMaterial({
      map: options.shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.3,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  counterGroup.add(shadow);

  // Pastel Cornflower Blue (#7BA4DB) Front Counter Base
  const frontCabinet = new THREE.Mesh(
    createRoundedBoxGeometry(2.74, 0.73, 0.96, 0.05),
    skyBlueMat
  );
  frontCabinet.position.set(0, 0.365, 0.04);
  frontCabinet.castShadow = true;
  frontCabinet.receiveShadow = true;
  counterGroup.add(frontCabinet);

  const trimPlinth = new THREE.Mesh(
    createRoundedBoxGeometry(2.78, 0.08, 1.02, 0.03),
    creamMat
  );
  trimPlinth.position.set(0, 0.04, 0.04);
  counterGroup.add(trimPlinth);

  // Rounded Oak Countertop
  const tabletop = new THREE.Mesh(
    createRoundedBoxGeometry(2.86, 0.085, 1.14, 0.035),
    woodMat
  );
  tabletop.position.set(0, 0.77, 0);
  tabletop.castShadow = true;
  tabletop.receiveShadow = true;
  counterGroup.add(tabletop);

  // Cream-white low rounded privacy partition wrapping right end (+X) & right-back corner
  const rightWing = new THREE.Mesh(
    createRoundedBoxGeometry(0.14, 1.24, 1.26, 0.055),
    creamMat
  );
  rightWing.position.set(1.42, 0.62, 0);
  rightWing.castShadow = true;
  rightWing.receiveShadow = true;
  counterGroup.add(rightWing);

  const backCornerWing = new THREE.Mesh(
    createRoundedBoxGeometry(0.75, 1.24, 0.14, 0.055),
    creamMat
  );
  backCornerWing.position.set(1.1, 0.62, -0.58);
  backCornerWing.castShadow = true;
  counterGroup.add(backCornerWing);

  // Two Over-Ear Headsets with Mic Booms on Stands (Left side)
  const hsPadMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.5,
  });
  [
    [-1.08, 0.16],
    [-0.78, -0.14],
  ].forEach(([hx, hz]) => {
    const hs = createRoundedHeadsetStand(metalMat, creamMat, hsPadMat);
    hs.position.set(hx, 0.81, hz);
    hs.rotation.y = 0.25;
    counterGroup.add(hs);
  });

  // Diagnostic Tools (Cable Tester, Multimeter, Screwdrivers) in Center-Left Counter
  const diagGroup = new THREE.Group();
  diagGroup.position.set(-0.35, 0.815, 0.22);
  const meterBody = new THREE.Mesh(
    createRoundedBoxGeometry(0.16, 0.032, 0.22, 0.012),
    yellowMat
  );
  const meterScreen = new THREE.Mesh(
    createRoundedBoxGeometry(0.1, 0.012, 0.08, 0.004),
    metalMat
  );
  meterScreen.position.set(0, 0.018, -0.04);
  const testerBody = new THREE.Mesh(
    createRoundedBoxGeometry(0.13, 0.028, 0.18, 0.01),
    skyBlueMat
  );
  testerBody.position.set(0.2, 0, -0.02);
  const driverMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    roughness: 0.45,
  });
  [-0.16, -0.22].forEach((dx) => {
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.016, 0.09, 8),
      driverMat
    );
    handle.rotation.x = Math.PI / 2;
    handle.position.set(dx, 0.014, 0.02);
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.004, 0.09, 6),
      chromeMat
    );
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(dx, 0.014, -0.07);
    diagGroup.add(handle, shaft);
  });
  diagGroup.add(meterBody, meterScreen, testerBody);
  counterGroup.add(diagGroup);

  // Desktop Monitor + Pen Cup on Right Side
  const screenTex = createMonitorScreenTexture('pm', options.anisotropy);
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    emissive: 0xffffff,
    emissiveMap: screenTex,
    emissiveIntensity: 0.42,
    roughness: 0.22,
  });
  const monBase = new THREE.Mesh(
    createRoundedBoxGeometry(0.26, 0.022, 0.18, 0.008),
    chromeMat
  );
  monBase.position.set(0.55, 0.822, 0.22);
  const monNeck = new THREE.Mesh(
    createRoundedBoxGeometry(0.055, 0.2, 0.04, 0.012),
    chromeMat
  );
  monNeck.position.set(0.55, 0.92, 0.26);
  const monBezel = new THREE.Mesh(
    createRoundedBoxGeometry(0.68, 0.42, 0.036, 0.016),
    creamMat
  );
  monBezel.position.set(0.55, 1.1, 0.23);
  monBezel.castShadow = true;
  const monScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.36),
    screenMat
  );
  monScreen.position.set(0.55, 1.1, 0.21);
  monScreen.rotation.y = Math.PI;
  const penCup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.036, 0.1, 10),
    skyBlueMat
  );
  penCup.position.set(0.96, 0.86, 0.16);
  counterGroup.add(monBase, monNeck, monBezel, monScreen, penCup);

  // Single Pastel-Yellow Swivel Chair Behind Right Monitor (Reference Image Exact)
  const chairGroup = createStudioSwivelChair(0xf2c96b);

  return { counterGroup, chairGroup };
}

// Zone B Collaboration Round Table & PM Hub (with optional Shop Upgrade mounts at PM Seat)
export function createZoneBPmHubWithUpgrades(options: {
  oakTex: THREE.Texture;
  creamWallMat: THREE.Material;
  darkRackMat: THREE.Material;
  anisotropy: number;
}): PmHubHandles {
  const tableGroup = new THREE.Group();
  tableGroup.position.set(-3.5, 0, -4.7);

  const oakMat = new THREE.MeshStandardMaterial({
    map: options.oakTex,
    roughness: 0.78,
    metalness: 0.04,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.34,
    metalness: 0.58,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.25,
    metalness: 0.72,
  });
  const yellowMat = new THREE.MeshStandardMaterial({
    color: 0xf2c96b,
    roughness: 0.5,
    metalness: 0.1,
  });

  const roundTop = new THREE.Mesh(
    new THREE.CylinderGeometry(1.18, 1.18, 0.08, 32),
    oakMat
  );
  roundTop.position.y = 0.76;
  roundTop.castShadow = true;
  roundTop.receiveShadow = true;
  tableGroup.add(roundTop);

  const roundPedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.18, 0.72, 16),
    options.creamWallMat
  );
  roundPedestal.position.y = 0.36;
  tableGroup.add(roundPedestal);
  const roundBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.58, 0.055, 24),
    options.creamWallMat
  );
  roundBase.position.y = 0.028;
  tableGroup.add(roundBase);

  const meetCodeTex = createMonitorScreenTexture('code_badge', options.anisotropy);
  const pmScreenTex = createMonitorScreenTexture('pm', options.anisotropy);
  const meetAngles = [
    -Math.PI * 0.75, // NW (PM Kevin Wijaya seat)
    Math.PI * 0.75, // NE
    -Math.PI * 0.25, // SW
    Math.PI * 0.25, // SE
  ];
  const chairs: THREE.Group[] = [];
  let nwLaptopGroup: THREE.Group | null = null;

  meetAngles.forEach((ang, idx) => {
    const chair = createStudioSwivelChair(0xf2c96b);
    chair.position.set(
      -3.5 + Math.sin(ang) * 1.44,
      0,
      -4.7 + Math.cos(ang) * 1.44
    );
    chair.rotation.y = ang;
    chairs.push(chair);

    // Exactly 2 open laptops (NW & SE quadrants) + 2 white mugs (NE & SW)
    if (idx === 0 || idx === 3) {
      const lap = new THREE.Group();
      lap.position.set(Math.sin(ang) * 0.65, 0.805, Math.cos(ang) * 0.65);
      lap.rotation.y = ang + Math.PI;

      const lBase = new THREE.Mesh(
        createRoundedBoxGeometry(0.36, 0.018, 0.25, 0.008),
        chromeMat
      );
      const lLid = new THREE.Mesh(
        createRoundedBoxGeometry(0.36, 0.24, 0.018, 0.008),
        options.darkRackMat
      );
      lLid.position.set(0, 0.12, -0.12);
      lLid.rotation.x = -0.2;
      const lScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.32, 0.2),
        new THREE.MeshStandardMaterial({
          map: meetCodeTex,
          emissive: 0xffffff,
          emissiveMap: meetCodeTex,
          emissiveIntensity: 0.38,
        })
      );
      lScreen.position.set(0, 0.12, -0.108);
      lScreen.rotation.x = -0.2;
      lap.add(lBase, lLid, lScreen);
      tableGroup.add(lap);
      if (idx === 0) nwLaptopGroup = lap;
    } else {
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.036, 0.085, 12),
        options.creamWallMat
      );
      cup.position.set(Math.sin(ang) * 0.55, 0.84, Math.cos(ang) * 0.55);
      tableGroup.add(cup);
    }
  });

  // === OPTIONAL SHOP UPGRADE 1: Ultrawide Monitor Setup at PM NW Quadrant ===
  const ultrawideGroup = new THREE.Group();
  ultrawideGroup.position.set(-0.46, 0.8, -0.46);
  ultrawideGroup.rotation.y = Math.PI * 0.25 + Math.PI;
  ultrawideGroup.visible = false;
  const uwStand = new THREE.Mesh(
    createRoundedBoxGeometry(0.32, 0.025, 0.18, 0.01),
    chromeMat
  );
  const uwNeck = new THREE.Mesh(
    createRoundedBoxGeometry(0.06, 0.24, 0.04, 0.012),
    chromeMat
  );
  uwNeck.position.set(0, 0.12, -0.05);
  const uwBezel = new THREE.Mesh(
    createRoundedBoxGeometry(0.86, 0.4, 0.038, 0.018),
    metalMat
  );
  uwBezel.position.set(0, 0.3, -0.02);
  uwBezel.castShadow = true;
  const uwScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.8, 0.34),
    new THREE.MeshStandardMaterial({
      map: pmScreenTex,
      emissive: 0xffffff,
      emissiveMap: pmScreenTex,
      emissiveIntensity: 0.45,
    })
  );
  uwScreen.position.set(0, 0.3, 0.002);
  ultrawideGroup.add(uwStand, uwNeck, uwBezel, uwScreen);
  tableGroup.add(ultrawideGroup);

  // === OPTIONAL SHOP UPGRADE 2: Ergonomic High-Back Chair on NW Seat ===
  const ergoChair = createStudioSwivelChair(0x475569, 0xa78bfa);
  ergoChair.position.copy(chairs[0].position);
  ergoChair.rotation.copy(chairs[0].rotation);
  ergoChair.visible = false;

  // === OPTIONAL SHOP UPGRADE 3: Personal Mini Espresso Machine on PM Table Edge ===
  const espressoGroup = new THREE.Group();
  espressoGroup.position.set(-0.78, 0.8, -0.15);
  espressoGroup.rotation.y = Math.PI * 0.25;
  espressoGroup.visible = false;
  const espBody = new THREE.Mesh(
    createRoundedBoxGeometry(0.22, 0.28, 0.22, 0.025),
    metalMat
  );
  espBody.position.y = 0.14;
  const espCap = new THREE.Mesh(
    createRoundedBoxGeometry(0.24, 0.045, 0.24, 0.02),
    yellowMat
  );
  espCap.position.y = 0.29;
  espressoGroup.add(espBody, espCap);
  tableGroup.add(espressoGroup);

  // === OPTIONAL SHOP UPGRADE 4: Mini Succulent & Action Figure ===
  const decorGroup = new THREE.Group();
  decorGroup.position.set(-0.12, 0.8, -0.82);
  decorGroup.visible = false;
  const figBody = new THREE.Mesh(
    createRoundedBoxGeometry(0.08, 0.12, 0.06, 0.015),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 })
  );
  figBody.position.y = 0.07;
  const figHead = new THREE.Mesh(
    createRoundedBoxGeometry(0.07, 0.06, 0.06, 0.015),
    yellowMat
  );
  figHead.position.y = 0.17;
  decorGroup.add(figBody, figHead);
  tableGroup.add(decorGroup);

  // Warm Overtime PointLight over Zone B PM Hub (hidden during daytime to avoid shader cost)
  const overtimeLight = new THREE.PointLight(0xffb74d, 0, 5.5, 1.6);
  overtimeLight.position.set(-0.5, 1.45, -0.5);
  overtimeLight.visible = false;
  tableGroup.add(overtimeLight);

  // Attach ergoChair alongside chairs[0] when mounted
  chairs[0].add(ergoChair);
  // Wait: ergoChair has world coordinates relative to scene, so reset local and toggle children
  ergoChair.position.set(0, 0, 0);
  ergoChair.rotation.set(0, 0, 0);

  const applyUpgrades = (owned: Set<UpgradeId>) => {
    const hasUw = owned.has('ultrawide_monitor');
    const hasErgo = owned.has('ergonomic_chair');
    const hasEsp = owned.has('personal_espresso');
    const hasDecor = owned.has('desk_decor');

    if (nwLaptopGroup) nwLaptopGroup.visible = !hasUw;
    ultrawideGroup.visible = hasUw;

    chairs[0].children.forEach((child) => {
      if (child !== ergoChair) child.visible = !hasErgo;
    });
    ergoChair.visible = hasErgo;

    espressoGroup.visible = hasEsp;
    decorGroup.visible = hasDecor;
  };

  const setOvertimeLamp = (active: boolean) => {
    overtimeLight.visible = active;
    overtimeLight.intensity = active ? 2.2 : 0;
  };

  return { tableGroup, chairs, applyUpgrades, setOvertimeLamp };
}

export function createPottedPlant(scale = 1): THREE.Group {
  const group = new THREE.Group();

  const potMat = new THREE.MeshStandardMaterial({
    color: 0xf7f4ef,
    roughness: 0.62,
    metalness: 0.03,
  });
  const soilMat = new THREE.MeshStandardMaterial({
    color: 0x5c3d28,
    roughness: 0.95,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x4eab49,
    roughness: 0.62,
    metalness: 0.02,
  });

  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.23, 0.42, 18),
    potMat
  );
  pot.position.y = 0.21;
  pot.castShadow = true;
  pot.receiveShadow = true;
  group.add(pot);

  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.04, 14),
    soilMat
  );
  soil.position.y = 0.41;
  group.add(soil);

  // Broad rounded lush leaves matching the studio plants
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    const leaf = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 9, 8),
      leafMat
    );
    leaf.scale.set(0.72, 1.75, 0.26);
    leaf.position.set(
      Math.cos(angle) * 0.16,
      0.66 + (i % 2) * 0.09,
      Math.sin(angle) * 0.16
    );
    leaf.rotation.y = -angle + Math.PI / 2;
    leaf.rotation.x = 0.42;
    if (i % 2 === 0) leaf.castShadow = true;
    group.add(leaf);
  }

  group.scale.setScalar(scale);
  return group;
}

function createCableCoil(
  radius: number,
  tubeRadius: number,
  loops: number,
  mat: THREE.Material
): THREE.Group {
  const coil = new THREE.Group();
  for (let i = 0; i < loops; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius - i * 0.015, tubeRadius, 8, 16),
      mat
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = tubeRadius + i * (tubeRadius * 1.45);
    coil.add(ring);
  }
  return coil;
}

export function createOfficeEnvironment(
  scene: THREE.Scene,
  anisotropy: number,
  isSoftwareGl = false
) {
  const shadowTex = createContactShadowTexture();
  const oakTex = createOakWoodTexture(anisotropy);

  // Soft matte clay materials (Pixar/chibi miniature diorama aesthetic)
  const creamWallMat = new THREE.MeshStandardMaterial({
    color: 0xf7f4ef,
    roughness: 0.78,
    metalness: 0.04,
  });
  const skyBlueMat = new THREE.MeshStandardMaterial({
    color: 0x7ba4db,
    roughness: 0.78,
    metalness: 0.04,
  });
  const oakMat = new THREE.MeshStandardMaterial({
    map: oakTex,
    roughness: 0.78,
    metalness: 0.04,
  });
  const darkRackMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.78,
    metalness: 0.04,
  });

  // LAYER 1: Non-Interactive Static Base Layer (`env_static`)
  const envStaticGroup = new THREE.Group();
  envStaticGroup.name = 'env_static';
  envStaticGroup.userData = { layer: 'env_static', interactive: false };

  // LAYER 2: Interactive Props Layer (`env_props`)
  const envPropsGroup = new THREE.Group();
  envPropsGroup.name = 'env_props';
  envPropsGroup.userData = { layer: 'env_props', interactive: true };

  const baseStaticColliders: NavColliderBox[] = [];
  const propRegistrations: PropRegistration[] = [];

  const registerProp = (
    reg: PropRegistration,
    targetGroup: THREE.Group = envPropsGroup
  ) => {
    reg.mesh.name = reg.assetName;
    reg.mesh.userData = {
      assetName: reg.assetName,
      zoneId: reg.zoneId,
      hasCollider: reg.hasCollider,
      collider: reg.collider ?? null,
      waypoint: reg.waypoint ?? null,
    };
    targetGroup.add(reg.mesh);
    if (targetGroup === envPropsGroup) {
      propRegistrations.push(reg);
    }
  };

  // === TIER SHELLS (1, 2, 3): Floor, Plinth, Back L-Walls & Server Room Front/East Partitions ===
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0xf7f4ef,
    roughness: 0.78,
    metalness: 0.04,
  });
  const oakTrimMat = new THREE.MeshStandardMaterial({
    color: 0xc68b59,
    roughness: 0.68,
    metalness: 0.04,
  });

  const tierShellGroups: Record<OfficeTier, THREE.Group> = {
    1: new THREE.Group(),
    2: new THREE.Group(),
    3: new THREE.Group(),
  };
  const tierShellColliders: Record<OfficeTier, NavColliderBox[]> = {
    1: [],
    2: [],
    3: [],
  };

  const buildTierShell = (tier: OfficeTier) => {
    const b = OFFICE_TIER_BOUNDS[tier];
    const w = b.maxX - b.minX;
    const d = b.maxZ - b.minZ;
    const cx = (b.minX + b.maxX) * 0.5;
    const cz = (b.minZ + b.maxZ) * 0.5;
    const repeatX = tier === 1 ? 2.5 : tier === 2 ? 3.1 : 3.85;
    const repeatY = tier === 1 ? 2.2 : tier === 2 ? 2.95 : 2.95;
    const shell = tierShellGroups[tier];
    shell.name = `env_tier_${tier}_shell`;

    const plinthShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(w + 6, d + 5.8),
      new THREE.ShadowMaterial({ opacity: 0.14 })
    );
    plinthShadow.rotation.x = -Math.PI / 2;
    plinthShadow.position.set(cx, -0.76, cz);
    plinthShadow.receiveShadow = true;
    shell.add(plinthShadow);

    const plinth = new THREE.Mesh(
      new RoundedBoxGeometry(w + 0.85, 0.72, d + 0.85, 3, 0.3),
      plinthMat
    );
    plinth.position.set(cx, -0.39, cz);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    shell.add(plinth);

    const oakEdgeLip = new THREE.Mesh(
      createRoundedBoxGeometry(w + 0.18, 0.06, d + 0.18, 0.03),
      oakTrimMat
    );
    oakEdgeLip.position.set(cx, -0.032, cz);
    oakEdgeLip.receiveShadow = true;
    shell.add(oakEdgeLip);

    const floorTex = woodPlankTexture(anisotropy, repeatX, repeatY);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.72,
      metalness: 0.04,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorMat);
    floor.position.set(cx, 0, cz);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    shell.add(floor);

    const backRightWall = new THREE.Mesh(
      new RoundedBoxGeometry(w + 0.42, 3.85, 0.42, 4, 0.14),
      creamWallMat
    );
    backRightWall.position.set(cx - 0.21, 1.925, -8.01);
    backRightWall.receiveShadow = true;
    shell.add(backRightWall);

    const backRightWainscot = new THREE.Mesh(
      createRoundedBoxGeometry(w, 0.92, 0.12, 0.04),
      skyBlueMat
    );
    backRightWainscot.position.set(cx, 0.46, -7.76);
    backRightWainscot.receiveShadow = true;
    shell.add(backRightWainscot);

    const backLeftWall = new THREE.Mesh(
      new RoundedBoxGeometry(0.42, 3.85, d + 0.42, 4, 0.14),
      creamWallMat
    );
    backLeftWall.position.set(-9.51, 1.925, cz - 0.21);
    backLeftWall.receiveShadow = true;
    shell.add(backLeftWall);

    const backLeftWainscot = new THREE.Mesh(
      createRoundedBoxGeometry(0.12, 0.92, d, 0.04),
      skyBlueMat
    );
    backLeftWainscot.position.set(-9.26, 0.46, cz);
    backLeftWainscot.receiveShadow = true;
    shell.add(backLeftWainscot);

    // Server room front wall (Tier 1 spans to x=8.7; Tier 2/3 extends to x=10.05 with doorway east side)
    const srvMaxX = tier === 1 ? 8.7 : 10.05;
    const srvMinX = 2.18;
    const srvLen = srvMaxX - srvMinX;
    const srvCenterX = (srvMinX + srvMaxX) * 0.5;

    const srvFrontWall = new THREE.Mesh(
      new RoundedBoxGeometry(srvLen, 2.85, 0.42, 4, 0.14),
      creamWallMat
    );
    srvFrontWall.position.set(srvCenterX, 1.425, -0.42);
    srvFrontWall.castShadow = true;
    srvFrontWall.receiveShadow = true;
    shell.add(srvFrontWall);

    const srvFrontBlue = new THREE.Mesh(
      createRoundedBoxGeometry(srvLen - 0.04, 0.85, 0.48, 0.04),
      skyBlueMat
    );
    srvFrontBlue.position.set(srvCenterX, 0.425, -0.42);
    srvFrontBlue.receiveShadow = true;
    shell.add(srvFrontBlue);

    tierShellColliders[tier].push({
      minX: srvMinX,
      maxX: srvMaxX,
      minZ: -0.66,
      maxZ: -0.18,
    });

    if (tier >= 2) {
      // Partial east server wall leaving a clean doorway opening (z = -4.2 .. -0.42)
      const srvRightWall = new THREE.Mesh(
        new RoundedBoxGeometry(0.42, 2.85, 3.6, 4, 0.14),
        creamWallMat
      );
      srvRightWall.position.set(9.85, 1.425, -6.0);
      srvRightWall.castShadow = true;
      srvRightWall.receiveShadow = true;
      shell.add(srvRightWall);

      const srvRightBlue = new THREE.Mesh(
        createRoundedBoxGeometry(0.48, 0.85, 3.56, 0.04),
        skyBlueMat
      );
      srvRightBlue.position.set(9.85, 0.425, -6.0);
      srvRightBlue.receiveShadow = true;
      shell.add(srvRightBlue);

      tierShellColliders[tier].push({
        minX: 9.61,
        maxX: 10.09,
        minZ: -7.8,
        maxZ: -4.18,
      });
    }

    shell.visible = tier === 1;
    envStaticGroup.add(shell);
  };

  buildTierShell(1);
  buildTierShell(2);
  buildTierShell(3);

  // === STATIC BASE: Thick (0.42) Rounded Interior Server Room Left Partition (Shared across tiers) ===
  const srvLeftWall = new THREE.Mesh(
    new RoundedBoxGeometry(0.42, 2.85, 4.9, 4, 0.14),
    creamWallMat
  );
  srvLeftWall.name = 'server_partition_left';
  srvLeftWall.position.set(2.4, 1.425, -2.65);
  srvLeftWall.castShadow = true;
  srvLeftWall.receiveShadow = true;
  envStaticGroup.add(srvLeftWall);
  baseStaticColliders.push({ minX: 2.16, maxX: 2.64, minZ: -5.12, maxZ: -0.18 });

  const srvLeftBlue = new THREE.Mesh(
    createRoundedBoxGeometry(0.48, 0.85, 4.86, 0.04),
    skyBlueMat
  );
  srvLeftBlue.position.set(2.4, 0.425, -2.65);
  srvLeftBlue.receiveShadow = true;
  envStaticGroup.add(srvLeftBlue);

  // === STATIC BASE: Transparent Glass Flowchart Partition with 3D Sticky-Note Blocks ===
  const glassGroup = new THREE.Group();
  glassGroup.position.set(-6.0, 0, -2.05);
  const glassTex = createGlassFlowchartTexture(anisotropy);
  const glassPanel = new THREE.Mesh(
    createRoundedBoxGeometry(2.95, 1.82, 0.055, 0.022),
    new THREE.MeshPhysicalMaterial({
      color: '#E0F2FE',
      roughness: 0.08,
      metalness: 0.04,
      transparent: true,
      opacity: 0.28,
      ior: 1.48,
      clearcoat: isSoftwareGl ? 0.2 : 0.65,
      depthWrite: false,
    })
  );
  glassPanel.position.y = 0.96;
  glassGroup.add(glassPanel);

  const glassDiagram = new THREE.Mesh(
    new THREE.PlaneGeometry(2.78, 1.6),
    new THREE.MeshBasicMaterial({
      map: glassTex,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  glassDiagram.position.y = 0.98;
  glassGroup.add(glassDiagram);

  // Subtle 3D pastel sticky-note flowchart tiles adhering to glass surface
  const glassNoteSpecs: [number, number, number, number][] = [
    [-0.95, 1.38, 0.32, 0xf2c96b],
    [-0.92, 1.05, 0.28, 0xfda4af],
    [-0.25, 1.24, 0.36, 0x7ba4db],
    [-0.22, 0.88, 0.32, 0xf2c96b],
    [0.48, 1.36, 0.34, 0x7ba4db],
    [0.52, 0.96, 0.3, 0x86efac],
    [1.02, 1.12, 0.28, 0xf2c96b],
  ];
  glassNoteSpecs.forEach(([nx, ny, nw, nCol]) => {
    const note = new THREE.Mesh(
      createRoundedBoxGeometry(nw, 0.17, 0.016, 0.006),
      new THREE.MeshStandardMaterial({
        color: nCol,
        roughness: 0.65,
        metalness: 0.03,
      })
    );
    note.position.set(nx, ny, 0.034);
    glassGroup.add(note);
  });

  const glassFrameMat = new THREE.MeshStandardMaterial({
    color: 0xb5bec9,
    roughness: 0.35,
    metalness: 0.55,
  });
  [-1.48, 1.48].forEach((fx) => {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.044, 1.88, 12),
      glassFrameMat
    );
    post.position.set(fx, 0.95, 0);
    post.castShadow = true;
    const foot = new THREE.Mesh(
      createRoundedBoxGeometry(0.14, 0.04, 0.42, 0.015),
      glassFrameMat
    );
    foot.position.set(fx, 0.02, 0);
    glassGroup.add(post, foot);
  });
  const glassHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(3.05, 1.9, 0.42),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  glassHitbox.position.set(0, 0.95, 0);
  glassGroup.add(glassHitbox);
  glassGroup.name = 'glass_flowchart_partition';
  envStaticGroup.add(glassGroup);
  baseStaticColliders.push({ minX: -7.55, maxX: -4.45, minZ: -2.22, maxZ: -1.88 });

  scene.add(envStaticGroup);

  // === INTERACTIVE PROPS: Zone A Wall Decor ===
  const corkGroup = new THREE.Group();
  const corkFrame = new THREE.Mesh(
    createRoundedBoxGeometry(0.08, 1.42, 2.38, 0.03),
    oakMat
  );
  corkFrame.position.set(-9.24, 2.15, 3.15);
  corkFrame.castShadow = true;
  const corkSurface = new THREE.Mesh(
    new THREE.PlaneGeometry(2.22, 1.26),
    new THREE.MeshBasicMaterial({ map: createCorkboardTexture(anisotropy) })
  );
  corkSurface.position.set(-9.19, 2.15, 3.15);
  corkSurface.rotation.y = Math.PI / 2;
  corkGroup.add(corkFrame, corkSurface);
  registerProp({
    assetName: 'wall_corkboard',
    zoneId: 'Zone_A_QA',
    mesh: corkGroup,
    hasCollider: false,
  });

  const shelfGroup = new THREE.Group();
  const shelf = new THREE.Mesh(
    createRoundedBoxGeometry(0.34, 0.08, 1.65, 0.028),
    oakMat
  );
  shelf.position.set(-9.08, 2.52, 0.65);
  shelf.castShadow = true;
  shelfGroup.add(shelf);
  [0x7ba4db, 0xf2c96b, 0xf87171].forEach((c, idx) => {
    const book = new THREE.Mesh(
      createRoundedBoxGeometry(0.2, 0.34, 0.09, 0.016),
      new THREE.MeshStandardMaterial({ color: c, roughness: 0.72, metalness: 0.04 })
    );
    book.position.set(-9.06, 2.73, 0.85 + idx * 0.11);
    book.castShadow = true;
    shelfGroup.add(book);
  });
  const shelfMug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.05, 0.14, 12),
    new THREE.MeshStandardMaterial({ color: 0xf2c96b, roughness: 0.55 })
  );
  shelfMug.position.set(-9.06, 2.63, 0.25);
  const shelfSucculentPot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.045, 0.09, 10),
    creamWallMat
  );
  shelfSucculentPot.position.set(-9.06, 2.6, 1.28);
  const shelfSucculentLeaf = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.06, 0),
    new THREE.MeshStandardMaterial({ color: 0x4eab49, roughness: 0.65 })
  );
  shelfSucculentLeaf.position.set(-9.06, 2.68, 1.28);
  shelfGroup.add(shelfMug, shelfSucculentPot, shelfSucculentLeaf);
  registerProp({
    assetName: 'wall_floating_shelf',
    zoneId: 'Zone_A_QA',
    mesh: shelfGroup,
    hasCollider: false,
  });

  const clockGroup = new THREE.Group();
  const clockRim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 0.4, 0.08, 28),
    skyBlueMat
  );
  clockRim.rotation.z = Math.PI / 2;
  clockRim.position.set(-9.24, 2.75, -1.1);
  clockRim.castShadow = true;
  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.33, 24),
    new THREE.MeshBasicMaterial({ map: createClockFaceTexture(anisotropy) })
  );
  clockFace.rotation.y = Math.PI / 2;
  clockFace.position.set(-9.19, 2.75, -1.1);
  clockGroup.add(clockRim, clockFace);
  registerProp({
    assetName: 'wall_clock_blue',
    zoneId: 'Zone_A_QA',
    mesh: clockGroup,
    hasCollider: false,
  });

  // === INTERACTIVE PROPS: Zone A Wall QA Desks (2) ===
  [
    {
      deskAsset: 'qa_desk_wall_1',
      chairAsset: 'qa_chair_wall_1',
      zPos: 3.2,
      roleKind: 'bimo' as const,
      accentHex: '#fb7185',
    },
    {
      deskAsset: 'qa_desk_wall_2',
      chairAsset: 'qa_chair_wall_2',
      zPos: 0.7,
      roleKind: 'naya' as const,
      accentHex: '#34d399',
    },
  ].forEach((cfg) => {
    const parts = createWorkstationModel({
      roleKind: cfg.roleKind,
      accentHex: cfg.accentHex,
      woodTex: oakTex,
      anisotropy,
      shadowTex,
      hasGamepadAndTablet: true,
      chairColor: 0xcab9a4,
    });
    parts.deskGroup.position.set(-8.35, 0, cfg.zPos);
    parts.deskGroup.rotation.y = Math.PI / 2;
    registerProp({
      assetName: cfg.deskAsset,
      zoneId: 'Zone_A_QA',
      mesh: parts.deskGroup,
      hasCollider: true,
      collider: {
        minX: -8.9,
        maxX: -7.8,
        minZ: cfg.zPos - 1.15,
        maxZ: cfg.zPos + 1.15,
      },
    });

    parts.chairGroup.position.set(-7.65, 0, cfg.zPos);
    parts.chairGroup.rotation.y = Math.PI / 2;
    registerProp({
      assetName: cfg.chairAsset,
      zoneId: 'Zone_A_QA',
      mesh: parts.chairGroup,
      hasCollider: true,
      collider: {
        minX: -7.97,
        maxX: -7.33,
        minZ: cfg.zPos - 0.32,
        maxZ: cfg.zPos + 0.32,
      },
    });
  });

  // === INTERACTIVE PROPS: Zone A Center Island Divider & 4 Island Desks (2 Back-Row + 2 Front-Row) ===
  const devDivider = new THREE.Mesh(
    createRoundedBoxGeometry(0.09, 0.56, 4.6, 0.032),
    skyBlueMat
  );
  devDivider.position.set(-3.65, 1.05, 1.9);
  devDivider.castShadow = true;
  devDivider.receiveShadow = true;
  registerProp({
    assetName: 'center_island_blue_divider',
    zoneId: 'Zone_A_Dev',
    mesh: devDivider,
    hasCollider: true,
    collider: { minX: -3.72, maxX: -3.58, minZ: -0.42, maxZ: 4.22 },
  });

  // Back-row island desks (facing left -X)
  [0, 2.4].forEach((zOffset, idx) => {
    const assetDesk = idx === 0 ? 'dev_desk_island_nw' : 'dev_desk_island_sw';
    const assetChair =
      idx === 0 ? 'dev_chair_island_nw' : 'dev_chair_island_sw';
    const zPos = 0.7 + zOffset;
    const parts = createWorkstationModel({
      roleKind: idx === 0 ? 'naya' : 'arga',
      accentHex: '#7ba4db',
      woodTex: oakTex,
      anisotropy,
      shadowTex,
      chairColor: 0x9aa3b2,
    });
    parts.deskGroup.position.set(-4.3, 0, zPos);
    parts.deskGroup.rotation.y = -Math.PI / 2;
    registerProp({
      assetName: assetDesk,
      zoneId: 'Zone_A_Dev',
      mesh: parts.deskGroup,
      hasCollider: true,
      collider: { minX: -4.85, maxX: -3.75, minZ: zPos - 1.15, maxZ: zPos + 1.15 },
    });

    parts.chairGroup.position.set(-4.96, 0, zPos);
    parts.chairGroup.rotation.y = -Math.PI / 2;
    registerProp({
      assetName: assetChair,
      zoneId: 'Zone_A_Dev',
      mesh: parts.chairGroup,
      hasCollider: true,
      collider: { minX: -5.27, maxX: -4.65, minZ: zPos - 0.32, maxZ: zPos + 0.32 },
    });
  });

  // Front-row island desks (facing right +X, back-to-back with blue divider)
  [
    {
      deskAsset: 'dev_desk_island_ne',
      chairAsset: 'dev_chair_island_ne',
      zPos: 0.7,
      roleKind: 'arga' as const,
      accentHex: '#38bdf8',
    },
    {
      deskAsset: 'dev_desk_island_se',
      chairAsset: 'dev_chair_island_se',
      zPos: 3.1,
      roleKind: 'alya' as const,
      accentHex: '#a78bfa',
    },
  ].forEach((cfg) => {
    const parts = createWorkstationModel({
      roleKind: cfg.roleKind,
      accentHex: cfg.accentHex,
      woodTex: oakTex,
      anisotropy,
      shadowTex,
      chairColor: 0x9aa3b2,
    });
    parts.deskGroup.position.set(-3.0, 0, cfg.zPos);
    parts.deskGroup.rotation.y = Math.PI / 2;
    registerProp({
      assetName: cfg.deskAsset,
      zoneId: 'Zone_A_Dev',
      mesh: parts.deskGroup,
      hasCollider: true,
      collider: {
        minX: -3.55,
        maxX: -2.45,
        minZ: cfg.zPos - 1.15,
        maxZ: cfg.zPos + 1.15,
      },
    });

    parts.chairGroup.position.set(-2.34, 0, cfg.zPos);
    parts.chairGroup.rotation.y = Math.PI / 2;
    registerProp({
      assetName: cfg.chairAsset,
      zoneId: 'Zone_A_Dev',
      mesh: parts.chairGroup,
      hasCollider: true,
      collider: {
        minX: -2.66,
        maxX: -2.02,
        minZ: cfg.zPos - 0.32,
        maxZ: cfg.zPos + 0.32,
      },
    });
  });

  // === INTERACTIVE PROPS: Zone B Wall Whiteboards (with Marker Trays) & Collaboration Hub ===
  const addBoardMarkers = (
    group: THREE.Group,
    isLeftWall: boolean,
    bx: number,
    by: number,
    bz: number
  ) => {
    const tray = new THREE.Mesh(
      isLeftWall
        ? createRoundedBoxGeometry(0.11, 0.045, 0.72, 0.015)
        : createRoundedBoxGeometry(0.72, 0.045, 0.11, 0.015),
      oakMat
    );
    tray.position.set(
      isLeftWall ? bx + 0.06 : bx,
      by - 0.84,
      isLeftWall ? bz : bz + 0.06
    );
    group.add(tray);

    [0xef4444, 0x3b82f6, 0xf2c96b].forEach((mc, mi) => {
      const marker = new THREE.Mesh(
        createRoundedBoxGeometry(
          isLeftWall ? 0.03 : 0.12,
          0.03,
          isLeftWall ? 0.12 : 0.03,
          0.01
        ),
        new THREE.MeshStandardMaterial({ color: mc, roughness: 0.5 })
      );
      marker.position.set(
        isLeftWall ? bx + 0.07 : bx - 0.16 + mi * 0.16,
        by - 0.805,
        isLeftWall ? bz - 0.16 + mi * 0.16 : bz + 0.07
      );
      group.add(marker);
    });
  };

  const leftWbGroup = new THREE.Group();
  const leftWbFrameMat = new THREE.MeshStandardMaterial({
    color: 0xd4ad7a,
    roughness: 0.72,
    metalness: 0.04,
    emissive: 0x38bdf8,
    emissiveIntensity: 0,
  });
  const leftWbFrame = new THREE.Mesh(
    createRoundedBoxGeometry(0.08, 1.68, 2.8, 0.03),
    leftWbFrameMat
  );
  leftWbFrame.position.set(-9.24, 2.2, -4.5);
  leftWbFrame.castShadow = true;
  const leftWbSurf = new THREE.Mesh(
    new THREE.PlaneGeometry(2.64, 1.5),
    new THREE.MeshBasicMaterial({ map: createWhiteboardTexture(anisotropy) })
  );
  leftWbSurf.position.set(-9.19, 2.2, -4.5);
  leftWbSurf.rotation.y = Math.PI / 2;

  const leftWbGlowMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });
  const leftWbGlowRim = new THREE.Mesh(
    createRoundedBoxGeometry(0.05, 1.78, 2.9, 0.04),
    leftWbGlowMat
  );
  leftWbGlowRim.position.set(-9.26, 2.2, -4.5);

  const leftWbHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 1.85, 2.95),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  leftWbHitbox.position.set(-9.18, 2.2, -4.5);

  leftWbGroup.add(leftWbGlowRim, leftWbFrame, leftWbSurf, leftWbHitbox);
  addBoardMarkers(leftWbGroup, true, -9.24, 2.2, -4.5);
  registerProp({
    assetName: 'wall_whiteboard_left_arch',
    zoneId: 'Zone_B_PM_BA',
    mesh: leftWbGroup,
    hasCollider: false,
  });

  // === INTERACTIVE PROP: 3D Office Entrance/Exit Door (Back-Left Wall, unobstructed in all Tiers) ===
  const officeDoorGroup = new THREE.Group();
  const doorFrameMat = new THREE.MeshStandardMaterial({
    color: 0xc29563,
    roughness: 0.72,
    metalness: 0.05,
    emissive: 0x38bdf8,
    emissiveIntensity: 0,
  });
  const doorFrameTop = new THREE.Mesh(
    createRoundedBoxGeometry(0.16, 0.14, 1.36, 0.025),
    doorFrameMat
  );
  doorFrameTop.position.set(-9.23, 2.48, 6.48);
  doorFrameTop.castShadow = true;

  const doorFrameSideN = new THREE.Mesh(
    createRoundedBoxGeometry(0.16, 2.46, 0.12, 0.025),
    doorFrameMat
  );
  doorFrameSideN.position.set(-9.23, 1.23, 5.86);
  doorFrameSideN.castShadow = true;

  const doorFrameSideS = new THREE.Mesh(
    createRoundedBoxGeometry(0.16, 2.46, 0.12, 0.025),
    doorFrameMat
  );
  doorFrameSideS.position.set(-9.23, 1.23, 7.1);
  doorFrameSideS.castShadow = true;

  const doorLeafMat = new THREE.MeshStandardMaterial({
    color: 0xf6efe5,
    roughness: 0.65,
    metalness: 0.04,
    emissive: 0x38bdf8,
    emissiveIntensity: 0,
  });
  const doorLeaf = new THREE.Mesh(
    createRoundedBoxGeometry(0.09, 2.38, 1.12, 0.02),
    doorLeafMat
  );
  doorLeaf.position.set(-9.22, 1.19, 6.48);
  doorLeaf.castShadow = true;
  doorLeaf.receiveShadow = true;

  const doorTrim = new THREE.Mesh(
    createRoundedBoxGeometry(0.03, 0.92, 0.84, 0.015),
    oakMat
  );
  doorTrim.position.set(-9.17, 0.68, 6.48);

  const doorGlass = new THREE.Mesh(
    createRoundedBoxGeometry(0.04, 0.72, 0.66, 0.015),
    new THREE.MeshStandardMaterial({
      color: 0xbfe3f7,
      roughness: 0.18,
      metalness: 0.12,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.12,
    })
  );
  doorGlass.position.set(-9.17, 1.72, 6.48);

  const doorHandlePlate = new THREE.Mesh(
    createRoundedBoxGeometry(0.03, 0.18, 0.05, 0.01),
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.3,
      metalness: 0.75,
    })
  );
  doorHandlePlate.position.set(-9.16, 1.08, 6.08);
  const doorHandleLever = new THREE.Mesh(
    createRoundedBoxGeometry(0.07, 0.035, 0.14, 0.01),
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.28,
      metalness: 0.8,
    })
  );
  doorHandleLever.position.set(-9.12, 1.09, 6.13);

  const exitSignGlowMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 0.7,
    roughness: 0.35,
  });
  const exitSignBox = new THREE.Mesh(
    createRoundedBoxGeometry(0.08, 0.2, 0.56, 0.02),
    exitSignGlowMat
  );
  exitSignBox.position.set(-9.19, 2.68, 6.48);

  const doormat = new THREE.Mesh(
    createRoundedBoxGeometry(0.92, 0.025, 1.18, 0.01),
    new THREE.MeshStandardMaterial({
      color: 0xa17449,
      roughness: 0.92,
      emissive: 0x38bdf8,
      emissiveIntensity: 0,
    })
  );
  doormat.position.set(-8.64, 0.013, 6.48);
  doormat.receiveShadow = true;

  const doormatRimMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
  });
  const doormatRim = new THREE.Mesh(
    new THREE.RingGeometry(0.56, 0.63, 4),
    doormatRimMat
  );
  doormatRim.rotation.x = -Math.PI / 2;
  doormatRim.rotation.z = Math.PI / 4;
  doormatRim.position.set(-8.64, 0.028, 6.48);

  const doorGlowMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0,
  });
  const doorGlowOutline = new THREE.Mesh(
    createRoundedBoxGeometry(0.18, 2.6, 1.44, 0.03),
    doorGlowMat
  );
  doorGlowOutline.position.set(-9.25, 1.3, 6.48);

  const doorHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 2.75, 1.45),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  doorHitbox.position.set(-8.88, 1.38, 6.48);

  officeDoorGroup.add(
    doorGlowOutline,
    doorFrameTop,
    doorFrameSideN,
    doorFrameSideS,
    doorLeaf,
    doorTrim,
    doorGlass,
    doorHandlePlate,
    doorHandleLever,
    exitSignBox,
    doormat,
    doormatRim,
    doorHitbox
  );
  registerProp({
    assetName: 'office_exit_door',
    zoneId: 'Zone_A_QA',
    mesh: officeDoorGroup,
    hasCollider: false,
  });

  const setWhiteboardHovered = (hovered: boolean) => {
    leftWbFrameMat.emissiveIntensity = hovered ? 0.55 : 0;
    leftWbGlowMat.opacity = hovered ? 0.28 : 0;
  };

  const setOfficeDoorHovered = (hovered: boolean) => {
    doorFrameMat.emissiveIntensity = hovered ? 0.5 : 0;
    doorLeafMat.emissiveIntensity = hovered ? 0.16 : 0;
    (doormat.material as THREE.MeshStandardMaterial).emissiveIntensity = hovered
      ? 0.35
      : 0;
    doormatRimMat.opacity = hovered ? 0.85 : 0.22;
    doorGlowMat.opacity = hovered ? 0.24 : 0;
    exitSignGlowMat.emissiveIntensity = hovered ? 1.35 : 0.7;
  };

  const archGroup = new THREE.Group();
  const archFrame = new THREE.Mesh(
    createRoundedBoxGeometry(2.75, 1.65, 0.08, 0.03),
    oakMat
  );
  archFrame.position.set(-3.8, 2.2, -7.74);
  archFrame.castShadow = true;
  const archSurf = new THREE.Mesh(
    new THREE.PlaneGeometry(2.58, 1.48),
    new THREE.MeshBasicMaterial({ map: createWhiteboardTexture(anisotropy) })
  );
  archSurf.position.set(-3.8, 2.2, -7.69);
  archGroup.add(archFrame, archSurf);
  addBoardMarkers(archGroup, false, -3.8, 2.2, -7.74);
  registerProp({
    assetName: 'wall_whiteboard_back_process',
    zoneId: 'Zone_B_PM_BA',
    mesh: archGroup,
    hasCollider: false,
  });

  const kanbanGroup = new THREE.Group();
  const kanbanFrame = new THREE.Mesh(
    createRoundedBoxGeometry(2.75, 1.65, 0.08, 0.03),
    oakMat
  );
  kanbanFrame.position.set(-0.35, 2.2, -7.74);
  kanbanFrame.castShadow = true;
  const kanbanSurf = new THREE.Mesh(
    new THREE.PlaneGeometry(2.58, 1.48),
    new THREE.MeshBasicMaterial({ map: createKanbanBoardTexture(anisotropy) })
  );
  kanbanSurf.position.set(-0.35, 2.2, -7.69);
  kanbanGroup.add(kanbanFrame, kanbanSurf);
  addBoardMarkers(kanbanGroup, false, -0.35, 2.2, -7.74);
  registerProp({
    assetName: 'wall_kanban_board',
    zoneId: 'Zone_B_PM_BA',
    mesh: kanbanGroup,
    hasCollider: false,
  });

  const pmHubHandles = createZoneBPmHubWithUpgrades({
    oakTex,
    creamWallMat,
    darkRackMat,
    anisotropy,
  });
  registerProp({
    assetName: 'collab_round_table',
    zoneId: 'Zone_B_PM_BA',
    mesh: pmHubHandles.tableGroup,
    hasCollider: true,
    collider: { minX: -4.72, maxX: -2.28, minZ: -5.92, maxZ: -3.48 },
    waypoint: { x: -5.55, y: 0, z: -5.95, facingRotation: Math.PI * 0.25 },
  });
  const chairNames = [
    'collab_chair_nw',
    'collab_chair_ne',
    'collab_chair_sw',
    'collab_chair_se',
  ];
  pmHubHandles.chairs.forEach((ch, idx) => {
    const cx = ch.position.x;
    const cz = ch.position.z;
    registerProp({
      assetName: chairNames[idx],
      zoneId: 'Zone_B_PM_BA',
      mesh: ch,
      hasCollider: true,
      collider: { minX: cx - 0.34, maxX: cx + 0.34, minZ: cz - 0.34, maxZ: cz + 0.34 },
      waypoint:
        idx === 0
          ? { x: cx, y: 0, z: cz, facingRotation: Math.PI * 0.25 }
          : undefined,
    });
  });

  // === INTERACTIVE PROPS: Zone C IT Support Counter ===
  const itSupport = createItSupportCounter({
    woodTex: oakTex,
    anisotropy,
    shadowTex,
  });
  itSupport.counterGroup.position.set(5.0, 0, 2.2);
  registerProp({
    assetName: 'it_support_counter',
    zoneId: 'Zone_C_IT_Support',
    mesh: itSupport.counterGroup,
    hasCollider: true,
    collider: { minX: 3.55, maxX: 6.5, minZ: 1.6, maxZ: 2.8 },
    waypoint: { x: 4.35, y: 0, z: 0.55, facingRotation: 0 },
  });

  itSupport.chairGroup.position.set(5.55, 0, 1.54);
  itSupport.chairGroup.rotation.y = Math.PI;
  registerProp({
    assetName: 'it_support_chair_1',
    zoneId: 'Zone_C_IT_Support',
    mesh: itSupport.chairGroup,
    hasCollider: true,
    collider: { minX: 5.23, maxX: 5.87, minZ: 1.22, maxZ: 1.86 },
    waypoint: { x: 5.55, y: 0, z: 1.54, facingRotation: 0 },
  });

  // === INTERACTIVE PROPS: Zone D Server Racks, Router & 3 Blue Cable Coils ===
  const serverLedMaterials: THREE.MeshStandardMaterial[] = [];
  const cableMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    roughness: 0.45,
    metalness: 0.08,
  });

  const createRack = (
    assetName: string,
    rx: number,
    rz: number,
    withRouter: boolean,
    waypointX: number,
    waypointZ: number,
    targetGroup: THREE.Group = envPropsGroup,
    extraColliderList?: NavColliderBox[]
  ) => {
    const rackGroup = new THREE.Group();
    rackGroup.position.set(rx, 0, rz);
    const body = new THREE.Mesh(
      createRoundedBoxGeometry(1.18, 2.48, 0.94, 0.07),
      darkRackMat
    );
    body.position.y = 1.24;
    body.castShadow = true;
    body.receiveShadow = true;
    rackGroup.add(body);

    for (let s = 0; s < 5; s++) {
      const slotMat = new THREE.MeshStandardMaterial({
        color: 0x1e2532,
        roughness: 0.52,
      });
      const slot = new THREE.Mesh(
        createRoundedBoxGeometry(0.92, 0.22, 0.04, 0.012),
        slotMat
      );
      slot.position.set(0, 0.54 + s * 0.37, 0.46);
      rackGroup.add(slot);

      for (let l = 0; l < 3; l++) {
        const ledColor =
          (s + l) % 3 === 0 ? 0x10b981 : (s + l) % 3 === 1 ? 0x38bdf8 : 0xf59e0b;
        const ledMat = new THREE.MeshStandardMaterial({
          color: ledColor,
          emissive: ledColor,
          emissiveIntensity: 1.4,
        });
        serverLedMaterials.push(ledMat);
        const led = new THREE.Mesh(
          new THREE.SphereGeometry(0.022, 8, 8),
          ledMat
        );
        led.position.set(-0.32 + l * 0.14, 0.54 + s * 0.37, 0.486);
        rackGroup.add(led);
      }
    }

    if (withRouter) {
      const router = new THREE.Mesh(
        createRoundedBoxGeometry(0.56, 0.14, 0.42, 0.03),
        new THREE.MeshStandardMaterial({
          color: 0x111827,
          roughness: 0.65,
          metalness: 0.08,
        })
      );
      router.position.set(0, 2.54, 0);
      router.castShadow = true;
      rackGroup.add(router);
      [-0.18, 0.18].forEach((ax) => {
        const ant = new THREE.Mesh(
          new THREE.CylinderGeometry(0.014, 0.014, 0.28, 8),
          darkRackMat
        );
        ant.position.set(ax, 2.74, -0.1);
        rackGroup.add(ant);
      });
    } else {
      const coilTop = createCableCoil(0.28, 0.048, 3, cableMat);
      coilTop.name = 'cable_coil_rack_top';
      coilTop.position.set(0, 2.48, 0);
      rackGroup.add(coilTop);
    }

    const col: NavColliderBox = {
      minX: rx - 0.62,
      maxX: rx + 0.62,
      minZ: rz - 0.5,
      maxZ: rz + 0.5,
    };
    if (extraColliderList) {
      extraColliderList.push(col);
    }
    registerProp(
      {
        assetName,
        zoneId: 'Zone_D_Network',
        mesh: rackGroup,
        hasCollider: true,
        collider: col,
        waypoint: { x: waypointX, y: 0, z: waypointZ, facingRotation: Math.PI },
      },
      targetGroup
    );
  };
  createRack('server_rack_1', 5.1, -6.3, false, 4.25, -4.3);
  createRack('server_rack_2', 7.3, -6.1, true, 7.1, -4.35);

  const clipGroup = new THREE.Group();
  const clipBack = new THREE.Mesh(
    createRoundedBoxGeometry(0.04, 0.46, 0.34, 0.015),
    oakMat
  );
  clipBack.position.set(2.65, 1.65, -2.0);
  const clipPaper = new THREE.Mesh(
    new THREE.PlaneGeometry(0.28, 0.38),
    new THREE.MeshBasicMaterial({ map: createClipboardTexture(anisotropy) })
  );
  clipPaper.position.set(2.675, 1.64, -2.0);
  clipPaper.rotation.y = Math.PI / 2;
  const clipMetal = new THREE.Mesh(
    createRoundedBoxGeometry(0.03, 0.06, 0.12, 0.008),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7 })
  );
  clipMetal.position.set(2.675, 1.85, -2.0);
  clipGroup.add(clipBack, clipPaper, clipMetal);
  registerProp({
    assetName: 'wall_clipboard',
    zoneId: 'Zone_D_Network',
    mesh: clipGroup,
    hasCollider: false,
  });

  const wallCoil = createCableCoil(0.32, 0.048, 3, cableMat);
  wallCoil.rotation.z = -Math.PI / 2;
  wallCoil.position.set(2.65, 1.65, -3.1);
  registerProp({
    assetName: 'cable_coil_wall',
    zoneId: 'Zone_D_Network',
    mesh: wallCoil,
    hasCollider: false,
  });

  const floorCoil = createCableCoil(0.35, 0.052, 3, cableMat);
  floorCoil.position.set(5.35, 0, -2.9);
  registerProp({
    assetName: 'cable_coil_floor',
    zoneId: 'Zone_D_Network',
    mesh: floorCoil,
    hasCollider: true,
    collider: { minX: 4.95, maxX: 5.75, minZ: -3.3, maxZ: -2.5 },
  });

  // === INTERACTIVE PROPS: Zone E Sculpted Organic Beanbags, Coffee Table & 4 Potted Plants ===
  const createSculptedBeanbagGeometry = () => {
    const geo = new THREE.SphereGeometry(0.64, 24, 18);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let vx = pos.getX(i);
      let vy = pos.getY(i);
      let vz = pos.getZ(i);

      // Squash vertically into cozy puff & flatten resting base
      vy *= 0.72;
      if (vy < -0.24) {
        vy = -0.24 + (vy + 0.24) * 0.15;
      }
      // Subtle wider base & plump pear taper near top
      const heightFactor = THREE.MathUtils.clamp((vy + 0.24) / 0.7, 0, 1);
      const widen = 1.08 - heightFactor * 0.16;
      vx *= widen;
      vz *= widen * 1.08;

      // Gentle front seated concavity
      if (vy > 0.05 && vz < 0.22) {
        const seatPush = Math.max(0, 1 - (vx * vx * 2.2 + (vz + 0.12) * (vz + 0.12) * 2.0));
        vy -= seatPush * 0.11;
      }
      pos.setXYZ(i, vx, vy, vz);
    }
    geo.computeVertexNormals();
    return geo;
  };

  // Tier-1-only Lounge Props Group (hidden in Tier 2/3 when replaced by Glass Meeting Room + Breakout Lounge)
  const tier1OnlyPropsGroup = new THREE.Group();
  tier1OnlyPropsGroup.name = 'env_tier_1_only_props';
  const tier1OnlyPropColliders: NavColliderBox[] = [];

  const makeBeanbag = (
    assetName: string,
    x: number,
    z: number,
    colorHex: number,
    rotY: number
  ) => {
    const bb = new THREE.Group();
    bb.position.set(x, 0, z);
    bb.rotation.y = rotY;
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.78,
      metalness: 0.04,
    });
    const base = new THREE.Mesh(createSculptedBeanbagGeometry(), mat);
    base.position.y = 0.26;
    base.castShadow = true;
    base.receiveShadow = true;

    const backBolster = new THREE.Mesh(new THREE.SphereGeometry(0.4, 18, 14), mat);
    backBolster.scale.set(0.95, 1.02, 0.68);
    backBolster.position.set(0, 0.52, 0.26);
    backBolster.castShadow = true;

    const seam = new THREE.Mesh(
      new THREE.TorusGeometry(0.61, 0.022, 8, 28),
      mat
    );
    seam.rotation.x = Math.PI / 2;
    seam.position.y = 0.22;

    bb.add(base, backBolster, seam);
    const col: NavColliderBox = {
      minX: x - 0.65,
      maxX: x + 0.65,
      minZ: z - 0.65,
      maxZ: z + 0.65,
    };
    tier1OnlyPropColliders.push(col);
    registerProp(
      {
        assetName,
        zoneId: 'Zone_E_Lounge',
        mesh: bb,
        hasCollider: true,
        collider: col,
      },
      tier1OnlyPropsGroup
    );
  };
  makeBeanbag('lounge_beanbag_blue', -1.05, 5.2, 0x7ba4db, 0.38);
  makeBeanbag('lounge_beanbag_yellow', 1.3, 5.05, 0xf2c96b, -0.45);

  // Lounge Coffee Table + 2 Mugs + Mini Succulent (Tier 1 Zone E coffee break)
  const loungeTableGroup = new THREE.Group();
  loungeTableGroup.position.set(0.1, 0, 5.2);
  const sideTableTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.38, 0.055, 24),
    creamWallMat
  );
  sideTableTop.position.set(0, 0.48, 0);
  sideTableTop.castShadow = true;
  sideTableTop.receiveShadow = true;
  const sideTableLeg = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.14, 0.46, 14),
    creamWallMat
  );
  sideTableLeg.position.set(0, 0.23, 0);
  const mug1 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.038, 0.09, 12),
    new THREE.MeshStandardMaterial({ color: 0xf2c96b, roughness: 0.55 })
  );
  mug1.position.set(-0.12, 0.55, -0.05);
  const mug2 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.038, 0.09, 12),
    new THREE.MeshStandardMaterial({ color: 0x7ba4db, roughness: 0.55 })
  );
  mug2.position.set(0.12, 0.55, 0.04);
  const miniCenterPot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.04, 0.07, 10),
    creamWallMat
  );
  miniCenterPot.position.set(0, 0.54, -0.14);
  const miniCenterLeaf = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.055, 0),
    new THREE.MeshStandardMaterial({ color: 0x4eab49, roughness: 0.68 })
  );
  miniCenterLeaf.position.set(0, 0.6, -0.14);
  loungeTableGroup.add(
    sideTableTop,
    sideTableLeg,
    mug1,
    mug2,
    miniCenterPot,
    miniCenterLeaf
  );
  const loungeTableCol: NavColliderBox = { minX: -0.3, maxX: 0.5, minZ: 4.8, maxZ: 5.6 };
  tier1OnlyPropColliders.push(loungeTableCol);
  registerProp(
    {
      assetName: 'lounge_coffee_table',
      zoneId: 'Zone_E_Lounge',
      mesh: loungeTableGroup,
      hasCollider: true,
      collider: loungeTableCol,
      waypoint: { x: 0.1, y: 0, z: 4.15, facingRotation: 0 },
    },
    tier1OnlyPropsGroup
  );

  // Corner Potted Plants (shared perimeter spots) + Bottom-Center Plant (Tier 1 only)
  const plantSpecs: [string, number, number, number, boolean][] = [
    ['plant_far_left', -8.3, 5.4, 1.08, false],
    ['plant_between_zone_a_b', -8.35, -1.55, 1.08, false],
    ['plant_top_corner', -8.1, -6.6, 1.12, false],
    ['plant_bottom_center', -0.25, 6.3, 1.0, true],
  ];
  plantSpecs.forEach(([assetName, px, pz, sc, tier1Only]) => {
    const plant = createPottedPlant(sc);
    plant.position.set(px, 0, pz);
    const pCol: NavColliderBox = {
      minX: px - 0.34,
      maxX: px + 0.34,
      minZ: pz - 0.34,
      maxZ: pz + 0.34,
    };
    if (tier1Only) {
      tier1OnlyPropColliders.push(pCol);
    }
    registerProp(
      {
        assetName,
        zoneId: 'Zone_E_Lounge',
        mesh: plant,
        hasCollider: true,
        collider: pCol,
      },
      tier1Only ? tier1OnlyPropsGroup : envPropsGroup
    );
  });

  scene.add(tier1OnlyPropsGroup);
  scene.add(envPropsGroup);

  // Shared architectural glass material & divider builder for Tier 2 & Tier 3
  const hqGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.08,
    metalness: 0.04,
    transparent: true,
    opacity: 0.28,
    ior: 1.48,
    clearcoat: isSoftwareGl ? 0.2 : 0.65,
    depthWrite: false,
  });

  const buildGlassPartition = (
    name: string,
    gx: number,
    gz: number,
    len: number,
    rotY: number,
    height = 2.05
  ) => {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(gx, 0, gz);
    g.rotation.y = rotY;
    const pane = new THREE.Mesh(
      createRoundedBoxGeometry(len, height - 0.16, 0.06, 0.02),
      hqGlassMat
    );
    pane.position.y = height * 0.5 + 0.04;
    pane.renderOrder = 4;
    const topRail = new THREE.Mesh(
      createRoundedBoxGeometry(len + 0.04, 0.06, 0.09, 0.02),
      glassFrameMat
    );
    topRail.position.y = height;
    const baseRail = new THREE.Mesh(
      createRoundedBoxGeometry(len + 0.04, 0.08, 0.11, 0.02),
      glassFrameMat
    );
    baseRail.position.y = 0.04;
    [-len * 0.5, len * 0.5].forEach((px) => {
      const post = new THREE.Mesh(
        createRoundedBoxGeometry(0.075, height, 0.095, 0.02),
        glassFrameMat
      );
      post.position.set(px, height * 0.5, 0);
      post.castShadow = true;
      g.add(post);
    });
    g.add(pane, topRail, baseRail);
    return g;
  };

  // =====================================================================
  // === TIER 2 EXPANSION: KANTOR STARTUP (Cluster, Meeting, Pantry, Lounge)
  // =====================================================================
  const tier2PropsGroup = new THREE.Group();
  tier2PropsGroup.name = 'env_tier_2_props';
  tier2PropsGroup.visible = false;
  const tier2PropColliders: NavColliderBox[] = [];

  // Helper to spawn expansion workstation slots cleanly
  const spawnExpansionSlots = (
    minTier: OfficeTier,
    targetGroup: THREE.Group,
    colliderList: NavColliderBox[]
  ) => {
    const roles: ('arga' | 'alya' | 'bimo' | 'naya')[] = [
      'arga',
      'alya',
      'bimo',
      'naya',
    ];
    const accents = ['#38bdf8', '#a78bfa', '#34d399', '#f59e0b'];
    WORKSTATION_SLOTS.filter((slot) => slot.minTier === minTier).forEach(
      (slot, idx) => {
        const parts = createWorkstationModel({
          roleKind: roles[idx % roles.length],
          accentHex: accents[idx % accents.length],
          woodTex: oakTex,
          anisotropy,
          shadowTex,
          chairColor: 0x9aa3b2,
        });
        const [dx, , dz] = slot.deskPosition;
        const [sx, , sz] = slot.seatPosition;
        const deskRot = slot.facingRight ? -Math.PI / 2 : Math.PI / 2;
        parts.deskGroup.position.set(dx, 0, dz);
        parts.deskGroup.rotation.y = deskRot;
        const deskCol: NavColliderBox = {
          minX: dx - 0.55,
          maxX: dx + 0.55,
          minZ: dz - 1.15,
          maxZ: dz + 1.15,
        };
        colliderList.push(deskCol);
        registerProp(
          {
            assetName: `${slot.id}_desk`,
            zoneId: `Zone_Tier_${minTier}`,
            mesh: parts.deskGroup,
            hasCollider: true,
            collider: deskCol,
          },
          targetGroup
        );

        parts.chairGroup.position.set(sx, 0, sz);
        parts.chairGroup.rotation.y = deskRot;
        const chairCol: NavColliderBox = {
          minX: sx - 0.32,
          maxX: sx + 0.32,
          minZ: sz - 0.32,
          maxZ: sz + 0.32,
        };
        colliderList.push(chairCol);
        registerProp(
          {
            assetName: `${slot.id}_chair`,
            zoneId: `Zone_Tier_${minTier}`,
            mesh: parts.chairGroup,
            hasCollider: true,
            collider: chairCol,
          },
          targetGroup
        );
      }
    );
  };

  // Tier 2 Island 2 Divider & 4 Workstations (clustered tightly at x = 9.35)
  const island2Divider = new THREE.Mesh(
    createRoundedBoxGeometry(0.09, 0.56, 4.6, 0.032),
    skyBlueMat
  );
  island2Divider.position.set(9.35, 1.05, 1.9);
  island2Divider.castShadow = true;
  island2Divider.receiveShadow = true;
  tier2PropColliders.push({ minX: 9.28, maxX: 9.42, minZ: -0.42, maxZ: 4.22 });
  registerProp(
    {
      assetName: 'island_2_blue_divider',
      zoneId: 'Zone_Tier_2',
      mesh: island2Divider,
      hasCollider: true,
    },
    tier2PropsGroup
  );
  spawnExpansionSlots(2, tier2PropsGroup, tier2PropColliders);

  // PM Accent Rug under Zone B Collaboration Round Table
  const pmRugGroup = new THREE.Group();
  pmRugGroup.position.set(-3.5, 0.014, -4.7);
  const pmRugOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(2.18, 2.18, 0.014, 36),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.92 })
  );
  pmRugOuter.receiveShadow = true;
  const pmRugInner = new THREE.Mesh(
    new THREE.CylinderGeometry(1.94, 1.94, 0.018, 36),
    new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.92 })
  );
  pmRugInner.receiveShadow = true;
  pmRugGroup.add(pmRugOuter, pmRugInner);
  tier2PropsGroup.add(pmRugGroup);

  // Tier 2 Left-Wall Pantry Area (Flush against Left Wall at x = -8.68, z = 9.7, facing +X)
  const pantryGroup = new THREE.Group();
  pantryGroup.position.set(-8.68, 0, 9.7);
  pantryGroup.rotation.y = Math.PI / 2;
  const pantryCabinet = new THREE.Mesh(
    createRoundedBoxGeometry(1.85, 0.78, 0.92, 0.04),
    creamWallMat
  );
  pantryCabinet.position.set(0, 0.39, 0);
  pantryCabinet.castShadow = true;
  pantryCabinet.receiveShadow = true;
  const pantryTop = new THREE.Mesh(
    createRoundedBoxGeometry(1.94, 0.07, 0.98, 0.03),
    oakMat
  );
  pantryTop.position.set(0, 0.81, 0);
  pantryTop.castShadow = true;
  pantryGroup.add(pantryCabinet, pantryTop);

  // Red Espresso / Coffee Machine on Pantry Counter
  const redCoffeeMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.35,
    metalness: 0.15,
  });
  const coffeeChromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.24,
    metalness: 0.72,
  });
  const espressoBody = new THREE.Mesh(
    createRoundedBoxGeometry(0.46, 0.44, 0.38, 0.04),
    redCoffeeMat
  );
  espressoBody.position.set(-0.22, 1.06, -0.05);
  espressoBody.castShadow = true;
  const espressoRecess = new THREE.Mesh(
    createRoundedBoxGeometry(0.32, 0.18, 0.14, 0.02),
    darkRackMat
  );
  espressoRecess.position.set(-0.22, 0.98, 0.09);
  const espressoDrip = new THREE.Mesh(
    createRoundedBoxGeometry(0.38, 0.04, 0.18, 0.015),
    coffeeChromeMat
  );
  espressoDrip.position.set(-0.22, 0.86, 0.13);
  const espressoMug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.038, 0.09, 12),
    creamWallMat
  );
  espressoMug.position.set(-0.22, 0.92, 0.14);
  pantryGroup.add(espressoBody, espressoRecess, espressoDrip, espressoMug);

  [0.36, 0.54].forEach((cx) => {
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.042, 0.1, 12),
      skyBlueMat
    );
    cup.position.set(cx, 0.89, 0.1);
    cup.castShadow = true;
    pantryGroup.add(cup);
  });

  // 3D Refrigerator / Drink Cooler (side of Pantry)
  const fridgeBody = new THREE.Mesh(
    createRoundedBoxGeometry(0.84, 1.9, 0.84, 0.06),
    creamWallMat
  );
  fridgeBody.position.set(-1.48, 0.95, 0);
  fridgeBody.castShadow = true;
  fridgeBody.receiveShadow = true;
  const fridgeGlass = new THREE.Mesh(
    createRoundedBoxGeometry(0.62, 1.18, 0.06, 0.02),
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.1,
      transparent: true,
      opacity: 0.45,
      clearcoat: isSoftwareGl ? 0.2 : 0.6,
      depthWrite: false,
    })
  );
  fridgeGlass.position.set(-1.48, 1.18, 0.41);
  fridgeGlass.renderOrder = 4;
  const fridgeHandle = new THREE.Mesh(
    createRoundedBoxGeometry(0.04, 0.42, 0.05, 0.015),
    coffeeChromeMat
  );
  fridgeHandle.position.set(-1.14, 1.18, 0.45);
  pantryGroup.add(fridgeBody, fridgeGlass, fridgeHandle);

  [0.82, 1.16, 1.48].forEach((sy, rIdx) => {
    const shelfBoard = new THREE.Mesh(
      createRoundedBoxGeometry(0.58, 0.025, 0.46, 0.008),
      coffeeChromeMat
    );
    shelfBoard.position.set(-1.48, sy, 0.12);
    pantryGroup.add(shelfBoard);
    [0x38bdf8, 0x34d399, 0xf59e0b].forEach((col, cIdx) => {
      const can = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.042, 0.13, 10),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 })
      );
      can.position.set(-1.66 + cIdx * 0.18, sy + 0.08, 0.24 - (rIdx % 2) * 0.06);
      pantryGroup.add(can);
    });
  });

  // Water Dispenser with Translucent Blue Gallon
  const dispenserBody = new THREE.Mesh(
    createRoundedBoxGeometry(0.48, 1.05, 0.48, 0.04),
    creamWallMat
  );
  dispenserBody.position.set(1.38, 0.525, 0);
  dispenserBody.castShadow = true;
  dispenserBody.receiveShadow = true;
  const dispenserNiche = new THREE.Mesh(
    createRoundedBoxGeometry(0.32, 0.24, 0.14, 0.02),
    darkRackMat
  );
  dispenserNiche.position.set(1.38, 0.78, 0.19);
  const waterJug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.19, 0.46, 16),
    new THREE.MeshPhysicalMaterial({
      color: 0x60a5fa,
      roughness: 0.14,
      transparent: true,
      opacity: 0.72,
      clearcoat: isSoftwareGl ? 0.15 : 0.4,
    })
  );
  waterJug.position.set(1.38, 1.28, 0);
  waterJug.castShadow = true;
  pantryGroup.add(dispenserBody, dispenserNiche, waterJug);

  const pantryHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(3.9, 1.9, 1.15),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  pantryHitbox.position.set(0, 0.95, 0);
  pantryGroup.add(pantryHitbox);
  tier2PropColliders.push({ minX: -9.22, maxX: -8.12, minZ: 7.95, maxZ: 11.65 });
  registerProp(
    {
      assetName: 'pantry_station_tier2',
      zoneId: 'Zone_Tier_2',
      mesh: pantryGroup,
      hasCollider: true,
    },
    tier2PropsGroup
  );

  // =====================================================================
  // === TIER 2+ DEDICATED GLASS MEETING ROOM (Ruang Meeting Kaca)
  // === Front-Left Zone: x = -6.3 .. -0.4, z = 7.4 .. 12.2
  // =====================================================================
  const meetingRoomGroup = new THREE.Group();
  meetingRoomGroup.name = 'meeting_room_glass_tier2';

  const meetingFloorMat = new THREE.MeshStandardMaterial({
    map: createAreaRugTexture(anisotropy, 'lounge'),
    roughness: 0.92,
    metalness: 0.02,
  });
  const meetingFloorPad = new THREE.Mesh(
    createRoundedBoxGeometry(5.6, 0.016, 4.5, 0.02),
    meetingFloorMat
  );
  meetingFloorPad.position.set(-3.35, 0.01, 9.8);
  meetingFloorPad.receiveShadow = true;
  meetingRoomGroup.add(meetingFloorPad);

  // Glass walls leaving 2.8m wide North doorway (x = -6.3 .. -3.5)
  meetingRoomGroup.add(
    buildGlassPartition('meeting_glass_west', -6.3, 9.8, 4.8, Math.PI / 2, 2.05),
    buildGlassPartition('meeting_glass_east', -0.4, 9.8, 4.8, Math.PI / 2, 2.05),
    buildGlassPartition('meeting_glass_south', -3.35, 12.2, 5.9, 0, 2.05),
    buildGlassPartition('meeting_glass_north', -1.95, 7.4, 3.1, 0, 2.05)
  );
  // Doorway header rail framing the open entry cleanly (no collider!)
  const meetingDoorHeader = new THREE.Mesh(
    createRoundedBoxGeometry(2.85, 0.08, 0.11, 0.02),
    glassFrameMat
  );
  meetingDoorHeader.position.set(-4.9, 2.05, 7.4);
  meetingRoomGroup.add(meetingDoorHeader);

  tier2PropColliders.push(
    { minX: -6.42, maxX: -6.18, minZ: 7.35, maxZ: 12.25 }, // West glass wall
    { minX: -0.52, maxX: -0.28, minZ: 7.35, maxZ: 12.25 }, // East glass wall
    { minX: -6.42, maxX: -0.28, minZ: 12.08, maxZ: 12.32 }, // South glass wall
    { minX: -3.55, maxX: -0.35, minZ: 7.28, maxZ: 7.52 } // North glass wall (doorway x=-6.2..-3.55 open)
  );

  // Presentation screen mounted inside Glass Meeting Room (facing +X)
  const meetingScreenGroup = new THREE.Group();
  meetingScreenGroup.position.set(-6.14, 1.52, 10.15);
  meetingScreenGroup.rotation.y = Math.PI / 2;
  const mtScreenBezel = new THREE.Mesh(
    createRoundedBoxGeometry(2.1, 1.18, 0.07, 0.025),
    darkRackMat
  );
  mtScreenBezel.castShadow = true;
  const mtScreenTex = createMeetingScreenTexture(anisotropy);
  const mtScreenDisp = new THREE.Mesh(
    new THREE.PlaneGeometry(1.94, 1.04),
    new THREE.MeshStandardMaterial({
      map: mtScreenTex,
      emissive: 0xffffff,
      emissiveMap: mtScreenTex,
      emissiveIntensity: 0.45,
      roughness: 0.25,
    })
  );
  mtScreenDisp.position.z = 0.04;
  meetingScreenGroup.add(mtScreenBezel, mtScreenDisp);
  meetingRoomGroup.add(meetingScreenGroup);

  // Meeting Conference Table at (-3.1, 0, 10.15)
  const [mtX, , mtZ] = MEETING_ROOM_TABLE_POS;
  const mtTableGroup = new THREE.Group();
  mtTableGroup.position.set(mtX, 0, mtZ);
  const mtTableTop = new THREE.Mesh(
    createRoundedBoxGeometry(2.05, 0.08, 1.1, 0.045),
    oakMat
  );
  mtTableTop.position.y = 0.75;
  mtTableTop.castShadow = true;
  mtTableTop.receiveShadow = true;
  mtTableGroup.add(mtTableTop);
  [-0.65, 0.65].forEach((lx) => {
    const leg = new THREE.Mesh(
      createRoundedBoxGeometry(0.14, 0.72, 0.62, 0.025),
      creamWallMat
    );
    leg.position.set(lx, 0.36, 0);
    leg.castShadow = true;
    mtTableGroup.add(leg);
  });
  const mtPad = new THREE.Mesh(
    createRoundedBoxGeometry(0.55, 0.025, 0.36, 0.01),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.55 })
  );
  mtPad.position.set(-0.4, 0.805, 0);
  const mtFolder = new THREE.Mesh(
    createRoundedBoxGeometry(0.32, 0.03, 0.24, 0.008),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.6 })
  );
  mtFolder.position.set(0.3, 0.805, 0.1);
  mtTableGroup.add(mtPad, mtFolder);
  meetingRoomGroup.add(mtTableGroup);
  tier2PropColliders.push({
    minX: mtX - 1.02,
    maxX: mtX + 1.02,
    minZ: mtZ - 0.56,
    maxZ: mtZ + 0.56,
  });

  // 4 Swivel Chairs inside Glass Meeting Room (West=PMO, North=Client, East, South)
  const meetingChairs: [number, number, number, number, boolean][] = [
    [mtX - 1.32, mtZ, -Math.PI / 2, 0x60a5fa, false], // West chair (Clara PMO faces +X)
    [mtX, mtZ - 0.92, Math.PI, 0xfbbf24, false], // North chair (Client faces +Z)
    [mtX + 1.32, mtZ, Math.PI / 2, 0x94a3b8, true], // East chair (faces -X)
    [mtX, mtZ + 0.92, 0, 0x94a3b8, true], // South chair (faces -Z)
  ];
  meetingChairs.forEach(([cx, cz, ry, colHex, addCol]) => {
    const ch = createStudioSwivelChair(colHex);
    ch.position.set(cx, 0, cz);
    ch.rotation.y = ry;
    meetingRoomGroup.add(ch);
    if (addCol) {
      tier2PropColliders.push({
        minX: cx - 0.3,
        maxX: cx + 0.3,
        minZ: cz - 0.3,
        maxZ: cz + 0.3,
      });
    }
  });

  const meetingHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 2.0, 4.6),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  meetingHitbox.position.set(-3.35, 1.0, 9.8);
  meetingRoomGroup.add(meetingHitbox);

  registerProp(
    {
      assetName: 'meeting_room_glass_tier2',
      zoneId: 'Zone_Tier_2',
      mesh: meetingRoomGroup,
      hasCollider: false,
    },
    tier2PropsGroup
  );

  // =====================================================================
  // === TIER 2+ COZY BREAKOUT LOUNGE (Area Santai, Front-Center)
  // === x = 0.6 .. 5.9, z = 7.7 .. 12.1
  // =====================================================================
  const breakoutRug = new THREE.Mesh(
    createRoundedBoxGeometry(4.8, 0.016, 3.8, 0.01),
    new THREE.MeshStandardMaterial({
      map: createAreaRugTexture(anisotropy, 'lounge'),
      roughness: 0.94,
    })
  );
  breakoutRug.position.set(3.25, 0.012, 9.9);
  breakoutRug.receiveShadow = true;
  tier2PropsGroup.add(breakoutRug);

  const createLoungeSofa = (colorHex: number) => {
    const sg = new THREE.Group();
    const sMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.78,
    });
    const base = new THREE.Mesh(
      createRoundedBoxGeometry(2.15, 0.4, 0.84, 0.08),
      sMat
    );
    base.position.y = 0.22;
    base.castShadow = true;
    base.receiveShadow = true;
    const back = new THREE.Mesh(
      createRoundedBoxGeometry(2.15, 0.48, 0.22, 0.07),
      sMat
    );
    back.position.set(0, 0.54, -0.31);
    back.castShadow = true;
    [-0.98, 0.98].forEach((ax) => {
      const arm = new THREE.Mesh(
        createRoundedBoxGeometry(0.2, 0.4, 0.84, 0.06),
        sMat
      );
      arm.position.set(ax, 0.4, 0);
      arm.castShadow = true;
      sg.add(arm);
    });
    [-0.55, 0.55].forEach((px, pIdx) => {
      const pillow = new THREE.Mesh(
        createRoundedBoxGeometry(0.36, 0.28, 0.14, 0.05),
        new THREE.MeshStandardMaterial({
          color: pIdx === 0 ? 0xfbbf24 : 0xf8fafc,
          roughness: 0.85,
        })
      );
      pillow.position.set(px, 0.52, -0.14);
      pillow.rotation.x = -0.2;
      sg.add(pillow);
    });
    sg.add(base, back);
    return sg;
  };

  const loungeSofaNorth = createLoungeSofa(0x3b82f6);
  loungeSofaNorth.position.set(3.35, 0, 8.2);
  tier2PropColliders.push({ minX: 2.25, maxX: 4.45, minZ: 7.75, maxZ: 8.65 });
  registerProp(
    {
      assetName: 'breakout_sofa_north',
      zoneId: 'Zone_Tier_2',
      mesh: loungeSofaNorth,
      hasCollider: true,
    },
    tier2PropsGroup
  );

  const loungeSofaWest = createLoungeSofa(0x38bdf8);
  loungeSofaWest.position.set(1.35, 0, 10.05);
  loungeSofaWest.rotation.y = Math.PI / 2;
  tier2PropColliders.push({ minX: 0.9, maxX: 1.8, minZ: 8.95, maxZ: 11.15 });
  registerProp(
    {
      assetName: 'breakout_sofa_west',
      zoneId: 'Zone_Tier_2',
      mesh: loungeSofaWest,
      hasCollider: true,
    },
    tier2PropsGroup
  );

  // Breakout Lounge Interactive Coffee Table (3.35, 0, 10.05)
  const loungeT2TableGroup = new THREE.Group();
  loungeT2TableGroup.position.set(3.35, 0, 10.05);
  const ltTop = new THREE.Mesh(
    createRoundedBoxGeometry(1.02, 0.06, 0.72, 0.03),
    oakMat
  );
  ltTop.position.y = 0.46;
  ltTop.castShadow = true;
  ltTop.receiveShadow = true;
  loungeT2TableGroup.add(ltTop);
  [
    [-0.4, -0.26],
    [0.4, -0.26],
    [-0.4, 0.26],
    [0.4, 0.26],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.025, 0.44, 10),
      darkRackMat
    );
    leg.position.set(lx, 0.22, lz);
    loungeT2TableGroup.add(leg);
  });
  const ltMug1 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.038, 0.09, 12),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55 })
  );
  ltMug1.position.set(-0.22, 0.535, 0.1);
  const ltMug2 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.038, 0.09, 12),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.55 })
  );
  ltMug2.position.set(0.18, 0.535, -0.08);
  const ltPot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.045, 0.08, 10),
    creamWallMat
  );
  ltPot.position.set(0, 0.53, 0.02);
  const ltPlant = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.065, 0),
    new THREE.MeshStandardMaterial({ color: 0x4eab49, roughness: 0.68 })
  );
  ltPlant.position.set(0, 0.6, 0.02);
  const ltHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.9, 0.9),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  ltHitbox.position.y = 0.45;
  loungeT2TableGroup.add(ltMug1, ltMug2, ltPot, ltPlant, ltHitbox);
  tier2PropColliders.push({ minX: 2.82, maxX: 3.88, minZ: 9.65, maxZ: 10.45 });
  registerProp(
    {
      assetName: 'breakout_coffee_table_t2',
      zoneId: 'Zone_Tier_2',
      mesh: loungeT2TableGroup,
      hasCollider: true,
    },
    tier2PropsGroup
  );

  // Lounge Indoor Potted Plants
  [
    ['plant_tier2_lounge_sw', 0.65, 11.65, 1.02],
    ['plant_tier2_lounge_se', 5.55, 11.65, 1.08],
  ].forEach(([name, px, pz, sc]) => {
    const pl = createPottedPlant(sc as number);
    pl.position.set(px as number, 0, pz as number);
    tier2PropColliders.push({
      minX: (px as number) - 0.34,
      maxX: (px as number) + 0.34,
      minZ: (pz as number) - 0.34,
      maxZ: (pz as number) + 0.34,
    });
    registerProp(
      {
        assetName: name as string,
        zoneId: 'Zone_Tier_2',
        mesh: pl,
        hasCollider: true,
      },
      tier2PropsGroup
    );
  });

  // Additional Server Rack with Blinking LEDs in Expanded Zone D Server Room
  createRack(
    'server_rack_tier2',
    8.95,
    -6.1,
    false,
    8.1,
    -4.2,
    tier2PropsGroup,
    tier2PropColliders
  );

  scene.add(tier2PropsGroup);

  // =====================================================================
  // === TIER 3 EXPANSION: TECH HUB HQ
  // === Tighter Island 3 + Cluster 4 + Glass Server Room (+15% Quality) + Exec PM Desk
  // =====================================================================
  const tier3PropsGroup = new THREE.Group();
  tier3PropsGroup.name = 'env_tier_3_props';
  tier3PropsGroup.visible = false;
  const tier3PropColliders: NavColliderBox[] = [];

  // Island 3 Blue Divider (4 desks at x = 14.3) + South Cluster 4 Divider (2 desks aligned at x = 9.35)
  const island3Divider = new THREE.Mesh(
    createRoundedBoxGeometry(0.09, 0.56, 4.6, 0.032),
    skyBlueMat
  );
  island3Divider.position.set(14.3, 1.05, 1.9);
  island3Divider.castShadow = true;
  tier3PropColliders.push({ minX: 14.23, maxX: 14.37, minZ: -0.42, maxZ: 4.22 });
  registerProp(
    {
      assetName: 'island_3_blue_divider',
      zoneId: 'Zone_Tier_3',
      mesh: island3Divider,
      hasCollider: true,
    },
    tier3PropsGroup
  );

  const cluster4Divider = new THREE.Mesh(
    createRoundedBoxGeometry(0.09, 0.56, 2.3, 0.032),
    skyBlueMat
  );
  cluster4Divider.position.set(9.35, 1.05, 6.6);
  cluster4Divider.castShadow = true;
  tier3PropColliders.push({ minX: 9.28, maxX: 9.42, minZ: 5.45, maxZ: 7.75 });
  registerProp(
    {
      assetName: 'cluster_4_blue_divider',
      zoneId: 'Zone_Tier_3',
      mesh: cluster4Divider,
      hasCollider: true,
    },
    tier3PropsGroup
  );
  spawnExpansionSlots(3, tier3PropsGroup, tier3PropColliders);

  // =====================================================================
  // === TIER 3 GLASS-PARTITIONED SERVER ROOM (Ruang Server Kaca, Top-Right)
  // === x = 12.5 .. 17.9, z = -7.6 .. -2.3 (+15% Kualitas Produk)
  // =====================================================================
  const serverRoomT3Group = new THREE.Group();
  serverRoomT3Group.name = 'server_room_glass_tier3';

  const srvT3FloorPad = new THREE.Mesh(
    createRoundedBoxGeometry(5.1, 0.014, 4.9, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.72 })
  );
  srvT3FloorPad.position.set(15.2, 0.009, -4.95);
  srvT3FloorPad.receiveShadow = true;
  serverRoomT3Group.add(srvT3FloorPad);

  // West glass partition & South glass partition leaving 2.0m doorway (x = 12.55 .. 14.6)
  serverRoomT3Group.add(
    buildGlassPartition('t3_srv_glass_west', 12.5, -4.95, 5.3, Math.PI / 2, 2.15),
    buildGlassPartition('t3_srv_glass_south', 16.25, -2.3, 3.3, 0, 2.15)
  );
  const srvDoorHeader = new THREE.Mesh(
    createRoundedBoxGeometry(2.1, 0.08, 0.11, 0.02),
    glassFrameMat
  );
  srvDoorHeader.position.set(13.55, 2.15, -2.3);
  serverRoomT3Group.add(srvDoorHeader);

  tier3PropColliders.push(
    { minX: 12.38, maxX: 12.62, minZ: -7.65, maxZ: -2.25 },
    { minX: 14.55, maxX: 17.95, minZ: -2.42, maxZ: -2.18 }
  );

  // 3 High-Capacity Green LED Server Racks inside Tier 3 Glass Server Room
  [13.8, 15.3, 16.8].forEach((rx, rIdx) => {
    const rack = new THREE.Group();
    rack.position.set(rx, 0, -6.2);
    const body = new THREE.Mesh(
      createRoundedBoxGeometry(1.12, 2.52, 0.92, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.58, metalness: 0.18 })
    );
    body.position.y = 1.26;
    body.castShadow = true;
    body.receiveShadow = true;
    rack.add(body);

    for (let s = 0; s < 5; s++) {
      const slot = new THREE.Mesh(
        createRoundedBoxGeometry(0.88, 0.22, 0.04, 0.012),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45 })
      );
      slot.position.set(0, 0.54 + s * 0.37, 0.45);
      rack.add(slot);

      // Prominent blinking green LED array (0x10b981)
      for (let l = 0; l < 4; l++) {
        const ledColor = l === 3 && s % 2 === 1 ? 0x34d399 : 0x10b981;
        const ledMat = new THREE.MeshStandardMaterial({
          color: ledColor,
          emissive: ledColor,
          emissiveIntensity: 1.55,
        });
        serverLedMaterials.push(ledMat);
        const led = new THREE.Mesh(
          new THREE.SphereGeometry(0.024, 8, 8),
          ledMat
        );
        led.position.set(-0.3 + l * 0.16, 0.54 + s * 0.37, 0.476);
        rack.add(led);
      }
    }

    if (rIdx === 1) {
      const statusSign = new THREE.Mesh(
        createRoundedBoxGeometry(0.95, 0.14, 0.08, 0.02),
        new THREE.MeshStandardMaterial({
          color: 0x10b981,
          emissive: 0x10b981,
          emissiveIntensity: 0.65,
        })
      );
      statusSign.position.set(0, 2.6, 0);
      rack.add(statusSign);
    }

    serverRoomT3Group.add(rack);
    tier3PropColliders.push({
      minX: rx - 0.6,
      maxX: rx + 0.6,
      minZ: -6.7,
      maxZ: -5.7,
    });
  });

  const serverRoomT3Hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 2.2, 5.0),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  serverRoomT3Hitbox.position.set(15.2, 1.1, -4.95);
  serverRoomT3Group.add(serverRoomT3Hitbox);

  registerProp(
    {
      assetName: 'server_room_glass_tier3',
      zoneId: 'Zone_Tier_3',
      mesh: serverRoomT3Group,
      hasCollider: false,
    },
    tier3PropsGroup
  );

  // =====================================================================
  // === TIER 3 PRIVATE EXECUTIVE PM DESK (Meja Eksekutif PM, Bottom-Right)
  // === x = 12.8 .. 17.9, z = 6.2 .. 12.2
  // =====================================================================
  const execPmSuiteGroup = new THREE.Group();
  execPmSuiteGroup.name = 'exec_pm_suite_tier3';

  const execRug = new THREE.Mesh(
    createRoundedBoxGeometry(4.4, 0.016, 4.2, 0.015),
    new THREE.MeshStandardMaterial({
      map: createAreaRugTexture(anisotropy, 'executive'),
      roughness: 0.9,
    })
  );
  execRug.position.set(15.5, 0.012, 9.8);
  execRug.receiveShadow = true;
  execPmSuiteGroup.add(execRug);

  // Glass partition on West side (leaving 2.6m North open entry z = 6.2 .. 8.85)
  execPmSuiteGroup.add(
    buildGlassPartition('exec_pm_glass_west', 12.8, 10.55, 3.3, Math.PI / 2, 1.95)
  );
  tier3PropColliders.push({
    minX: 12.68,
    maxX: 12.92,
    minZ: 8.85,
    maxZ: 12.25,
  });

  // Executive Desk (interactive target) at EXEC_PM_DESK_POS = [15.85, 0, 9.8] facing +X
  const [exDeskX, , exDeskZ] = EXEC_PM_DESK_POS;
  const execPmDeskGroup = new THREE.Group();
  execPmDeskGroup.position.set(exDeskX, 0, exDeskZ);
  execPmDeskGroup.rotation.y = Math.PI / 2; // local +Z faces +X (toward isometric front & exec chair)

  const execWalnutMat = new THREE.MeshStandardMaterial({
    map: oakTex,
    color: 0xb07244,
    roughness: 0.52,
    metalness: 0.06,
  });
  const execTop = new THREE.Mesh(
    createRoundedBoxGeometry(2.35, 0.09, 0.98, 0.045),
    execWalnutMat
  );
  execTop.position.y = 0.77;
  execTop.castShadow = true;
  execTop.receiveShadow = true;
  execPmDeskGroup.add(execTop);

  [-0.96, 0.96].forEach((lx) => {
    const leg = new THREE.Mesh(
      createRoundedBoxGeometry(0.14, 0.74, 0.78, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.2 })
    );
    leg.position.set(lx, 0.37, 0);
    leg.castShadow = true;
    execPmDeskGroup.add(leg);
  });

  // Dual Ultrawide Monitors on Executive Desk
  const execScreenTex1 = createMonitorScreenTexture('pm', anisotropy);
  const execScreenTex2 = createMonitorScreenTexture('code_badge', anisotropy);
  [
    { x: -0.44, angle: 0.16, tex: execScreenTex1 },
    { x: 0.44, angle: -0.16, tex: execScreenTex2 },
  ].forEach((mon) => {
    const mStand = new THREE.Mesh(
      createRoundedBoxGeometry(0.18, 0.18, 0.12, 0.02),
      darkRackMat
    );
    mStand.position.set(mon.x, 0.88, -0.22);
    const mFrame = new THREE.Mesh(
      createRoundedBoxGeometry(0.84, 0.46, 0.045, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 })
    );
    mFrame.position.set(mon.x, 1.14, -0.22);
    mFrame.rotation.y = mon.angle;
    mFrame.castShadow = true;
    const mDisp = new THREE.Mesh(
      new THREE.PlaneGeometry(0.78, 0.4),
      new THREE.MeshStandardMaterial({
        map: mon.tex,
        emissive: 0xffffff,
        emissiveMap: mon.tex,
        emissiveIntensity: 0.48,
      })
    );
    mDisp.position.set(mon.x, 1.14, -0.195);
    mDisp.rotation.y = mon.angle;
    execPmDeskGroup.add(mStand, mFrame, mDisp);
  });

  // Executive Desk Brass Lamp & Coffee Cup
  const execLampStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.06, 0.36, 10),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.7 })
  );
  execLampStem.position.set(-0.96, 0.99, 0.14);
  const execLampShade = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 0.12, 16),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    })
  );
  execLampShade.position.set(-0.92, 1.18, 0.14);
  const execDeskMug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.038, 0.095, 12),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 })
  );
  execDeskMug.position.set(0.82, 0.86, 0.16);
  const execHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 2.0, 2.6),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  execHitbox.position.set(0, 1.0, 0.35);
  execPmDeskGroup.add(execLampStem, execLampShade, execDeskMug, execHitbox);

  execPmSuiteGroup.add(execPmDeskGroup);
  tier3PropColliders.push({
    minX: exDeskX - 0.55,
    maxX: exDeskX + 0.55,
    minZ: exDeskZ - 1.2,
    maxZ: exDeskZ + 1.2,
  });

  // High-Back Leather Executive Swivel Chair facing -X (chair rotation +Math.PI/2)
  const [exChairX, , exChairZ] = EXEC_PM_SEAT_POS;
  const execChair = createStudioSwivelChair(0x1e293b, 0xf59e0b);
  execChair.position.set(exChairX, 0, exChairZ);
  execChair.rotation.y = Math.PI / 2;
  execPmSuiteGroup.add(execChair);
  tier3PropColliders.push({
    minX: exChairX - 0.16,
    maxX: exChairX + 0.16,
    minZ: exChairZ - 0.16,
    maxZ: exChairZ + 0.16,
  });

  // Executive Corner Plant
  const execPlant = createPottedPlant(1.1);
  execPlant.position.set(17.3, 0, 11.7);
  execPmSuiteGroup.add(execPlant);
  tier3PropColliders.push({ minX: 16.95, maxX: 17.65, minZ: 11.35, maxZ: 12.05 });

  registerProp(
    {
      assetName: 'exec_pm_suite_tier3',
      zoneId: 'Zone_Tier_3',
      mesh: execPmSuiteGroup,
      hasCollider: false,
    },
    tier3PropsGroup
  );

  scene.add(tier3PropsGroup);

  const applyOfficeTier = (
    tier: OfficeTier
  ): { colliders: NavColliderBox[]; bounds: NavBounds } => {
    ([1, 2, 3] as OfficeTier[]).forEach((t) => {
      tierShellGroups[t].visible = t === tier;
    });
    tier1OnlyPropsGroup.visible = tier === 1;
    tier2PropsGroup.visible = tier >= 2;
    tier3PropsGroup.visible = tier >= 3;

    const activeColliders: NavColliderBox[] = [
      ...baseStaticColliders,
      ...tierShellColliders[tier],
    ];
    for (const reg of propRegistrations) {
      if (reg.hasCollider && reg.collider) {
        activeColliders.push(reg.collider);
      }
    }
    if (tier === 1) {
      activeColliders.push(...tier1OnlyPropColliders);
    }
    if (tier >= 2) {
      activeColliders.push(...tier2PropColliders);
    }
    if (tier >= 3) {
      activeColliders.push(...tier3PropColliders);
    }

    return {
      colliders: activeColliders,
      bounds: OFFICE_TIER_BOUNDS[tier],
    };
  };

  return {
    shadowTex,
    woodTex: oakTex,
    anisotropy,
    envStaticGroup,
    envPropsGroup,
    pantryGroup,
    meetingRoomGroup,
    loungeT2TableGroup,
    serverRoomT3Group,
    execPmDeskGroup,
    loungeTableGroup,
    glassPartitionGroup: glassGroup,
    whiteboardGroup: leftWbGroup,
    officeDoorGroup,
    setWhiteboardHovered,
    setOfficeDoorHovered,
    pmHubHandles,
    itCounterGroup: itSupport.counterGroup,
    serverLedMaterials,
    applyOfficeTier,
  };
}
