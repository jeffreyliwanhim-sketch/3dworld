import * as THREE from 'three';

export function makeCanvasTex(size, drawFn, rx = 1, ry = 1, isColor = true) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  drawFn(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function hash2(ix, iz) {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise2D(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm2D(x, z, octaves = 4) {
  let val = 0, amp = 0.5, freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * noise2D(x * freq, z * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return val;
}

function ridged2D(x, z, octaves = 4) {
  let val = 0, amp = 0.55, freq = 1, weight = 1;
  for (let i = 0; i < octaves; i++) {
    let n = 1.0 - Math.abs(noise2D(x * freq, z * freq) * 2.0 - 1.0);
    n = n * n * weight;
    weight = Math.min(1, Math.max(0.15, n * 1.6));
    val += n * amp;
    freq *= 2.1;
    amp *= 0.48;
  }
  return val;
}

export function streamCenterX(z) {
  return 26 + Math.sin(z * 0.055) * 5.2;
}

// 完全保留你現在最喜歡的地形山谷、溪流與瀑布形狀
export function getHeight(x, z) {
  const r = Math.hypot(x, z);
  const plazaFlat = THREE.MathUtils.smoothstep(r, 15.8, 23.0);
  const outerFactor = THREE.MathUtils.smoothstep(r, 30.0, 56.0);

  let h = (fbm2D(x * 0.028 + 11.3, z * 0.028 + 4.7, 3) - 0.46) * 4.4 * plazaFlat;

  const emMask = THREE.MathUtils.smoothstep(x, 34, 62) * (1 - THREE.MathUtils.smoothstep(Math.abs(z + 4), 48, 86));
  if (emMask > 0.001) {
    const ridge = ridged2D(x * 0.022 + 3.1, z * 0.022 - 1.7, 4);
    const broad = fbm2D(x * 0.014, z * 0.014, 3);
    h += emMask * (12.0 + ridge * 24.0 + broad * 11.0);
  }

  const wfX = streamCenterX(-34);
  const wfCliff = THREE.MathUtils.smoothstep(-z, 32, 42) * Math.exp(-Math.pow((x - wfX) / 26, 2));
  if (wfCliff > 0.001) {
    const crag = ridged2D(x * 0.05, z * 0.05, 3);
    h += wfCliff * (13.5 + crag * 9.5);
  }

  if (r > 54) {
    const rimT = THREE.MathUtils.smoothstep(r, 54, 155);
    const ang = Math.atan2(z, x);
    const valleyOpen = 0.58 + 0.42 * Math.sin(ang * 2.0 + 0.9);
    const mRidge = ridged2D(x * 0.0145 + 7.4, z * 0.0145 + 2.2, 4);
    const mDetail = fbm2D(x * 0.036, z * 0.036, 3);
    h += Math.pow(rimT, 1.35) * (24.0 + mRidge * 44.0 + mDetail * 12.0) * valleyOpen;
  }

  h += (ridged2D(x * 0.06, z * 0.06, 2) - 0.35) * 2.4 * outerFactor;

  if (z > -36) {
    const sx = streamCenterX(z);
    const dx = Math.abs(x - sx);
    if (dx < 5.6 && plazaFlat > 0.05) {
      const streamFade = THREE.MathUtils.smoothstep(z, -36, -32);
      const carve = Math.pow(1 - dx / 5.6, 1.75) * 2.2 * plazaFlat * streamFade;
      h -= carve;
    }
  }

  return h * plazaFlat;
}

function distToSegment(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az;
  const wx = px - ax, wz = pz - az;
  const lenSq = vx * vx + vz * vz || 1;
  const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq));
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}

export function buildTerrain(scene) {
  const bridgeZs = [-8, 10, 32, 56, 74];

  // 全山谷主幹道＋支線（串聯五大分區與五座跨溪拱橋）
  const pathSegments = [
    // 中央廣場往東西南北放射
    [14, 6, streamCenterX(10) - 3.5, 10],
    [14, -5, streamCenterX(-8) - 3.5, -8],
    [-13, -8, -24, -14],
    [-13, 9, -22, 16],
    [4, 15, 8, 25],
    [-1, -15, -2, -28],
    [-15, 0, -31, 1],
    [8, -14, 12, -24],

    // 西境主幹道 → 次廣場 → 牧場與風車
    [-31, 1, -58, 0],
    [-58, 0, -96, 14],
    [-58, 0, -94, -8],
    [-58, 0, -62, -20],
    [-58, 0, -56, -32],
    [-56, -32, -80, -28],
    [-58, 0, -56, 30],
    [-56, 30, -82, 26],
    [-46, -14, -42, -46],
    [-48, 16, -42, 34],

    // 南境迎賓大道 → 石拱大門 → 南境聚落
    [8, 25, 2, 42],
    [2, 42, -2, 62],
    [-2, 62, -16, 80],
    [-2, 62, 8, 94],
    [-42, 34, -38, 52],
    [-38, 52, -16, 58],
    [-16, 58, -2, 62],
    [-2, 62, 14, 58],
    [-38, 52, -52, 68],
    [-52, 68, -36, 76],
    [-36, 76, -16, 80],
    [-22, 16, -20, 40],
    [-20, 40, -16, 58],
    [8, 25, 18, 38],
    [18, 38, 14, 58],

    // 北境高地大道 → 觀星亭 → 星光聚落
    [-2, -28, -14, -52],
    [-14, -52, -24, -42],
    [-24, -42, -42, -46],
    [-42, -46, -64, -48],
    [-64, -48, -78, -56],
    [-14, -52, -22, -66],
    [-22, -66, -44, -66],
    [-44, -66, -58, -76],
    [-22, -66, -32, -88],
    [-32, -88, -8, -86],
    [-14, -52, -2, -62],
    [-2, -62, -8, -86],

    // 五座跨溪拱橋銜接道路＋東岸南北大道
    [streamCenterX(-8) + 3.5, -8, 40, 4],
    [streamCenterX(10) + 3.5, 10, 38, 22],
    [18, 38, streamCenterX(32) - 3.5, 32],
    [streamCenterX(32) + 3.5, 32, 40, 38],
    [14, 58, streamCenterX(56) - 3.5, 56],
    [streamCenterX(56) + 3.5, 56, 36, 56],
    [36, 56, 54, 52],
    [54, 52, 68, 66],
    [-2, 62, 10, 74],
    [10, 74, streamCenterX(74) - 3.5, 74],
    [streamCenterX(74) + 3.5, 74, 34, 74],
    [34, 74, 52, 74],
    [52, 74, 68, 66],
    [40, 4, 38, 22],
    [38, 22, 40, 38],
    [40, 38, 36, 56],
    [36, 56, 34, 74],
  ];

  const terrainGeo = new THREE.PlaneGeometry(360, 360, 220, 220);
  terrainGeo.rotateX(-Math.PI / 2);

  const pos = terrainGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, getHeight(pos.getX(i), pos.getZ(i)));
  }
  terrainGeo.computeVertexNormals();

  const norm = terrainGeo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const grassMask = new Float32Array(pos.count);

  const cBase = new THREE.Color(0xf6faef);
  const cDirt = new THREE.Color(0xd2b483);
  const cSand = new THREE.Color(0xb8ad92);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const ny = norm.getY(i);

    tmpCol.copy(cBase);
    let gMask = 1.0;

    let minPath = 99;
    for (const seg of pathSegments) {
      const d = distToSegment(x, z, seg[0], seg[1], seg[2], seg[3]);
      if (d < minPath) minPath = d;
    }
    if (minPath < 2.6) {
      const w = 1 - THREE.MathUtils.smoothstep(minPath, 1.15, 2.6);
      tmpCol.lerp(cDirt, w * 0.94);
      gMask *= (1 - w * 0.94);
    }

    const dStream = Math.abs(x - streamCenterX(z));
    if (dStream < 5.0 && z > -38 && z < 85) {
      const w = 1 - THREE.MathUtils.smoothstep(dStream, 2.5, 5.0);
      tmpCol.lerp(cSand, w * 0.92);
      gMask *= (1 - w * 0.92);
    }

    if (ny < 0.85) {
      const rockW = THREE.MathUtils.smoothstep(0.85 - ny, 0.0, 0.14);
      gMask *= (1 - rockW);
    }

    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
    grassMask[i] = gMask;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.setAttribute('aGrassMask', new THREE.BufferAttribute(grassMask, 1));

  const seasonUniform = { value: new THREE.Color(0x82c752) };
  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.0,
  });

  terrainMat.onBeforeCompile = (shader) => {
    shader.uniforms.uSeasonColor = seasonUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         attribute float aGrassMask;
         varying float vGrassMask;
         varying vec3 vTWorldPos;
         varying vec3 vTWorldNormal;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vGrassMask = aGrassMask;
         vTWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vTWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform vec3 uSeasonColor;
         varying float vGrassMask;
         varying vec3 vTWorldPos;
         varying vec3 vTWorldNormal;

         float tHash(vec2 p) {
           return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
         }
         float tNoise(vec2 p) {
           vec2 i = floor(p);
           vec2 f = fract(p);
           f = f * f * (3.0 - 2.0 * f);
           return mix(
             mix(tHash(i), tHash(i + vec2(1.0, 0.0)), f.x),
             mix(tHash(i + vec2(0.0, 1.0)), tHash(i + vec2(1.0, 1.0)), f.x),
             f.y
           );
         }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float macro = tNoise(vTWorldPos.xz * 0.045);
         float detail = tNoise(vTWorldPos.xz * 0.28);
         vec3 lushGrass = uSeasonColor * mix(vec3(0.76, 0.90, 0.72), vec3(1.16, 1.12, 0.86), smoothstep(0.25, 0.78, macro));
         lushGrass *= (0.94 + detail * 0.12);

         float slope = 1.0 - clamp(vTWorldNormal.y, 0.0, 1.0);
         float rockMask = smoothstep(0.14, 0.30, slope);
         float strataCoord = vTWorldPos.y * 0.75 + tNoise(vTWorldPos.xz * 0.14) * 2.2;
         float strata = sin(strataCoord * 3.14159) * 0.5 + 0.5;
         float rockGrain = tNoise(vTWorldPos.xz * 0.35 + vec2(0.0, vTWorldPos.y * 0.6));
         vec3 rockLight = vec3(0.56, 0.55, 0.52);
         vec3 rockDark  = vec3(0.35, 0.37, 0.40);
         vec3 cliffCol = mix(rockDark, rockLight, smoothstep(0.2, 0.8, strata * 0.65 + rockGrain * 0.35));
         float mossBand = smoothstep(0.70, 0.86, vTWorldNormal.y) * smoothstep(0.35, 0.75, macro);
         cliffCol = mix(cliffCol, lushGrass * 0.85, mossBand * 0.55);

         vec3 baseGround = mix(diffuseColor.rgb * (0.93 + detail * 0.14), lushGrass, vGrassMask);
         float peakRock = smoothstep(26.0, 44.0, vTWorldPos.y) * 0.55;
         diffuseColor.rgb = mix(baseGround, cliffCol, clamp(max(rockMask, peakRock), 0.0, 1.0));`
      );
  };

  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  scene.add(terrain);

  const farRingGeo = new THREE.CylinderGeometry(240, 275, 115, 96, 6, true);
  const fPos = farRingGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const x = fPos.getX(i), y = fPos.getY(i), z = fPos.getZ(i);
    const t = (y + 57.5) / 115;
    const ang = Math.atan2(z, x);
    if (t > 0.05) {
      const peak =
        Math.pow(Math.sin(ang * 5.0 + 0.6) * 0.5 + 0.5, 1.4) * 48 +
        Math.pow(Math.cos(ang * 11.0 - 1.2) * 0.5 + 0.5, 1.8) * 34 +
        Math.sin(ang * 21.0) * 10;
      fPos.setY(i, -12 + t * (36 + peak));
    } else {
      fPos.setY(i, -18);
    }
  }
  farRingGeo.computeVertexNormals();
  const farMountainMat = new THREE.MeshStandardMaterial({
    color: 0x5c7c99,
    roughness: 1.0,
    metalness: 0.0,
    side: THREE.BackSide,
  });
  scene.add(new THREE.Mesh(farRingGeo, farMountainMat));

  // 中央圓形放射狀磚石廣場
  const brickTex = makeCanvasTex(512, (ctx, s) => {
    const cx = s / 2, cy = s / 2;
    ctx.fillStyle = '#9e927f';
    ctx.fillRect(0, 0, s, s);
    for (let r = 24; r < s * 0.5; r += 26) {
      const count = Math.floor((2 * Math.PI * r) / 28);
      for (let i = 0; i < count; i++) {
        const a0 = (i / count) * Math.PI * 2;
        const a1 = ((i + 0.9) / count) * Math.PI * 2;
        const shade = 186 + Math.floor((Math.random() - 0.5) * 24);
        const warm = 14 + Math.floor(Math.random() * 12);
        ctx.fillStyle = `rgb(${shade + warm},${shade + 4},${shade - 12})`;
        ctx.beginPath();
        ctx.arc(cx, cy, r + 22, a0, a1);
        ctx.arc(cx, cy, r, a1, a0, true);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.strokeStyle = '#7f7465';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.49, 0, Math.PI * 2);
    ctx.stroke();
  }, 1, 1, true);

  const brickBump = makeCanvasTex(512, (ctx, s) => {
    const cx = s / 2, cy = s / 2;
    ctx.fillStyle = '#383838';
    ctx.fillRect(0, 0, s, s);
    for (let r = 24; r < s * 0.5; r += 26) {
      const count = Math.floor((2 * Math.PI * r) / 28);
      for (let i = 0; i < count; i++) {
        const a0 = (i / count) * Math.PI * 2;
        const a1 = ((i + 0.88) / count) * Math.PI * 2;
        ctx.fillStyle = '#e0e0e0';
        ctx.beginPath();
        ctx.arc(cx, cy, r + 21, a0, a1);
        ctx.arc(cx, cy, r + 1, a1, a0, true);
        ctx.closePath();
        ctx.fill();
      }
    }
  }, 1, 1, false);

  const plaza = new THREE.Mesh(
    new THREE.CircleGeometry(16.2, 64),
    new THREE.MeshStandardMaterial({ map: brickTex, bumpMap: brickBump, bumpScale: 0.07, roughness: 0.86 })
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.05;
  plaza.receiveShadow = true;
  scene.add(plaza);

  const rim = new THREE.Mesh(
    new THREE.RingGeometry(15.7, 16.5, 64),
    new THREE.MeshStandardMaterial({ color: 0xa69c8c, roughness: 0.9 })
  );
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.065;
  rim.receiveShadow = true;
  scene.add(rim);

  const stepStoneMat = new THREE.MeshStandardMaterial({ color: 0xa39b8d, roughness: 0.88 });
  [
    [16.8, 7.2], [18.5, 8.0], [20.2, 8.8], [22.0, 9.5],
    [16.8, -5.6], [18.6, -6.4], [20.4, -7.2], [22.2, -7.8],
  ].forEach(([sx, sz]) => {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.72, 0.14, 7), stepStoneMat);
    st.position.set(sx, getHeight(sx, sz) + 0.03, sz);
    st.rotation.y = Math.random() * Math.PI;
    st.receiveShadow = true;
    scene.add(st);
  });

  // 動態清澈溪流
  const streamGeo = new THREE.PlaneGeometry(7.6, 120, 18, 120);
  streamGeo.rotateX(-Math.PI / 2);
  const sPos = streamGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const lx = sPos.getX(i);
    const lz = sPos.getZ(i) + 25;
    sPos.setXYZ(i, streamCenterX(lz) + lx, -0.32, lz);
  }
  streamGeo.computeVertexNormals();

  const waterUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(-0.42, 0.62, -0.66).normalize() },
    uSunColor: { value: new THREE.Color(0xfff6e3) },
    uSkyColor: { value: new THREE.Color(0x74cbf2) },
    uFogColor: { value: new THREE.Color(0xcdebf2) },
    uFogDensity: { value: 0.0022 },
    uDeepColor: { value: new THREE.Color(0x136e8a) },
    uShallowColor: { value: new THREE.Color(0x42c2d4) },
  };

  const streamMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vFogDepth;
      void main() {
        vUv = uv;
        vec3 p = position;
        float w1 = sin(p.z * 0.65 - uTime * 2.6 + p.x * 0.4) * 0.032;
        float w2 = cos(p.x * 1.5 + p.z * 0.35 - uTime * 1.9) * 0.018;
        p.y += w1 + w2;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vFogDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vFogDepth;

      void main() {
        float f1 = sin(vWorldPos.z * 1.9 - uTime * 3.4 + sin(vWorldPos.x * 1.4));
        float f2 = cos(vWorldPos.x * 2.6 - vWorldPos.z * 1.3 + uTime * 2.5);
        float f3 = sin((vWorldPos.x + vWorldPos.z) * 3.1 - uTime * 4.1);
        vec3 N = normalize(vec3((f1 + f3) * 0.14, 1.0, (f2 - f3) * 0.14));

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);

        float edgeDist = min(vUv.x, 1.0 - vUv.x);
        float centerFactor = smoothstep(0.0, 0.34, edgeDist);
        vec3 baseCol = mix(uShallowColor, uDeepColor, centerFactor);

        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        vec3 col = mix(baseCol, uSkyColor * 0.9, fresnel * 0.62);

        float spec = pow(max(dot(N, H), 0.0), 76.0);
        float sparkle = pow(max(dot(N, H), 0.0), 18.0) * 0.18;
        col += uSunColor * (spec * 1.6 + sparkle);

        float edgeWave = sin(vWorldPos.z * 2.4 - uTime * 3.2) * 0.025 + cos(vWorldPos.z * 5.2 - uTime * 4.5) * 0.012;
        float shoreFoam = 1.0 - smoothstep(0.03, 0.15 + edgeWave, edgeDist);
        float rippleLines = smoothstep(0.76, 0.96, (f1 * f2) * 0.5 + 0.5) * 0.22;
        float wfFoam = (1.0 - smoothstep(0.0, 5.8, abs(vWorldPos.z + 34.0))) * (0.62 + 0.32 * sin(vWorldPos.x * 3.0 + uTime * 6.0));
        float foam = clamp(shoreFoam * 0.72 + rippleLines + wfFoam, 0.0, 1.0);
        col = mix(col, vec3(0.94, 0.98, 1.0) * (0.55 + 0.45 * max(uSunColor.r, 0.4)), foam);

        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        float alpha = clamp(0.78 + centerFactor * 0.1 + foam * 0.18 + spec * 0.2, 0.0, 0.96);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  scene.add(new THREE.Mesh(streamGeo, streamMat));

  // 飛流瀑布 + 溪畔巨石（自動避開所有 5 座拱橋）
  const wfZ = -34.2;
  const wfX = streamCenterX(wfZ);
  const fallH = 14.2;

  const rockMat = new THREE.MeshStandardMaterial({ color: 0x737670, roughness: 0.92 });
  const mossyRockMat = new THREE.MeshStandardMaterial({ color: 0x627a5b, roughness: 0.9 });

  for (let i = 0; i < 66; i++) {
    const rz = -31 + i * 1.7 + (Math.random() - 0.5) * 0.9;
    if (bridgeZs.some((bz) => Math.abs(rz - bz) < 4.2)) continue;
    const side = i % 2 === 0 ? -1 : 1;
    const rx = streamCenterX(rz) + side * (3.3 + Math.random() * 1.9);
    const ry = getHeight(rx, rz);
    const rSize = 0.45 + Math.random() * 0.95;
    const boulder = new THREE.Mesh(
      new THREE.DodecahedronGeometry(rSize, 1),
      Math.random() > 0.45 ? rockMat : mossyRockMat
    );
    boulder.scale.set(1.25, 0.65 + Math.random() * 0.35, 1.0);
    boulder.position.set(rx, ry + rSize * 0.22, rz);
    boulder.rotation.set(Math.random(), Math.random() * Math.PI, Math.random());
    boulder.castShadow = true;
    boulder.receiveShadow = true;
    scene.add(boulder);
  }

  const wfUniforms = { uTime: { value: 0 } };
  const waterfallGeo = new THREE.PlaneGeometry(5.8, fallH, 12, 24);
  const wfP = waterfallGeo.attributes.position;
  for (let i = 0; i < wfP.count; i++) {
    const y = wfP.getY(i);
    const t = (y + fallH / 2) / fallH;
    wfP.setZ(i, Math.sin(t * Math.PI * 0.85) * 1.15);
  }
  waterfallGeo.computeVertexNormals();

  const waterfallMat = new THREE.ShaderMaterial({
    uniforms: wfUniforms,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float s1 = sin(vUv.x * 26.0 + sin(vUv.y * 8.0 + uTime * 4.5)) * 0.5 + 0.5;
        float s2 = sin(vUv.x * 42.0 - uTime * 1.8 + vUv.y * 14.0 + uTime * 7.5) * 0.5 + 0.5;
        float foamStreak = smoothstep(0.58, 0.92, s1 * 0.55 + s2 * 0.45);
        float topEdge = smoothstep(0.75, 1.0, vUv.y);
        float botEdge = smoothstep(0.24, 0.0, vUv.y);
        float sideFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);

        vec3 waterCol = vec3(0.32, 0.78, 0.92);
        vec3 foamCol = vec3(0.95, 0.99, 1.0);
        float foam = clamp(foamStreak * 0.72 + topEdge * 0.65 + botEdge * 0.85, 0.0, 1.0);
        vec3 col = mix(waterCol, foamCol, foam);
        float alpha = sideFade * (0.76 + foam * 0.24);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const waterfall = new THREE.Mesh(waterfallGeo, waterfallMat);
  waterfall.position.set(wfX, fallH / 2 - 0.8, wfZ);
  scene.add(waterfall);

  const splashTex = makeCanvasTex(64, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    g.addColorStop(0.5, 'rgba(225, 248, 255, 0.55)');
    g.addColorStop(1, 'rgba(200, 235, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  }, 1, 1, true);

  const spCount = 150;
  const spGeo = new THREE.BufferGeometry();
  const spPos = new Float32Array(spCount * 3);
  const spVel = [];
  for (let i = 0; i < spCount; i++) {
    spPos[i * 3] = wfX + (Math.random() - 0.5) * 6.0;
    spPos[i * 3 + 1] = -0.1 + Math.random() * 2.5;
    spPos[i * 3 + 2] = wfZ + 0.8 + (Math.random() - 0.5) * 2.4;
    spVel.push({
      vx: (Math.random() - 0.5) * 1.4,
      vy: 1.8 + Math.random() * 2.4,
      vz: 0.9 + Math.random() * 2.2,
    });
  }
  spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  scene.add(new THREE.Points(
    spGeo,
    new THREE.PointsMaterial({ map: splashTex, size: 1.45, transparent: true, opacity: 0.85, depthWrite: false })
  ));

  // 5 座跨溪石基弧形原木拱橋（打通全溪流東西兩岸）
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7d5638, roughness: 0.85 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x4f3522, roughness: 0.9 });
  const abutMat = new THREE.MeshStandardMaterial({ color: 0x8a857b, roughness: 0.92 });
  const bridgeLanternMat = new THREE.MeshStandardMaterial({ color: 0xffe8a6, emissive: 0xffa638, emissiveIntensity: 1.5 });
  bridgeLanternMat.userData._zeldaStylized = true;
  const bridges = [];

  function buildBridge(bz) {
    const cx = streamCenterX(bz);
    const leftY = getHeight(cx - 4.8, bz);
    const rightY = getHeight(cx + 4.8, bz);
    const baseY = (leftY + rightY) * 0.5 + 0.08;
    const len = 9.6;
    const archH = 0.72;
    const g = new THREE.Group();

    for (const side of [-1, 1]) {
      const abut = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.2, 3.85), abutMat);
      abut.position.set(cx + side * (len / 2 - 0.3), baseY - 0.78, bz);
      abut.castShadow = true; abut.receiveShadow = true;
      g.add(abut);
    }

    const planks = 14;
    for (let i = 0; i < planks; i++) {
      const t = (i + 0.5) / planks;
      const px = cx - len / 2 + t * len;
      const py = baseY + 0.22 + Math.sin(t * Math.PI) * archH;
      const slope = Math.cos(t * Math.PI) * archH * Math.PI / len;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(len / planks - 0.04, 0.16, 3.5), woodMat);
      plank.position.set(px, py, bz);
      plank.rotation.z = Math.atan(slope);
      plank.castShadow = true; plank.receiveShadow = true;
      g.add(plank);
    }

    for (const sideZ of [-1.62, 1.62]) {
      const postPts = [];
      for (let i = 0; i <= 4; i++) {
        const t = i / 4;
        const px = cx - len / 2 + t * len;
        const py = baseY + 0.22 + Math.sin(t * Math.PI) * archH;
        const isEnd = i === 0 || i === 4;
        const postH = isEnd ? 1.55 : 1.05;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, postH, 0.2), darkWoodMat);
        post.position.set(px, py + postH * 0.5, bz + sideZ);
        post.castShadow = true;
        g.add(post);
        postPts.push(new THREE.Vector3(px, py + 0.96, bz + sideZ));

        if (isEnd) {
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), bridgeLanternMat);
          bulb.position.set(px, py + postH + 0.12, bz + sideZ);
          g.add(bulb);
        }
      }
      const railCurve = new THREE.CatmullRomCurve3(postPts);
      const rail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 16, 0.08, 6, false), woodMat);
      rail.castShadow = true;
      g.add(rail);
    }

    scene.add(g);
    bridges.push({ minX: cx - len / 2, maxX: cx + len / 2, minZ: bz - 1.75, maxZ: bz + 1.75, baseY: baseY + 0.3, archH, len });
  }

  bridgeZs.forEach((bz) => buildBridge(bz));

  function getWalkHeight(x, z) {
    let h = getHeight(x, z);
    for (const b of bridges) {
      if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
        const t = (x - b.minX) / b.len;
        const deckY = b.baseY + Math.sin(t * Math.PI) * b.archH;
        if (deckY > h) h = deckY;
      }
    }
    return h;
  }

  const deepDay = new THREE.Color(0x136e8a), shallowDay = new THREE.Color(0x42c2d4);
  const deepNight = new THREE.Color(0x091d30), shallowNight = new THREE.Color(0x153d54);
  const farDay = new THREE.Color(0x5c85a8), farSunset = new THREE.Color(0x8c6d8a), farNight = new THREE.Color(0x12223d);

  function updateTerrain(dt, grassColorHex, env) {
    if (env) {
      wfUniforms.uTime.value = env.time;
      waterUniforms.uTime.value = env.time;
      waterUniforms.uSunDir.value.copy(env.sunDir);
      waterUniforms.uSunColor.value.copy(env.sunColor);
      waterUniforms.uSkyColor.value.copy(env.skyColor);
      waterUniforms.uFogColor.value.copy(env.fogColor);
      waterUniforms.uFogDensity.value = env.fogDensity;

      const isNight = env.timeIdx === 2;
      waterUniforms.uDeepColor.value.lerp(isNight ? deepNight : deepDay, Math.min(1, dt * 2));
      waterUniforms.uShallowColor.value.lerp(isNight ? shallowNight : shallowDay, Math.min(1, dt * 2));

      const farTarget = env.timeIdx === 0 ? farDay : (env.timeIdx === 1 ? farSunset : farNight);
      farMountainMat.color.lerp(farTarget, Math.min(1, dt * 1.6));
    } else {
      wfUniforms.uTime.value += dt;
      waterUniforms.uTime.value += dt;
    }

    const arr = spGeo.attributes.position.array;
    for (let i = 0; i < spCount; i++) {
      const v = spVel[i];
      arr[i * 3] += v.vx * dt;
      arr[i * 3 + 1] += v.vy * dt;
      arr[i * 3 + 2] += v.vz * dt;
      v.vy -= 5.8 * dt;
      if (arr[i * 3 + 1] < -0.25) {
        arr[i * 3] = wfX + (Math.random() - 0.5) * 5.6;
        arr[i * 3 + 1] = -0.1;
        arr[i * 3 + 2] = wfZ + 0.8 + (Math.random() - 0.5) * 1.8;
        v.vy = 1.8 + Math.random() * 2.5;
      }
    }
    spGeo.attributes.position.needsUpdate = true;

    if (grassColorHex) {
      seasonUniform.value.lerp(new THREE.Color(grassColorHex), Math.min(1, dt * 1.5));
    }
  }

  return { terrainMat, getHeight, getWalkHeight, updateTerrain };
}
