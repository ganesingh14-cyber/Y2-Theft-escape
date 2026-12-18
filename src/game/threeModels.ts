import * as THREE from 'three';

export interface ArticulatedCharacter {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  bagGroup?: THREE.Group;
  sirenRed?: THREE.Mesh;
  sirenBlue?: THREE.Mesh;
}

export interface VehicleRig {
  group: THREE.Group;
  wheels: THREE.Mesh[];
}

export interface HelicopterRig {
  group: THREE.Group;
  mainRotor: THREE.Group;
  tailRotor: THREE.Mesh;
  beamMesh: THREE.Mesh;
  beamMat: THREE.MeshBasicMaterial;
  spotPool: THREE.Mesh;
  spotPoolMat: THREE.MeshBasicMaterial;
}

export function createStripedTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#f8fafc';
  for (let x = -32; x < 280; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 24, 0);
    ctx.lineTo(x + 4, 64);
    ctx.lineTo(x - 20, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createCrateTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#92400e';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 118, 118);
  ctx.fillStyle = '#b45309';
  for (let y = 16; y < 112; y += 22) {
    ctx.fillRect(14, y, 100, 14);
  }
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(12, 12);
  ctx.lineTo(116, 116);
  ctx.moveTo(116, 12);
  ctx.lineTo(12, 116);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSignTexture(
  text: string,
  bgColor: string,
  textColor: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 244, 84);
  ctx.fillStyle = textColor;
  ctx.font = '800 34px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 50);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Cute stylized 3D model of Velu (young watchman with bright uniform, expressive face,
 * watchman cap, and brown strapped money-bag backpack). Bottom-center pivot at y = 0.
 */
export function createVeluModel(): ArticulatedCharacter {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf4c298, roughness: 0.62, metalness: 0.02 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.55, metalness: 0.05 }); // Warm yellow watchman/boy hoodie like ref + navy vest/collar
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.6, metalness: 0.08 });
  const jeansMat = new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.72, metalness: 0.04 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.5, metalness: 0.05 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x5b341a, roughness: 0.75, metalness: 0.02 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.55, metalness: 0.1 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.22, metalness: 0.85 });
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.78, metalness: 0.04 });
  const bagTrimMat = new THREE.MeshStandardMaterial({ color: 0xb47842, roughness: 0.7, metalness: 0.05 });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0.0 });
  const eyeIrisMat = new THREE.MeshStandardMaterial({ color: 0x2a1810, roughness: 0.12, metalness: 0.1 });

  // Legs (articulated at hips y = 0.48)
  const makeLeg = (zOffset: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(0, 0.48, zOffset);

    const pant = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.36, 12), jeansMat);
    pant.position.y = -0.18;
    pant.castShadow = true;
    legPivot.add(pant);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.16), shoeMat);
    shoe.position.set(0.04, -0.4, 0);
    shoe.castShadow = true;
    legPivot.add(shoe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.04, 0.17), soleMat);
    sole.position.set(0.04, -0.46, 0);
    legPivot.add(sole);

    return legPivot;
  };

  const leftLeg = makeLeg(0.12);
  const rightLeg = makeLeg(-0.12);
  bodyPivot.add(leftLeg, rightLeg);

  // Torso (warm yellow hoodie + watchman vest trim + utility belt)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.48, 14), shirtMat);
  torso.position.y = 0.72;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.24, 0.28, 14), vestMat);
  vest.position.y = 0.76;
  vest.castShadow = true;
  bodyPivot.add(vest);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.07, 14), hairMat);
  belt.position.y = 0.52;
  bodyPivot.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.08), goldMat);
  buckle.position.set(0.23, 0.52, 0);
  bodyPivot.add(buckle);

  // Backpack-style Money Bag on back (-X is back when facing +X)
  const bagGroup = new THREE.Group();
  bagGroup.position.set(-0.26, 0.72, 0);

  const sack = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), bagMat);
  sack.scale.set(0.85, 1.15, 1.0);
  sack.castShadow = true;
  bagGroup.add(sack);

  const sackNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.12, 10), bagMat);
  sackNeck.position.y = 0.23;
  bagGroup.add(sackNeck);

  const sackTie = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.025, 8, 14), goldMat);
  sackTie.rotation.x = Math.PI / 2;
  sackTie.position.y = 0.21;
  bagGroup.add(sackTie);

  // Straps wrapping shoulders
  const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.05), bagTrimMat);
  strapL.position.set(0.14, 0.18, 0.13);
  const strapR = strapL.clone();
  strapR.position.z = -0.13;
  bagGroup.add(strapL, strapR);
  bodyPivot.add(bagGroup);

  // Arms
  const makeArm = (zOffset: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(0, 0.9, zOffset);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.065, 0.3, 10), shirtMat);
    sleeve.position.y = -0.15;
    sleeve.castShadow = true;
    armPivot.add(sleeve);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), skinMat);
    hand.position.y = -0.32;
    armPivot.add(hand);

    return armPivot;
  };

  const leftArm = makeArm(0.28);
  const rightArm = makeArm(-0.28);
  bodyPivot.add(leftArm, rightArm);

  // Cute stylized Head (larger appealing head ratio like reference boy)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.18, 0);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 18, 16), skinMat);
  head.scale.set(1.0, 0.96, 1.04);
  head.castShadow = true;
  headGroup.add(head);

  // Ears
  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), skinMat);
  earL.position.set(-0.02, -0.02, 0.27);
  const earR = earL.clone();
  earR.position.z = -0.27;
  headGroup.add(earL, earR);

  // Big expressive 3D eyes facing +X
  const makeEye = (zPos: number) => {
    const eyeGrp = new THREE.Group();
    eyeGrp.position.set(0.22, 0.02, zPos);
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 12), eyeWhiteMat);
    sclera.scale.set(0.55, 1.15, 0.95);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), eyeIrisMat);
    iris.position.set(0.022, 0, 0);
    iris.scale.set(0.55, 1.1, 0.95);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), eyeWhiteMat);
    glint.position.set(0.042, 0.025, 0.015);
    eyeGrp.add(sclera, iris, glint);
    return eyeGrp;
  };
  headGroup.add(makeEye(0.1), makeEye(-0.1));

  // Nose & Brows
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), skinMat);
  nose.position.set(0.27, -0.03, 0);
  headGroup.add(nose);

  const browL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.02, 0.075), hairMat);
  browL.position.set(0.24, 0.11, 0.1);
  const browR = browL.clone();
  browR.position.z = -0.1;
  headGroup.add(browL, browR);

  // Hair tuft + Watchman Cap
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.275, 14, 12), hairMat);
  hairBack.position.set(-0.04, 0.06, 0);
  headGroup.add(hairBack);

  const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.16, 16), capMat);
  capCrown.position.set(0, 0.22, 0);
  capCrown.castShadow = true;
  headGroup.add(capCrown);

  const capVisor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.34), capMat);
  capVisor.position.set(0.2, 0.15, 0);
  headGroup.add(capVisor);

  const capBadge = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12), goldMat);
  capBadge.rotation.z = Math.PI / 2;
  capBadge.position.set(0.26, 0.23, 0);
  headGroup.add(capBadge);

  bodyPivot.add(headGroup);

  return {
    group,
    bodyPivot,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    bagGroup,
  };
}

/**
 * Articulated 3D Security Guard / Police Officer model with flashlight & optional siren beacon.
 */
export function createOfficerModel(
  variant: 'bank' | 'police',
  isTrailingCop = false
): ArticulatedCharacter {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6b082, roughness: 0.65, metalness: 0.02 });
  const uniformMat = new THREE.MeshStandardMaterial({
    color: variant === 'bank' ? 0x334155 : 0x1d4ed8,
    roughness: 0.6,
    metalness: 0.08,
  });
  const pantMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72, metalness: 0.05 });
  const capMat = new THREE.MeshStandardMaterial({
    color: variant === 'bank' ? 0x0f172a : 0x172554,
    roughness: 0.5,
    metalness: 0.12,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.2, metalness: 0.9 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.1 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x020617,
    roughness: 0.1,
    metalness: 0.8,
  });

  const makeLeg = (zOffset: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(0, 0.5, zOffset);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.09, 0.4, 10), pantMat);
    leg.position.y = -0.2;
    leg.castShadow = true;
    legPivot.add(leg);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.15), pantMat);
    boot.position.set(0.04, -0.45, 0);
    legPivot.add(boot);
    return legPivot;
  };

  const leftLeg = makeLeg(0.12);
  const rightLeg = makeLeg(-0.12);
  bodyPivot.add(leftLeg, rightLeg);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.21, 0.54, 12), uniformMat);
  torso.position.y = 0.77;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 6), goldMat);
  badge.rotation.z = Math.PI / 2;
  badge.position.set(0.22, 0.88, 0.09);
  bodyPivot.add(badge);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.07, 12), pantMat);
  belt.position.y = 0.54;
  bodyPivot.add(belt);

  const makeArm = (zOffset: number, withFlashlight: boolean) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(0, 0.96, zOffset);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.065, 0.34, 10), uniformMat);
    sleeve.position.y = -0.17;
    sleeve.castShadow = true;
    armPivot.add(sleeve);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), skinMat);
    hand.position.y = -0.35;
    armPivot.add(hand);

    if (withFlashlight) {
      const torch = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.035, 0.22, 10),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.3, metalness: 0.8 })
      );
      torch.rotation.z = -Math.PI / 2;
      torch.position.set(0.12, -0.35, 0);
      armPivot.add(torch);

      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(0.38, 1.3, 14, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xfef08a,
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      beam.rotation.z = Math.PI / 2;
      beam.position.set(0.88, -0.35, 0);
      armPivot.add(beam);
    }

    return armPivot;
  };

  const leftArm = makeArm(0.28, false);
  const rightArm = makeArm(-0.28, true);
  rightArm.rotation.z = 0.55; // Hold flashlight forward
  bodyPivot.add(leftArm, rightArm);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.24, 0);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 14), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  // Sunglasses / stern eyes
  const shades = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.28), glassMat);
  shades.position.set(0.19, 0.03, 0);
  headGroup.add(shades);

  const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 0.14), eyeMat);
  mustache.position.set(0.21, -0.06, 0);
  headGroup.add(mustache);

  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.14, 14), capMat);
  capTop.position.set(0, 0.18, 0);
  capTop.castShadow = true;
  headGroup.add(capTop);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 0.3), pantMat);
  visor.position.set(0.16, 0.12, 0);
  headGroup.add(visor);

  const capEmblem = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.06), goldMat);
  capEmblem.position.set(0.22, 0.19, 0);
  headGroup.add(capEmblem);

  let sirenRed: THREE.Mesh | undefined;
  let sirenBlue: THREE.Mesh | undefined;
  if (isTrailingCop) {
    sirenRed = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    sirenRed.position.set(-0.04, 0.33, 0.09);
    sirenBlue = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x3b82f6 })
    );
    sirenBlue.position.set(-0.04, 0.33, -0.09);
    headGroup.add(sirenRed, sirenBlue);
  }

  bodyPivot.add(headGroup);

  return {
    group,
    bodyPivot,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    sirenRed,
    sirenBlue,
  };
}

/**
 * Multi-part 3D Vehicle (car, taxi, motorbike) with rotating wheels and headlights.
 */
export function createVehicleModel(
  kind: 'car' | 'taxi' | 'bike',
  worldW: number,
  worldH: number
): VehicleRig {
  const group = new THREE.Group();
  const wheels: THREE.Mesh[] = [];

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.15, metalness: 0.6 });
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  const makeWheel = (x: number, z: number, r: number) => {
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.14, 14), tireMat);
    tire.rotation.x = Math.PI / 2;
    tire.position.set(x, r, z);
    tire.castShadow = true;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.15, 10), rimMat);
    tire.add(hub);
    wheels.push(tire);
    group.add(tire);
  };

  if (kind === 'bike') {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.45 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(worldW * 0.72, worldH * 0.38, 0.36), frameMat);
    body.position.set(0, worldH * 0.55, 0);
    body.castShadow = true;
    group.add(body);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(worldW * 0.38, 0.14, 0.32), tireMat);
    seat.position.set(0.08, worldH * 0.82, 0);
    group.add(seat);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.32), glassMat);
    windshield.position.set(-worldW * 0.28, worldH * 0.86, 0);
    windshield.rotation.z = 0.35;
    group.add(windshield);

    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), lightMat);
    lamp.position.set(-worldW * 0.38, worldH * 0.62, 0);
    group.add(lamp);

    makeWheel(-worldW * 0.3, 0, 0.23);
    makeWheel(worldW * 0.3, 0, 0.23);
  } else {
    const bodyColor = kind === 'taxi' ? 0xeab308 : 0x2563eb;
    const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.3, metalness: 0.4 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(worldW, worldH * 0.5, 0.92), bodyMat);
    chassis.position.set(0, worldH * 0.45, 0);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    group.add(chassis);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(worldW * 0.56, worldH * 0.42, 0.82), bodyMat);
    cabin.position.set(0.05, worldH * 0.84, 0);
    cabin.castShadow = true;
    group.add(cabin);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(worldW * 0.58, worldH * 0.3, 0.84), glassMat);
    glass.position.set(0.05, worldH * 0.84, 0);
    group.add(glass);

    if (kind === 'taxi') {
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.14, 0.28),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      sign.position.set(0.05, worldH * 1.1, 0);
      group.add(sign);
    }

    const lampL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.18), lightMat);
    lampL.position.set(-worldW / 2 - 0.01, worldH * 0.46, 0.28);
    const lampR = lampL.clone();
    lampR.position.z = -0.28;
    group.add(lampL, lampR);

    const wheelOffset = worldW * 0.3;
    makeWheel(-wheelOffset, 0.44, 0.24);
    makeWheel(wheelOffset, 0.44, 0.24);
    makeWheel(-wheelOffset, -0.44, 0.24);
    makeWheel(wheelOffset, -0.44, 0.24);
  }

  return { group, wheels };
}

/**
 * 3D Police Helicopter with rotating main/tail rotors and volumetric spotlight cone.
 */
export function createHelicopterModel(): HelicopterRig {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.55 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.35, metalness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.12, metalness: 0.7 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.85 });

  const hull = new THREE.Mesh(new THREE.SphereGeometry(0.85, 16, 12), hullMat);
  hull.scale.set(1.55, 0.72, 0.82);
  hull.castShadow = true;
  group.add(hull);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 1.42), accentMat);
  stripe.position.y = -0.06;
  group.add(stripe);

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 12), glassMat);
  canopy.scale.set(1.2, 0.75, 0.78);
  canopy.position.set(-0.55, 0.08, 0);
  group.add(canopy);

  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 1.65, 10), hullMat);
  tail.rotation.z = Math.PI / 2;
  tail.position.set(1.55, 0.12, 0);
  group.add(tail);

  const tailRotor = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.68, 0.05), metalMat);
  tailRotor.position.set(2.35, 0.18, 0.18);
  group.add(tailRotor);

  // Skids
  const skidL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.9, 8), metalMat);
  skidL.rotation.z = Math.PI / 2;
  skidL.position.set(-0.1, -0.78, 0.52);
  const skidR = skidL.clone();
  skidR.position.z = -0.52;
  group.add(skidL, skidR);

  // Main Rotor
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 0.68, 0);
  const blade1 = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.04, 0.16), metalMat);
  const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 3.6), metalMat);
  mainRotor.add(blade1, blade2);
  group.add(mainRotor);

  // Volumetric Spotlight Beam (positioned & oriented in update loop)
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beamGeo = new THREE.ConeGeometry(1, 1, 20, 1, true);
  // Shift cone so tip is at y = 0 and base at y = -1
  beamGeo.translate(0, -0.5, 0);
  const beamMesh = new THREE.Mesh(beamGeo, beamMat);

  const spotPoolMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const spotPool = new THREE.Mesh(new THREE.CircleGeometry(1.3, 24), spotPoolMat);
  spotPool.rotation.x = -Math.PI / 2;

  return { group, mainRotor, tailRotor, beamMesh, beamMat, spotPool, spotPoolMat };
}
