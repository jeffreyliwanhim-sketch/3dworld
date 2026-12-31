import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildTerrain, streamCenterX } from './terrain.js';
import { buildVillage } from './village.js';
import { buildWildlife } from './wildlife.js';
import { createPlayer } from './player.js';
import { createAudioSystem } from './audio.js';
import {
  stylizeObjectToZelda,
  createZeldaColorPass,
  createPaintedClouds,
  createDriftingLeaves,
  updateZeldaStyle,
} from './zeldaStyle.js';

function lerpAngle(a, b, t) {
  const d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return a + d * t;
}

const scene = new THREE.Scene();
// 擴大遠裁面至 750，讓外圍 360° 連綿遠山清晰呈現空氣透視層次
const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.1, 750);
camera.rotation.order = 'YXZ';

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.34;

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.26, 0.65, 0.88
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());
composer.addPass(createZeldaColorPass());

// 海拉魯清透大氣配色（降低霧氣濃度，讓遠山層層浮現）
const TIMES = [
  {
    name: '晴朗白天',
    top: new THREE.Color(0x227ce0), mid: new THREE.Color(0x70c7f2), horizon: new THREE.Color(0xe3f7f5),
    disc: new THREE.Color(0xfff7dc),
    cloudTop: new THREE.Color(0xfffef8), cloudBottom: new THREE.Color(0x95c2eb),
    fog: new THREE.Color(0xc5e6f2), fogD: 0.0022,
    sun: new THREE.Color(0xfff4d6), sunI: 3.1,
    hemiSky: new THREE.Color(0xc2e9ff), hemiGnd: new THREE.Color(0x5b8c68), hemiI: 1.05,
    shadowTint: new THREE.Color(0x4a89c7), rimStrength: 0.56,
    envI: 0.34, bloom: 0.24, stars: 0.0,
    dir: new THREE.Vector3(-0.42, 0.62, -0.66).normalize(),
  },
  {
    name: '金橙黃昏',
    top: new THREE.Color(0x364a8c), mid: new THREE.Color(0xeb8463), horizon: new THREE.Color(0xffdfa3),
    disc: new THREE.Color(0xffe4ad),
    cloudTop: new THREE.Color(0xffdfb8), cloudBottom: new THREE.Color(0x8c6896),
    fog: new THREE.Color(0xedb993), fogD: 0.0032,
    sun: new THREE.Color(0xffbd75), sunI: 2.8,
    hemiSky: new THREE.Color(0xffd7b8), hemiGnd: new THREE.Color(0x57576e), hemiI: 0.82,
    shadowTint: new THREE.Color(0x705ea6), rimStrength: 0.78,
    envI: 0.26, bloom: 0.38, stars: 0.1,
    dir: new THREE.Vector3(0.56, 0.24, -0.79).normalize(),
  },
  {
    name: '清朗月夜',
    top: new THREE.Color(0x091636), mid: new THREE.Color(0x162f5e), horizon: new THREE.Color(0x2a4e7d),
    disc: new THREE.Color(0xe0eeff),
    cloudTop: new THREE.Color(0x4a6694), cloudBottom: new THREE.Color(0x1a2a47),
    fog: new THREE.Color(0x192f52), fogD: 0.0042,
    sun: new THREE.Color(0xa6ccff), sunI: 1.3,
    hemiSky: new THREE.Color(0x4c70ad), hemiGnd: new THREE.Color(0x1a2a3d), hemiI: 0.6,
    shadowTint: new THREE.Color(0x295285), rimStrength: 0.5,
    envI: 0.18, bloom: 0.54, stars: 0.95,
    dir: new THREE.Vector3(0.32, 0.52, -0.79).normalize(),
  },
];

const SEASONS = [
  { name: '春', grass: 0x82c752, foliage: 0x6dc74a },
  { name: '夏', grass: 0x5eb042, foliage: 0x4ca83e },
  { name: '秋', grass: 0xd19c49, foliage: 0xdc7235 },
  { name: '冬', grass: 0xe4edf2, foliage: 0xc2d6e3 },
];
const WEATHERS = ['晴', '雨', '雪'];

let timeIdx = 0;
let seasonIdx = 0;
let weatherIdx = 0;
let autoEnv = true;
let envTimer = 0;

// 大氣天空盒
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false,
  uniforms: {
    uTop: { value: TIMES[0].top.clone() },
    uMid: { value: TIMES[0].mid.clone() },
    uHorizon: { value: TIMES[0].horizon.clone() },
    uSunDir: { value: TIMES[0].dir.clone() },
    uDiscColor: { value: TIMES[0].disc.clone() },
  },
  vertexShader: `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 uTop, uMid, uHorizon, uSunDir, uDiscColor;
    varying vec3 vWorldPos;
    void main() {
      vec3 dir = normalize(vWorldPos);
      float h = clamp(dir.y, 0.0, 1.0);
      vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.24, h));
      col = mix(col, uTop, smoothstep(0.20, 0.80, h));
      float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
      col += uDiscColor * pow(sunAmt, 12.0) * 0.42;
      col += uDiscColor * smoothstep(0.996, 0.9992, sunAmt) * 2.1;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(520, 32, 24), skyMat);
scene.add(skyDome);
scene.fog = new THREE.FogExp2(TIMES[0].fog.getHex(), TIMES[0].fogD);

// 星空
const starCount = 520;
const starGeo = new THREE.BufferGeometry();
const starPos = new Float32Array(starCount * 3);
for (let i = 0; i < starCount; i++) {
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.random() * Math.PI * 0.44;
  starPos[i * 3] = 440 * Math.sin(phi) * Math.cos(theta);
  starPos[i * 3 + 1] = 440 * Math.cos(phi) + 8;
  starPos[i * 3 + 2] = 440 * Math.sin(phi) * Math.sin(theta);
}
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const starMat = new THREE.PointsMaterial({ color: 0xeef6ff, size: 2.2, transparent: true, opacity: 0, fog: false, depthWrite: false });
scene.add(new THREE.Points(starGeo, starMat));

// 吉卜力／薩爾達層次積雲
const cloudPack = createPaintedClouds(scene);

// 光照與跟隨陰影
const hemiLight = new THREE.HemisphereLight(TIMES[0].hemiSky.getHex(), TIMES[0].hemiGnd.getHex(), TIMES[0].hemiI);
scene.add(hemiLight);

const currentSunDir = TIMES[0].dir.clone();
const sunLight = new THREE.DirectionalLight(TIMES[0].sun.getHex(), TIMES[0].sunI);
sunLight.position.copy(currentSunDir).multiplyScalar(85);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 5; sunLight.shadow.camera.far = 210;
sunLight.shadow.camera.left = -42; sunLight.shadow.camera.right = 42;
sunLight.shadow.camera.top = 42; sunLight.shadow.camera.bottom = -42;
sunLight.shadow.bias = -0.0004; sunLight.shadow.normalBias = 0.04;
scene.add(sunLight);
scene.add(sunLight.target);

const { getWalkHeight, updateTerrain } = buildTerrain(scene);
const { interactables, colliders, updateVillage, setHomeVisual } = buildVillage(scene, getWalkHeight);
const wildlife = buildWildlife(scene, getWalkHeight, interactables);
const player = createPlayer(scene);
const driftingLeaves = createDriftingLeaves(scene, getWalkHeight);
const audio = createAudioSystem();

// 統一為薩爾達輪廓光＋冷藍陰影＋葉片透光畫風
stylizeObjectToZelda(scene);

// 天氣粒子
const pCount = 900;
const pGeo = new THREE.BufferGeometry();
const pArr = new Float32Array(pCount * 3);
for (let i = 0; i < pCount; i++) {
  pArr[i * 3] = (Math.random() - 0.5) * 90;
  pArr[i * 3 + 1] = Math.random() * 30;
  pArr[i * 3 + 2] = (Math.random() - 0.5) * 90;
}
pGeo.setAttribute('position', new THREE.BufferAttribute(pArr, 3));
const pMat = new THREE.PointsMaterial({ color: 0xdff0ff, size: 0.2, transparent: true, opacity: 0, depthWrite: false });
scene.add(new THREE.Points(pGeo, pMat));

// 玩家落水水花粒子
const wsCount = 48;
const wsGeo = new THREE.BufferGeometry();
const wsPos = new Float32Array(wsCount * 3);
const wsVel = Array.from({ length: wsCount }, () => ({ vx: 0, vy: -99, vz: 0 }));
wsGeo.setAttribute('position', new THREE.BufferAttribute(wsPos, 3));
const waterSplashPoints = new THREE.Points(
  wsGeo,
  new THREE.PointsMaterial({ color: 0xeefaff, size: 0.28, transparent: true, opacity: 0.92, depthWrite: false })
);
waterSplashPoints.frustumCulled = false;
scene.add(waterSplashPoints);

function spawnWaterSplash(x, z, power = 1) {
  const arr = wsGeo.attributes.position.array;
  for (let i = 0; i < wsCount; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = (1.2 + Math.random() * 2.8) * power;
    arr[i * 3] = x + Math.cos(ang) * 0.25;
    arr[i * 3 + 1] = -0.25;
    arr[i * 3 + 2] = z + Math.sin(ang) * 0.25;
    wsVel[i].vx = Math.cos(ang) * spd;
    wsVel[i].vy = (2.6 + Math.random() * 3.8) * power;
    wsVel[i].vz = Math.sin(ang) * spd;
  }
  wsGeo.attributes.position.needsUpdate = true;
}

// 經濟、生存與住家狀態
let gold = 120;
let hunger = 100;
let isResting = false;
let isSleeping = false;
let goldTick = 0;
const ownedHouses = new Set();
let activeHomeId = null;

// UI 元素
const goldVal = document.getElementById('gold-val');
const hungerLabel = document.getElementById('hunger-label');
const hungerFill = document.getElementById('hunger-fill');
const restLabel = document.getElementById('rest-label');
const btnTime = document.getElementById('btn-time');
const btnSeason = document.getElementById('btn-season');
const btnWeather = document.getElementById('btn-weather');
const btnAuto = document.getElementById('btn-auto');
const btnCam = document.getElementById('btn-cam');
const btnAudio = document.getElementById('btn-audio');
const promptEl = document.getElementById('interact-prompt');
const toastEl = document.getElementById('toast');
const shopModal = document.getElementById('shop-modal');
const shopTitle = document.getElementById('shop-title');
const shopList = document.getElementById('shop-list');
const shopClose = document.getElementById('shop-close');
const sleepOverlay = document.getElementById('sleep-overlay');
const sleepText = document.getElementById('sleep-text');
const lockOverlay = document.getElementById('lock-overlay');
const crosshair = document.getElementById('crosshair');

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2800);
}

function refreshEnvLabels() {
  btnTime.textContent = `${TIMES[timeIdx].name} (T)`;
  btnSeason.textContent = `${SEASONS[seasonIdx].name} (Y)`;
  btnWeather.textContent = `${WEATHERS[weatherIdx]} (U)`;
  btnAuto.textContent = `自動輪替：${autoEnv ? '開' : '關'}`;
  btnAuto.classList.toggle('active', autoEnv);
}

btnTime.onclick = () => { timeIdx = (timeIdx + 1) % TIMES.length; refreshEnvLabels(); };
btnSeason.onclick = () => { seasonIdx = (seasonIdx + 1) % SEASONS.length; refreshEnvLabels(); };
btnWeather.onclick = () => { weatherIdx = (weatherIdx + 1) % WEATHERS.length; refreshEnvLabels(); };
btnAuto.onclick = () => { autoEnv = !autoEnv; refreshEnvLabels(); };
btnCam.onclick = () => toggleCam();
btnAudio.onclick = () => {
  const m = audio.toggleMute();
  btnAudio.textContent = `音效：${m ? '靜音' : '開'} (M)`;
};

// 睡覺過場系統
function triggerSleep(targetTimeIdx, label, goldBonus) {
  if (isSleeping) return;
  isSleeping = true;
  shopModal.classList.remove('open');
  sleepText.textContent = label;
  sleepOverlay.classList.add('active');

  setTimeout(() => {
    timeIdx = targetTimeIdx;
    envTimer = 0;
    hunger = 100;
    gold += goldBonus;
    refreshEnvLabels();
    goldVal.textContent = `${gold} G (+1/s)`;
    audio.playCoin();
  }, 850);

  setTimeout(() => {
    sleepOverlay.classList.remove('active');
    isSleeping = false;
    showToast(`睡得好香！飽足度全滿，獲得休息獎勵 +${goldBonus} G`);
  }, 1900);
}

// 住家管理與睡覺視窗
function openHouseMenu(house) {
  document.exitPointerLock();
  const isOwned = ownedHouses.has(house.id);
  const isMain = activeHomeId === house.id;
  const isFirstFree = ownedHouses.size === 0;

  shopTitle.textContent = isMain ? `你的家・${house.name}` : house.name;
  shopList.innerHTML = `<div style="font-size:13px;color:rgba(248,244,232,0.78);margin-bottom:6px;">${house.desc}</div>`;

  const addRow = (name, desc, btnText, onClick) => {
    const row = document.createElement('div');
    row.className = 'shop-item';
    row.innerHTML = `
      <div>
        <div class="shop-item-name">${name}</div>
        <div class="shop-item-desc">${desc}</div>
      </div>
      <button class="buy-btn">${btnText}</button>
    `;
    row.querySelector('.buy-btn').onclick = onClick;
    shopList.appendChild(row);
  };

  if (!isOwned) {
    const cost = isFirstFree ? 0 : house.price;
    addRow(
      isFirstFree ? '免費選為你的第一個家' : '買下這棟小屋並入住',
      '點亮門前暖燈與屋頂炊煙，隨時可以回家睡覺',
      cost === 0 ? '免費入住' : `${cost} G`,
      () => {
        if (gold < cost) {
          showToast('金幣不夠，去長椅休息一下賺點金幣吧！');
          return;
        }
        gold -= cost;
        ownedHouses.add(house.id);
        activeHomeId = house.id;
        setHomeVisual(ownedHouses, activeHomeId);
        audio.playCoin();
        showToast(`歡迎入住「${house.name}」！這裡現在是你的家了`);
        openHouseMenu(house);
      }
    );
  } else {
    addRow('熟睡到天亮（晴朗白天）', '飽足度回滿 100% · 獲得精力獎勵 +25 G', '睡覺',
      () => triggerSleep(0, `正在「${house.name}」熟睡至天亮...`, 25));
    addRow('午後小睡（金橙黃昏）', '飽足度回滿 100% · 獲得精力獎勵 +15 G', '小睡',
      () => triggerSleep(1, `正在「${house.name}」悠閒午睡...`, 15));
    addRow('休養到夜幕（清朗月夜）', '飽足度回滿 100% · 獲得精力獎勵 +15 G', '休養',
      () => triggerSleep(2, `正在「${house.name}」靜靜休養...`, 15));
    if (!isMain) {
      addRow('設為主要住所', '將屋頂煙囪炊煙與暖燈切換到這棟小屋', '切換主宅', () => {
        activeHomeId = house.id;
        setHomeVisual(ownedHouses, activeHomeId);
        showToast(`已將「${house.name}」設為主要住所！`);
        openHouseMenu(house);
      });
    }
  }
  shopModal.classList.add('open');
}

// 市集商店視窗
function openShop(stall) {
  document.exitPointerLock();
  shopTitle.textContent = stall.name;
  shopList.innerHTML = '';
  stall.items.forEach((item) => {
    const row = document.createElement('div');
    row.className = 'shop-item';
    row.innerHTML = `
      <div>
        <div class="shop-item-name">${item.name}</div>
        <div class="shop-item-desc">${item.desc}</div>
      </div>
      <button class="buy-btn">${item.price === 0 ? '免費換上' : `${item.price} G`}</button>
    `;
    row.querySelector('.buy-btn').onclick = () => {
      if (gold < item.price) {
        showToast('金幣不夠，坐下休息一下賺點金幣吧！');
        return;
      }
      gold -= item.price;
      if (item.hunger) {
        hunger = Math.min(100, hunger + item.hunger);
        showToast(`享用了「${item.name}」，飽足度恢復！`);
      }
      if (item.cloakColor !== undefined) {
        player.setCloakColor(item.cloakColor);
        showToast(`換上了「${item.name}」！`);
      }
      if (item.packColor !== undefined) {
        player.setPackColor(item.packColor);
        showToast(`背上了「${item.name}」！`);
      }
      audio.playCoin();
    };
    shopList.appendChild(row);
  });
  shopModal.classList.add('open');
}
shopClose.onclick = () => shopModal.classList.remove('open');

let firstPerson = false;
let yaw = 0;
let pitch = -0.06;
let camDist = 4.6;
let vy = 0;
let onGround = true;
const keys = {};

function toggleCam() {
  firstPerson = !firstPerson;
  player.group.visible = !firstPerson;
  camera.rotation.z = 0;
  btnCam.textContent = `${firstPerson ? '第一人稱' : '第三人稱'} (V)`;
  crosshair.style.display = document.pointerLockElement === renderer.domElement && firstPerson ? 'block' : 'none';
}

lockOverlay.addEventListener('click', () => {
  audio.init();
  renderer.domElement.requestPointerLock();
});
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === renderer.domElement;
  const hideOverlay = locked || shopModal.classList.contains('open') || isSleeping;
  lockOverlay.style.opacity = hideOverlay ? '0' : '1';
  lockOverlay.style.pointerEvents = hideOverlay ? 'none' : 'auto';
  crosshair.style.display = locked && firstPerson ? 'block' : 'none';
});
document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== renderer.domElement || isSleeping) return;
  yaw -= e.movementX * 0.0022;
  pitch = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.4, pitch - e.movementY * 0.0022));
});
window.addEventListener('wheel', (e) => {
  if (firstPerson) return;
  camDist = Math.max(2.2, Math.min(9.5, camDist + e.deltaY * 0.004));
}, { passive: true });

let nearbyInteract = null;

window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.repeat || isSleeping) return;
  if (e.code === 'KeyV') toggleCam();
  if (e.code === 'KeyT') { timeIdx = (timeIdx + 1) % TIMES.length; refreshEnvLabels(); }
  if (e.code === 'KeyY') { seasonIdx = (seasonIdx + 1) % SEASONS.length; refreshEnvLabels(); }
  if (e.code === 'KeyU') { weatherIdx = (weatherIdx + 1) % WEATHERS.length; refreshEnvLabels(); }
  if (e.code === 'KeyR') {
    isResting = !isResting;
    showToast(isResting ? '坐下休息中（每秒 +3 金幣）' : '起身繼續旅行');
  }
  if (e.code === 'KeyM') {
    const m = audio.toggleMute();
    btnAudio.textContent = `音效：${m ? '靜音' : '開'} (M)`;
  }
  if (e.code === 'KeyE') {
    if (shopModal.classList.contains('open')) {
      shopModal.classList.remove('open');
    } else if (nearbyInteract) {
      if (nearbyInteract.type === 'shop') {
        openShop(nearbyInteract);
      } else if (nearbyInteract.type === 'house') {
        openHouseMenu(nearbyInteract.house);
      } else if (nearbyInteract.type === 'pet') {
        showToast(wildlife.petDog());
        audio.playCoin();
      } else if (nearbyInteract.type === 'villager') {
        const w = nearbyInteract.walker;
        w.chatTimer = 3.6;
        const line = w.lines[Math.floor(Math.random() * w.lines.length)];
        showToast(`${w.name}：「${line}」`);
      } else if (nearbyInteract.type === 'rest') {
        isResting = !isResting;
        showToast(isResting ? '在長椅上放鬆休息（每秒 +3 金幣）' : '起身繼續旅行');
      }
    }
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;

  if (autoEnv && !isSleeping) {
    envTimer += dt;
    if (envTimer > 45) {
      envTimer = 0;
      timeIdx = (timeIdx + 1) % TIMES.length;
      if (Math.random() < 0.45) weatherIdx = Math.floor(Math.random() * WEATHERS.length);
      refreshEnvLabels();
    }
  }

  const tMode = TIMES[timeIdx];
  const sMode = SEASONS[seasonIdx];
  const wName = WEATHERS[weatherIdx];
  const blend = Math.min(1, dt * 1.6);

  skyMat.uniforms.uTop.value.lerp(tMode.top, blend);
  skyMat.uniforms.uMid.value.lerp(tMode.mid, blend);
  skyMat.uniforms.uHorizon.value.lerp(tMode.horizon, blend);
  skyMat.uniforms.uDiscColor.value.lerp(tMode.disc, blend);
  currentSunDir.lerp(tMode.dir, blend).normalize();
  skyMat.uniforms.uSunDir.value.copy(currentSunDir);

  starMat.opacity += (tMode.stars - starMat.opacity) * blend;
  bloomPass.strength += (tMode.bloom - bloomPass.strength) * blend;
  scene.environmentIntensity += (tMode.envI - scene.environmentIntensity) * blend;

  scene.fog.color.lerp(tMode.fog, blend);
  scene.fog.density += (tMode.fogD - scene.fog.density) * blend;
  sunLight.color.lerp(tMode.sun, blend);
  sunLight.intensity += (tMode.sunI - sunLight.intensity) * blend;
  hemiLight.color.lerp(tMode.hemiSky, blend);
  hemiLight.groundColor.lerp(tMode.hemiGnd, blend);
  hemiLight.intensity += (tMode.hemiI - hemiLight.intensity) * blend;

  updateZeldaStyle(dt, time, {
    sunDir: currentSunDir,
    sunColor: sunLight.color,
    shadowTint: tMode.shadowTint,
    rimStrength: tMode.rimStrength,
    cloudTop: tMode.cloudTop,
    cloudBottom: tMode.cloudBottom,
  }, cloudPack);

  const p = player.group.position;
  updateTerrain(dt, sMode.grass, {
    time,
    sunDir: currentSunDir,
    sunColor: sunLight.color,
    skyColor: skyMat.uniforms.uMid.value,
    fogColor: scene.fog.color,
    fogDensity: scene.fog.density,
    timeIdx,
  });
  updateVillage(dt, time, sMode.foliage, p);
  driftingLeaves.updateDriftingLeaves(dt, time, p, sMode.foliage);

  // 雨雪粒子
  pMat.opacity = wName === '晴' ? 0 : (wName === '雨' ? 0.55 : 0.85);
  pMat.size = wName === '雨' ? 0.16 : 0.34;
  if (wName !== '晴') {
    const arr = pGeo.attributes.position.array;
    const fallSpeed = wName === '雨' ? 24 : 3.2;
    for (let i = 0; i < pCount; i++) {
      arr[i * 3 + 1] -= fallSpeed * dt;
      if (wName === '雪') arr[i * 3] += Math.sin(time + i) * dt * 0.8;
      if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] = 28;
    }
    pGeo.attributes.position.needsUpdate = true;
  }

  // 玩家移動
  const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const rgt = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const move = new THREE.Vector3();
  if (!shopModal.classList.contains('open') && !isSleeping) {
    if (keys['KeyW']) move.add(fwd);
    if (keys['KeyS']) move.sub(fwd);
    if (keys['KeyD']) move.add(rgt);
    if (keys['KeyA']) move.sub(rgt);
  }
  const isMoving = move.lengthSq() > 0;
  if (isMoving && isResting) isResting = false;

  const isSprinting = Boolean(keys['ShiftLeft'] || keys['ShiftRight']);
  const tiredFactor = hunger < 25 ? 0.72 : 1.0;
  const speed = (isSprinting ? 11.2 : 6.2) * tiredFactor;

  if (isMoving) {
    move.normalize().multiplyScalar(speed * dt);
    const nx = p.x + move.x;
    const nz = p.z + move.z;
    let blocked = false;
    for (const c of colliders) {
      if (Math.hypot(nx - c.x, nz - c.z) < c.r + 0.4) { blocked = true; break; }
    }
    if (!blocked && Math.hypot(nx, nz) < 135) {
      p.x = nx; p.z = nz;
    }
    if (!firstPerson) {
      player.group.rotation.y = lerpAngle(player.group.rotation.y, Math.atan2(move.x, move.z), Math.min(1, dt * 11));
    }
  }

  if (keys['Space'] && onGround && !shopModal.classList.contains('open') && !isSleeping) {
    vy = 8.4; onGround = false; isResting = false;
  }

  const groundY = getWalkHeight(p.x, p.z);
  const wasInAir = !onGround;
  const impactSpeed = Math.abs(vy);
  vy -= 21 * dt;
  p.y += vy * dt;
  if (p.y <= groundY) {
    p.y = groundY; vy = 0; onGround = true;
    const inStream = Math.abs(p.x - streamCenterX(p.z)) < 3.6 && groundY < -0.15;
    if (wasInAir && inStream && impactSpeed > 2.2) {
      const power = Math.min(1.8, Math.max(0.7, impactSpeed / 8.5));
      spawnWaterSplash(p.x, p.z, power);
      audio.playSplash?.(power);
    }
  }

  // 落水水花物理
  const wsArr = wsGeo.attributes.position.array;
  let anyAlive = false;
  for (let i = 0; i < wsCount; i++) {
    const v = wsVel[i];
    if (v.vy > -50) {
      anyAlive = true;
      wsArr[i * 3] += v.vx * dt;
      wsArr[i * 3 + 1] += v.vy * dt;
      wsArr[i * 3 + 2] += v.vz * dt;
      v.vy -= 13.5 * dt;
      if (wsArr[i * 3 + 1] < -0.4) { v.vy = -99; wsArr[i * 3 + 1] = -20; }
    }
  }
  if (anyAlive) wsGeo.attributes.position.needsUpdate = true;

  sunLight.target.position.set(p.x, p.y, p.z);
  sunLight.position.copy(sunLight.target.position).addScaledVector(currentSunDir, 85);
  sunLight.target.updateMatrixWorld();
  skyDome.position.set(p.x, 0, p.z);

  player.update(dt, { isMoving, isSprinting, onGround, isResting });
  wildlife.updateWildlife(dt, time, p, {
    isMoving, isSprinting, isResting, timeIdx, isRaining: wName === '雨',
  });

  // 金幣與飽足度
  goldTick += dt;
  if (goldTick >= 1.0 && !isSleeping) {
    goldTick -= 1.0;
    const rate = isResting ? 3 : 1;
    gold += rate;
    goldVal.textContent = `${gold} G (+${rate}/s)`;
  }
  const hungerDrain = isMoving ? (isSprinting ? 0.9 : 0.42) : 0.14;
  hunger = Math.max(5, hunger - hungerDrain * dt);
  hungerLabel.textContent = `飽足度 ${Math.round(hunger)}%`;
  hungerFill.style.width = `${hunger}%`;
  hungerFill.style.background = hunger < 25 ? '#d96b43' : 'linear-gradient(90deg, #e09a3f, #8ed966)';
  restLabel.textContent = isResting ? '休息中 · 金幣加速' : (hunger < 25 ? '有點餓了' : '旅途中');

  // 互動偵測
  let best = null, bestD = Infinity;
  for (const it of interactables) {
    const limit = it.maxDist ?? 3.8;
    const d = Math.hypot(p.x - it.pos.x, p.z - it.pos.z);
    if (d < limit && d < bestD) { bestD = d; best = it; }
  }
  nearbyInteract = best;
  if (best && !shopModal.classList.contains('open') && !isSleeping) {
    promptEl.textContent = best.prompt;
    promptEl.classList.add('show');
  } else {
    promptEl.classList.remove('show');
  }

  audio.update(dt, {
    distToStream: Math.abs(p.x - streamCenterX(p.z)),
    isMoving, isSprinting, onGround,
    isRaining: wName === '雨',
  });

  if (firstPerson) {
    camera.position.set(p.x, p.y + 1.62, p.z);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
  } else {
    const cx = p.x + Math.sin(yaw) * Math.cos(pitch) * camDist;
    const cz = p.z + Math.cos(yaw) * Math.cos(pitch) * camDist;
    const cy = Math.max(getWalkHeight(cx, cz) + 0.6, p.y + 2.1 - Math.sin(pitch) * camDist);
    camera.up.set(0, 1, 0);
    camera.position.set(cx, cy, cz);
    camera.lookAt(p.x, p.y + 1.35, p.z);
  }

  composer.render();
}

refreshEnvLabels();
animate();
