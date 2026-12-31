import * as THREE from 'three';
import { streamCenterX, makeCanvasTex } from './terrain.js';

function lerpAngle(a, b, t) {
  const d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return a + d * t;
}

function createHeartTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = '#ff6b8b';
  ctx.beginPath();
  ctx.moveTo(64, 106);
  ctx.bezierCurveTo(18, 76, 12, 34, 40, 24);
  ctx.bezierCurveTo(54, 19, 64, 34, 64, 40);
  ctx.bezierCurveTo(64, 34, 74, 19, 88, 24);
  ctx.bezierCurveTo(116, 34, 110, 76, 64, 106);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.ellipse(42, 42, 10, 6, -0.5, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createShibaInu() {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const furMat = new THREE.MeshStandardMaterial({ color: 0xd98a3c, roughness: 0.84 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfbf2de, roughness: 0.88 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x1d1816, roughness: 0.3 });
  const tongueMat = new THREE.MeshStandardMaterial({ color: 0xf2828f, roughness: 0.5 });
  const earPinkMat = new THREE.MeshStandardMaterial({ color: 0xe8a89c, roughness: 0.85 });
  const bandanaMat = new THREE.MeshStandardMaterial({ color: 0xc93b36, roughness: 0.82 });
  const bellMat = new THREE.MeshStandardMaterial({ color: 0xffd24d, roughness: 0.25, metalness: 0.7 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });

  // 圓潤蓬鬆軀幹＋奶白胸毛與肚皮
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.44, 8, 14), furMat);
  torso.rotation.x = Math.PI / 2;
  torso.position.set(0, 0.46, 0);
  torso.castShadow = true;

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), creamMat);
  belly.scale.set(0.92, 0.72, 1.55);
  belly.position.set(0, 0.38, 0.03);

  const chestFluff = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), creamMat);
  chestFluff.scale.set(1.05, 1.0, 0.85);
  chestFluff.position.set(0, 0.5, 0.25);
  chestFluff.castShadow = true;

  // 旅人紅領巾＋金色小鈴鐺
  const collarBand = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.035, 8, 16), bandanaMat);
  collarBand.position.set(0, 0.58, 0.26);
  collarBand.rotation.x = Math.PI / 2 + 0.35;
  const scarfTri = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.19, 4), bandanaMat);
  scarfTri.position.set(0, 0.46, 0.4);
  scarfTri.rotation.set(0.35, Math.PI / 4, Math.PI);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), bellMat);
  bell.position.set(0, 0.47, 0.42);

  bodyPivot.add(torso, belly, chestFluff, collarBand, scarfTri, bell);

  // 精緻柴犬頭部（白腮、招牌豆眉、立體耳、黑鼻、粉嫩小舌頭）
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.66, 0.32);
  bodyPivot.add(headGroup);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 14), furMat);
  skull.scale.set(1.08, 0.96, 1.02);
  skull.castShadow = true;

  const cheeks = new THREE.Mesh(new THREE.SphereGeometry(0.175, 14, 10), creamMat);
  cheeks.scale.set(1.22, 0.65, 0.85);
  cheeks.position.set(0, -0.055, 0.05);

  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.2, 12), creamMat);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, -0.045, 0.2);
  const snoutTop = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 8), furMat);
  snoutTop.scale.set(1.0, 0.6, 1.3);
  snoutTop.position.set(0, -0.005, 0.16);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), noseMat);
  nose.scale.set(1.2, 0.85, 0.9);
  nose.position.set(0, -0.028, 0.295);

  const tongue = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.05, 5, 8), tongueMat);
  tongue.position.set(0, -0.105, 0.21);
  tongue.rotation.x = 0.45;

  // 靈動大眼＋柴犬招牌奶白豆眉
  const dogEyes = new THREE.Group();
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), noseMat);
    eye.position.set(s * 0.095, 0.035, 0.165);
    const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), whiteMat);
    catchlight.position.set(s * 0.095 + 0.01, 0.048, 0.193);
    const maro = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), creamMat);
    maro.scale.set(1.1, 0.7, 0.5);
    maro.position.set(s * 0.078, 0.095, 0.155);
    dogEyes.add(eye, catchlight, maro);
  }

  // 毛茸茸三角立耳
  const ears = [];
  for (const s of [-1, 1]) {
    const earPivot = new THREE.Group();
    earPivot.position.set(s * 0.135, 0.15, -0.01);
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.17, 6), furMat);
    outer.position.y = 0.075; outer.castShadow = true;
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.12, 6), earPinkMat);
    inner.position.set(0, 0.068, 0.022);
    earPivot.add(outer, inner);
    earPivot.rotation.set(0.12, s * 0.18, -s * 0.28);
    headGroup.add(earPivot);
    ears.push(earPivot);
  }

  headGroup.add(skull, cheeks, snout, snoutTop, nose, tongue, dogEyes);

  // 招牌捲翹蓬鬆柴犬尾
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.56, -0.32);
  const t1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.15, 6, 8), furMat);
  t1.position.set(0, 0.09, -0.05); t1.rotation.x = -0.65; t1.castShadow = true;
  const t2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.14, 6, 8), creamMat);
  t2.position.set(0, 0.19, 0.01); t2.rotation.x = 0.65;
  const t3 = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), creamMat);
  t3.position.set(0, 0.18, 0.1);
  tailPivot.add(t1, t2, t3);
  bodyPivot.add(tailPivot);

  // 四肢（帶白色小襪子）
  const legs = [];
  const legCoords = [
    [-0.13, 0.32, 0.21], [0.13, 0.32, 0.21],
    [-0.13, 0.32, -0.22], [0.13, 0.32, -0.22],
  ];
  legCoords.forEach(([x, y, z]) => {
    const leg = new THREE.Group();
    leg.position.set(x, y, z);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.17, 6, 8), furMat);
    upper.position.y = -0.11; upper.castShadow = true;
    const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.045, 0.11, 8), creamMat);
    sock.position.y = -0.25;
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 6), creamMat);
    paw.scale.set(1.0, 0.65, 1.25);
    paw.position.set(0, -0.3, 0.025);
    leg.add(upper, sock, paw);
    bodyPivot.add(leg);
    legs.push(leg);
  });

  return { root, bodyPivot, headGroup, tailPivot, legs, ears, tongue, dogEyes };
}

export function buildWildlife(scene, getWalkHeight, interactables) {
  // 1. 忠犬夥伴「阿柴」
  const dog = createShibaInu();
  const startX = -2.4, startZ = 7.4;
  dog.root.position.set(startX, getWalkHeight(startX, startZ), startZ);
  scene.add(dog.root);

  interactables.push({
    type: 'pet',
    pos: dog.root.position,
    maxDist: 3.3,
    prompt: '按 E 撫摸忠犬「阿柴」',
  });

  // 撫摸愛心飄浮粒子
  const heartCount = 12;
  const heartTex = createHeartTex();
  const heartSprites = [];
  for (let i = 0; i < heartCount; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: heartTex, transparent: true, opacity: 0, depthWrite: false })
    );
    sp.scale.setScalar(0.32);
    sp.position.y = -50;
    scene.add(sp);
    heartSprites.push({ sp, vx: 0, vy: 0, vz: 0, life: 0 });
  }

  let dogHappyTimer = 0;
  let dogRunPhase = 0;
  let dogBlinkTimer = 2.0;

  const petLines = [
    '阿柴開心地原地轉圈圈，尾巴搖成了螺旋槳！',
    '阿柴把毛茸茸的腦袋蹭在你掌心，發出舒服的呼嚕聲～',
    '阿柴吐出粉紅小舌頭對你笑，看起來精力滿滿！',
    '阿柴汪了一聲跳起來，準備陪你繼續冒險！',
  ];

  function petDog() {
    dogHappyTimer = 2.6;
    for (let i = 0; i < heartCount; i++) {
      const h = heartSprites[i];
      const ang = (i / heartCount) * Math.PI * 2 + Math.random() * 0.4;
      h.sp.position.set(
        dog.root.position.x + Math.cos(ang) * 0.25,
        dog.root.position.y + 0.95 + Math.random() * 0.2,
        dog.root.position.z + Math.sin(ang) * 0.25
      );
      h.vx = Math.cos(ang) * (0.45 + Math.random() * 0.55);
      h.vy = 1.05 + Math.random() * 0.85;
      h.vz = Math.sin(ang) * (0.45 + Math.random() * 0.55);
      h.life = 1.2 + Math.random() * 0.5;
      h.sp.material.opacity = 1.0;
    }
    return petLines[Math.floor(Math.random() * petLines.length)];
  }

  // 2. 溪流錦鯉魚群（12 條紅白／金橙錦鯉）
  const koiList = [];
  const koiColors = [0xf2522e, 0xffa62b, 0xfff8eb, 0xe8483c];
  for (let i = 0; i < 12; i++) {
    const kg = new THREE.Group();
    const bodyCol = koiColors[i % koiColors.length];
    const kMat = new THREE.MeshStandardMaterial({ color: bodyCol, roughness: 0.35 });
    const finMat = new THREE.MeshStandardMaterial({ color: 0xfff5e6, roughness: 0.5, side: THREE.DoubleSide });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), kMat);
    body.scale.set(0.75, 0.7, 2.5);
    const tail = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.18), finMat);
    tail.rotation.y = Math.PI / 2;
    tail.position.z = -0.32;
    kg.add(body, tail);
    scene.add(kg);

    koiList.push({
      group: kg,
      tail,
      z: -26 + i * 5.2,
      lane: (Math.random() - 0.5) * 3.2,
      dir: i % 2 === 0 ? 1 : -1,
      speed: 0.75 + Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
    });
  }

  // 3. 花叢與廣場彩蝶（18 隻拍翅蝴蝶）
  const butterflies = [];
  const bColors = [0x6fd4ff, 0xffe26b, 0xffa3c7, 0xd1b3ff];
  const wingGeo = new THREE.PlaneGeometry(0.18, 0.14);
  wingGeo.translate(0.09, 0, 0);

  for (let i = 0; i < 18; i++) {
    const bg = new THREE.Group();
    const bMat = new THREE.MeshStandardMaterial({
      color: bColors[i % bColors.length],
      roughness: 0.5,
      side: THREE.DoubleSide,
    });
    const wL = new THREE.Mesh(wingGeo, bMat);
    const wR = new THREE.Mesh(wingGeo, bMat);
    wR.scale.x = -1;
    bg.add(wL, wR);
    scene.add(bg);

    const ang = (i / 18) * Math.PI * 2;
    const rad = 16 + Math.random() * 24;
    butterflies.push({
      group: bg, wL, wR,
      cx: Math.cos(ang) * rad, cz: Math.sin(ang) * rad,
      radius: 2.2 + Math.random() * 3.6,
      speed: 0.65 + Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
      height: 1.0 + Math.random() * 1.4,
    });
  }

  // 4. 山谷高空盤旋飛鳥（12 隻）
  const birds = [];
  const birdMat = new THREE.MeshStandardMaterial({ color: 0xf7f9fc, roughness: 0.85, side: THREE.DoubleSide });
  const birdWingGeo = new THREE.PlaneGeometry(0.95, 0.34);
  birdWingGeo.translate(0.47, 0, 0);

  for (let i = 0; i < 12; i++) {
    const fg = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.7, 6), birdMat);
    body.rotation.x = Math.PI / 2;
    const wL = new THREE.Mesh(birdWingGeo, birdMat);
    const wR = new THREE.Mesh(birdWingGeo, birdMat);
    wR.scale.x = -1;
    fg.add(body, wL, wR);
    scene.add(fg);

    birds.push({
      group: fg, wL, wR,
      cx: (Math.random() - 0.5) * 40,
      cz: (Math.random() - 0.5) * 40,
      radius: 34 + Math.random() * 38,
      altitude: 24 + Math.random() * 18,
      speed: 0.16 + Math.random() * 0.12,
      phase: Math.random() * Math.PI * 2,
      flapSpeed: 5.5 + Math.random() * 2.5,
    });
  }

  // 5. 黃昏與月夜夢幻螢火蟲（95 隻，Fable 森林童話靈魂！）
  const ffCount = 95;
  const ffGeo = new THREE.BufferGeometry();
  const ffPos = new Float32Array(ffCount * 3);
  const ffBase = [];
  for (let i = 0; i < ffCount; i++) {
    const nearStream = i < 45;
    const fx = nearStream
      ? streamCenterX(-30 + Math.random() * 68) + (Math.random() - 0.5) * 18
      : (Math.random() - 0.5) * 74;
    const fz = nearStream ? -30 + Math.random() * 68 : (Math.random() - 0.5) * 74;
    const fy = getWalkHeight(fx, fz) + 0.75 + Math.random() * 2.6;
    ffBase.push({ x: fx, y: fy, z: fz, ph: Math.random() * Math.PI * 2, spd: 0.6 + Math.random() * 0.9 });
    ffPos[i * 3] = fx; ffPos[i * 3 + 1] = fy; ffPos[i * 3 + 2] = fz;
  }
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  const ffTex = makeCanvasTex(64, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 1, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255, 255, 200, 1)');
    g.addColorStop(0.35, 'rgba(198, 255, 110, 0.85)');
    g.addColorStop(1, 'rgba(140, 255, 80, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  }, 1, 1, true);
  const ffMat = new THREE.PointsMaterial({
    map: ffTex, size: 0.62, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const fireflies = new THREE.Points(ffGeo, ffMat);
  fireflies.frustumCulled = false;
  scene.add(fireflies);

  function updateWildlife(dt, time, playerPos, { isSprinting, isResting, timeIdx }) {
    // --- A. 忠犬阿柴 AI 與生動動作 ---
    const dp = dog.root.position;
    const dx = playerPos.x - dp.x;
    const dz = playerPos.z - dp.z;
    const dist = Math.hypot(dx, dz);

    // 距離太遠時自動瞬移回身邊，避免卡在山谷
    if (dist > 34) {
      dp.set(playerPos.x - 2.0, getWalkHeight(playerPos.x - 2.0, playerPos.z - 2.0), playerPos.z - 2.0);
    }

    const followLimit = isResting ? 1.9 : 2.6;
    const isRunning = dist > followLimit;

    if (isRunning) {
      const dogSpd = Math.min(12.2, (isSprinting ? 10.6 : 5.8) + (dist - followLimit) * 0.55);
      const step = Math.min(dist - followLimit + 0.05, dogSpd * dt);
      dp.x += (dx / dist) * step;
      dp.z += (dz / dist) * step;
      dp.y = getWalkHeight(dp.x, dp.z);
      dog.root.rotation.y = lerpAngle(dog.root.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 10));

      dogRunPhase += dt * (dogSpd * 2.1);
      const s = Math.sin(dogRunPhase);
      dog.legs[0].rotation.x = s * 0.72;
      dog.legs[1].rotation.x = -s * 0.72;
      dog.legs[2].rotation.x = -s * 0.72;
      dog.legs[3].rotation.x = s * 0.72;
      dog.bodyPivot.position.y = Math.abs(Math.cos(dogRunPhase)) * 0.1;
      dog.bodyPivot.rotation.x += (0 - dog.bodyPivot.rotation.x) * Math.min(1, dt * 10);
      dog.tongue.visible = true;
    } else {
      // 停下時面向主角，可愛坐下或開心搖尾
      const toPlayer = Math.atan2(dx, dz);
      dog.root.rotation.y = lerpAngle(dog.root.rotation.y, toPlayer, Math.min(1, dt * 6));
      const sitPose = isResting || dist < 2.8;
      dog.bodyPivot.rotation.x += ((sitPose ? -0.26 : 0) - dog.bodyPivot.rotation.x) * Math.min(1, dt * 6);
      dog.bodyPivot.position.y += ((sitPose ? -0.06 : 0) - dog.bodyPivot.position.y) * Math.min(1, dt * 6);
      dog.legs[0].rotation.x *= 0.85;
      dog.legs[1].rotation.x *= 0.85;
      dog.legs[2].rotation.x += ((sitPose ? -0.6 : 0) - dog.legs[2].rotation.x) * Math.min(1, dt * 6);
      dog.legs[3].rotation.x += ((sitPose ? -0.6 : 0) - dog.legs[3].rotation.x) * Math.min(1, dt * 6);
      dog.headGroup.rotation.z = Math.sin(time * 1.4) * 0.14; // 歪頭殺
      dog.tongue.visible = true;
      dog.tongue.scale.y = 0.9 + Math.sin(time * 8.0) * 0.15;
    }

    // 撫摸開心跳躍動畫
    if (dogHappyTimer > 0) {
      dogHappyTimer -= dt;
      dog.bodyPivot.position.y += Math.abs(Math.sin(time * 11.0)) * 0.28;
      dog.tailPivot.rotation.z = Math.sin(time * 24.0) * 0.65;
    } else {
      dog.tailPivot.rotation.z = Math.sin(time * (isRunning ? 14 : 7.5)) * 0.34;
    }

    // 阿柴眨眼＋耳朵微動
    dogBlinkTimer -= dt;
    if (dogBlinkTimer < 0) dogBlinkTimer = 2.4 + Math.random() * 2.8;
    dog.dogEyes.scale.y = dogBlinkTimer < 0.1 ? 0.12 : 1.0;
    dog.ears[0].rotation.z = 0.28 + Math.sin(time * 3.1) * 0.06;
    dog.ears[1].rotation.z = -0.28 - Math.cos(time * 2.7) * 0.06;

    // 愛心粒子更新
    for (let i = 0; i < heartCount; i++) {
      const h = heartSprites[i];
      if (h.life > 0) {
        h.life -= dt;
        h.sp.position.x += h.vx * dt;
        h.sp.position.y += h.vy * dt;
        h.sp.position.z += h.vz * dt;
        h.sp.material.opacity = Math.max(0, Math.min(1, h.life * 0.95));
        if (h.life <= 0) h.sp.position.y = -50;
      }
    }

    // --- B. 溪流錦鯉游動 ---
    for (let i = 0; i < koiList.length; i++) {
      const k = koiList[i];
      k.z += k.dir * k.speed * dt;
      if (k.z > 38) k.dir = -1;
      if (k.z < -28) k.dir = 1;
      const kx = streamCenterX(k.z) + k.lane + Math.sin(time * 1.4 + k.phase) * 0.35;
      k.group.position.set(kx, -0.58, k.z);
      k.group.rotation.y = k.dir > 0 ? 0 : Math.PI;
      k.tail.rotation.y = Math.PI / 2 + Math.sin(time * 10.0 + k.phase) * 0.42;
    }

    // --- C. 花叢彩蝶（晚上收起） ---
    const showButterflies = timeIdx !== 2;
    for (let i = 0; i < butterflies.length; i++) {
      const b = butterflies[i];
      b.group.visible = showButterflies;
      if (!showButterflies) continue;
      const a = time * b.speed + b.phase;
      const bx = b.cx + Math.cos(a) * b.radius;
      const bz = b.cz + Math.sin(a * 1.3) * b.radius;
      const by = getWalkHeight(bx, bz) + b.height + Math.sin(time * 3.5 + b.phase) * 0.45;
      b.group.position.set(bx, by, bz);
      b.group.rotation.y = -a;
      const flap = Math.sin(time * 22.0 + b.phase) * 0.95;
      b.wL.rotation.z = flap;
      b.wR.rotation.z = -flap;
    }

    // --- D. 高空盤旋飛鳥 ---
    for (let i = 0; i < birds.length; i++) {
      const bd = birds[i];
      const a = time * bd.speed + bd.phase;
      const bx = bd.cx + Math.cos(a) * bd.radius;
      const bz = bd.cz + Math.sin(a) * bd.radius;
      const by = bd.altitude + Math.sin(time * 0.8 + bd.phase) * 2.4;
      bd.group.position.set(bx, by, bz);
      bd.group.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));
      const flap = Math.sin(time * bd.flapSpeed + bd.phase) * 0.55;
      bd.wL.rotation.z = flap;
      bd.wR.rotation.z = -flap;
    }

    // --- E. 黃昏／月夜螢火蟲 ---
    const targetFF = timeIdx === 2 ? 0.95 : (timeIdx === 1 ? 0.52 : 0.0);
    ffMat.opacity += (targetFF - ffMat.opacity) * Math.min(1, dt * 1.5);
    if (ffMat.opacity > 0.01) {
      const arr = ffGeo.attributes.position.array;
      for (let i = 0; i < ffCount; i++) {
        const fb = ffBase[i];
        arr[i * 3] = fb.x + Math.sin(time * fb.spd + fb.ph) * 1.4;
        arr[i * 3 + 1] = fb.y + Math.cos(time * fb.spd * 1.3 + fb.ph) * 0.55;
        arr[i * 3 + 2] = fb.z + Math.cos(time * fb.spd * 0.9 + fb.ph) * 1.4;
      }
      ffGeo.attributes.position.needsUpdate = true;
    }
  }

  return { updateWildlife, petDog };
}
