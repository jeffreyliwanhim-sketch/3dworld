import * as THREE from 'three';
import { zeldaUniforms } from './zeldaStyle.js';

export function createPlayer(scene) {
  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  // 材質設定（支援市集商店即時換色）
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf6d3bc, roughness: 0.78 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x3a281d, roughness: 0.75 });
  const tunicMat = new THREE.MeshStandardMaterial({ color: 0xebe3d2, roughness: 0.85 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x35594c, roughness: 0.82 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x3b404a, roughness: 0.88 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x4d3220, roughness: 0.72 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xe3b959, roughness: 0.35, metalness: 0.65 });
  const cloakMat = new THREE.MeshStandardMaterial({ color: 0x734b2f, roughness: 0.84, side: THREE.DoubleSide });
  const packMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.8 });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
  const eyeIrisMat = new THREE.MeshStandardMaterial({ color: 0x224c66, roughness: 0.2 });
  const blushMat = new THREE.MeshStandardMaterial({ color: 0xf0978e, roughness: 0.9, transparent: true, opacity: 0.45 });

  // 1. 雙腿（帶長靴與皮革靴口）
  function makeLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.13, 0.78, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.28, 6, 10), pantsMat);
    thigh.position.y = -0.18; thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.35;
    hip.add(knee);

    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.072, 0.36, 10), leatherMat);
    boot.position.y = -0.18; boot.castShadow = true;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.092, 0.07, 10), cloakMat);
    cuff.position.y = -0.02;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.24), leatherMat);
    foot.position.set(0, -0.37, 0.05); foot.castShadow = true;
    knee.add(boot, cuff, foot);

    return { hip, knee };
  }
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyRoot.add(leftLeg.hip, rightLeg.hip);

  // 2. 軀幹（層次旅人外套＋背心＋皮革斜背帶＋金扣腰帶＋衣擺）
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.78;
  bodyRoot.add(torsoGroup);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.19, 0.56, 12), vestMat);
  torso.position.y = 0.28; torso.castShadow = true;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 0.1, 12), tunicMat);
  collar.position.y = 0.56;
  const tunicSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.27, 0.22, 12), vestMat);
  tunicSkirt.position.y = -0.04; tunicSkirt.castShadow = true;
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.215, 0.08, 12), leatherMat);
  belt.position.y = 0.07;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.04), metalMat);
  buckle.position.set(0, 0.07, 0.21);

  // 胸前斜背皮革肩帶
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.62, 0.44), leatherMat);
  strap.position.set(0, 0.3, 0);
  strap.rotation.z = 0.52;

  // 護肩斗篷領
  const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.32, 0.2, 14, 1, false), cloakMat);
  cowl.position.set(0, 0.52, -0.01);
  cowl.castShadow = true;

  torsoGroup.add(torso, collar, tunicSkirt, belt, buckle, strap, cowl);

  // 3. 三段式物理飄動旅人披風
  const capeSeg1 = new THREE.Group();
  capeSeg1.position.set(0, 0.54, -0.18);
  const capeM1 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.035), cloakMat);
  capeM1.position.y = -0.17; capeM1.castShadow = true;
  capeSeg1.add(capeM1);

  const capeSeg2 = new THREE.Group();
  capeSeg2.position.y = -0.32;
  const capeM2 = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.34, 0.032), cloakMat);
  capeM2.position.y = -0.17; capeM2.castShadow = true;
  capeSeg2.add(capeM2);
  capeSeg1.add(capeSeg2);

  const capeSeg3 = new THREE.Group();
  capeSeg3.position.y = -0.32;
  const capeM3 = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.32, 0.028), cloakMat);
  capeM3.position.y = -0.16; capeM3.castShadow = true;
  capeSeg3.add(capeM3);
  capeSeg2.add(capeSeg3);
  torsoGroup.add(capeSeg1);

  // 4. 精細旅行背包（含毛毯捲、側水壺、金屬扣）＋背後旅人長劍
  const backpack = new THREE.Group();
  backpack.position.set(0, 0.32, -0.27);
  const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.2), packMat);
  packBody.castShadow = true;
  const packFlap = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.22), leatherMat);
  packFlap.position.set(0, 0.15, -0.01);
  const packBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.03), metalMat);
  packBuckle.position.set(0, 0.09, -0.12);
  const bedroll = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.44, 10),
    new THREE.MeshStandardMaterial({ color: 0xc9b58e, roughness: 0.92 })
  );
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 0.26, -0.02); bedroll.castShadow = true;
  const canteen = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.06, 0.15, 8),
    new THREE.MeshStandardMaterial({ color: 0x8c6d46, roughness: 0.65 })
  );
  canteen.position.set(0.22, -0.06, 0);
  backpack.add(packBody, packFlap, packBuckle, bedroll, canteen);
  torsoGroup.add(backpack);

  // 背後斜背冒險者劍鞘（增添英雄剪影）
  const swordGroup = new THREE.Group();
  swordGroup.position.set(-0.04, 0.36, -0.21);
  swordGroup.rotation.z = -0.58;
  const scabbard = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.85, 0.035), leatherMat);
  const scabbardTip = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.1, 0.04), metalMat);
  scabbardTip.position.y = -0.4;
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.05), metalMat);
  guard.position.y = 0.44;
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.22, 8), new THREE.MeshStandardMaterial({ color: 0x2a4d69, roughness: 0.8 }));
  hilt.position.y = 0.56;
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), metalMat);
  pommel.position.y = 0.68;
  swordGroup.add(scabbard, scabbardTip, guard, hilt, pommel);
  torsoGroup.add(swordGroup);

  // 5. 腰間夜光魔法提燈（黃昏與夜晚自動點亮真實動態光源！）
  const hipLantern = new THREE.Group();
  hipLantern.position.set(0.24, 0.06, 0.04);
  const lCap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.065, 0.05, 8), metalMat);
  lCap.position.y = -0.05;
  const lGlassMat = new THREE.MeshStandardMaterial({
    color: 0xffe8a3,
    emissive: 0xffa62b,
    emissiveIntensity: 0.5,
    roughness: 0.2,
  });
  lGlassMat.userData._zeldaStylized = true;
  const lGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.12, 8), lGlassMat);
  lGlass.position.y = -0.13;
  const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.05, 0.035, 8), metalMat);
  lBase.position.y = -0.2;
  const lanternLight = new THREE.PointLight(0xffb554, 0, 13, 1.7);
  lanternLight.position.set(0.05, -0.13, 0.08);
  hipLantern.add(lCap, lGlass, lBase, lanternLight);
  torsoGroup.add(hipLantern);

  // 6. 雙手（帶袖口、皮革護腕與手掌）
  function makeArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.27, 0.48, 0);
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), cloakMat);
    pauldron.scale.set(1.1, 0.75, 1.1);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.22, 6, 8), tunicMat);
    upper.position.y = -0.14; upper.castShadow = true;
    const elbow = new THREE.Group();
    elbow.position.y = -0.28;
    const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.05, 0.18, 8), leatherMat);
    bracer.position.y = -0.1; bracer.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), skinMat);
    hand.position.y = -0.22;
    elbow.add(bracer, hand);
    shoulder.add(pauldron, upper, elbow);
    return { shoulder, elbow };
  }
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torsoGroup.add(leftArm.shoulder, rightArm.shoulder);

  // 7. 頭部（動漫比例臉型＋可眨眼雙眼＋多層次瀏海＋飄動馬尾）
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.64;
  torsoGroup.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, 0.12, 8), skinMat);
  neck.position.y = 0.03;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.205, 18, 16), skinMat);
  head.position.y = 0.22;
  head.scale.set(0.96, 1.04, 0.98);
  head.castShadow = true;
  headGroup.add(neck, head);

  // 精靈感微尖耳廓
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.11, 6), skinMat);
    ear.position.set(s * 0.21, 0.21, -0.02);
    ear.rotation.z = -s * 1.15;
    ear.rotation.y = -s * 0.25;
    headGroup.add(ear);
  }

  // 動漫雙眼（支援自然眨眼）
  const eyesGroup = new THREE.Group();
  eyesGroup.position.set(0, 0.21, 0.185);
  headGroup.add(eyesGroup);
  for (const s of [-1, 1]) {
    const ew = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), eyeWhiteMat);
    ew.scale.set(1.0, 1.15, 0.45);
    ew.position.set(s * 0.072, 0, 0);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.027, 10, 8), eyeIrisMat);
    iris.scale.set(0.95, 1.15, 0.55);
    iris.position.set(s * 0.072, -0.004, 0.01);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), eyeWhiteMat);
    glint.position.set(s * 0.072 + 0.009, 0.012, 0.024);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.014, 0.016), hairMat);
    brow.position.set(s * 0.074, 0.056, 0.006);
    brow.rotation.z = -s * 0.12;
    const blush = new THREE.Mesh(new THREE.CircleGeometry(0.028, 10), blushMat);
    blush.position.set(s * 0.102, -0.042, -0.006);
    blush.rotation.y = s * 0.35;
    eyesGroup.add(ew, iris, glint, brow, blush);
  }

  // 多層次蓬鬆動漫髮型
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.222, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  hairCap.position.set(0, 0.24, -0.015);
  hairCap.rotation.x = -0.22;
  hairCap.castShadow = true;
  headGroup.add(hairCap);

  // 不對稱額前瀏海與側鬢角
  const bangSpecs = [
    [-0.1, 0.34, 0.17, 0.25, 0.35, 0.15, 0.055],
    [-0.02, 0.35, 0.19, 0.18, 0.08, 0.17, 0.06],
    [0.07, 0.34, 0.18, 0.22, -0.28, 0.16, 0.055],
    [-0.17, 0.22, 0.11, 0.05, 0.15, 0.22, 0.052],
    [0.17, 0.22, 0.11, 0.05, -0.15, 0.22, 0.052],
  ];
  bangSpecs.forEach(([x, y, z, rx, rz, h, r]) => {
    const lock = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), hairMat);
    lock.position.set(x, y - h * 0.45, z);
    lock.rotation.set(rx, 0, rz + Math.PI);
    lock.castShadow = true;
    headGroup.add(lock);
  });

  // 腦後飄動馬尾
  const ponytail = new THREE.Group();
  ponytail.position.set(0, 0.22, -0.2);
  const hairTie = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.014, 6, 10), new THREE.MeshStandardMaterial({ color: 0xb5443a, roughness: 0.8 }));
  hairTie.rotation.x = Math.PI / 2;
  const tailLock = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.34, 7), hairMat);
  tailLock.position.set(0, -0.15, -0.05);
  tailLock.rotation.set(0.32, 0, Math.PI);
  tailLock.castShadow = true;
  ponytail.add(hairTie, tailLock);
  headGroup.add(ponytail);

  // 8. 腳下奔跑＆落地柔和塵土粒子（世界座標）
  const dustCount = 26;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  const dustState = Array.from({ length: dustCount }, () => ({ vx: 0, vy: 0, vz: 0, life: 0 }));
  for (let i = 0; i < dustCount; i++) dustPos[i * 3 + 1] = -99;
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xe8e0cc, size: 0.34, transparent: true, opacity: 0.55, depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.frustumCulled = false;
  scene.add(dustPoints);
  let dustCursor = 0;
  let dustTimer = 0;

  function emitDust(count = 1) {
    const arr = dustGeo.attributes.position.array;
    for (let k = 0; k < count; k++) {
      const idx = dustCursor++ % dustCount;
      const a = Math.random() * Math.PI * 2;
      arr[idx * 3] = group.position.x + Math.cos(a) * 0.22;
      arr[idx * 3 + 1] = group.position.y + 0.08;
      arr[idx * 3 + 2] = group.position.z + Math.sin(a) * 0.22;
      dustState[idx].vx = Math.cos(a) * (0.4 + Math.random() * 0.7);
      dustState[idx].vy = 0.6 + Math.random() * 0.8;
      dustState[idx].vz = Math.sin(a) * (0.4 + Math.random() * 0.7);
      dustState[idx].life = 0.55 + Math.random() * 0.3;
    }
    dustGeo.attributes.position.needsUpdate = true;
  }

  group.position.set(0, 0.05, 8.5);
  scene.add(group);

  let walkPhase = 0;
  let blinkTimer = 2.8;
  let prevOnGround = true;
  let squash = 0;
  let elapsed = 0;

  function update(dt, { isMoving, isSprinting, onGround, isResting }) {
    elapsed += dt;

    // 1. 落地彈性緩衝 + 揚塵
    if (onGround && !prevOnGround) {
      squash = 1.0;
      emitDust(8);
    }
    prevOnGround = onGround;
    squash = Math.max(0, squash - dt * 5.5);
    const sqY = 1 - Math.sin(squash * Math.PI) * 0.14;
    const sqXZ = 1 + Math.sin(squash * Math.PI) * 0.08;
    bodyRoot.scale.set(sqXZ, sqY, sqXZ);

    // 2. 眨眼動畫
    blinkTimer -= dt;
    if (blinkTimer < 0) blinkTimer = 2.6 + Math.random() * 3.2;
    const blinkScale = blinkTimer < 0.12 ? 0.1 : 1.0;
    eyesGroup.scale.y += (blinkScale - eyesGroup.scale.y) * Math.min(1, dt * 28);

    // 3. 肢體與姿勢動畫
    if (isResting) {
      bodyRoot.position.y += (-0.34 - bodyRoot.position.y) * Math.min(1, dt * 7);
      torsoGroup.rotation.x += (0.08 - torsoGroup.rotation.x) * Math.min(1, dt * 6);
      leftLeg.hip.rotation.x += (-1.35 - leftLeg.hip.rotation.x) * Math.min(1, dt * 7);
      rightLeg.hip.rotation.x += (-1.35 - rightLeg.hip.rotation.x) * Math.min(1, dt * 7);
      leftLeg.knee.rotation.x += (1.15 - leftLeg.knee.rotation.x) * Math.min(1, dt * 7);
      rightLeg.knee.rotation.x += (1.15 - rightLeg.knee.rotation.x) * Math.min(1, dt * 7);
      leftArm.shoulder.rotation.x += (-0.42 - leftArm.shoulder.rotation.x) * Math.min(1, dt * 7);
      rightArm.shoulder.rotation.x += (-0.42 - rightArm.shoulder.rotation.x) * Math.min(1, dt * 7);
      leftArm.elbow.rotation.x += (-0.35 - leftArm.elbow.rotation.x) * Math.min(1, dt * 7);
      rightArm.elbow.rotation.x += (-0.35 - rightArm.elbow.rotation.x) * Math.min(1, dt * 7);
      headGroup.rotation.y = Math.sin(elapsed * 0.7) * 0.22;
    } else if (!onGround) {
      // 空中躍起姿勢
      bodyRoot.position.y += (0.05 - bodyRoot.position.y) * Math.min(1, dt * 8);
      torsoGroup.rotation.x += (0.14 - torsoGroup.rotation.x) * Math.min(1, dt * 8);
      leftLeg.hip.rotation.x += (-0.55 - leftLeg.hip.rotation.x) * Math.min(1, dt * 9);
      rightLeg.hip.rotation.x += (0.35 - rightLeg.hip.rotation.x) * Math.min(1, dt * 9);
      leftLeg.knee.rotation.x += (0.85 - leftLeg.knee.rotation.x) * Math.min(1, dt * 9);
      rightLeg.knee.rotation.x += (0.45 - rightLeg.knee.rotation.x) * Math.min(1, dt * 9);
      leftArm.shoulder.rotation.x += (-0.85 - leftArm.shoulder.rotation.x) * Math.min(1, dt * 9);
      rightArm.shoulder.rotation.x += (0.45 - rightArm.shoulder.rotation.x) * Math.min(1, dt * 9);
      leftArm.elbow.rotation.x += (-0.5 - leftArm.elbow.rotation.x) * Math.min(1, dt * 9);
      rightArm.elbow.rotation.x += (-0.5 - rightArm.elbow.rotation.x) * Math.min(1, dt * 9);
    } else if (isMoving) {
      const freq = isSprinting ? 13.0 : 8.5;
      const amp = isSprinting ? 0.85 : 0.56;
      walkPhase += dt * freq;
      const sw = Math.sin(walkPhase);

      bodyRoot.position.y += (Math.abs(Math.cos(walkPhase)) * (isSprinting ? 0.1 : 0.055) - bodyRoot.position.y) * Math.min(1, dt * 16);
      torsoGroup.rotation.x += ((isSprinting ? 0.24 : 0.1) - torsoGroup.rotation.x) * Math.min(1, dt * 9);
      torsoGroup.rotation.y = sw * 0.1;

      leftLeg.hip.rotation.x = sw * amp;
      rightLeg.hip.rotation.x = -sw * amp;
      leftLeg.knee.rotation.x = Math.max(0, -Math.cos(walkPhase)) * (isSprinting ? 1.15 : 0.65);
      rightLeg.knee.rotation.x = Math.max(0, Math.cos(walkPhase)) * (isSprinting ? 1.15 : 0.65);

      leftArm.shoulder.rotation.x = -sw * amp * 0.85;
      rightArm.shoulder.rotation.x = sw * amp * 0.85;
      leftArm.elbow.rotation.x = -0.35 - Math.max(0, sw) * 0.65;
      rightArm.elbow.rotation.x = -0.35 - Math.max(0, -sw) * 0.65;
      headGroup.rotation.y *= 0.9;

      // 衝刺時持續揚起細塵
      dustTimer += dt;
      if (isSprinting && dustTimer > 0.1) {
        dustTimer = 0;
        emitDust(2);
      }
    } else {
      // 柔和呼吸待機
      const breath = Math.sin(elapsed * 2.1);
      bodyRoot.position.y += (breath * 0.014 - bodyRoot.position.y) * Math.min(1, dt * 8);
      torsoGroup.rotation.x += (0 - torsoGroup.rotation.x) * Math.min(1, dt * 7);
      torsoGroup.rotation.y *= 0.88;
      leftLeg.hip.rotation.x *= 0.84; rightLeg.hip.rotation.x *= 0.84;
      leftLeg.knee.rotation.x *= 0.84; rightLeg.knee.rotation.x *= 0.84;
      leftArm.shoulder.rotation.x += (breath * 0.03 - leftArm.shoulder.rotation.x) * Math.min(1, dt * 7);
      rightArm.shoulder.rotation.x += (-breath * 0.03 - rightArm.shoulder.rotation.x) * Math.min(1, dt * 7);
      leftArm.elbow.rotation.x += (-0.12 - leftArm.elbow.rotation.x) * Math.min(1, dt * 7);
      rightArm.elbow.rotation.x += (-0.12 - rightArm.elbow.rotation.x) * Math.min(1, dt * 7);
      headGroup.rotation.y = Math.sin(elapsed * 0.55) * 0.12;
    }

    // 4. 三段式物理披風＋馬尾隨風與速度自然飄動
    const spdFlow = !onGround ? 0.65 : (isMoving ? (isSprinting ? 0.72 : 0.36) : 0.08);
    const wave1 = Math.sin(elapsed * (isMoving ? 7.5 : 2.6)) * (isMoving ? 0.14 : 0.06);
    const wave2 = Math.sin(elapsed * (isMoving ? 7.5 : 2.6) - 1.1) * (isMoving ? 0.18 : 0.08);
    const wave3 = Math.sin(elapsed * (isMoving ? 7.5 : 2.6) - 2.2) * (isMoving ? 0.22 : 0.1);

    capeSeg1.rotation.x += (spdFlow * 0.55 + wave1 - capeSeg1.rotation.x) * Math.min(1, dt * 10);
    capeSeg2.rotation.x += (spdFlow * 0.35 + wave2 - capeSeg2.rotation.x) * Math.min(1, dt * 9);
    capeSeg3.rotation.x += (spdFlow * 0.25 + wave3 - capeSeg3.rotation.x) * Math.min(1, dt * 8);
    ponytail.rotation.x += (spdFlow * 0.75 + wave2 - ponytail.rotation.x) * Math.min(1, dt * 10);

    // 5. 腰間提燈隨步伐晃動＋黃昏／月夜自動點亮暖光
    hipLantern.rotation.x = Math.sin(walkPhase) * (isMoving ? 0.22 : 0.03);
    hipLantern.rotation.z = Math.cos(elapsed * 2.2) * 0.05;
    const dusk = THREE.MathUtils.smoothstep(0.48 - zeldaUniforms.uZeldaSunDir.value.y, 0.0, 0.25);
    const night = THREE.MathUtils.smoothstep(0.92 - zeldaUniforms.uZeldaSunColor.value.r, 0.0, 0.25);
    const lampPower = Math.max(dusk * 0.7, night);
    const flicker = 0.92 + Math.sin(elapsed * 11.0) * 0.05 + Math.cos(elapsed * 17.3) * 0.03;
    lGlassMat.emissiveIntensity = 0.35 + lampPower * 2.4 * flicker;
    lanternLight.intensity = lampPower * 4.8 * flicker;

    // 6. 更新揚塵粒子
    const dArr = dustGeo.attributes.position.array;
    let dustDirty = false;
    for (let i = 0; i < dustCount; i++) {
      const ds = dustState[i];
      if (ds.life > 0) {
        dustDirty = true;
        ds.life -= dt;
        dArr[i * 3] += ds.vx * dt;
        dArr[i * 3 + 1] += ds.vy * dt;
        dArr[i * 3 + 2] += ds.vz * dt;
        ds.vy -= 1.2 * dt;
        if (ds.life <= 0) dArr[i * 3 + 1] = -99;
      }
    }
    if (dustDirty) dustGeo.attributes.position.needsUpdate = true;
  }

  return {
    group,
    update,
    setCloakColor(hex) { cloakMat.color.setHex(hex); },
    setPackColor(hex) { packMat.color.setHex(hex); },
  };
}
