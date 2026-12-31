import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getHeight, streamCenterX, makeCanvasTex } from './terrain.js';
import { loadExternalPack, MODEL_CONFIG } from './assets.js';
import { zeldaUniforms } from './zeldaStyle.js';

function createAwningTex(colorHex) {
  const c = new THREE.Color(colorHex);
  const hex = `#${c.getHexString()}`;
  return makeCanvasTex(128, (ctx, s) => {
    for (let x = 0; x < s; x += 32) {
      ctx.fillStyle = (x / 32) % 2 === 0 ? hex : '#f5efe2';
      ctx.fillRect(x, 0, 32, s);
    }
  }, 2, 1, true);
}

function createBambooLeafTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);
  ctx.strokeStyle = '#3d6b2d';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(256, 485);
  ctx.quadraticCurveTo(252, 310, 260, 120);
  ctx.stroke();

  const branches = [
    { x: 256, y: 420, ang: -1.1, len: 120 }, { x: 256, y: 400, ang: 1.05, len: 125 },
    { x: 255, y: 320, ang: -0.95, len: 155 }, { x: 255, y: 300, ang: 0.9, len: 155 },
    { x: 258, y: 215, ang: -0.7, len: 135 }, { x: 258, y: 195, ang: 0.65, len: 135 },
    { x: 260, y: 135, ang: 0.0, len: 115 },
  ];
  const drawLeaf = (ox, oy, angle, len, wid, shade) => {
    ctx.save(); ctx.translate(ox, oy); ctx.rotate(angle);
    const g = ctx.createLinearGradient(0, 0, 0, -len);
    g.addColorStop(0, shade > 0.5 ? '#4c8c38' : '#3a702c');
    g.addColorStop(0.65, shade > 0.5 ? '#7ec44e' : '#65ad40');
    g.addColorStop(1, '#bce868');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.quadraticCurveTo(-wid, -len * 0.38, 0, -len);
    ctx.quadraticCurveTo(wid, -len * 0.38, 0, 0); ctx.fill();
    ctx.restore();
  };
  branches.forEach((b) => {
    for (let i = 0; i < 6; i++) {
      const spread = (i - 2.5) * 0.24 + (Math.random() - 0.5) * 0.1;
      drawLeaf(
        b.x + Math.sin(b.ang) * (i * 8), b.y - Math.cos(b.ang) * (i * 6),
        b.ang + spread, b.len * (0.72 + Math.random() * 0.42), 9 + Math.random() * 6, Math.random()
      );
    }
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTreeLeafClusterTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);
  const cx = 256, cy = 256;
  for (let i = 0; i < 78; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.pow(Math.random(), 0.65) * 165;
    const lx = cx + Math.cos(a) * r, ly = cy + Math.sin(a) * r;
    const bright = 0.5 + (r / 170) * 0.5 - (ly - cy) / 520;
    ctx.fillStyle = `rgb(${Math.round(70 + bright * 95)},${Math.round(135 + bright * 85)},${Math.round(52 + bright * 38)})`;
    ctx.save(); ctx.translate(lx, ly); ctx.rotate(Math.random() * Math.PI * 2);
    ctx.beginPath(); ctx.ellipse(0, 0, 26 + Math.random() * 24, 18 + Math.random() * 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWildflowerTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = '#5a9940'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(64, 124); ctx.quadraticCurveTo(60, 88, 64, 52); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath(); ctx.ellipse(64 + Math.cos(a) * 16, 46 + Math.sin(a) * 16, 13, 9, a, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ffd954';
  ctx.beginPath(); ctx.arc(64, 46, 9, 0, Math.PI * 2); ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBambooCulmGeometry() {
  const parts = [], segCount = 8, totalH = 11.2, segH = totalH / segCount;
  const baseC = new THREE.Color(0x3a6e2d), topC = new THREE.Color(0x9bd65c), ringC = new THREE.Color(0x2d4f22), tmp = new THREE.Color();
  for (let s = 0; s < segCount; s++) {
    const t0 = s / segCount, t1 = (s + 1) / segCount;
    const r0 = 0.145 * (1 - t0 * 0.48), r1 = 0.145 * (1 - t1 * 0.48);
    const cyl = new THREE.CylinderGeometry(r1, r0, segH, 7, 1);
    const bendX = t0 * t0 * 0.65;
    cyl.translate(bendX, (s + 0.5) * segH, 0); cyl.rotateZ(-t0 * 0.075);
    tmp.lerpColors(baseC, topC, t0);
    const cnt = cyl.attributes.position.count, cols = new Float32Array(cnt * 3);
    for (let i = 0; i < cnt; i++) { cols[i * 3] = tmp.r; cols[i * 3 + 1] = tmp.g; cols[i * 3 + 2] = tmp.b; }
    cyl.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    parts.push(cyl);
    if (s > 0) {
      const ring = new THREE.CylinderGeometry(r0 * 1.18, r0 * 1.18, 0.075, 7, 1);
      ring.translate(bendX, s * segH, 0);
      const rCnt = ring.attributes.position.count, rCols = new Float32Array(rCnt * 3);
      for (let i = 0; i < rCnt; i++) { rCols[i * 3] = ringC.r; rCols[i * 3 + 1] = ringC.g; rCols[i * 3 + 2] = ringC.b; }
      ring.setAttribute('color', new THREE.BufferAttribute(rCols, 3));
      parts.push(ring);
    }
  }
  return mergeGeometries(parts, false);
}

function createBambooCanopyGeometry() {
  const parts = [], totalH = 11.2, v = new THREE.Vector3();
  for (let i = 0; i < 18; i++) {
    const t = 0.42 + (i / 18) * 0.58, y = t * totalH, bendX = t * t * 0.65;
    const angle = i * 2.39996, spread = 1.6 + (1 - t * 0.35) * 1.65;
    const card = new THREE.PlaneGeometry(spread, spread * 1.05, 2, 2);
    const p = card.attributes.position;
    for (let k = 0; k < p.count; k++) p.setZ(k, -(Math.hypot(p.getX(k), p.getY(k)) ** 2) * 0.14);
    card.rotateX(-0.55 - (1 - t) * 0.35); card.rotateY(angle);
    card.translate(bendX + Math.sin(angle) * (0.45 + (1 - t) * 0.4), y, Math.cos(angle) * (0.45 + (1 - t) * 0.4));
    const n = card.attributes.normal, pos = card.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      v.set(pos.getX(k) - bendX, pos.getY(k) - totalH * 0.62, pos.getZ(k)).normalize();
      v.y = Math.max(0.25, v.y); v.normalize(); n.setXYZ(k, v.x, v.y, v.z);
    }
    parts.push(card);
  }
  return mergeGeometries(parts, false);
}

function createFluffyCanopyGeometry() {
  const parts = [], v = new THREE.Vector3();
  const subCrowns = [
    { x: 0, y: 5.5, z: 0, r: 2.35, cards: 14 }, { x: 1.65, y: 4.5, z: 0.75, r: 1.75, cards: 10 },
    { x: -1.55, y: 4.7, z: 0.9, r: 1.8, cards: 10 }, { x: 0.4, y: 4.4, z: -1.65, r: 1.75, cards: 10 },
    { x: -1.2, y: 4.2, z: -1.15, r: 1.55, cards: 8 },
  ];
  subCrowns.forEach((sc) => {
    for (let i = 0; i < sc.cards; i++) {
      const phi = Math.acos(1 - 2 * ((i + 0.5) / sc.cards)), theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const dist = sc.r * (0.45 + Math.random() * 0.5);
      const sz = sc.r * (1.05 + Math.random() * 0.35);
      const card = new THREE.PlaneGeometry(sz, sz);
      card.rotateX((Math.random() - 0.5) * 1.4); card.rotateY(Math.random() * Math.PI * 2); card.rotateZ((Math.random() - 0.5) * 0.9);
      card.translate(sc.x + Math.sin(phi) * Math.cos(theta) * dist, sc.y + Math.cos(phi) * dist * 0.75, sc.z + Math.sin(phi) * Math.sin(theta) * dist);
      const pos = card.attributes.position, norm = card.attributes.normal;
      for (let k = 0; k < pos.count; k++) {
        v.set(pos.getX(k) - sc.x * 0.35, pos.getY(k) - 4.0, pos.getZ(k) - sc.z * 0.35).normalize();
        v.y = Math.max(0.15, v.y); v.normalize(); norm.setXYZ(k, v.x, v.y, v.z);
      }
      parts.push(card);
    }
  });
  return mergeGeometries(parts, false);
}

function createOrganicTrunkGeometry() {
  const parts = [];
  const main = new THREE.CylinderGeometry(0.22, 0.44, 4.1, 8);
  main.translate(0, 2.0, 0); parts.push(main);
  [{ rotZ: -0.58, rotY: 0.4, h: 2.2, y: 3.1 }, { rotZ: 0.55, rotY: 2.5, h: 2.1, y: 3.2 }, { rotZ: 0.48, rotY: 4.5, h: 1.9, y: 3.0 }].forEach((b) => {
    const limb = new THREE.CylinderGeometry(0.1, 0.19, b.h, 6);
    limb.translate(0, b.h * 0.5, 0); limb.rotateZ(b.rotZ); limb.rotateY(b.rotY); limb.translate(0, b.y, 0);
    parts.push(limb);
  });
  return mergeGeometries(parts, false);
}

function createGrassClumpGeometry() {
  const positions = [], colors = [], indices = [], blades = 3, segs = 2;
  let vOffset = 0;
  const baseColor = new THREE.Color(0x3a7029), tipColor = new THREE.Color(0xcff06c), tmpColor = new THREE.Color();
  for (let b = 0; b < blades; b++) {
    const angle = (b / blades) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
    const ox = Math.cos(angle) * 0.12, oz = Math.sin(angle) * 0.12;
    const bladeH = 0.52 + Math.random() * 0.42, bladeW = 0.085 + Math.random() * 0.035, bend = 0.16 + Math.random() * 0.18;
    const dirX = Math.cos(angle), dirZ = Math.sin(angle), perpX = -dirZ, perpZ = dirX;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs, w = bladeW * (1 - t * 0.9), y = t * bladeH, curve = t * t * bend;
      const cx = ox + dirX * curve, cz = oz + dirZ * curve;
      tmpColor.lerpColors(baseColor, tipColor, Math.pow(t, 0.78));
      if (s < segs) {
        positions.push(cx - perpX * w, y, cz - perpZ * w, cx + perpX * w, y, cz + perpZ * w);
        colors.push(tmpColor.r, tmpColor.g, tmpColor.b, tmpColor.r, tmpColor.g, tmpColor.b);
      } else {
        positions.push(cx, y, cz); colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
      }
    }
    for (let s = 0; s < segs; s++) {
      const i0 = vOffset + s * 2;
      if (s < segs - 1) indices.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
      else indices.push(i0, i0 + 1, i0 + 2);
    }
    vOffset += segs * 2 + 1;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices); geo.computeVertexNormals();
  return geo;
}

// 升級版高精細 NPC 頭部（立體五官、眼白瞳孔、瀏海、帽飾）
function addStylizedFace(headGroup, hairMat, hatStyle, hatColor) {
  const eyeWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
  const pupil = new THREE.MeshStandardMaterial({ color: 0x26201c, roughness: 0.25 });
  const blush = new THREE.MeshStandardMaterial({ color: 0xf29c94, roughness: 0.9, transparent: true, opacity: 0.42 });

  for (const s of [-1, 1]) {
    const ew = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), eyeWhite);
    ew.scale.set(1.0, 1.1, 0.45); ew.position.set(s * 0.068, 0.01, 0.175);
    const ep = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), pupil);
    ep.scale.set(0.95, 1.1, 0.55); ep.position.set(s * 0.068, 0.008, 0.184);
    const bl = new THREE.Mesh(new THREE.CircleGeometry(0.024, 8), blush);
    bl.position.set(s * 0.095, -0.032, 0.165); bl.rotation.y = s * 0.35;
    headGroup.add(ew, ep, bl);
  }

  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.205, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), hairMat);
  hairCap.position.set(0, 0.025, -0.015); hairCap.rotation.x = -0.22;
  headGroup.add(hairCap);

  // 額前瀏海
  for (const bx of [-0.075, 0, 0.075]) {
    const bang = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.13, 5), hairMat);
    bang.position.set(bx, 0.1, 0.165); bang.rotation.set(0.22, 0, Math.PI);
    headGroup.add(bang);
  }

  if (hatStyle === 'chef') {
    const hm = new THREE.MeshStandardMaterial({ color: hatColor || 0xfaf6ec, roughness: 0.9 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 12), hm);
    band.position.y = 0.18;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), hm);
    puff.scale.set(1.05, 0.85, 1.05); puff.position.y = 0.3; puff.castShadow = true;
    headGroup.add(band, puff);
  } else if (hatStyle === 'straw') {
    const hm = new THREE.MeshStandardMaterial({ color: hatColor || 0xd1b06b, roughness: 0.9 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.4, 0.04, 16), hm);
    brim.position.y = 0.15; brim.castShadow = true;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.15, 12), hm);
    crown.position.y = 0.23;
    const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.222, 0.224, 0.04, 12), new THREE.MeshStandardMaterial({ color: 0xb8483c, roughness: 0.85 }));
    ribbon.position.y = 0.175;
    headGroup.add(brim, crown, ribbon);
  } else if (hatStyle === 'beret') {
    const hm = new THREE.MeshStandardMaterial({ color: hatColor || 0x4a6b52, roughness: 0.88 });
    const beret = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8), hm);
    beret.scale.set(1.15, 0.45, 1.15); beret.position.set(0.03, 0.2, -0.02); beret.rotation.z = -0.18;
    headGroup.add(beret);
  }
}

function createMerchantNPC(robeColor, apronColor, hatColor, hatStyle = 'chef') {
  const g = new THREE.Group();
  const robeMat = new THREE.MeshStandardMaterial({ color: robeColor, roughness: 0.86 });
  const apronMat = new THREE.MeshStandardMaterial({ color: apronColor, roughness: 0.9 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf4cfb8, roughness: 0.8 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.85 });
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x4d3320, roughness: 0.78 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.31, 1.08, 12), robeMat);
  body.position.y = 0.76; body.castShadow = true;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.1, 12), apronMat);
  collar.position.y = 1.3;
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.27, 0.08, 12), beltMat);
  belt.position.y = 0.88;
  const apron = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.72, 0.07), apronMat);
  apron.position.set(0, 0.72, 0.24);

  // 雙臂自然垂放於櫃檯前
  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.42, 6, 8), robeMat);
  leftArm.position.set(-0.29, 1.04, 0.08); leftArm.rotation.x = -0.35; leftArm.castShadow = true;
  const rightArm = leftArm.clone(); rightArm.position.x = 0.29;

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.54;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.195, 14, 14), skinMat);
  head.castShadow = true;
  headGroup.add(head);
  addStylizedFace(headGroup, hairMat, hatStyle, hatColor);

  g.add(body, collar, belt, apron, leftArm, rightArm, headGroup);
  return { root: g, head: headGroup, rightArm };
}

function createVillagerNPC({ shirt, pants, hair, hatStyle, prop }) {
  const root = new THREE.Group();
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.86 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pants, roughness: 0.9 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf4cfb8, roughness: 0.8 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hair, roughness: 0.85 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x4a3222, roughness: 0.8 });

  const makeLeg = (sx) => {
    const leg = new THREE.Group(); leg.position.set(sx, 0.72, 0);
    const lM = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.42, 6, 8), pantsMat);
    lM.position.y = -0.28; lM.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.1, 0.22), bootMat);
    shoe.position.set(0, -0.66, 0.04);
    leg.add(lM, shoe);
    return leg;
  };
  const leftLeg = makeLeg(-0.12), rightLeg = makeLeg(0.12);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.23, 0.64, 12), shirtMat);
  torso.position.y = 1.04; torso.castShadow = true;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.09, 10), new THREE.MeshStandardMaterial({ color: 0xf2ece0, roughness: 0.9 }));
  collar.position.y = 1.36;
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.23, 0.07, 10), bootMat);
  belt.position.y = 0.84;

  const makeArm = (sx) => {
    const arm = new THREE.Group(); arm.position.set(sx, 1.28, 0);
    const aM = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.38, 6, 8), shirtMat);
    aM.position.y = -0.22; aM.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), skinMat);
    hand.position.y = -0.45;
    arm.add(aM, hand);
    return arm;
  };
  const leftArm = makeArm(-0.26), rightArm = makeArm(0.26);

  // 職業專屬生活配件（增加活潑 RPG 細節）
  if (prop === 'basket') {
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.18, 10), new THREE.MeshStandardMaterial({ color: 0xb88b52, roughness: 0.9 }));
    basket.position.set(0, -0.52, 0.08);
    const flowers = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffb3c6, roughness: 0.8 }));
    flowers.scale.set(1.1, 0.65, 1.1); flowers.position.set(0, -0.42, 0.08);
    rightArm.add(basket, flowers);
  } else if (prop === 'easel') {
    const canvasBoard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.04), new THREE.MeshStandardMaterial({ color: 0xf7f1e1, roughness: 0.9 }));
    canvasBoard.position.set(0, 1.12, -0.24); canvasBoard.rotation.z = 0.15;
    root.add(canvasBoard);
  } else if (prop === 'satchel') {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.14), bootMat);
    bag.position.set(-0.22, 0.82, -0.08);
    root.add(bag);
  }

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.56;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.188, 14, 14), skinMat);
  head.castShadow = true;
  headGroup.add(head);
  addStylizedFace(headGroup, hairMat, hatStyle);

  root.add(leftLeg, rightLeg, torso, collar, belt, leftArm, rightArm, headGroup);
  return { root, leftLeg, rightLeg, leftArm, rightArm, headGroup };
}

// 童話級「半木結構石基水車磨坊」（取代簡易方塊＋圓錐）
function buildFairyTaleWatermill(scene, x, z, y, colliders, nightLanternMats, nightLights) {
  const mill = new THREE.Group();
  mill.position.set(x, y, z);

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x87837a, roughness: 0.92 });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x67655e, roughness: 0.95 });
  const plasterMat = new THREE.MeshStandardMaterial({ color: 0xf0e7d5, roughness: 0.9 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x523623, roughness: 0.88 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7d5738, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x6e3d31, roughness: 0.82 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.55, metalness: 0.5 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0xffe4a3, emissive: 0xffa638, emissiveIntensity: 1.2, roughness: 0.25 });
  winMat.userData._zeldaStylized = true;
  nightLanternMats.push(winMat);

  // 1. 厚實石塊下層基座
  const stoneBase = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.0, 5.2), stoneMat);
  stoneBase.position.y = 0.85; stoneBase.castShadow = true; stoneBase.receiveShadow = true;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.45, 5.6), darkStoneMat);
  plinth.position.y = 0.05; plinth.receiveShadow = true;
  mill.add(stoneBase, plinth);

  // 2. 二樓微突出白牆＋半木結構橫豎木樑（Fable 橡樹谷經典建築！）
  const upperWall = new THREE.Mesh(new THREE.BoxGeometry(5.9, 2.7, 5.5), plasterMat);
  upperWall.position.y = 3.15; upperWall.castShadow = true; upperWall.receiveShadow = true;
  mill.add(upperWall);

  // 四角立柱與橫樑
  for (const cx of [-2.96, 2.96]) {
    for (const cz of [-2.76, 2.76]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.8, 0.24), timberMat);
      post.position.set(cx, 3.15, cz); mill.add(post);
    }
  }
  const midBand = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.22, 5.7), timberMat);
  midBand.position.y = 1.9;
  const topBand = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.22, 5.7), timberMat);
  topBand.position.y = 4.48;
  mill.add(midBand, topBand);

  // 3. 雙坡陡峭人字瓦頂＋山牆三角牆＋石砌煙囪
  const roofL = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.22, 6.7), roofMat);
  roofL.position.set(-1.68, 5.72, 0); roofL.rotation.z = 0.72; roofL.castShadow = true;
  const roofR = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.22, 6.7), roofMat);
  roofR.position.set(1.68, 5.72, 0); roofR.rotation.z = -0.72; roofR.castShadow = true;
  const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 6.85), timberMat);
  ridgeBeam.position.set(0, 7.12, 0);
  mill.add(roofL, roofR, ridgeBeam);

  // 前後人字山牆三角填滿
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-2.95, 0); gableShape.lineTo(2.95, 0); gableShape.lineTo(0, 2.65); gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 5.46, bevelEnabled: false });
  gableGeo.translate(0, 4.46, -2.73);
  const gable = new THREE.Mesh(gableGeo, plasterMat);
  gable.castShadow = true;
  mill.add(gable);

  // 閣樓小天窗與十字暖窗
  const dormerWin = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.95, 0.16), winMat);
  dormerWin.position.set(0, 5.45, 2.75);
  const frontWinL = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.1, 0.14), winMat);
  frontWinL.position.set(-1.55, 3.15, 2.76);
  const frontWinR = frontWinL.clone(); frontWinR.position.x = 1.55;
  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 1.3), winMat);
  sideWin.position.set(-2.96, 3.15, 0);
  mill.add(dormerWin, frontWinL, frontWinR, sideWin);

  // 門廊＋木門＋門廊暖燈
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.05, 0.18), woodMat);
  door.position.set(0, 1.05, 2.62);
  const porchAwning = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 1.3), roofMat);
  porchAwning.position.set(0, 2.38, 3.25); porchAwning.rotation.x = 0.25; porchAwning.castShadow = true;
  const millChimney = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.9, 0.95), stoneMat);
  millChimney.position.set(-1.8, 6.2, -1.4); millChimney.castShadow = true;
  const porchBulb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 10), winMat);
  porchBulb.position.set(0.95, 2.1, 3.4);
  const millLight = new THREE.PointLight(0xffaa44, 0, 18, 1.6);
  millLight.position.set(0.95, 2.2, 3.9);
  nightLights.push(millLight);
  mill.add(door, porchAwning, millChimney, porchBulb, millLight);

  // 4. 12 葉片雙圈鐵箍巨型水車＋木質架空引水槽
  const wheel = new THREE.Group();
  for (const offsetZ of [-0.42, 0.42]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.13, 8, 24), timberMat);
    rim.position.z = offsetZ; rim.castShadow = true;
    const ironBand = new THREE.Mesh(new THREE.TorusGeometry(2.46, 0.04, 6, 24), ironMat);
    ironBand.position.z = offsetZ;
    wheel.add(rim, ironBand);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.35, 12), ironMat);
  hub.rotation.x = Math.PI / 2;
  wheel.add(hub);
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.14, 4.7, 0.12), timberMat);
    spoke.rotation.z = ang;
    const bucket = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.12, 0.92), woodMat);
    bucket.position.set(Math.cos(ang) * 2.32, Math.sin(ang) * 2.32, 0);
    bucket.rotation.z = ang + 0.35;
    bucket.castShadow = true;
    wheel.add(spoke, bucket);
  }
  wheel.position.set(3.45, 1.45, 0);
  wheel.rotation.y = Math.PI / 2;
  mill.add(wheel);

  // 架空木引水槽（把水從北側高處引入水車頂部）
  const trough = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.32, 5.2), woodMat);
  trough.position.set(3.45, 3.85, -2.2); trough.castShadow = true;
  const troughWater = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.12, 5.35),
    new THREE.MeshStandardMaterial({ color: 0x6cd6eb, roughness: 0.15, metalness: 0.15 })
  );
  troughWater.position.set(3.45, 3.96, -2.1);
  const spillWater = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.36, 3.1, 10),
    new THREE.MeshStandardMaterial({ color: 0xbcf2ff, transparent: true, opacity: 0.72, roughness: 0.1 })
  );
  spillWater.position.set(3.45, 2.35, 0.45);
  mill.add(trough, troughWater, spillWater);

  scene.add(mill);
  colliders.push({ x, z, r: 3.3 });
  return wheel;
}

// 廣場慶典彩旗＋垂墜星光燈籠串＋夜晚暖光（一秒進入《Fable》奇幻節慶小鎮）
function buildPlazaFestivalGarlands(scene, nightLanternMats, nightLights) {
  const postMat = new THREE.MeshStandardMaterial({ color: 0x4f3522, roughness: 0.88 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2e3136, roughness: 0.5, metalness: 0.55 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.95 });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffebb8, emissive: 0xffa030, emissiveIntensity: 1.3, roughness: 0.25,
  });
  lanternGlowMat.userData._zeldaStylized = true;
  nightLanternMats.push(lanternGlowMat);

  const flagPalette = [0xd95448, 0xe8b443, 0x4e8bc2, 0x5fa662, 0xebe1cf];
  const flagMats = flagPalette.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, side: THREE.DoubleSide }));

  const posts = [];
  const count = 6;
  const radius = 15.2;
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2;
    const px = Math.cos(ang) * radius;
    const pz = Math.sin(ang) * radius;
    posts.push(new THREE.Vector3(px, 4.55, pz));

    const pg = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 4.7, 8), postMat);
    pole.position.y = 2.35; pole.castShadow = true;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.45, 8), new THREE.MeshStandardMaterial({ color: 0x87837a, roughness: 0.92 }));
    base.position.y = 0.22;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.85), ironMat);
    arm.position.set(0, 4.4, 0.35);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), lanternGlowMat);
    bulb.position.set(0, 4.15, 0.72);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.16, 8), ironMat);
    cap.position.set(0, 4.35, 0.72);

    pg.add(pole, base, arm, bulb, cap);
    pg.position.set(px, 0.05, pz);
    pg.rotation.y = Math.atan2(-px, -pz);
    scene.add(pg);

    // 隔柱設置 3 盞真實暖金動態光源（兼顧 60 FPS 與絕美夜景光影）
    if (i % 2 === 0) {
      const pl = new THREE.PointLight(0xffa947, 0, 26, 1.5);
      pl.position.set(px * 0.84, 4.2, pz * 0.84);
      scene.add(pl);
      nightLights.push(pl);
    }
  }

  // 燈柱之間拉起垂墜彩旗與小暖燈
  const hangingFlags = [];
  const flagGeo = new THREE.ConeGeometry(0.22, 0.42, 3);
  flagGeo.rotateX(Math.PI);

  for (let i = 0; i < count; i++) {
    const pA = posts[i];
    const pB = posts[(i + 1) % count];
    const mid = pA.clone().lerp(pB, 0.5);
    mid.y -= 1.05; // 自然下垂弧度
    const curve = new THREE.QuadraticBezierCurve3(pA, mid, pB);

    const rope = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.024, 5, false), ropeMat);
    scene.add(rope);

    const items = 9;
    for (let k = 1; k < items; k++) {
      const t = k / items;
      const pt = curve.getPoint(t);
      if (k % 2 === 0) {
        const lan = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), lanternGlowMat);
        lan.position.set(pt.x, pt.y - 0.12, pt.z);
        scene.add(lan);
      } else {
        const fl = new THREE.Mesh(flagGeo, flagMats[(i * 3 + k) % flagMats.length]);
        fl.position.set(pt.x, pt.y - 0.2, pt.z);
        fl.rotation.y = Math.atan2(pB.x - pA.x, pB.z - pA.z);
        scene.add(fl);
        hangingFlags.push({ mesh: fl, phase: i * 1.1 + k * 0.6 });
      }
    }
  }

  return hangingFlags;
}

// 鄉村木質指示路標與花壇木桶
function buildVillageProps(scene) {
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6e4b30, roughness: 0.88 });
  const plankMat = new THREE.MeshStandardMaterial({ color: 0xa67c52, roughness: 0.86 });
  const flowerMats = [
    new THREE.MeshStandardMaterial({ color: 0xff8fab, roughness: 0.8 }),
    new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.8 }),
    new THREE.MeshStandardMaterial({ color: 0x8ecae6, roughness: 0.8 }),
  ];

  // 3 座方向指示路標
  [[16.8, 3.2, -0.3], [-16.6, -2.5, 2.7], [3.5, -16.8, 1.5]].forEach(([sx, sz, rot]) => {
    const sg = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.25, 7), woodMat);
    post.position.y = 1.12; post.castShadow = true;
    const arrow1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.06), plankMat);
    arrow1.position.set(0.28, 1.85, 0.07); arrow1.rotation.z = 0.04; arrow1.castShadow = true;
    const arrow2 = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.24, 0.06), plankMat);
    arrow2.position.set(-0.24, 1.48, -0.07); arrow2.rotation.z = -0.05; arrow2.castShadow = true;
    sg.add(post, arrow1, arrow2);
    sg.position.set(sx, getHeight(sx, sz), sz);
    sg.rotation.y = rot;
    scene.add(sg);
  });

  // 廣場邊 8 組溫馨花壇木桶
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.18;
    const bx = Math.cos(a) * 15.8, bz = Math.sin(a) * 15.8;
    const bg = new THREE.Group();
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.62, 10), woodMat);
    barrel.position.y = 0.31; barrel.castShadow = true;
    const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 1), new THREE.MeshStandardMaterial({ color: 0x529944, roughness: 0.85 }));
    foliage.scale.set(1.1, 0.65, 1.1); foliage.position.y = 0.68;
    const bloom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), flowerMats[i % flowerMats.length]);
    bloom.position.set(0.1, 0.85, 0.06);
    bg.add(barrel, foliage, bloom);
    bg.position.set(bx, 0.05, bz);
    scene.add(bg);
  }
}

function lerpAngle(a, b, t) {
  const d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return a + d * t;
}

function formatRotY(rad) {
  const step = ((Math.round(rad / (Math.PI / 2)) % 4) + 4) % 4;
  return ['0', 'Math.PI / 2', 'Math.PI', '-Math.PI / 2'][step];
}

function showCalibrateHint(msg) {
  console.log(msg);
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg; el.classList.add('show');
  clearTimeout(el._calTimer);
  el._calTimer = setTimeout(() => el.classList.remove('show'), 3600);
}

export function buildVillage(scene, getWalkHeight = getHeight) {
  const interactables = [];
  const colliders = [];
  const merchants = [];
  const houseMap = new Map();
  const benchSlots = [];
  const stallSlots = [];
  const houseSlots = [];
  const treeSlots = [];
  const nightLanternMats = [];
  const nightLights = [];

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7d5738, roughness: 0.86 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x4f3522, roughness: 0.9 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x999387, roughness: 0.9 });
  const plasterMat = new THREE.MeshStandardMaterial({ color: 0xebe3d3, roughness: 0.92 });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xffe4a0, emissive: 0xffa838, emissiveIntensity: 1.5 });
  lampMat.userData._zeldaStylized = true;
  nightLanternMats.push(lampMat);

  // 1. 圓形廣場中央：許願噴泉
  const fountainRoot = new THREE.Group();
  const fountainFallback = new THREE.Group();
  const poolOuter = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.72, 24), stoneMat);
  poolOuter.position.y = 0.36; poolOuter.castShadow = true; poolOuter.receiveShadow = true;
  const waterDisc = new THREE.Mesh(
    new THREE.CircleGeometry(2.75, 24),
    new THREE.MeshStandardMaterial({ color: 0x56b9db, roughness: 0.12, metalness: 0.25 })
  );
  waterDisc.rotation.x = -Math.PI / 2; waterDisc.position.y = 0.64;
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 2.2, 16), stoneMat);
  pillar.position.y = 1.1; pillar.castShadow = true;
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.45, 0.38, 16), stoneMat);
  bowl.position.y = 2.05; bowl.castShadow = true;
  fountainFallback.add(poolOuter, waterDisc, pillar, bowl);
  fountainRoot.add(fountainFallback);
  fountainRoot.position.y = 0.05;
  scene.add(fountainRoot);
  colliders.push({ x: 0, z: 0, r: 3.3 });

  // 廣場慶典彩旗燈籠串＋村莊路標花桶
  const hangingFlags = buildPlazaFestivalGarlands(scene, nightLanternMats, nightLights);
  buildVillageProps(scene);

  // 廣場周邊 4 張長椅
  [Math.PI / 4, (3 * Math.PI) / 4, -Math.PI / 4, (-3 * Math.PI) / 4].forEach((ang, i) => {
    const bx = Math.cos(ang) * 6.8, bz = Math.sin(ang) * 6.8;
    const root = new THREE.Group(), fallback = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.62), woodMat);
    seat.position.y = 0.48; seat.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.48, 0.12), woodMat);
    back.position.set(0, 0.8, -0.26); back.castShadow = true;
    fallback.add(seat, back);
    root.add(fallback);
    root.position.set(bx, 0.05, bz);
    root.rotation.y = Math.atan2(-bx, -bz);
    scene.add(root);
    benchSlots.push({ root, fallback });
    interactables.push({
      type: 'rest', name: `廣場長椅 #${i + 1}`, pos: new THREE.Vector3(bx, 0, bz),
      prompt: '按 E 坐下休息（每秒 +3 金幣）',
    });
  });

  // 2. 環狀市集攤位（6 座）
  const stallDefs = [
    {
      name: '烘焙麵包攤', color: 0xc95a3d, shopType: 'food',
      npc: { robe: 0x8f4f3c, apron: 0xf5ecd8, hat: 0xf5ecd8, hatStyle: 'chef' }, display: 'bread',
      items: [
        { id: 'bread', name: '鄉村烤麵包', desc: '飽足度 +30%', price: 18, hunger: 30 },
        { id: 'apple', name: '翠谷脆蘋果', desc: '飽足度 +18%', price: 10, hunger: 18 },
        { id: 'pie', name: '蜂蜜蘋果派', desc: '飽足度 +55%', price: 32, hunger: 55 },
      ],
    },
    {
      name: '熱湯食肆', color: 0xd19438, shopType: 'food',
      npc: { robe: 0x5c4a38, apron: 0xd9a84e, hat: 0x3b2f24, hatStyle: 'beret' }, display: 'soup',
      items: [
        { id: 'onigiri', name: '海苔飯糰', desc: '飽足度 +28%', price: 16, hunger: 28 },
        { id: 'stew', name: '蔬菜燉肉湯', desc: '飽足度 +65%', price: 38, hunger: 65 },
        { id: 'tea', name: '竹葉暖茶', desc: '飽足度 +15%', price: 8, hunger: 15 },
      ],
    },
    {
      name: '旅人服飾攤', color: 0x3b6fa3, shopType: 'clothes',
      npc: { robe: 0x34557a, apron: 0xd4c7ad, hat: 0x6e4f35, hatStyle: 'beret' }, display: 'clothes',
      items: [
        { id: 'cloak_brown', name: '荒野皮革披風（經典棕）', desc: '原始旅人配色', price: 0, cloakColor: 0x734b2f },
        { id: 'cloak_forest', name: '翠林斗篷（森林綠）', desc: '融入竹林與草原', price: 45, cloakColor: 0x3b6b45 },
        { id: 'cloak_red', name: '緋紅旅者披風', desc: '市集最醒目的顏色', price: 65, cloakColor: 0x9e342f },
        { id: 'cloak_cream', name: '雪白羊毛披風', desc: '冬日保暖淺色系', price: 80, cloakColor: 0xdfd8c8 },
      ],
    },
    {
      name: '鮮果雜貨攤', color: 0x4b8a5a, shopType: 'food',
      npc: { robe: 0x416e47, apron: 0xe8dfc8, hat: 0xc2a061, hatStyle: 'straw' }, display: 'fruit',
      items: [
        { id: 'berry', name: '野莓籃', desc: '飽足度 +22%', price: 12, hunger: 22 },
        { id: 'cheese', name: '牧場起司塊', desc: '飽足度 +45%', price: 28, hunger: 45 },
      ],
    },
    {
      name: '革工背包攤', color: 0x80553d, shopType: 'clothes',
      npc: { robe: 0x5c3c28, apron: 0x3a2a1e, hat: 0x4f3522, hatStyle: 'straw' }, display: 'bag',
      items: [
        { id: 'pack_classic', name: '經典牛皮斜挎包', desc: '輕巧耐看', price: 0, packColor: 0x5c3a21 },
        { id: 'pack_sand', name: '沙漠駝色皮包', desc: '溫潤淺棕', price: 50, packColor: 0xa67c52 },
        { id: 'pack_dark', name: '黑曜石皮革包', desc: '低調沉穩', price: 70, packColor: 0x2a2523 },
      ],
    },
    {
      name: '市集點心攤', color: 0xa64e70, shopType: 'food',
      npc: { robe: 0x944862, apron: 0xfff0f5, hat: 0xfff0f5, hatStyle: 'chef' }, display: 'sweets',
      items: [
        { id: 'dango', name: '三色糰子', desc: '飽足度 +24%', price: 14, hunger: 24 },
        { id: 'cake', name: '蜂蜜蛋糕', desc: '飽足度 +48%', price: 30, hunger: 48 },
      ],
    },
  ];

  stallDefs.forEach((def, idx) => {
    const angle = (idx / stallDefs.length) * Math.PI * 2 + Math.PI / 6;
    const dist = 12.6;
    const sx = Math.cos(angle) * dist, sz = Math.sin(angle) * dist;

    const st = new THREE.Group();
    const fallback = new THREE.Group();

    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.96, 1.35), woodMat);
    counter.position.set(0, 0.48, 0); counter.castShadow = true; counter.receiveShadow = true;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(3.68, 0.1, 1.45), new THREE.MeshStandardMaterial({ color: 0x99704c, roughness: 0.85 }));
    trim.position.set(0, 0.98, 0);
    fallback.add(counter, trim);

    for (const px of [-1.7, 1.7]) {
      for (const pz of [-0.6, 0.6]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.65, 8), darkWoodMat);
        pole.position.set(px, 1.325, pz); pole.castShadow = true; fallback.add(pole);
      }
    }
    const awning = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.1, 2.25), new THREE.MeshStandardMaterial({ map: createAwningTex(def.color), roughness: 0.82 }));
    awning.position.set(0, 2.62, 0.08); awning.rotation.x = 0.18; awning.castShadow = true;
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), lampMat);
    lantern.position.set(1.55, 2.25, 0.85);
    fallback.add(awning, lantern);

    if (def.display === 'bread') {
      const loafMat = new THREE.MeshStandardMaterial({ color: 0xd49448, roughness: 0.9 });
      for (let i = -1; i <= 1; i++) {
        const loaf = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), loafMat);
        loaf.scale.set(1.4, 0.7, 0.9); loaf.position.set(i * 0.75, 1.12, 0.1); fallback.add(loaf);
      }
    } else if (def.display === 'fruit') {
      const colors = [0xd9433b, 0xf2c94c, 0x6fcf4f];
      for (let i = -1; i <= 1; i++) {
        const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.22, 10), darkWoodMat);
        basket.position.set(i * 0.8, 1.14, 0.1);
        const fruit = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), new THREE.MeshStandardMaterial({ color: colors[i + 1], roughness: 0.65 }));
        fruit.position.set(i * 0.8, 1.28, 0.1); fallback.add(basket, fruit);
      }
    } else if (def.display === 'clothes') {
      [0x3b6b45, 0x9e342f, 0xdfd8c8].forEach((col, i) => {
        const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.55), new THREE.MeshStandardMaterial({ color: col, roughness: 0.88 }));
        cloth.position.set((i - 1) * 0.85, 1.12, 0.1); fallback.add(cloth);
      });
    } else if (def.display === 'bag') {
      [0x5c3a21, 0xa67c52, 0x2a2523].forEach((col, i) => {
        const bag = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.24), new THREE.MeshStandardMaterial({ color: col, roughness: 0.78 }));
        bag.position.set((i - 1) * 0.82, 1.24, 0.1); fallback.add(bag);
      });
    } else {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.36, 12), darkWoodMat);
      pot.position.set(-0.5, 1.2, 0.1);
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.08, 12), plasterMat);
      plate.position.set(0.55, 1.07, 0.1); fallback.add(pot, plate);
    }

    st.add(fallback);

    const npc = createMerchantNPC(def.npc.robe, def.npc.apron, def.npc.hat, def.npc.hatStyle);
    npc.root.position.set(0, 0, -1.05);
    st.add(npc.root);
    merchants.push({ npc, worldPos: new THREE.Vector3(sx, 0, sz), phase: Math.random() * Math.PI * 2 });

    st.position.set(sx, 0.05, sz);
    st.rotation.y = Math.atan2(-sx, -sz);
    scene.add(st);
    stallSlots.push({ root: st, fallback, npc: npc.root, idx });

    colliders.push({ x: sx, z: sz, r: 1.65 });
    interactables.push({
      type: 'shop', name: def.name, shopType: def.shopType, items: def.items,
      pos: new THREE.Vector3(sx, 0, sz), prompt: `按 E 與「${def.name}」攤主互動`,
    });
  });

  // 3. 市集外圍 7 棟鄉村小屋
  const houseDefs = [
    { id: 'h_oak', name: '橡木暖陽小屋', desc: '緊鄰西北草坡，清晨陽光最先灑進窗台', x: -24, z: -14, price: 90, roof: 0x7a4835, wall: 0xefe6d5 },
    { id: 'h_meadow', name: '草原花田木屋', desc: '四周開滿野花，散步去市集只要幾步路', x: -22, z: 16, price: 90, roof: 0x5c4b3c, wall: 0xebe1ce },
    { id: 'h_north', name: '北林靜謐宅院', desc: '遠離喧囂，適合發呆看星空', x: -2, z: -28, price: 110, roof: 0x475c4a, wall: 0xf2ebdc },
    { id: 'h_plaza', name: '南向市集鄰居屋', desc: '就在麵包攤與點心攤外圍，生活超便利', x: 8, z: 25, price: 100, roof: 0x854a36, wall: 0xede2cf },
    { id: 'h_west', name: '西風旅人小屋', desc: '開闊山谷視野，傍晚黃昏美得像畫', x: -31, z: 1, price: 120, roof: 0x5b4636, wall: 0xe8dec8 },
    { id: 'h_dew', name: '晨露石砌小屋', desc: '溫潤石基與木樑結構，雨天特別有氛圍', x: -13, z: -26, price: 110, roof: 0x6b4f3d, wall: 0xefe7d6 },
    { id: 'h_stream', name: '溪畔水聲別墅', desc: '臨近山溪與水車，晚上聽著流水聲入睡', x: 12, z: -24, price: 140, roof: 0x3f5466, wall: 0xf0eadc },
  ];

  const smokeCount = 26, smokeGeo = new THREE.BufferGeometry();
  const smokePos = new Float32Array(smokeCount * 3), smokeAge = new Float32Array(smokeCount);
  for (let i = 0; i < smokeCount; i++) { smokePos[i * 3 + 1] = -50; smokeAge[i] = i / smokeCount; }
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
  const smokeTex = makeCanvasTex(64, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(245, 245, 240, 0.65)'); g.addColorStop(1, 'rgba(245, 245, 240, 0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
  }, 1, 1, true);
  const smokePoints = new THREE.Points(smokeGeo, new THREE.PointsMaterial({ map: smokeTex, size: 1.55, transparent: true, opacity: 0.6, depthWrite: false }));
  smokePoints.frustumCulled = false;
  scene.add(smokePoints);
  let activeChimneyPos = null;

  houseDefs.forEach((hd, idx) => {
    const y = getHeight(hd.x, hd.z), rotY = Math.atan2(-hd.x, -hd.z);
    const root = new THREE.Group(), fallback = new THREE.Group();
    const wallMat = new THREE.MeshStandardMaterial({ color: hd.wall, roughness: 0.92 });
    const hRoofMat = new THREE.MeshStandardMaterial({ color: hd.roof, roughness: 0.78 });
    const winMat = new THREE.MeshStandardMaterial({ color: 0xffe4a3, emissive: 0xffa842, emissiveIntensity: 0.45, roughness: 0.3 });
    const porchLampMat = new THREE.MeshStandardMaterial({ color: 0xffe4a0, emissive: 0xffaa33, emissiveIntensity: 0.3 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.75, 5.8), stoneMat);
    base.position.y = 0.25; base.castShadow = true; base.receiveShadow = true;
    const body = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.3, 5.4), wallMat);
    body.position.y = 2.1; body.castShadow = true; body.receiveShadow = true;
    for (const cx of [-3.18, 3.18]) for (const cz of [-2.68, 2.68]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.35, 0.24), darkWoodMat);
      beam.position.set(cx, 2.1, cz); fallback.add(beam);
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.5, 2.7, 4), hRoofMat);
    roof.position.y = 5.05; roof.rotation.y = Math.PI / 4; roof.scale.set(1.14, 1, 0.98); roof.castShadow = true;
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.3, 0.85), stoneMat);
    chimney.position.set(1.65, 5.35, -0.8); chimney.castShadow = true;
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.56, 2.32, 0.18), darkWoodMat);
    doorFrame.position.set(0, 1.56, 2.72);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.32, 2.15, 0.2), woodMat);
    door.position.set(0, 1.5, 2.74);
    const porchStep = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.26, 1.15), stoneMat);
    porchStep.position.set(0, 0.42, 3.25); porchStep.receiveShadow = true;
    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, 1.25), darkWoodMat);
    porchRoof.position.set(0, 2.86, 3.2); porchRoof.rotation.x = 0.2; porchRoof.castShadow = true;
    const winGeo = new THREE.BoxGeometry(1.05, 1.0, 0.14);
    for (const wx of [-1.95, 1.95]) { const wf = new THREE.Mesh(winGeo, winMat); wf.position.set(wx, 2.2, 2.72); fallback.add(wf); }
    const sideWinL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.0, 1.2), winMat); sideWinL.position.set(-3.22, 2.2, 0);
    const sideWinR = sideWinL.clone(); sideWinR.position.x = 3.22;
    fallback.add(base, body, roof, chimney, doorFrame, door, porchStep, porchRoof, sideWinL, sideWinR);

    const yardLamp = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.35, 8), darkWoodMat);
    post.position.y = 1.18; post.castShadow = true;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.08), darkWoodMat);
    arm.position.set(-0.2, 2.28, 0);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 10), porchLampMat);
    bulb.position.set(-0.38, 2.1, 0);
    yardLamp.add(post, arm, bulb);
    yardLamp.position.set(2.3, 0, 3.9);

    root.add(fallback, yardLamp);
    root.position.set(hd.x, y - 0.15, hd.z);
    root.rotation.y = rotY;
    scene.add(root);
    houseSlots.push({ root, fallback, idx });
    colliders.push({ x: hd.x, z: hd.z, r: 3.6 });

    const doorPos = new THREE.Vector3(hd.x + Math.sin(rotY) * 4.2, y, hd.z + Math.cos(rotY) * 4.2);
    const chimneyWorld = new THREE.Vector3(0.8, 6.4, -0.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY).add(root.position);
    const houseObj = { id: hd.id, name: hd.name, desc: hd.desc, price: hd.price, doorPos, chimneyWorld, winMat, porchLampMat };
    houseMap.set(hd.id, houseObj);
    interactables.push({ type: 'house', house: houseObj, pos: doorPos, prompt: `按 E 查看「${hd.name}」（可設為你的家）` });
  });

  function setHomeVisual(ownedIds, activeHomeId) {
    activeChimneyPos = null;
    houseMap.forEach((h, id) => {
      const owned = ownedIds.has(id), isMain = id === activeHomeId;
      h.winMat.emissiveIntensity = isMain ? 1.5 : (owned ? 1.0 : 0.45);
      h.porchLampMat.emissiveIntensity = isMain ? 2.8 : (owned ? 1.4 : 0.3);
      if (isMain) activeChimneyPos = h.chimneyWorld;
    });
    for (const it of interactables) {
      if (it.type === 'house') {
        const owned = ownedIds.has(it.house.id), isMain = it.house.id === activeHomeId;
        it.prompt = isMain ? `按 E 進入你的家「${it.house.name}」（睡覺休息）`
          : owned ? `按 E 進入「${it.house.name}」（已擁有・睡覺／設為主宅）`
          : `按 E 查看「${it.house.name}」（可選為你的家）`;
      }
    }
  }

  // 4. 升級：童話級半木石基水車磨坊
  const millX = streamCenterX(-12) - 5.2, millZ = -12;
  const waterWheel = buildFairyTaleWatermill(scene, millX, millZ, getHeight(millX, millZ), colliders, nightLanternMats, nightLights);

  // 5. 升級：7 位精細村民 NPC（帶專屬職業配件）
  const villagerDefs = [
    {
      name: '晨跑青年・阿健',
      look: { shirt: 0x4b7fa6, pants: 0x3b3d42, hair: 0x2b221c, hatStyle: null, prop: 'satchel' }, speed: 2.35,
      lines: ['早安！廣場外圍那幾棟小屋視野超棒，你可以選一棟當家喔！', '去竹林山上跑一圈，回來剛好買個烤麵包！'],
      path: [[8, 4], [4, 9], [-5, 8], [-9, 2], [-7, -7], [2, -9], [9, -4]],
    },
    {
      name: '採花少女・小雪',
      look: { shirt: 0xd98a96, pants: 0x5c4f49, hair: 0x4f3626, hatStyle: 'straw', prop: 'basket' }, speed: 1.55,
      lines: ['今天草地上的野花開得真漂亮，還引來好多彩蝶～', '累了就去長椅坐一下，或是回家好好睡一覺吧！'],
      path: [[-15, 6], [-18, 12], [-15, 19], [-6, 19], [2, 18], [-7, 13]],
    },
    {
      name: '老木匠・伯伯',
      look: { shirt: 0x8f7556, pants: 0x453b31, hair: 0xd8d5ce, hatStyle: 'straw', prop: 'satchel' }, speed: 1.35,
      lines: ['那兩座石基拱橋和水車磨坊都是我親手修整的，走上去穩當得很！', '外圍的木屋都剛整理好，挑一棟喜歡的住下來吧。'],
      path: [[15, 8], [streamCenterX(10) + 5.5, 10], [streamCenterX(10) + 7, 2], [streamCenterX(-8) + 5.5, -8], [15, -6], [10, 1]],
    },
    {
      name: '旅人畫家・林夏',
      look: { shirt: 0x59855a, pants: 0x3f3c38, hair: 0x33271e, hatStyle: 'beret', prop: 'easel' }, speed: 1.6,
      lines: ['晚上廣場燈籠亮起來、溪邊螢火蟲飛出來時，美得像童話故事！', '站在拱橋上看溪裡的錦鯉超療癒的。'],
      path: [[14, -10], [18, -18], [8, -20], [-4, -19], [-12, -16], [-10, -8], [4, -10]],
    },
    {
      name: '烘焙學徒・阿米',
      look: { shirt: 0xe8d9be, pants: 0x5c4636, hair: 0x614028, hatStyle: 'chef', prop: 'basket' }, speed: 1.8,
      lines: ['剛出爐的蜂蜜蘋果派超香的，肚子餓了一定要去買！', '我們市集每個攤位賣的東西都不一樣喔～'],
      path: [[6, 7], [-2, 10], [-10, 5], [-9, -5], [-1, -10], [8, -6]],
    },
    {
      name: '牧場大叔・老高',
      look: { shirt: 0xb8663b, pants: 0x3d4854, hair: 0x3b2f26, hatStyle: 'straw', prop: 'satchel' }, speed: 1.5,
      lines: ['你的柴犬阿柴好黏人啊，記得多摸摸牠喔！', '西邊那片草原風吹起來最舒服。'],
      path: [[-18, -8], [-25, -4], [-24, 8], [-17, 10], [-14, 0]],
    },
    {
      name: '愛貓旅者・小晴',
      look: { shirt: 0x7a6596, pants: 0x3d3a42, hair: 0x261f24, hatStyle: 'beret', prop: null }, speed: 1.65,
      lines: ['我最喜歡晚上提著燈在廣場逛逛，聽風聲跟溪水聲發呆。', '買件新披風換個心情也不錯呢！'],
      path: [[4, 15], [12, 16], [17, 11], [15, 2], [9, 6]],
    },
  ];

  const walkers = [];
  villagerDefs.forEach((vd) => {
    const npc = createVillagerNPC(vd.look);
    const start = vd.path[0];
    npc.root.position.set(start[0], getWalkHeight(start[0], start[1]), start[1]);
    scene.add(npc.root);
    const w = {
      ...npc, name: vd.name, lines: vd.lines, path: vd.path,
      wpIdx: 1 % vd.path.length, speed: vd.speed,
      waitTimer: Math.random() * 2.0, chatTimer: 0, phase: Math.random() * Math.PI * 2,
    };
    walkers.push(w);
    interactables.push({ type: 'villager', walker: w, pos: npc.root.position, prompt: `按 E 與「${vd.name}」打招呼` });
  });

  // 6. 340 根京都／海拉魯竹林
  const foliageTimeUniform = { value: 0 };
  const bambooCulmGeo = createBambooCulmGeometry();
  const bambooCanopyGeo = createBambooCanopyGeometry();
  const bambooLeafTex = createBambooLeafTex();

  const addBambooWind = (mat) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uBambooTime = foliageTimeUniform;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nuniform float uBambooTime;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
           vec4 bInstPos = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
           float bh = clamp(position.y / 11.2, 0.0, 1.0);
           float sway = sin(uBambooTime * 1.45 + bInstPos.x * 0.14 + bInstPos.z * 0.12) * 0.42;
           transformed.x += sway * bh * bh;
           transformed.z += cos(uBambooTime * 1.1 + bInstPos.z * 0.16) * 0.22 * bh * bh;`);
    };
  };

  const bambooCulmMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 });
  addBambooWind(bambooCulmMat);
  const bambooLeafMat = new THREE.MeshStandardMaterial({ map: bambooLeafTex, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.78 });
  bambooLeafMat.userData.isFoliage = true;
  addBambooWind(bambooLeafMat);

  const bambooCount = 340;
  const bambooCulms = new THREE.InstancedMesh(bambooCulmGeo, bambooCulmMat, bambooCount);
  const bambooLeaves = new THREE.InstancedMesh(bambooCanopyGeo, bambooLeafMat, bambooCount);
  bambooCulms.castShadow = true; bambooCulms.receiveShadow = true; bambooLeaves.castShadow = true;

  const groveCenters = [
    [40, -18, 12], [48, -6, 15], [44, 12, 14], [58, -12, 18], [56, 16, 16],
    [68, -2, 18], [39, -30, 11], [52, -28, 14], [36, 22, 10],
  ];
  const dummy = new THREE.Object3D();
  let bIdx = 0;
  for (let i = 0; i < bambooCount; i++) {
    const gc = groveCenters[i % groveCenters.length];
    const ang = Math.random() * Math.PI * 2, rad = Math.pow(Math.random(), 0.7) * gc[2];
    const bx = gc[0] + Math.cos(ang) * rad, bz = gc[1] + Math.sin(ang) * rad;
    if (Math.abs(bx - streamCenterX(bz)) < 5.5) continue;
    dummy.position.set(bx, getHeight(bx, bz) - 0.25, bz);
    dummy.rotation.set((Math.random() - 0.5) * 0.08, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.08);
    const scY = 0.78 + Math.random() * 0.62, scXZ = 0.8 + Math.random() * 0.45;
    dummy.scale.set(scXZ, scY, scXZ); dummy.updateMatrix();
    bambooCulms.setMatrixAt(bIdx, dummy.matrix); bambooLeaves.setMatrixAt(bIdx, dummy.matrix);
    bIdx++;
  }
  bambooCulms.count = bambooLeaves.count = bIdx;
  bambooCulms.instanceMatrix.needsUpdate = true; bambooLeaves.instanceMatrix.needsUpdate = true;
  scene.add(bambooCulms, bambooLeaves);

  // 7. 20,000 簇風浪草海 ＋ 多瓣野花
  const grassGeo = createGrassClumpGeometry();
  const windUniforms = { uGrassTime: { value: 0 }, uGrassTint: { value: new THREE.Color(0xffffff) } };
  const grassMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.0, side: THREE.DoubleSide });
  grassMat.userData.isFoliage = true;
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uGrassTime = windUniforms.uGrassTime;
    shader.uniforms.uGrassTint = windUniforms.uGrassTint;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uGrassTime;\nvarying float vWindWave;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
         vec4 gInst = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
         float hFactor = clamp(position.y, 0.0, 1.0);
         float bigWave = sin(uGrassTime * 1.9 + gInst.x * 0.14 + gInst.z * 0.10);
         float gust = sin(uGrassTime * 3.1 + gInst.x * 0.35 - gInst.z * 0.22) * 0.35;
         float bendAmt = (bigWave * 0.26 + gust * 0.14);
         transformed.x += bendAmt * hFactor * hFactor;
         transformed.z += bendAmt * 0.45 * hFactor * hFactor;
         vWindWave = bigWave * 0.5 + 0.5;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 uGrassTint;\nvarying float vWindWave;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
         diffuseColor.rgb *= uGrassTint * mix(0.86, 1.18, smoothstep(0.25, 0.85, vWindWave));`);
  };

  const clumpCount = 20000;
  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, clumpCount);
  grassInst.receiveShadow = true;

  const flowerTex = createWildflowerTex();
  const fPlane1 = new THREE.PlaneGeometry(0.45, 0.52); fPlane1.translate(0, 0.26, 0);
  const fPlane2 = fPlane1.clone(); fPlane2.rotateY(Math.PI / 2);
  const flowerGeo = mergeGeometries([fPlane1, fPlane2], false);
  const flowerMat = new THREE.MeshStandardMaterial({ map: flowerTex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.75 });
  flowerMat.userData.isFoliage = true;

  const flowerCount = 950;
  const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  const flowerPalette = [0xfffdf2, 0xffe26a, 0x9ed6ff, 0xffbcd2];
  const colorTmp = new THREE.Color();
  let placed = 0, fPlaced = 0, guard = 0;

  while (placed < clumpCount && guard < 70000) {
    guard++;
    const radius = 16.5 + Math.pow(Math.random(), 0.85) * 64, angle = Math.random() * Math.PI * 2;
    const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
    if (Math.abs(x - streamCenterX(z)) < 4.2) continue;
    let insideHouse = false;
    for (const hd of houseDefs) if (Math.hypot(x - hd.x, z - hd.z) < 4.6) { insideHouse = true; break; }
    if (insideHouse) continue;
    const y = getHeight(x, z);
    if (y > 16) continue;
    dummy.position.set(x, y - 0.04, z); dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    const sc = 0.75 + Math.random() * 0.85; dummy.scale.set(sc, sc * (0.85 + Math.random() * 0.5), sc);
    dummy.updateMatrix(); grassInst.setMatrixAt(placed++, dummy.matrix);
    if (fPlaced < flowerCount && radius < 48 && Math.random() < 0.065) {
      dummy.position.set(x + (Math.random() - 0.5) * 0.35, y - 0.02, z + (Math.random() - 0.5) * 0.35);
      dummy.rotation.set(0, Math.random() * Math.PI, 0); dummy.scale.setScalar(0.8 + Math.random() * 0.5);
      dummy.updateMatrix(); flowerInst.setMatrixAt(fPlaced, dummy.matrix);
      colorTmp.setHex(flowerPalette[fPlaced % flowerPalette.length]); flowerInst.setColorAt(fPlaced++, colorTmp);
    }
  }
  grassInst.count = placed; grassInst.instanceMatrix.needsUpdate = true;
  flowerInst.count = fPlaced; flowerInst.instanceMatrix.needsUpdate = true;
  if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
  scene.add(grassInst, flowerInst);

  // 8. 吉卜力蓬鬆樹冠大樹（村莊 14 棵＋滿山 260 棵）
  const treeLeafTex = createTreeLeafClusterTex();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4b35, roughness: 0.92 });
  const treeCanopyMat = new THREE.MeshStandardMaterial({ map: treeLeafTex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85 });
  treeCanopyMat.userData.isFoliage = true;
  treeCanopyMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTreeTime = foliageTimeUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTreeTime;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
         float flutter = sin(uTreeTime * 2.2 + position.x * 1.4 + position.z * 1.4) * 0.09;
         transformed.x += flutter; transformed.y += flutter * 0.4;`);
  };
  const sharedTrunkGeo = createOrganicTrunkGeometry(), sharedCanopyGeo = createFluffyCanopyGeometry();

  [
    [-20, -4], [-26, 7], [-18, 26], [19, -20], [15, 32], [-10, 31], [-36, -20], [-34, 14],
    [-39, -6], [-28, -26], [4, -36], [18, 22], [-5, 36], [-36, 26],
  ].forEach(([tx, tz], idx) => {
    const ty = getHeight(tx, tz);
    const root = new THREE.Group(), fallback = new THREE.Group();
    const trunk = new THREE.Mesh(sharedTrunkGeo, trunkMat); trunk.castShadow = true; trunk.receiveShadow = true;
    const canopy = new THREE.Mesh(sharedCanopyGeo, treeCanopyMat); canopy.castShadow = true; canopy.receiveShadow = true;
    fallback.add(trunk, canopy); fallback.scale.setScalar(0.88 + (idx % 4) * 0.14); fallback.rotation.y = idx * 1.7;
    root.add(fallback); root.position.set(tx, ty - 0.15, tz); scene.add(root);
    treeSlots.push({ root, fallback, idx }); colliders.push({ x: tx, z: tz, r: 0.65 });
  });

  const hillTreeCount = 260;
  const hillTrunks = new THREE.InstancedMesh(sharedTrunkGeo, trunkMat, hillTreeCount);
  const hillCanopies = new THREE.InstancedMesh(sharedCanopyGeo, treeCanopyMat, hillTreeCount);
  hillTrunks.castShadow = true; hillCanopies.castShadow = true;
  let htIdx = 0, htGuard = 0;
  while (htIdx < hillTreeCount && htGuard < 2000) {
    htGuard++;
    const ang = Math.random() * Math.PI * 2, rad = 44 + Math.random() * 98;
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    if (x > 34 && z > -34 && z < 28) continue;
    if (Math.abs(x - streamCenterX(z)) < 7.0) continue;
    const y = getHeight(x, z); if (y > 36) continue;
    dummy.position.set(x, y - 0.35, z); dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    dummy.scale.setScalar(1.05 + Math.random() * 1.15); dummy.updateMatrix();
    hillTrunks.setMatrixAt(htIdx, dummy.matrix); hillCanopies.setMatrixAt(htIdx, dummy.matrix); htIdx++;
  }
  hillTrunks.count = hillCanopies.count = htIdx;
  hillTrunks.instanceMatrix.needsUpdate = true; hillCanopies.instanceMatrix.needsUpdate = true;
  scene.add(hillTrunks, hillCanopies);

  // 9. 非同步載入外部 models/*.glb 並保留 [ / ] / \ 即時旋轉對齊
  const liveGroups = { stall: [], stall2: [], bench: [] };
  const extraRot = { stall: 0, stall2: 0, bench: 0 };

  loadExternalPack().then((pack) => {
    if (pack.fountain) { fountainRoot.remove(fountainFallback); fountainRoot.add(pack.fountain.clone(true)); }
    if (pack.bench) {
      benchSlots.forEach(({ root, fallback }) => {
        root.remove(fallback); const m = pack.bench.clone(true); root.add(m); liveGroups.bench.push(m);
      });
    }
    const stallChoices = [pack.stall ? { key: 'stall', tpl: pack.stall } : null, pack.stall2 ? { key: 'stall2', tpl: pack.stall2 } : null].filter(Boolean);
    if (stallChoices.length > 0) {
      stallSlots.forEach(({ root, fallback, npc, idx }) => {
        root.remove(fallback); const pick = stallChoices[idx % stallChoices.length];
        const m = pick.tpl.clone(true); root.add(m); liveGroups[pick.key].push(m); npc.position.z = -1.25;
      });
    }
    const houseTemplates = [pack.house, pack.house2].filter(Boolean);
    if (houseTemplates.length > 0) {
      houseSlots.forEach(({ root, fallback, idx }) => {
        root.remove(fallback); root.add(houseTemplates[idx % houseTemplates.length].clone(true));
      });
    }
    const treeTemplates = [pack.tree, pack.tree2].filter(Boolean);
    if (treeTemplates.length > 0) {
      treeSlots.forEach(({ root, fallback, idx }) => {
        root.remove(fallback); const tpl = treeTemplates[idx % treeTemplates.length].clone(true);
        tpl.scale.setScalar(0.85 + Math.random() * 0.35); tpl.rotation.y = Math.random() * Math.PI * 2; root.add(tpl);
      });
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const map = { BracketLeft: 'stall', BracketRight: 'stall2', Backslash: 'bench' };
    const key = map[e.code];
    if (!key || liveGroups[key].length === 0) return;
    extraRot[key] += Math.PI / 2;
    liveGroups[key].forEach((m) => { m.rotation.y = extraRot[key]; });
    const total = (MODEL_CONFIG[key]?.rotY || 0) + extraRot[key];
    showCalibrateHint(`已旋轉 ${key}！對齊後請到 assets.js 設定 rotY: ${formatRotY(total)}`);
  });

  const seasonTintTmp = new THREE.Color();

  function updateVillage(dt, time, foliageColorHex, playerPos) {
    waterWheel.rotation.z -= dt * 0.85;
    windUniforms.uGrassTime.value = time;
    foliageTimeUniform.value = time;

    // 廣場彩旗隨微風搖曳
    for (let i = 0; i < hangingFlags.length; i++) {
      const f = hangingFlags[i];
      f.mesh.rotation.z = Math.sin(time * 2.8 + f.phase) * 0.16;
    }

    // 黃昏與月夜自動點亮廣場燈籠串、磨坊窗光與真實暖光
    const dusk = THREE.MathUtils.smoothstep(0.48 - zeldaUniforms.uZeldaSunDir.value.y, 0.0, 0.25);
    const night = THREE.MathUtils.smoothstep(0.92 - zeldaUniforms.uZeldaSunColor.value.r, 0.0, 0.25);
    const lampPower = Math.max(dusk * 0.75, night);
    for (let i = 0; i < nightLanternMats.length; i++) {
      nightLanternMats[i].emissiveIntensity = 0.25 + lampPower * 2.2;
    }
    for (let i = 0; i < nightLights.length; i++) {
      const flicker = 0.94 + Math.sin(time * 6.5 + i * 2.1) * 0.06;
      nightLights[i].intensity = lampPower * 12.0 * flicker;
    }

    // 攤主生動招呼：靠近時親切揮手
    for (let i = 0; i < merchants.length; i++) {
      const m = merchants[i];
      m.npc.head.position.y = 1.54 + Math.sin(time * 2.2 + m.phase) * 0.018;
      const near = playerPos && m.worldPos.distanceTo(playerPos) < 5.5;
      m.npc.rightArm.rotation.x = near ? -1.4 + Math.sin(time * 8.0) * 0.3 : -0.35;
    }

    // 村民散步與自然轉頭看你
    for (let i = 0; i < walkers.length; i++) {
      const w = walkers[i];
      if (w.chatTimer > 0) {
        w.chatTimer -= dt;
        if (playerPos) w.root.rotation.y = lerpAngle(w.root.rotation.y, Math.atan2(playerPos.x - w.root.position.x, playerPos.z - w.root.position.z), Math.min(1, dt * 8));
        w.leftLeg.rotation.x *= 0.85; w.rightLeg.rotation.x *= 0.85; w.leftArm.rotation.x *= 0.85; w.rightArm.rotation.x *= 0.85;
        continue;
      }
      if (w.waitTimer > 0) {
        w.waitTimer -= dt;
        w.leftLeg.rotation.x *= 0.85; w.rightLeg.rotation.x *= 0.85; w.leftArm.rotation.x *= 0.85; w.rightArm.rotation.x *= 0.85;
        continue;
      }

      const target = w.path[w.wpIdx];
      const dx = target[0] - w.root.position.x, dz = target[1] - w.root.position.z, dist = Math.hypot(dx, dz);
      if (dist < 0.65) {
        w.wpIdx = (w.wpIdx + 1) % w.path.length;
        if (Math.random() < 0.45) w.waitTimer = 1.6 + Math.random() * 2.8;
      } else {
        const step = Math.min(dist, w.speed * dt);
        w.root.position.x += (dx / dist) * step;
        w.root.position.z += (dz / dist) * step;
        w.root.position.y = getWalkHeight(w.root.position.x, w.root.position.z);
        w.root.rotation.y = lerpAngle(w.root.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 6));
        w.phase += dt * w.speed * 4.2;
        const swing = Math.sin(w.phase) * 0.45;
        w.leftLeg.rotation.x = swing; w.rightLeg.rotation.x = -swing;
        w.leftArm.rotation.x = -swing * 0.7; w.rightArm.rotation.x = swing * 0.7;
      }
    }

    const sArr = smokeGeo.attributes.position.array;
    if (activeChimneyPos) {
      for (let i = 0; i < smokeCount; i++) {
        smokeAge[i] += dt * 0.28; if (smokeAge[i] >= 1) smokeAge[i] -= 1;
        const t = smokeAge[i];
        sArr[i * 3] = activeChimneyPos.x + Math.sin(time * 0.8 + i) * t * 1.4 + t * 0.9;
        sArr[i * 3 + 1] = activeChimneyPos.y + t * 5.2;
        sArr[i * 3 + 2] = activeChimneyPos.z + Math.cos(time * 0.7 + i) * t * 1.1;
      }
      smokeGeo.attributes.position.needsUpdate = true;
    }

    if (foliageColorHex) {
      seasonTintTmp.setHex(foliageColorHex);
      const blend = Math.min(1, dt * 1.5);
      const treeTint = new THREE.Color(
        Math.min(1.4, seasonTintTmp.r * 1.75),
        Math.min(1.3, seasonTintTmp.g * 1.35),
        Math.min(1.4, seasonTintTmp.b * 1.65)
      );
      treeCanopyMat.color.lerp(treeTint, blend);
      bambooLeafMat.color.lerp(treeTint, blend);
      windUniforms.uGrassTint.value.lerp(treeTint, blend);
    }
  }

  return { interactables, colliders, updateVillage, setHomeVisual };
}
