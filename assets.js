import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { stylizeObjectToZelda } from './zeldaStyle.js';

// 在遊戲裡按 [ / ] / \ 轉正後，把畫面提示的數值填回這裡的 rotY 即可永久生效：
// 0 | Math.PI / 2 | Math.PI | -Math.PI / 2
export const MODEL_CONFIG = {
  house:    { url: './models/house.glb',    targetHeight: 6.8,  maxWidth: 8.2, rotY: 0 },
  house2:   { url: './models/house2.glb',   targetHeight: 6.8,  maxWidth: 8.2, rotY: 0 },
  tree:     { url: './models/tree.glb',     targetHeight: 8.0,  maxWidth: 7.5, rotY: 0 },
  tree2:    { url: './models/tree2.glb',    targetHeight: 8.5,  maxWidth: 7.5, rotY: 0 },
  fountain: { url: './models/fountain.glb', targetHeight: 3.2,  maxWidth: 6.2, rotY: 0 },
  bench:    { url: './models/bench.glb',    targetHeight: 1.05, maxWidth: 2.4, rotY: 0 },
  stall:    { url: './models/stall.glb',    targetHeight: 3.1,  maxWidth: 4.0, rotY: 0 },
  stall2:   { url: './models/stall2.glb',   targetHeight: 3.1,  maxWidth: 4.0, rotY: 0 },
};

const loader = new GLTFLoader();
const draco = new DRACOLoader();
draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
loader.setDRACOLoader(draco);

async function loadOptionalGLB({ url, targetHeight = 5, maxWidth = 10, rotY = 0 }) {
  try {
    const head = await fetch(url, { method: 'HEAD' });
    if (!head.ok) return null;

    const gltf = await loader.loadAsync(url);
    const raw = gltf.scene;

    raw.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
          });
        }
      }
    });

    const offsetGroup = new THREE.Group();
    offsetGroup.add(raw);
    offsetGroup.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(offsetGroup);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    offsetGroup.position.set(-center.x, -box.min.y, -center.z);

    const scaleH = targetHeight / (size.y || 1);
    const maxHoriz = Math.max(size.x, size.z) || 1;
    const scaleW = maxWidth / maxHoriz;
    const finalScale = Math.min(scaleH, scaleW);

    const pivot = new THREE.Group();
    pivot.add(offsetGroup);
    pivot.scale.setScalar(finalScale);
    pivot.rotation.y = rotY;

    const wrapper = new THREE.Group();
    wrapper.add(pivot);

    // 強制套用薩爾達輪廓光＋冷藍陰影，跟地形草地無縫融合
    stylizeObjectToZelda(wrapper);

    console.log(`[外部模型] 已載入並風格化：${url}`);
    return wrapper;
  } catch (err) {
    console.warn(`[外部模型] 載入失敗 (${url})，已自動改用內建模型：`, err);
    return null;
  }
}

export async function loadExternalPack() {
  const entries = await Promise.all(
    Object.entries(MODEL_CONFIG).map(async ([key, cfg]) => [key, await loadOptionalGLB(cfg)])
  );
  return Object.fromEntries(entries);
}
