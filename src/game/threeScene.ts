import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { getLaserPhase } from './engine';
import {
  ArticulatedCharacter,
  createCrateTexture,
  createHelicopterModel,
  createOfficerModel,
  createSignTexture,
  createStripedTexture,
  createVehicleModel,
  createVeluModel,
  HelicopterRig,
  VehicleRig,
} from './threeModels';
import { LevelRuntime } from './types';

// Coordinate conversion: 38 px = 1 Three.js world unit
const PX_TO_WORLD = 1 / 38;

export function toWorldX(px: number): number {
  return px * PX_TO_WORLD;
}

export function toWorldY(pxY: number, groundY: number): number {
  return (groundY - pxY) * PX_TO_WORLD;
}

interface LaserVisual {
  beam: THREE.Mesh;
  beamMat: THREE.MeshBasicMaterial;
  glow: THREE.Mesh;
  glowMat: THREE.MeshBasicMaterial;
}

export interface ThreeWorldController {
  update: (rt: LevelRuntime, dt: number, closeUp: boolean) => void;
  resize: (width: number, height: number) => void;
  dispose: () => void;
  isSoftwareGl: boolean;
  renderer: THREE.WebGLRenderer;
}

const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _beamDir = new THREE.Vector3();

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function createThreeWorld(
  container: HTMLElement,
  rt: LevelRuntime
): ThreeWorldController {
  const isSoftwareGl = detectSoftwareWebGL();
  const width = Math.max(320, container.clientWidth);
  const height = Math.max(240, container.clientHeight);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();

  // Studio Environment Map (RoomEnvironment)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  // Camera: Close-up 2.5D perspective camera
  const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 180);

  const { def } = rt;
  const worldWidth = def.width * PX_TO_WORLD;

  // Theme palette & atmospheric fog
  const themeConfig = {
    bank: {
      bg: 0x0b1220,
      fog: 0x0b1220,
      hemiSky: 0x93c5fd,
      hemiGround: 0x1e293b,
      keyColor: 0xfff3d6,
      keyIntensity: 1.8,
      groundColor: 0x253045,
    },
    road: {
      bg: 0x7dd3fc,
      fog: 0xbae6fd,
      hemiSky: 0xe0f2fe,
      hemiGround: 0x475569,
      keyColor: 0xfff7ed,
      keyIntensity: 2.2,
      groundColor: 0x1e293b,
    },
    night_plaza: {
      bg: 0x040918,
      fog: 0x071024,
      hemiSky: 0x60a5fa,
      hemiGround: 0x0f172a,
      keyColor: 0xdbeafe,
      keyIntensity: 1.45,
      groundColor: 0x1e293b,
    },
    cctv_wing: {
      bg: 0x071324,
      fog: 0x081528,
      hemiSky: 0x38bdf8,
      hemiGround: 0x0f172a,
      keyColor: 0xe0f2fe,
      keyIntensity: 1.75,
      groundColor: 0x16243a,
    },
  }[def.theme];

  scene.background = new THREE.Color(themeConfig.bg);
  scene.fog = new THREE.Fog(themeConfig.fog, 22, 68);

  // Three-point + Hemisphere lighting rig
  const hemiLight = new THREE.HemisphereLight(
    themeConfig.hemiSky,
    themeConfig.hemiGround,
    0.85
  );
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(
    themeConfig.keyColor,
    themeConfig.keyIntensity
  );
  keyLight.position.set(10, 14, 12);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.width = 1024;
  keyLight.shadow.mapSize.height = 1024;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 45;
  keyLight.shadow.camera.left = -14;
  keyLight.shadow.camera.right = 14;
  keyLight.shadow.camera.top = 12;
  keyLight.shadow.camera.bottom = -8;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);
  scene.add(keyLight.target);

  const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.55);
  rimLight.position.set(-6, 8, -10);
  scene.add(rimLight);

  // Disposable textures
  const textures: THREE.Texture[] = [];
  const crateTex = createCrateTexture();
  crateTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const stripeTex = createStripedTexture();
  stripeTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  textures.push(crateTex, stripeTex);

  // 1. Ground & Road/Floor Surface
  const groundGroup = new THREE.Group();
  const floorGeo = new THREE.BoxGeometry(worldWidth + 30, 2, 14);
  const floorMat = new THREE.MeshStandardMaterial({
    color: themeConfig.groundColor,
    roughness: 0.78,
    metalness: 0.08,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.set(worldWidth / 2, -1, 0);
  floorMesh.receiveShadow = true;
  groundGroup.add(floorMesh);

  if (def.theme === 'road') {
    // Sidewalk curb + dashed yellow road stripes
    const curb = new THREE.Mesh(
      new THREE.BoxGeometry(worldWidth + 30, 0.18, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 })
    );
    curb.position.set(worldWidth / 2, 0.06, -2.0);
    curb.receiveShadow = true;
    groundGroup.add(curb);

    const stripeGeo = new THREE.BoxGeometry(1.4, 0.03, 0.2);
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const count = Math.floor((worldWidth + 16) / 3.2);
    const stripes = new THREE.InstancedMesh(stripeGeo, stripeMat, count);
    const m = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      m.makeTranslation(i * 3.2 - 4, 0.02, 0.8);
      stripes.setMatrixAt(i, m);
    }
    stripes.computeBoundingSphere();
    groundGroup.add(stripes);
  } else {
    // Subtle polished floor trim strip along z = 0
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(worldWidth + 30, 0.04, 2.6),
      new THREE.MeshStandardMaterial({
        color: def.theme === 'cctv_wing' ? 0x0ea5e9 : 0x475569,
        roughness: 0.35,
        metalness: 0.4,
      })
    );
    strip.position.set(worldWidth / 2, 0.01, 0);
    strip.receiveShadow = true;
    groundGroup.add(strip);
  }
  scene.add(groundGroup);

  // 2. Parallax 3D Background Architecture
  build3DBackground(scene, def.theme, worldWidth);

  // 3. Platforms (Tables, Awnings, Vans, Crates, Server Racks)
  const crateMat = new THREE.MeshStandardMaterial({ map: crateTex, roughness: 0.78 });
  const tableTopMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.42, metalness: 0.08 });
  const tableLegMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.65 });
  const awningMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4, metalness: 0.25 });
  const rackMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.6 });

  for (const plat of def.platforms) {
    const pw = plat.w * PX_TO_WORLD;
    const ph = plat.h * PX_TO_WORLD;
    const px = toWorldX(plat.x + plat.w / 2);
    const pyTop = toWorldY(plat.y, def.groundY);

    if (plat.style === 'crate') {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, 1.8), crateMat);
      mesh.position.set(px, pyTop - ph / 2, 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
    } else if (plat.style === 'van') {
      const vanGroup = new THREE.Group();
      vanGroup.position.set(px, 0, 0);
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(pw, ph * 0.78, 1.85),
        new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.35, metalness: 0.45 })
      );
      body.position.y = ph * 0.52;
      body.castShadow = true;
      body.receiveShadow = true;
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(pw * 0.96, 0.22, 1.75),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 })
      );
      roof.position.y = ph - 0.11;
      roof.castShadow = true;
      const siren = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.14, 0.5),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      siren.position.set(-0.25, ph + 0.06, 0);
      const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.2, 14);
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.85 });
      for (const wx of [-pw * 0.32, pw * 0.32]) {
        for (const wz of [0.88, -0.88]) {
          const w = new THREE.Mesh(wheelGeo, wheelMat);
          w.rotation.x = Math.PI / 2;
          w.position.set(wx, 0.28, wz);
          vanGroup.add(w);
        }
      }
      vanGroup.add(body, roof, siren);
      scene.add(vanGroup);
    } else if (plat.style === 'table') {
      const top = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, 1.7), tableTopMat);
      top.position.set(px, pyTop - ph / 2, 0);
      top.castShadow = true;
      top.receiveShadow = true;
      scene.add(top);

      const legH = Math.max(0.2, pyTop - ph);
      for (const lx of [px - pw * 0.4, px + pw * 0.4]) {
        for (const lz of [0.65, -0.65]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, legH, 0.14), tableLegMat);
          leg.position.set(lx, legH / 2, lz);
          leg.castShadow = true;
          scene.add(leg);
        }
      }
    } else {
      const mat =
        plat.style === 'awning'
          ? awningMat
          : plat.style === 'rack'
          ? rackMat
          : steelMat;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, 1.75), mat);
      deck.position.set(px, pyTop - ph / 2, 0);
      deck.castShadow = true;
      deck.receiveShadow = true;
      scene.add(deck);

      // Support posts behind z = -0.75 so Velu never clips visually
      const postH = Math.max(0.2, pyTop - ph);
      for (const lx of [px - pw * 0.42, px + pw * 0.42]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, postH, 0.12), steelMat);
        post.position.set(lx, postH / 2, -0.72);
        scene.add(post);
      }
    }
  }

  // 4. Roadblocks
  const rbBarMat = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.45 });
  const rbLegMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.6 });
  for (const rb of def.roadblocks) {
    const rw = rb.w * PX_TO_WORLD;
    const rh = rb.h * PX_TO_WORLD;
    const rx = toWorldX(rb.x + rb.w / 2);
    const rbGrp = new THREE.Group();
    rbGrp.position.set(rx, 0, 0);

    const board = new THREE.Mesh(new THREE.BoxGeometry(rw, rh * 0.46, 0.24), rbBarMat);
    board.position.y = rh * 0.72;
    board.castShadow = true;
    rbGrp.add(board);

    for (const lx of [-rw * 0.34, rw * 0.34]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, rh * 0.9, 0.75), rbLegMat);
      leg.position.set(lx, rh * 0.45, 0);
      leg.castShadow = true;
      rbGrp.add(leg);
    }

    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b })
    );
    beacon.position.set(0, rh + 0.08, 0);
    rbGrp.add(beacon);

    scene.add(rbGrp);
  }

  // 5. Coins
  const coinGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.09, 18);
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.18,
    metalness: 0.9,
    emissive: 0x854d0e,
    emissiveIntensity: 0.35,
  });
  const coinMeshes: THREE.Mesh[] = rt.coins.map((c) => {
    const m = new THREE.Mesh(coinGeo, coinMat);
    m.rotation.x = Math.PI / 2;
    m.position.set(toWorldX(c.x), toWorldY(c.y, def.groundY), 0);
    m.castShadow = true;
    scene.add(m);
    return m;
  });

  // 6. Lasers
  const laserVisuals: LaserVisual[] = def.lasers.map((l) => {
    const lx = toWorldX(l.x);
    const yTop = toWorldY(l.y1, def.groundY);
    const yBot = toWorldY(l.y2, def.groundY);
    const len = yTop - yBot;

    const emitterTop = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.22, 12), steelMat);
    emitterTop.position.set(lx, yTop + 0.06, 0);
    const emitterBot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.16, 12), steelMat);
    emitterBot.position.set(lx, yBot + 0.08, 0);
    scene.add(emitterTop, emitterBot);

    const beamMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.95 });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, len, 10), beamMat);
    beam.position.set(lx, yBot + len / 2, 0);

    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, len, 10), glowMat);
    glow.position.set(lx, yBot + len / 2, 0);

    scene.add(beam, glow);
    return { beam, beamMat, glow, glowMat };
  });

  // 7. Vehicles
  const vehicleRigs: VehicleRig[] = rt.vehicles.map((v) => {
    const rig = createVehicleModel(
      v.kind,
      v.w * PX_TO_WORLD,
      v.h * PX_TO_WORLD
    );
    rig.group.position.set(toWorldX(v.x + v.w / 2), 0, 0);
    scene.add(rig.group);
    return rig;
  });

  // 8. Guards / Police Officers
  const guardRigs: ArticulatedCharacter[] = rt.guards.map((g) => {
    const rig = createOfficerModel(g.variant, false);
    rig.group.position.set(toWorldX(g.x + g.w / 2), 0, 0);
    scene.add(rig.group);
    return rig;
  });

  // 9. Trailing Police Officer (Level 2)
  let trailingRig: ArticulatedCharacter | null = null;
  if (rt.trailingPolice.active) {
    trailingRig = createOfficerModel('police', true);
    trailingRig.group.position.set(
      toWorldX(rt.trailingPolice.x + rt.trailingPolice.w / 2),
      0,
      0
    );
    scene.add(trailingRig.group);
  }

  // 10. Velu (3D Hero Model + Contact Shadow)
  const veluRig = createVeluModel();
  veluRig.group.position.set(
    toWorldX(rt.player.x + rt.player.w / 2),
    toWorldY(rt.player.y + rt.player.h, def.groundY),
    0
  );
  scene.add(veluRig.group);

  // Soft contact shadow disc directly on ground beneath Velu
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.45, 20),
    new THREE.MeshBasicMaterial({
      color: 0x020617,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.025;
  scene.add(shadowDisc);

  // 11. Helicopter (Level 3)
  let heliRig: HelicopterRig | null = null;
  if (rt.helicopter.active) {
    heliRig = createHelicopterModel();
    scene.add(heliRig.group, heliRig.beamMesh, heliRig.spotPool);
  }

  // 12. Goal 3D Structure
  const goalTex = createSignTexture(
    def.goal.label,
    def.goal.kind === 'cctv_terminal' ? '#0e7490' : '#059669',
    '#ffffff'
  );
  textures.push(goalTex);
  const goalMesh = buildGoal3D(def.goal, def.groundY, goalTex);
  scene.add(goalMesh);

  // Pre-warm shaders on GPU
  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // Initial camera snap & responsive viewport metrics
  let currentAspect = width / height;
  const startWorldX = toWorldX(rt.player.x + rt.player.w / 2);
  let veluFacingAngle = -0.35;

  const getResponsiveCameraTargets = (aspect: number, closeUp: boolean) => {
    // Widen FOV slightly on narrow/portrait screens so horizontal view stays generous without tiny sprites
    const targetFov = aspect < 0.85 ? 50 : aspect < 1.15 ? 44 : 38;
    if (Math.abs(camera.fov - targetFov) > 0.1) {
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    }

    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    // Guarantee minimum horizontal world units visible ahead/around Velu even on narrow mobile screens
    const desiredMinWidth = closeUp ? (aspect < 1 ? 9.6 : 10.6) : 13.8;
    const desiredMinHeight = closeUp ? 6.1 : 7.8;

    const zForWidth = desiredMinWidth / (2 * tanHalfFov * Math.max(0.38, aspect));
    const zForHeight = desiredMinHeight / (2 * tanHalfFov);
    const targetZ = THREE.MathUtils.clamp(Math.max(zForWidth, zForHeight), 8.8, 22.5);

    // Compute actual visible half-width so camera clamps cleanly inside level bounds
    const visibleHalfW = Math.min(worldWidth * 0.45, targetZ * tanHalfFov * aspect);

    // Look ahead more on wide screens, slightly centered on portrait so player & oncoming obstacles are both visible
    const lookAhead = aspect < 0.85 ? 1.45 : closeUp ? 1.15 : 1.75;
    // Raise look target slightly on portrait so ground sits comfortably above bottom touch controls
    const baseY = (closeUp ? 2.15 : 2.75) + (aspect < 0.85 ? 0.55 : 0);

    return { targetZ, visibleHalfW, lookAhead, baseY };
  };

  const initialCam = getResponsiveCameraTargets(currentAspect, true);
  let camX = Math.max(
    Math.min(worldWidth / 2, initialCam.visibleHalfW * 0.85),
    Math.min(
      Math.max(worldWidth / 2, worldWidth - initialCam.visibleHalfW * 0.85),
      startWorldX + initialCam.lookAhead
    )
  );
  let camY = initialCam.baseY;
  let camZCurrent = initialCam.targetZ;

  const update = (currRt: LevelRuntime, dt: number, closeUp: boolean) => {
    const p = currRt.player;
    const vx = toWorldX(p.x + p.w / 2);
    const vy = toWorldY(p.y + p.h, def.groundY);

    // Velu position & smooth 3/4 facing toward camera so face + bag stay visible
    veluRig.group.position.set(vx, vy, 0);
    const facingTarget = p.facing === 1 ? -0.35 : Math.PI + 0.35;
    veluFacingAngle = THREE.MathUtils.damp(veluFacingAngle, facingTarget, 14, dt);
    veluRig.group.rotation.y = veluFacingAngle;

    // Velu limb animation
    const speedRatio = Math.min(1, Math.abs(p.vx) / def.playerSpeed);
    if (!p.onGround) {
      veluRig.leftLeg.rotation.z = 0.45;
      veluRig.rightLeg.rotation.z = -0.35;
      veluRig.leftArm.rotation.z = 0.9;
      veluRig.rightArm.rotation.z = -0.7;
      veluRig.bodyPivot.rotation.z = -0.12 * speedRatio;
    } else if (speedRatio > 0.08) {
      const swing = Math.sin(p.runCycle) * 0.85 * speedRatio;
      veluRig.leftLeg.rotation.z = swing;
      veluRig.rightLeg.rotation.z = -swing;
      veluRig.leftArm.rotation.z = -swing * 0.85;
      veluRig.rightArm.rotation.z = swing * 0.85;
      veluRig.bodyPivot.position.y = Math.abs(Math.cos(p.runCycle)) * 0.06;
      veluRig.bodyPivot.rotation.z = -0.1 * speedRatio;
      if (veluRig.bagGroup) {
        veluRig.bagGroup.rotation.z = Math.sin(p.runCycle * 2) * 0.07;
      }
    } else {
      veluRig.leftLeg.rotation.z = THREE.MathUtils.damp(veluRig.leftLeg.rotation.z, 0, 12, dt);
      veluRig.rightLeg.rotation.z = THREE.MathUtils.damp(veluRig.rightLeg.rotation.z, 0, 12, dt);
      veluRig.leftArm.rotation.z = THREE.MathUtils.damp(veluRig.leftArm.rotation.z, 0, 12, dt);
      veluRig.rightArm.rotation.z = THREE.MathUtils.damp(veluRig.rightArm.rotation.z, 0, 12, dt);
      veluRig.bodyPivot.position.y = Math.sin(currRt.elapsed * 3) * 0.02;
      veluRig.bodyPivot.rotation.z = THREE.MathUtils.damp(veluRig.bodyPivot.rotation.z, 0, 12, dt);
    }

    // Contact shadow beneath Velu
    shadowDisc.position.x = vx;
    const shadowScale = Math.max(0.4, 1 - vy * 0.16);
    shadowDisc.scale.setScalar(shadowScale);

    // Coins spin & collect visibility
    for (let i = 0; i < currRt.coins.length; i++) {
      const c = currRt.coins[i];
      const mesh = coinMeshes[i];
      mesh.visible = !c.collected;
      if (!c.collected) {
        mesh.rotation.z = currRt.elapsed * 3.5 + c.bobOffset;
        mesh.position.y =
          toWorldY(c.y, def.groundY) + Math.sin(currRt.elapsed * 4.5 + c.bobOffset) * 0.12;
      }
    }

    // Guards patrol animation
    for (let i = 0; i < currRt.guards.length; i++) {
      const g = currRt.guards[i];
      const rig = guardRigs[i];
      rig.group.position.x = toWorldX(g.x + g.w / 2);
      rig.group.rotation.y = g.facing === 1 ? -0.35 : Math.PI + 0.35;
      const walk = Math.sin(currRt.elapsed * 8 + i) * 0.55;
      rig.leftLeg.rotation.z = walk;
      rig.rightLeg.rotation.z = -walk;
      rig.leftArm.rotation.z = -walk * 0.6;
    }

    // Trailing Police Officer (Level 2)
    if (trailingRig && currRt.trailingPolice.active) {
      const cop = currRt.trailingPolice;
      trailingRig.group.position.x = toWorldX(cop.x + cop.w / 2);
      trailingRig.group.rotation.y = -0.32;
      const sprint = Math.sin(currRt.elapsed * 14) * 0.85;
      trailingRig.leftLeg.rotation.z = sprint;
      trailingRig.rightLeg.rotation.z = -sprint;
      trailingRig.leftArm.rotation.z = -sprint * 0.75;
      trailingRig.bodyPivot.position.y = Math.abs(Math.cos(currRt.elapsed * 14)) * 0.06;
      if (trailingRig.sirenRed && trailingRig.sirenBlue) {
        const flash = Math.floor(currRt.elapsed * 10) % 2 === 0;
        trailingRig.sirenRed.visible = flash;
        trailingRig.sirenBlue.visible = !flash;
      }
    }

    // Vehicles & spinning wheels
    for (let i = 0; i < currRt.vehicles.length; i++) {
      const v = currRt.vehicles[i];
      const rig = vehicleRigs[i];
      rig.group.position.x = toWorldX(v.x + v.w / 2);
      for (const w of rig.wheels) {
        w.rotation.z += dt * 11;
      }
    }

    // Blinking Lasers
    for (let i = 0; i < def.lasers.length; i++) {
      const phase = getLaserPhase(def.lasers[i], currRt.elapsed);
      const vis = laserVisuals[i];
      if (phase === 'on') {
        vis.beam.visible = true;
        vis.glow.visible = true;
        vis.beamMat.color.setHex(0xef4444);
        vis.beamMat.opacity = 0.95;
      } else if (phase === 'warning') {
        const flicker = Math.sin(currRt.elapsed * 32) > 0;
        vis.beam.visible = flicker;
        vis.glow.visible = false;
        vis.beamMat.color.setHex(0xfbbf24);
        vis.beamMat.opacity = 0.75;
      } else {
        vis.beam.visible = false;
        vis.glow.visible = false;
      }
    }

    // Helicopter & Volumetric Spotlight (Level 3)
    if (heliRig && currRt.helicopter.active) {
      const h = currRt.helicopter;
      const hx = toWorldX(h.x);
      const hy = toWorldY(h.y, def.groundY);
      heliRig.group.position.set(hx, hy, -0.4);
      heliRig.group.rotation.z = 0.08;
      heliRig.mainRotor.rotation.y += dt * 28;
      heliRig.tailRotor.rotation.z += dt * 32;

      const ox = toWorldX(h.beamOriginX);
      const oy = toWorldY(h.beamOriginY, def.groundY);
      const tx = toWorldX(h.beamTargetX);
      const ty = toWorldY(h.beamTargetY, def.groundY);

      _beamDir.set(tx - ox, ty - oy, 0);
      const beamLen = _beamDir.length();
      const beamRad = h.beamHalfWidth * PX_TO_WORLD;

      heliRig.beamMesh.position.set(ox, oy, 0);
      heliRig.beamMesh.scale.set(beamRad, beamLen, beamRad);
      // Orient cone (-Y axis) along beamDir
      const angle = Math.atan2(tx - ox, -(ty - oy));
      heliRig.beamMesh.rotation.set(0, 0, angle);

      const alertColor = h.exposure > 0.35 ? 0xef4444 : 0xfef08a;
      heliRig.beamMat.color.setHex(alertColor);
      heliRig.spotPoolMat.color.setHex(alertColor);
      heliRig.spotPool.position.set(tx, 0.03, 0);
      heliRig.spotPool.scale.setScalar(beamRad / 1.3);
    }

    // Responsive close-up smooth camera follow + subtle screen shake
    const { targetZ, visibleHalfW, lookAhead, baseY } = getResponsiveCameraTargets(
      currentAspect,
      closeUp
    );
    const minCamX = Math.min(worldWidth / 2, visibleHalfW * 0.85);
    const maxCamX = Math.max(worldWidth / 2, worldWidth - visibleHalfW * 0.85);
    const desiredCamX = Math.max(minCamX, Math.min(maxCamX, vx + lookAhead));
    const desiredCamY = baseY + vy * 0.52;

    camX = THREE.MathUtils.damp(camX, desiredCamX, 8, dt);
    camY = THREE.MathUtils.damp(camY, desiredCamY, 7, dt);
    camZCurrent = THREE.MathUtils.damp(camZCurrent, targetZ, 7, dt);

    const shakeX = currRt.shakeTimer > 0 ? (Math.random() - 0.5) * currRt.shakeTimer * 0.7 : 0;
    const shakeY = currRt.shakeTimer > 0 ? (Math.random() - 0.5) * currRt.shakeTimer * 0.7 : 0;

    _camTargetPos.set(camX + shakeX, camY + shakeY, camZCurrent);
    camera.position.copy(_camTargetPos);
    _camLookAt.set(
      camX + (closeUp ? 0.35 : 0.4),
      camY - (currentAspect < 0.85 ? 0.65 : 0.85),
      0
    );
    camera.lookAt(_camLookAt);

    // Move shadow key light with camera so shadows stay sharp everywhere in the level
    keyLight.position.set(camX + 6, 13, 10);
    keyLight.target.position.set(camX, 0, 0);

    renderer.render(scene, camera);
  };

  const resize = (w: number, h: number) => {
    const safeW = Math.max(240, w);
    const safeH = Math.max(200, h);
    currentAspect = safeW / safeH;
    camera.aspect = currentAspect;
    camera.updateProjectionMatrix();
    renderer.setSize(safeW, safeH);
  };

  const dispose = () => {
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    textures.forEach((t) => t.dispose());
    envTex.dispose();
    renderer.dispose();
    if (renderer.domElement.parentNode === container) {
      container.removeChild(renderer.domElement);
    }
  };

  // Unused helper reference silence
  void _upAxis;

  return { update, resize, dispose, isSoftwareGl, renderer };
}

function build3DBackground(
  scene: THREE.Scene,
  theme: 'bank' | 'road' | 'night_plaza' | 'cctv_wing',
  worldWidth: number
) {
  if (theme === 'bank') {
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(worldWidth + 30, 14, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x111a2e, roughness: 0.85 })
    );
    wall.position.set(worldWidth / 2, 7, -4.6);
    scene.add(wall);

    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1e2b45, roughness: 0.55 });
    const count = Math.ceil(worldWidth / 7) + 2;
    const pillars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 12, 0.9), pillarMat, count);
    const m = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      m.makeTranslation(i * 7 - 2, 6, -3.9);
      pillars.setMatrixAt(i, m);
    }
    pillars.computeBoundingSphere();
    scene.add(pillars);
  } else if (theme === 'road' || theme === 'night_plaza') {
    const bldgMat = new THREE.MeshStandardMaterial({
      color: theme === 'road' ? 0x64748b : 0x132038,
      roughness: 0.75,
    });
    const winMat = new THREE.MeshBasicMaterial({
      color: theme === 'road' ? 0xe0f2fe : 0xfacc15,
    });
    const count = Math.ceil(worldWidth / 5.5) + 4;
    for (let i = 0; i < count; i++) {
      const h = 6 + ((i * 37) % 7);
      const bx = i * 5.5 - 4;
      const bldg = new THREE.Mesh(new THREE.BoxGeometry(4.4, h, 3.2), bldgMat);
      bldg.position.set(bx, h / 2, -6.5);
      scene.add(bldg);

      const winBand = new THREE.Mesh(new THREE.BoxGeometry(3.4, h * 0.65, 0.1), winMat);
      winBand.position.set(bx, h * 0.52, -4.85);
      scene.add(winBand);
    }

    if (theme === 'road') {
      // Roadside trees
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 });
      for (let x = 2; x < worldWidth; x += 9.5) {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.8, 8), trunkMat);
        trunk.position.set(x, 0.9, -3.5);
        const crown = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 10), leafMat);
        crown.position.set(x, 2.3, -3.5);
        scene.add(trunk, crown);
      }
    }
  } else {
    // CCTV Wing server cabinets
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(worldWidth + 30, 14, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x0a1628, roughness: 0.7 })
    );
    wall.position.set(worldWidth / 2, 7, -4.5);
    scene.add(wall);

    const rackMat = new THREE.MeshStandardMaterial({ color: 0x172a45, roughness: 0.4, metalness: 0.6 });
    const ledMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    for (let x = 2; x < worldWidth; x += 6) {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(1.6, 5.2, 1.2), rackMat);
      rack.position.set(x, 2.6, -3.5);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 4.4, 0.08), ledMat);
      strip.position.set(x - 0.5, 2.6, -2.86);
      scene.add(rack, strip);
    }
  }
}

function buildGoal3D(
  goal: LevelRuntime['def']['goal'],
  groundY: number,
  signTex: THREE.CanvasTexture
): THREE.Group {
  const grp = new THREE.Group();
  const gw = goal.w * PX_TO_WORLD;
  const gh = goal.h * PX_TO_WORLD;
  const gx = toWorldX(goal.x + goal.w / 2);
  grp.position.set(gx, 0, 0);

  if (goal.kind === 'cctv_terminal') {
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(gw, gh * 0.5, 1.6),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 })
    );
    desk.position.y = gh * 0.25;
    desk.castShadow = true;
    grp.add(desk);

    const monitor = new THREE.Mesh(
      new THREE.BoxGeometry(gw * 0.9, gh * 0.48, 0.22),
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        emissive: 0x0891b2,
        emissiveIntensity: 0.7,
      })
    );
    monitor.position.set(0, gh * 0.76, -0.2);
    grp.add(monitor);
  } else {
    const frameMat = new THREE.MeshStandardMaterial({
      color: goal.kind === 'station_entrance' ? 0x1e3a8a : 0x334155,
      roughness: 0.45,
      metalness: 0.3,
    });
    const building = new THREE.Mesh(new THREE.BoxGeometry(gw, gh, 1.9), frameMat);
    building.position.y = gh / 2;
    building.castShadow = true;
    grp.add(building);

    const doorway = new THREE.Mesh(
      new THREE.BoxGeometry(gw * 0.58, gh * 0.66, 0.2),
      new THREE.MeshBasicMaterial({ color: 0x10b981 })
    );
    doorway.position.set(0, gh * 0.33, 0.88);
    grp.add(doorway);
  }

  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(gw * 1.1, 0.65, 0.16),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  signBoard.position.set(0, gh + 0.5, 0.4);
  grp.add(signBoard);

  void groundY;
  return grp;
}
