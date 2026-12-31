import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export const zeldaUniforms = {
  uZeldaSunDir: { value: new THREE.Vector3(-0.42, 0.62, -0.66).normalize() },
  uZeldaSunColor: { value: new THREE.Color(0xfff4d4) },
  uZeldaShadowColor: { value: new THREE.Color(0x4a89c7) },
  uZeldaRimStrength: { value: 0.56 },
};

// 將場景與外部 .glb 統一轉為薩爾達風格化光影（含植物葉片逆光透光）
export function stylizeObjectToZelda(root) {
  if (!root) return;
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];

    mats.forEach((mat) => {
      if (!mat.isMeshStandardMaterial) return;
      if (mat.userData._zeldaStylized) return;
      if (mat.emissiveIntensity && mat.emissiveIntensity > 1.0) return;

      mat.userData._zeldaStylized = true;
      const isFoliage = Boolean(mat.userData.isFoliage || (mat.alphaTest && mat.alphaTest > 0.1));

      if (!isFoliage) {
        if (mat.roughness !== undefined && mat.roughness < 0.55) mat.roughness = 0.78;
        if (mat.metalness !== undefined && mat.metalness > 0.25) mat.metalness *= 0.35;
      }

      const prevCompile = mat.onBeforeCompile;
      const prevKey = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
      mat.customProgramCacheKey = () => `${prevKey()}_zelda_v2_${isFoliage ? 'fol' : 'std'}`;

      mat.onBeforeCompile = (shader, renderer) => {
        if (prevCompile) prevCompile.call(mat, shader, renderer);

        shader.uniforms.uZeldaSunDir = zeldaUniforms.uZeldaSunDir;
        shader.uniforms.uZeldaSunColor = zeldaUniforms.uZeldaSunColor;
        shader.uniforms.uZeldaShadowColor = zeldaUniforms.uZeldaShadowColor;
        shader.uniforms.uZeldaRimStrength = zeldaUniforms.uZeldaRimStrength;
        shader.uniforms.uZeldaBacklit = { value: isFoliage ? 0.52 : 0.0 };

        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
             uniform vec3 uZeldaSunDir;
             uniform vec3 uZeldaSunColor;
             uniform vec3 uZeldaShadowColor;
             uniform float uZeldaRimStrength;
             uniform float uZeldaBacklit;`
          )
          .replace(
            '#include <opaque_fragment>',
            `vec3 zSunView = normalize((viewMatrix * vec4(uZeldaSunDir, 0.0)).xyz);
             vec3 zViewDir = normalize(vViewPosition);
             float zNdotL = dot(normal, zSunView);
             float zNdotV = clamp(dot(normal, zViewDir), 0.0, 1.0);

             // 柔和二階卡通明暗：受光面更清透、背光面染上天空青藍而不發髒
             float zLit = smoothstep(-0.18, 0.22, zNdotL);
             float zShadow = 1.0 - zLit;
             outgoingLight *= mix(0.92, 1.10, zLit);
             outgoingLight += diffuseColor.rgb * uZeldaShadowColor * zShadow * (uZeldaBacklit > 0.1 ? 0.18 : 0.26);

             // 逆光輪廓光（Rim Light）
             float zRim = pow(1.0 - zNdotV, 2.8) * smoothstep(-0.2, 0.65, zNdotL);
             outgoingLight += uZeldaSunColor * zRim * uZeldaRimStrength * 0.4;

             // 樹葉與竹葉專屬：次表面逆光透光（迎著太陽看葉片會透出溫暖翡翠光）
             if (uZeldaBacklit > 0.01) {
               float zTrans = pow(clamp(dot(-zSunView, zViewDir), 0.0, 1.0), 2.5);
               float zWrap = clamp(zNdotL * 0.5 + 0.5, 0.0, 1.0);
               outgoingLight += diffuseColor.rgb * uZeldaSunColor * (zTrans * 0.65 + zWrap * 0.18) * uZeldaBacklit;
             }

             #include <opaque_fragment>`
          );
      };

      mat.needsUpdate = true;
    });
  });
}

// 薩爾達／吉卜力清透電影調色濾鏡
export function createZeldaColorPass() {
  return new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      uVibrance: { value: 0.24 },
      uWarmth: { value: 0.04 },
      uShadowLift: { value: new THREE.Color(0.014, 0.028, 0.052) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform float uVibrance;
      uniform float uWarmth;
      uniform vec3 uShadowLift;
      varying vec2 vUv;

      void main() {
        vec4 tex = texture2D(tDiffuse, vUv);
        vec3 col = tex.rgb;

        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        float maxC = max(col.r, max(col.g, col.b));
        float minC = min(col.r, min(col.g, col.b));
        float sat = maxC - minC;
        col = mix(vec3(luma), col, 1.0 + uVibrance * (1.0 - sat));

        float shadowW = pow(1.0 - clamp(luma, 0.0, 1.0), 2.0);
        float hiW = smoothstep(0.48, 0.96, luma);
        col += uShadowLift * shadowW;
        col += vec3(uWarmth, uWarmth * 0.55, -uWarmth * 0.3) * hiW;

        float dist = distance(vUv, vec2(0.5));
        col *= 1.0 - smoothstep(0.56, 1.0, dist) * 0.12;

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), tex.a);
      }
    `,
  });
}

// 吉卜力／薩爾達層次積雲（圓潤蓬鬆、頂暖底藍）
export function createPaintedClouds(scene) {
  const uniforms = {
    uTopColor: { value: new THREE.Color(0xfffef8) },
    uBottomColor: { value: new THREE.Color(0x9bc7eb) },
    uSunDir: { value: zeldaUniforms.uZeldaSunDir.value.clone() },
    uSunColor: { value: new THREE.Color(0xfff4d4) },
    uOpacity: { value: 0.92 },
  };

  const cloudMat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorldNormal;
      varying float vLocalY;
      void main() {
        vLocalY = normal.y;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uBottomColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uOpacity;
      varying vec3 vWorldNormal;
      varying float vLocalY;

      void main() {
        float up = smoothstep(-0.35, 0.62, vLocalY);
        float sunLit = smoothstep(-0.15, 0.8, dot(normalize(vWorldNormal), normalize(uSunDir)));
        vec3 col = mix(uBottomColor, uTopColor, up);
        col += uSunColor * sunLit * 0.18;
        gl_FragColor = vec4(col, uOpacity);
      }
    `,
  });

  const clouds = [];
  const sphereGeo = new THREE.SphereGeometry(1, 16, 12);

  for (let i = 0; i < 18; i++) {
    const cg = new THREE.Group();
    const puffs = 5 + (i % 3);
    for (let j = 0; j < puffs; j++) {
      const centerFactor = 1 - Math.abs(j - (puffs - 1) / 2) / (puffs * 0.6);
      const r = (5.0 + Math.random() * 4.5) * (0.65 + centerFactor * 0.55);
      const puff = new THREE.Mesh(sphereGeo, cloudMat);
      puff.scale.set(r * 1.65, r * (0.55 + centerFactor * 0.35), r * 1.15);
      puff.position.set(
        (j - (puffs - 1) / 2) * 7.2,
        centerFactor * 2.8 + (Math.random() - 0.5) * 1.2,
        (Math.random() - 0.5) * 5.0
      );
      cg.add(puff);
    }
    const angle = (i / 18) * Math.PI * 2 + Math.random() * 0.3;
    const dist = 60 + Math.random() * 190;
    cg.position.set(Math.cos(angle) * dist, 64 + Math.random() * 26, Math.sin(angle) * dist);
    scene.add(cg);
    clouds.push({ group: cg, speed: 0.7 + Math.random() * 0.8 });
  }

  return { clouds, uniforms };
}

// 自然微風飄落竹葉（取代原本礙眼的空氣白線）
export function createDriftingLeaves(scene, getWalkHeight) {
  const leafCount = 90;
  const leafGeo = new THREE.PlaneGeometry(0.18, 0.055);
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x8ad158,
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  leafMat.userData.isFoliage = true;

  const mesh = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
  mesh.frustumCulled = false;
  scene.add(mesh);

  const items = [];
  for (let i = 0; i < leafCount; i++) {
    items.push({
      x: (Math.random() - 0.5) * 90 + 18,
      y: 2 + Math.random() * 14,
      z: (Math.random() - 0.5) * 90,
      vx: -0.7 - Math.random() * 0.9,
      vy: -0.35 - Math.random() * 0.45,
      vz: (Math.random() - 0.5) * 0.5,
      phase: Math.random() * Math.PI * 2,
      spin: 1.5 + Math.random() * 2.5,
    });
  }

  const dummy = new THREE.Object3D();

  function updateDriftingLeaves(dt, time, playerPos, foliageColorHex) {
    if (foliageColorHex) {
      leafMat.color.lerp(new THREE.Color(foliageColorHex).multiplyScalar(1.15), Math.min(1, dt * 1.5));
    }
    for (let i = 0; i < leafCount; i++) {
      const it = items[i];
      it.x += (it.vx + Math.sin(time * 1.1 + it.phase) * 0.45) * dt;
      it.y += it.vy * dt;
      it.z += (it.vz + Math.cos(time * 0.9 + it.phase) * 0.35) * dt;

      const ground = getWalkHeight(it.x, it.z);
      const tooFar = Math.hypot(it.x - playerPos.x, it.z - playerPos.z) > 65;
      if (it.y < ground + 0.1 || tooFar) {
        it.x = playerPos.x + (Math.random() - 0.35) * 58;
        it.z = playerPos.z + (Math.random() - 0.5) * 58;
        it.y = getWalkHeight(it.x, it.z) + 7 + Math.random() * 11;
      }

      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(
        Math.sin(time * it.spin + it.phase) * 1.2,
        time * it.spin * 0.7 + it.phase,
        Math.cos(time * it.spin * 0.8 + it.phase) * 0.9
      );
      dummy.scale.setScalar(0.8 + (i % 4) * 0.18);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  return { updateDriftingLeaves };
}

export function updateZeldaStyle(dt, time, env, cloudPack) {
  const blend = Math.min(1, dt * 1.8);
  zeldaUniforms.uZeldaSunDir.value.copy(env.sunDir);
  zeldaUniforms.uZeldaSunColor.value.lerp(env.sunColor, blend);
  zeldaUniforms.uZeldaShadowColor.value.lerp(env.shadowTint, blend);
  zeldaUniforms.uZeldaRimStrength.value += (env.rimStrength - zeldaUniforms.uZeldaRimStrength.value) * blend;

  if (cloudPack) {
    cloudPack.uniforms.uTopColor.value.lerp(env.cloudTop, blend);
    cloudPack.uniforms.uBottomColor.value.lerp(env.cloudBottom, blend);
    cloudPack.uniforms.uSunDir.value.copy(env.sunDir);
    cloudPack.uniforms.uSunColor.value.lerp(env.sunColor, blend);
    for (let i = 0; i < cloudPack.clouds.length; i++) {
      const c = cloudPack.clouds[i];
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > 220) c.group.position.x = -220;
    }
  }
}
