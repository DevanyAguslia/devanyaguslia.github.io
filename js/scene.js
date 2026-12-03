/* ==========================================================================
   3D scene — a tidy desk with a laptop whose screen shows a fluid shader,
   a floating liquid "glass" blob (Lusion-style), and ambient particles.
   Scroll drives the camera into the laptop screen, then the page continues
   over an ambient particle + blob background.
   ========================================================================== */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';

const NOISE_GLSL = /* glsl */ `
vec3 mod289(vec3 x){return x - floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x - floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+10.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159 - 0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
          + i.y + vec4(0.0, i1.y, i2.y, 1.0))
          + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.5 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 105.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}
`;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => {
    const t = clamp01((v - a) / (b - a));
    return t * t * (3 - 2 * t);
};
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/* ---------- Screen "code" texture ---------- */
function makeCodeTexture() {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 624;
    const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);

    // solid editor panel so the text stays readable over the fluid
    g.fillStyle = 'rgba(9, 7, 18, 0.95)';
    roundRect(g, 34, 30, 956, 564, 26);
    g.fill();
    g.strokeStyle = 'rgba(196,181,253,0.35)';
    g.lineWidth = 3;
    g.stroke();

    // title bar
    ['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => {
        g.fillStyle = col;
        g.beginPath();
        g.arc(78 + i * 34, 74, 11, 0, Math.PI * 2);
        g.fill();
    });
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.font = '600 26px ui-monospace, Menlo, Consolas, monospace';
    g.fillText('portfolio.ts', 430, 83);
    g.fillStyle = 'rgba(255,255,255,0.08)';
    g.fillRect(36, 112, 952, 2);

    const C = {
        k: '#d8b4fe', // keyword
        v: '#ffffff', // variable
        p: 'rgba(255,255,255,0.7)', // punctuation
        s: '#fbcfe8', // string
        f: '#67e8f9', // function
        c: '#a5b4fc', // comment
    };
    const lines = [
        [['// Devany Aguslia — Portfolio', C.c]],
        [['const ', C.k], ['devany', C.v], [' = {', C.p]],
        [['  role', C.v], [': [', C.p], ['"AI Engineer"', C.s], [', ', C.p], ['"Project Manager"', C.s], ['],', C.p]],
        [['  skills', C.v], [': [', C.p], ['"Python"', C.s], [', ', C.p], ['"ML"', C.s], [', ', C.p], ['"NLP"', C.s], [', ', C.p], ['"Agile"', C.s], ['],', C.p]],
        [['  based', C.v], [': ', C.p], ['"Jakarta, ID"', C.s], [',', C.p]],
        [['};', C.p]],
        [],
        [['devany', C.v], ['.', C.p], ['build', C.f], ['(', C.p], ['"AI that matters"', C.s], [');', C.p]],
    ];
    g.font = '600 33px ui-monospace, Menlo, Consolas, monospace';
    lines.forEach((tokens, row) => {
        let x = 112;
        const y = 172 + row * 52;
        g.fillStyle = 'rgba(255,255,255,0.28)';
        g.fillText(String(row + 1), 62, y);
        tokens.forEach(([text, col]) => {
            g.fillStyle = col;
            g.fillText(text, x, y);
            x += g.measureText(text).width;
        });
    });
    // cursor block
    g.fillStyle = '#ec4899';
    g.fillRect(112, 172 + 8 * 52 - 28, 16, 36);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
}

function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
}

/* ---------- Main factory ---------- */
export function createScene(canvas, { isMobile = false, reducedMotion = false, lowGpu = false } = {}) {
    // Quality settings: start moderate, then lower automatically if the device struggles.
    // lowGpu = integrated laptop GPU (shares RAM, crashes easily under heavy fill-rate).
    const dpr = window.devicePixelRatio || 1;
    const lowEnd = lowGpu || isMobile || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
    let maxPixelRatio = Math.min(dpr, lowGpu ? 0.75 : lowEnd ? 1 : 1.25);
    const minFrameMs = lowGpu ? 1000 / 30 : 0; // integrated GPUs: 30 fps is plenty and halves the load
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: dpr < 1.25 && !lowEnd, powerPreference: 'default', failIfMajorPerformanceCaveat: false });
    renderer.setPixelRatio(maxPixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !lowEnd;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    const BG = new THREE.Color('#07060d');
    const scene = new THREE.Scene();
    scene.background = BG;
    scene.fog = new THREE.Fog(BG, 9, 24);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.05, 100);

    /* ---------- Lights ---------- */
    scene.add(new THREE.HemisphereLight(0xc4b5fd, 0x0b0814, 0.55));

    const rimViolet = new THREE.DirectionalLight(0x8b5cf6, 2.6);
    rimViolet.position.set(-4, 3, -3);
    scene.add(rimViolet);

    const rimPink = new THREE.DirectionalLight(0xec4899, 1.6);
    rimPink.position.set(4, 2, -2);
    scene.add(rimPink);

    const key = new THREE.DirectionalLight(0xffffff, 0.6);
    key.position.set(2, 5, 4);
    key.castShadow = !lowEnd;
    key.shadow.mapSize.set(512, 512);
    key.shadow.camera.left = -3;
    key.shadow.camera.right = 3;
    key.shadow.camera.top = 3;
    key.shadow.camera.bottom = -3;
    key.shadow.bias = -0.0005;
    key.shadow.radius = 6;
    scene.add(key);

    /* ---------- Desk group ---------- */
    const desk = new THREE.Group();
    scene.add(desk);

    const mat = (color, roughness = 0.5, metalness = 0.1, extra = {}) =>
        new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: 0.6, ...extra });

    const shadowed = (m) => {
        m.castShadow = !lowEnd;
        m.receiveShadow = !lowEnd;
        return m;
    };

    // tabletop + legs
    const top = shadowed(new THREE.Mesh(new RoundedBoxGeometry(3.8, 0.1, 1.9, 4, 0.04), mat(0x1c1829, 0.45, 0.15)));
    top.position.y = -0.05;
    desk.add(top);

    const legMat = mat(0x0f0d18, 0.3, 0.8);
    const legGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.5, 16);
    [[-1.75, -0.8], [1.75, -0.8], [-1.75, 0.8], [1.75, 0.8]].forEach(([x, z]) => {
        const leg = shadowed(new THREE.Mesh(legGeo, legMat));
        leg.position.set(x, -0.85, z);
        desk.add(leg);
    });

    // floor (only receives a soft shadow + subtle glow)
    const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 64), new THREE.ShadowMaterial({ opacity: 0.35 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.6;
    floor.receiveShadow = !lowEnd;
    desk.add(floor);

    const glowTex = (() => {
        const c = document.createElement('canvas');
        c.width = c.height = 256;
        const g = c.getContext('2d');
        const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
        grd.addColorStop(0, 'rgba(139,92,246,0.55)');
        grd.addColorStop(0.5, 'rgba(236,72,153,0.12)');
        grd.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grd;
        g.fillRect(0, 0, 256, 256);
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        return t;
    })();
    const floorGlow = new THREE.Mesh(
        new THREE.PlaneGeometry(9, 6),
        new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    floorGlow.rotation.x = -Math.PI / 2;
    floorGlow.position.y = -1.59;
    desk.add(floorGlow);

    /* ---------- Laptop ---------- */
    const laptop = new THREE.Group();
    laptop.position.set(0, 0, 0.05);
    desk.add(laptop);

    const alu = mat(0x2a2638, 0.28, 0.75);
    const base = shadowed(new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.045, 1.0, 3, 0.02), alu));
    base.position.y = 0.0225;
    laptop.add(base);

    const keys = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.004, 0.44), mat(0x0d0b14, 0.6, 0.2));
    keys.position.set(0, 0.046, -0.13);
    laptop.add(keys);

    // individual key caps (instanced) for a crisp look
    const keyGeo = new THREE.BoxGeometry(0.075, 0.006, 0.07);
    const keyMesh = new THREE.InstancedMesh(keyGeo, mat(0x1a1726, 0.5, 0.3), 14 * 5);
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let r = 0; r < 5; r++) {
        for (let k = 0; k < 14; k++) {
            dummy.position.set(-0.6 + k * 0.0925, 0.05, -0.32 + r * 0.088);
            dummy.updateMatrix();
            keyMesh.setMatrixAt(idx++, dummy.matrix);
        }
    }
    laptop.add(keyMesh);

    const pad = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.004, 0.28, 2, 0.01), mat(0x353046, 0.35, 0.6));
    pad.position.set(0, 0.046, 0.27);
    laptop.add(pad);

    // lid (pivot on the back edge)
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.045, -0.49);
    laptop.add(lidPivot);

    const lid = shadowed(new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.98, 0.035, 3, 0.017), alu));
    lid.position.set(0, 0.49, -0.0175);
    lidPivot.add(lid);

    const bezel = new THREE.Mesh(new THREE.PlaneGeometry(1.46, 0.94), mat(0x050409, 0.3, 0));
    bezel.position.set(0, 0.49, 0.0005);
    lidPivot.add(bezel);

    const codeTex = makeCodeTexture();
    const screenUniforms = {
        uTime: { value: 0 },
        uMouse: { value: new THREE.Vector2(0.5, 0.5) },
        uZoom: { value: 0 },
        uPower: { value: 0 },
        uCode: { value: codeTex },
    };
    const screenMat = new THREE.ShaderMaterial({
        uniforms: screenUniforms,
        defines: { FBM_OCTAVES: lowEnd ? 2 : 3 }, // fewer noise layers on weak GPUs
        vertexShader: /* glsl */ `
            varying vec2 vUv;
            void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: /* glsl */ `
            uniform float uTime; uniform float uZoom; uniform float uPower;
            uniform vec2 uMouse; uniform sampler2D uCode;
            varying vec2 vUv;
            ${NOISE_GLSL}
            float fbm(vec3 p){ float a = 0.5, s = 0.0; for(int i=0;i<FBM_OCTAVES;i++){ s += a*snoise(p); p *= 2.02; a *= 0.5; } return s; }
            void main(){
                vec2 uv = vUv;
                vec2 p = (uv - 0.5) * vec2(1.6, 1.0);
                float t = uTime * 0.12;
                vec2 m = (uMouse - 0.5) * vec2(1.6, 1.0);
                float md = length(p - m);
                vec2 dm = p - m; p += vec2(-dm.y, dm.x) * 0.9 * exp(-md * 3.0) + dm * 0.25 * exp(-md * 5.0);
                vec2 q = vec2(fbm(vec3(p * 1.4, t)), fbm(vec3(p * 1.4 + 4.3, t * 0.8)));
                float r = fbm(vec3(p * 1.2 + q * 1.6, t * 0.6));
                vec3 deep = vec3(0.05, 0.02, 0.13);
                vec3 violet = vec3(0.45, 0.25, 0.95);
                vec3 pink = vec3(0.93, 0.28, 0.6);
                vec3 cyan = vec3(0.2, 0.8, 0.95);
                vec3 col = mix(deep, violet, smoothstep(-0.35, 0.55, r));
                col = mix(col, pink, smoothstep(0.1, 0.7, q.x) * 0.75);
                col += cyan * pow(smoothstep(0.35, 0.8, r), 3.0) * 0.6;
                col += vec3(0.6, 0.4, 1.0) * exp(-md * 6.0) * 0.25;
                float idle = mix(0.45, 1.15, uZoom);
                col *= idle;
                vec4 code = texture2D(uCode, uv);
                col = mix(col, code.rgb * 1.15, code.a * (1.0 - smoothstep(0.15, 0.7, uZoom)));
                // power-on scanline reveal
                float edge = uPower * 1.1;
                float reveal = 1.0 - smoothstep(edge - 0.06, edge, abs(uv.y - 0.5) * 2.0);
                col *= reveal * min(1.0, uPower * 1.5);
                // vignette
                vec2 vv = uv - 0.5; col *= 1.0 - dot(vv, vv) * 0.6;
                gl_FragColor = vec4(col, 1.0);
                #include <colorspace_fragment>
            }
        `,
        toneMapped: false,
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 0.84), screenMat);
    screen.position.set(0, 0.5, 0.001);
    lidPivot.add(screen);

    const screenLight = new THREE.PointLight(0x9f7aea, 0, 3.2, 2);
    screenLight.position.set(0, 0.5, 0.4);
    lidPivot.add(screenLight);

    const OPEN_ANGLE = -0.27;
    lidPivot.rotation.x = reducedMotion ? OPEN_ANGLE : Math.PI / 2 - 0.02;

    /* ---------- Desk props ---------- */
    // Lamp (right back)
    const lamp = new THREE.Group();
    lamp.position.set(1.35, 0, -0.5);
    desk.add(lamp);
    const lampMat = mat(0xe9e4f5, 0.35, 0.3);
    const lampBase = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.04, 40), lampMat));
    lampBase.position.y = 0.02;
    lamp.add(lampBase);
    const arm1 = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.85, 12), lampMat));
    arm1.position.set(0.05, 0.43, 0);
    arm1.rotation.z = -0.12;
    lamp.add(arm1);
    const arm2 = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.6, 12), lampMat));
    arm2.position.set(-0.12, 0.92, 0.1);
    arm2.rotation.z = 1.05;
    arm2.rotation.y = -0.5;
    lamp.add(arm2);
    const head = shadowed(new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.2, 32, 1, true), lampMat.clone()));
    head.material.side = THREE.DoubleSide;
    head.position.set(-0.36, 0.98, 0.25);
    head.rotation.z = 0.5;
    lamp.add(head);
    const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.05, 20, 20),
        new THREE.MeshBasicMaterial({ color: 0xffe4f3 })
    );
    bulb.position.set(-0.34, 0.92, 0.25);
    lamp.add(bulb);
    const lampLight = new THREE.SpotLight(0xffd6ec, 6, 4, 0.75, 0.6, 1.6);
    lampLight.position.copy(bulb.position);
    lampLight.castShadow = false;
    lampLight.shadow.mapSize.set(1024, 1024);
    lampLight.shadow.bias = -0.0008;
    lamp.add(lampLight);
    const lampTarget = new THREE.Object3D();
    lampTarget.position.set(-0.9, 0, 0.6);
    lamp.add(lampTarget);
    lampLight.target = lampTarget;

    // Plant (left back)
    const plant = new THREE.Group();
    plant.position.set(-1.4, 0, -0.45);
    desk.add(plant);
    const pot = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.3, 40), mat(0xf1edf9, 0.35, 0.05)));
    pot.position.y = 0.15;
    plant.add(pot);
    const soil = new THREE.Mesh(new THREE.CircleGeometry(0.15, 32), mat(0x2b1d17, 0.9, 0));
    soil.rotation.x = -Math.PI / 2;
    soil.position.y = 0.29;
    plant.add(soil);
    const leafMat = mat(0x3fae8a, 0.45, 0.05, { side: THREE.DoubleSide });
    const leafGeo = new THREE.SphereGeometry(1, 16, 12);
    for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2 + Math.random() * 0.3;
        const h = 0.22 + Math.random() * 0.22;
        const leaf = shadowed(new THREE.Mesh(leafGeo, leafMat));
        leaf.scale.set(0.05, h, 0.015);
        leaf.position.set(Math.cos(a) * 0.06, 0.3 + h * 0.85, Math.sin(a) * 0.06);
        leaf.rotation.set(Math.sin(a) * 0.5, -a, Math.cos(a) * -0.5);
        plant.add(leaf);
    }

    // Mug (right front)
    const mug = new THREE.Group();
    mug.position.set(1.15, 0, 0.45);
    desk.add(mug);
    const mugMat = mat(0xf472b6, 0.3, 0.05);
    const cup = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.085, 0.2, 40), mugMat));
    cup.position.y = 0.1;
    mug.add(cup);
    const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.08, 32), mat(0x2b170f, 0.2, 0));
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.y = 0.19;
    mug.add(coffee);
    const handle = shadowed(new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 12, 32), mugMat));
    handle.position.set(0.1, 0.1, 0);
    mug.add(handle);

    // Books (left front)
    const books = new THREE.Group();
    books.position.set(-1.2, 0, 0.35);
    books.rotation.y = 0.35;
    desk.add(books);
    [[0x8b5cf6, 0.5, 0.06], [0xe9e4f5, 0.46, 0.05], [0x312a4a, 0.52, 0.07]].forEach(([c, w, h], i, arr) => {
        const y = arr.slice(0, i).reduce((s, b) => s + b[2], 0) + h / 2;
        const b = shadowed(new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.36, 2, 0.01), mat(c, 0.6, 0.05)));
        b.position.y = y;
        b.rotation.y = (i - 1) * 0.12;
        books.add(b);
    });

    /* ---------- Ringed planet (replaces the old liquid blob) ---------- */
    const blobUniforms = {
        uTime: { value: 0 },
        uAmp: { value: 0 },
        uOpacity: { value: 1 },
        uLight: { value: new THREE.Vector3(-0.6, 0.5, 0.7).normalize() },
    };
    const blob = new THREE.Group(); // kept the name so the motion code stays the same
    scene.add(blob);

    const planetTilt = new THREE.Group();
    planetTilt.rotation.set(0.38, 0, -0.32);
    blob.add(planetTilt);

    const planetMat = new THREE.ShaderMaterial({
        uniforms: blobUniforms,
        vertexShader: /* glsl */ `
            varying vec3 vObj; varying vec3 vN; varying vec3 vV;
            void main(){
                vObj = position;
                vec4 mv = modelViewMatrix * vec4(position, 1.0);
                vN = normalize(normalMatrix * normal);
                vV = normalize(-mv.xyz);
                gl_Position = projectionMatrix * mv;
            }
        `,
        fragmentShader: /* glsl */ `
            uniform float uTime; uniform vec3 uLight; uniform float uOpacity;
            varying vec3 vObj; varying vec3 vN; varying vec3 vV;
            ${NOISE_GLSL}
            void main(){
                // spin the surface around the planet's own axis
                float a = uTime * 0.06;
                vec3 p = vec3(vObj.x * cos(a) - vObj.z * sin(a), vObj.y, vObj.x * sin(a) + vObj.z * cos(a));
                float warp = snoise(p * 2.2 + vec3(0.0, uTime * 0.03, 0.0)) * 0.18 + snoise(p * 6.0) * 0.04;
                float bands = sin((p.y + warp) * 14.0) * 0.5 + 0.5;
                float fine = sin((p.y + warp * 1.6) * 38.0) * 0.5 + 0.5;
                vec3 c1 = vec3(0.16, 0.06, 0.38);   // deep indigo
                vec3 c2 = vec3(0.49, 0.29, 0.93);   // violet
                vec3 c3 = vec3(0.96, 0.45, 0.71);   // pink
                vec3 c4 = vec3(1.0, 0.78, 0.62);    // peach
                vec3 col = mix(c1, c2, smoothstep(0.1, 0.9, bands));
                col = mix(col, c3, smoothstep(0.55, 1.0, fine) * 0.55);
                col = mix(col, c4, smoothstep(0.75, 1.0, bands * fine) * 0.5);
                // storm spot
                float spot = 1.0 - smoothstep(0.0, 0.22, length(vec2(p.x - 0.55, (p.y + 0.25) * 1.6)) + (p.z < 0.0 ? 1.0 : 0.0));
                col = mix(col, c4, spot * 0.6);
                vec3 N = normalize(vN);
                float diff = smoothstep(-0.25, 0.9, dot(N, normalize(uLight)));
                float fres = pow(1.0 - max(dot(N, vV), 0.0), 2.5);
                col *= 0.18 + diff * 1.05;
                col += vec3(0.75, 0.6, 1.0) * fres * 0.65;
                gl_FragColor = vec4(col, uOpacity);
                #include <colorspace_fragment>
            }
        `,
        transparent: true,
    });
    const planet = new THREE.Mesh(new THREE.SphereGeometry(1, lowEnd ? 40 : 64, lowEnd ? 28 : 44), planetMat);
    planetTilt.add(planet);

    // atmosphere glow
    const atmo = new THREE.Mesh(
        new THREE.SphereGeometry(1.14, 64, 48),
        new THREE.ShaderMaterial({
            uniforms: blobUniforms,
            side: THREE.BackSide,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            vertexShader: /* glsl */ `
                varying vec3 vN; varying vec3 vV;
                void main(){
                    vec4 mv = modelViewMatrix * vec4(position, 1.0);
                    vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
                    gl_Position = projectionMatrix * mv;
                }
            `,
            fragmentShader: /* glsl */ `
                uniform float uOpacity;
                varying vec3 vN; varying vec3 vV;
                void main(){
                    float i = pow(max(0.0, 0.72 + dot(normalize(vN), vV)), 3.0);
                    gl_FragColor = vec4(vec3(0.62, 0.45, 1.0) * i * 1.4, i * uOpacity);
                }
            `,
        })
    );
    planetTilt.add(atmo);

    // rings
    const ringMat = new THREE.ShaderMaterial({
        uniforms: blobUniforms,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        vertexShader: /* glsl */ `
            varying vec3 vPos;
            void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: /* glsl */ `
            uniform float uOpacity;
            varying vec3 vPos;
            float hash(float n){ return fract(sin(n) * 43758.5453); }
            void main(){
                float r = length(vPos.xy);
                float t = (r - 1.42) / (2.35 - 1.42);
                float bands = 0.55 + 0.45 * sin(t * 70.0) * sin(t * 23.0 + 1.3);
                float gap = smoothstep(0.52, 0.55, t) * (1.0 - smoothstep(0.6, 0.63, t));
                float edge = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.9, 1.0, t));
                float alpha = edge * bands * (1.0 - gap * 0.85) * 0.75;
                vec3 col = mix(vec3(0.98, 0.78, 0.9), vec3(0.65, 0.5, 1.0), t);
                gl_FragColor = vec4(col, alpha * uOpacity);
                #include <colorspace_fragment>
            }
        `,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.42, 2.35, 160, 1), ringMat);
    ring.rotation.x = Math.PI / 2;
    planetTilt.add(ring);

    // a tiny moon
    const moonPivot = new THREE.Group();
    planetTilt.add(moonPivot);
    const moon = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 32, 24),
        new THREE.MeshStandardMaterial({ color: 0xd9d2f0, roughness: 0.85, metalness: 0, emissive: 0x2a1f4a, emissiveIntensity: 0.6 })
    );
    moon.position.set(2.9, 0.35, 0);
    moonPivot.add(moon);
    blob.renderOrder = 2;

    /* ---------- Particles ---------- */
    const COUNT = lowEnd ? 500 : 1000;
    const pPos = new Float32Array(COUNT * 3);
    const pScale = new Float32Array(COUNT);
    const pColor = new Float32Array(COUNT * 3);
    const palette = [new THREE.Color('#a78bfa'), new THREE.Color('#ec4899'), new THREE.Color('#ffffff'), new THREE.Color('#67e8f9')];
    for (let i = 0; i < COUNT; i++) {
        const r = 3 + Math.random() * 11;
        const th = Math.random() * Math.PI * 2;
        const ph = Math.acos(2 * Math.random() - 1);
        pPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
        pPos[i * 3 + 1] = r * Math.cos(ph) * 0.7;
        pPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th) - 2;
        pScale[i] = 0.4 + Math.random() * 1.2;
        const col = palette[Math.random() < 0.55 ? 0 : Math.random() < 0.6 ? 1 : Math.random() < 0.7 ? 2 : 3];
        pColor.set([col.r, col.g, col.b], i * 3);
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute('aScale', new THREE.BufferAttribute(pScale, 1));
    pGeo.setAttribute('aColor', new THREE.BufferAttribute(pColor, 3));
    const pUniforms = {
        uTime: { value: 0 },
        uPixelRatio: { value: renderer.getPixelRatio() },
        uSize: { value: 26 },
        uOpacity: { value: 0.75 },
    };
    const particles = new THREE.Points(
        pGeo,
        new THREE.ShaderMaterial({
            uniforms: pUniforms,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            vertexShader: /* glsl */ `
                uniform float uTime; uniform float uPixelRatio; uniform float uSize;
                attribute float aScale; attribute vec3 aColor;
                varying vec3 vColor; varying float vTw;
                void main(){
                    vec3 p = position;
                    p.y += sin(uTime * 0.3 + position.x * 0.5) * 0.15;
                    p.x += cos(uTime * 0.2 + position.z * 0.4) * 0.15;
                    vec4 mv = modelViewMatrix * vec4(p, 1.0);
                    gl_Position = projectionMatrix * mv;
                    // capped: a particle passing close to the camera must not cover the screen
                    gl_PointSize = min(uSize * aScale * uPixelRatio / -mv.z, 24.0 * uPixelRatio);
                    vColor = aColor;
                    vTw = 0.55 + 0.45 * sin(uTime * 1.5 + position.x * 12.0 + position.y * 7.0);
                }
            `,
            fragmentShader: /* glsl */ `
                uniform float uOpacity;
                varying vec3 vColor; varying float vTw;
                void main(){
                    float d = length(gl_PointCoord - 0.5);
                    float a = smoothstep(0.5, 0.0, d);
                    a *= a;
                    gl_FragColor = vec4(vColor, a * vTw * uOpacity);
                }
            `,
        })
    );
    scene.add(particles);

    /* ---------- Galaxy (spiral, reacts to the mouse) ---------- */
    const galaxy = new THREE.Group();
    scene.add(galaxy);
    const G_COUNT = lowEnd ? 4500 : 10000;
    const G_RADIUS = 9;
    const G_BRANCHES = 4;
    const gPos = new Float32Array(G_COUNT * 3); // (radius, angle, unused)
    const gOff = new Float32Array(G_COUNT * 3);
    const gCol = new Float32Array(G_COUNT * 3);
    const gScale = new Float32Array(G_COUNT);
    const cInner = new THREE.Color('#ffe4f6');
    const cMid = new THREE.Color('#ec4899');
    const cOuter = new THREE.Color('#6d28d9');
    const cEdge = new THREE.Color('#3b82f6');
    const tmpC = new THREE.Color();
    for (let i = 0; i < G_COUNT; i++) {
        const r = Math.pow(Math.random(), 1.6) * G_RADIUS + 0.15;
        const branch = ((i % G_BRANCHES) / G_BRANCHES) * Math.PI * 2;
        const spin = r * 0.55;
        const rnd = (amt) => Math.pow(Math.random(), 3) * (Math.random() < 0.5 ? 1 : -1) * amt * (0.25 + r * 0.12);
        gPos[i * 3] = r;
        gPos[i * 3 + 1] = branch + spin;
        gPos[i * 3 + 2] = 0;
        gOff[i * 3] = rnd(0.75);
        gOff[i * 3 + 1] = rnd(0.5) * (1.2 - r / G_RADIUS);
        gOff[i * 3 + 2] = rnd(0.75);
        const k = r / G_RADIUS;
        if (k < 0.18) tmpC.copy(cInner).lerp(cMid, k / 0.18);
        else if (k < 0.6) tmpC.copy(cMid).lerp(cOuter, (k - 0.18) / 0.42);
        else tmpC.copy(cOuter).lerp(cEdge, (k - 0.6) / 0.4);
        gCol.set([tmpC.r, tmpC.g, tmpC.b], i * 3);
        gScale[i] = 0.3 + Math.random() * 1.0;
    }
    const gGeo = new THREE.BufferGeometry();
    gGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3));
    gGeo.setAttribute('aOffset', new THREE.BufferAttribute(gOff, 3));
    gGeo.setAttribute('aColor', new THREE.BufferAttribute(gCol, 3));
    gGeo.setAttribute('aScale', new THREE.BufferAttribute(gScale, 1));
    const gUniforms = {
        uTime: { value: 0 },
        uSize: { value: lowEnd ? 44 : 38 },
        uPixelRatio: { value: renderer.getPixelRatio() },
        uMouse: { value: new THREE.Vector3(999, 0, 999) },
        uMouseStrength: { value: 0 },
        uOpacity: { value: 1 },
    };
    const galaxyPoints = new THREE.Points(
        gGeo,
        new THREE.ShaderMaterial({
            uniforms: gUniforms,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            vertexShader: /* glsl */ `
                uniform float uTime; uniform float uSize; uniform float uPixelRatio;
                uniform vec3 uMouse; uniform float uMouseStrength;
                attribute vec3 aOffset; attribute vec3 aColor; attribute float aScale;
                varying vec3 vColor; varying float vGlow;
                void main(){
                    float r = position.x;
                    float ang = position.y - uTime * (0.9 / (r + 1.2));   // differential rotation
                    vec3 p = vec3(cos(ang) * r, 0.0, sin(ang) * r) + aOffset;
                    // gravity well: particles are pushed away from the mouse and lifted
                    vec2 d = p.xz - uMouse.xz;
                    float dist = length(d);
                    float push = (1.0 - smoothstep(0.0, 1.7, dist)) * uMouseStrength;
                    p.xz += normalize(d + 1e-4) * push * 0.7;
                    p.y += push * 0.6;
                    vec4 mv = modelViewMatrix * vec4(p, 1.0);
                    gl_Position = projectionMatrix * mv;
                    gl_PointSize = min(uSize * aScale * uPixelRatio * (1.0 + push * 1.5) / -mv.z, 24.0 * uPixelRatio);
                    vColor = aColor + vec3(0.5, 0.3, 0.6) * push;
                    vGlow = 1.0 + push;
                }
            `,
            fragmentShader: /* glsl */ `
                uniform float uOpacity;
                varying vec3 vColor; varying float vGlow;
                void main(){
                    float d = length(gl_PointCoord - 0.5);
                    float a = pow(1.0 - smoothstep(0.0, 0.5, d), 2.2);
                    gl_FragColor = vec4(vColor * vGlow, a * uOpacity);
                }
            `,
        })
    );
    galaxy.add(galaxyPoints);

    const glowSprite = (color, size) => {
        const c = document.createElement('canvas');
        c.width = c.height = 128;
        const g = c.getContext('2d');
        const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        grd.addColorStop(0, color);
        grd.addColorStop(0.25, color.replace(/[\d.]+\)$/, '0.35)'));
        grd.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grd;
        g.fillRect(0, 0, 128, 128);
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
        spr.scale.setScalar(size);
        return spr;
    };
    const core = glowSprite('rgba(255,214,240,1)', 4.5);
    galaxy.add(core);

    /* ---------- Orbits (rings with travelling planets) ---------- */
    const orbits = new THREE.Group();
    scene.add(orbits);
    const orbitDefs = [
        { r: 2.3, tilt: [1.32, 0, 0.12], speed: 0.32, color: '#a78bfa', planet: 0.075, pc: '#c4b5fd' },
        { r: 2.95, tilt: [1.2, 0.3, -0.2], speed: -0.22, color: '#ec4899', planet: 0.11, pc: '#f472b6' },
        { r: 3.6, tilt: [1.42, -0.2, 0.32], speed: 0.15, color: '#67e8f9', planet: 0.09, pc: '#67e8f9' },
    ];
    const orbitItems = orbitDefs.map((o, i) => {
        const ring = new THREE.Group();
        ring.rotation.set(...o.tilt);
        orbits.add(ring);
        const pts = [];
        for (let a = 0; a <= 128; a++) pts.push(new THREE.Vector3(Math.cos((a / 128) * Math.PI * 2) * o.r, Math.sin((a / 128) * Math.PI * 2) * o.r, 0));
        const lineMat = new THREE.LineBasicMaterial({ color: o.color, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending });
        ring.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat));
        const planet = new THREE.Mesh(
            new THREE.SphereGeometry(o.planet, 24, 24),
            new THREE.MeshStandardMaterial({ color: o.pc, emissive: o.pc, emissiveIntensity: 1.6, roughness: 0.3 })
        );
        const halo = glowSprite(hexToRgba(o.pc, 1), o.planet * 9);
        planet.add(halo);
        ring.add(planet);
        return { ring, planet, lineMat, haloMat: halo.material, def: o, phase: i * 2.1 };
    });
    function hexToRgba(hex, a) {
        const n = parseInt(hex.slice(1), 16);
        return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
    }

    /* ---------- Camera poses ---------- */
    const pose = {
        idlePos: new THREE.Vector3(),
        idleTarget: new THREE.Vector3(0, 0.38, 0),
        screenCenter: new THREE.Vector3(),
        screenNormal: new THREE.Vector3(),
        offsetX: 0,
        offsetY: 0,
    };

    function computeLayout() {
        const w = window.innerWidth;
        const h = window.innerHeight;
        const aspect = w / h;
        camera.aspect = aspect;

        if (aspect >= 1.05) {
            // desktop: desk sits on the right half
            const dist = THREE.MathUtils.clamp(6.2 / Math.min(aspect, 1.9) * 1.7, 4.8, 7.6);
            pose.idlePos.set(0.2, 1.75, dist);
            pose.offsetX = -0.2;
            pose.offsetY = 0.02;
        } else {
            // portrait: desk sits in the lower half, under the text
            const dist = THREE.MathUtils.clamp(6.4 / aspect, 7, 14.5);
            pose.idlePos.set(0, 2.1, dist);
            pose.offsetX = 0;
            pose.offsetY = -0.3;
        }
        camera.updateProjectionMatrix();
    }

    function updateScreenPose() {
        lidPivot.updateMatrixWorld(true);
        screen.getWorldPosition(pose.screenCenter);
        pose.screenNormal.set(0, 0, 1).applyQuaternion(screen.getWorldQuaternion(new THREE.Quaternion())).normalize();
    }

    function setOffset(ox, oy) {
        const w = window.innerWidth;
        const h = window.innerHeight;
        camera.setViewOffset(w, h, ox * w, oy * h, w, h);
    }

    computeLayout();

    /* ---------- State + input ---------- */
    const state = {
        hero: 0, // 0..1 progress of the pinned hero zoom
        after: 0, // 0..1 progress of the ambient part of the page
        afterLen: 0, // >0 when scrolled past the hero (in viewport heights)
        intro: reducedMotion ? 1 : 0, // 0..1 intro camera dolly
    };
    const smoothState = { hero: 0, after: 0, afterLen: 0, focus: 0 };
    let focusTarget = 0; // 1 when the visitor zoomed into the laptop screen
    const mouse = new THREE.Vector2(0, 0);
    const mouseSmooth = new THREE.Vector2(0, 0);
    let mouseVel = 0;
    let lastMouse = new THREE.Vector2();

    let hasPointer = false;
    window.addEventListener('pointermove', (e) => {
        hasPointer = true;
        mouse.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    });

    // raycast the screen for the fluid mouse effect
    const raycaster = new THREE.Raycaster();
    raycaster.params.Points = { threshold: 0 };
    const screenMouseTarget = new THREE.Vector2(0.5, 0.5);

    /* ---------- Resize ---------- */
    function resize() {
        renderer.setSize(window.innerWidth, window.innerHeight, false);
        pUniforms.uPixelRatio.value = renderer.getPixelRatio();
        gUniforms.uPixelRatio.value = renderer.getPixelRatio();
        computeLayout();
    }
    window.addEventListener('resize', resize);

    /* ---------- Render loop ---------- */
    const clock = new THREE.Clock();
    const tmpPos = new THREE.Vector3();
    const tmpTarget = new THREE.Vector3();
    const zoomPos = new THREE.Vector3();
    const blobTarget = new THREE.Vector3();
    let running = true;
    let contextLost = false;

    // Watch the frame rate; if the device struggles, lower the quality step by step
    let qLevel = 0, qFrames = 0, qTime = 0, qWarmup = 90;
    function adaptQuality(rawDt) {
        if (minFrameMs || qLevel >= 2 || rawDt > 0.5) return; // capped fps is already the light setting
        if (qWarmup > 0) { qWarmup--; return; }
        qFrames++;
        qTime += rawDt;
        if (qFrames < 60) return;
        const avg = qTime / qFrames;
        qFrames = 0;
        qTime = 0;
        if (avg > 1 / 40) {
            qLevel++;
            if (qLevel === 1) {
                maxPixelRatio = Math.min(maxPixelRatio, 1);
                renderer.setPixelRatio(maxPixelRatio);
                renderer.setSize(window.innerWidth, window.innerHeight, false);
                galaxyPoints.geometry.setDrawRange(0, Math.floor(G_COUNT * 0.6));
                key.castShadow = false;
                renderer.shadowMap.enabled = false;
                scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
            } else {
                maxPixelRatio = 0.75;
                renderer.setPixelRatio(maxPixelRatio);
                renderer.setSize(window.innerWidth, window.innerHeight, false);
                galaxyPoints.geometry.setDrawRange(0, Math.floor(G_COUNT * 0.35));
            }
            pUniforms.uPixelRatio.value = renderer.getPixelRatio();
            gUniforms.uPixelRatio.value = renderer.getPixelRatio();
            console.info('[portfolio] lowered 3D quality to level', qLevel);
        }
    }

    // If the GPU drops the context, show the photo fallback instead of a blank page
    canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        contextLost = true;
        running = false;
        document.body.classList.add('no-webgl');
        // remember it, so the next visit starts with the light scene
        try { localStorage.setItem('portfolio-gpu-crashed', '1'); } catch (err) { /* storage blocked */ }
        console.warn('[portfolio] WebGL context lost — showing fallback');
        window.__portfolioDiagnostic?.(new Error('CONTEXT_LOST'));
    });
    // No restart after a loss: on drivers that cannot reset (many AMD/Intel laptops) a second
    // loss makes Chrome block WebGL for the whole browser. The photo fallback stays instead.
    let ambientIn = 0;

    let lastFrameAt = 0;
    function frame(now = performance.now()) {
        if (!running) return;
        if (minFrameMs && now - lastFrameAt < minFrameMs - 1) {
            requestAnimationFrame(frame);
            return;
        }
        lastFrameAt = now;
        const rawDt = clock.getDelta();
        const dt = Math.min(rawDt, 0.05);
        const t = clock.elapsedTime;
        adaptQuality(rawDt);
        const k = 1 - Math.pow(0.0015, dt); // frame-rate independent smoothing

        smoothState.hero += (state.hero - smoothState.hero) * k;
        smoothState.after += (state.after - smoothState.after) * k;
        smoothState.afterLen += (state.afterLen - smoothState.afterLen) * k;
        smoothState.focus += (focusTarget - smoothState.focus) * (1 - Math.pow(0.02, dt));
        mouseSmooth.lerp(mouse, 1 - Math.pow(0.02, dt));
        mouseVel = mouseVel * 0.92 + lastMouse.distanceTo(mouse) * 0.6;
        lastMouse.copy(mouse);

        const hp = smoothState.hero;
        const zoom = easeInOut(clamp01(hp));
        // hard switch while the wipe overlay fully covers the screen
        const ambient = state.afterLen > 0.06 ? 1 : 0; // 0 desk → 1 ambient

        /* --- uniforms --- */
        screenUniforms.uTime.value = t;
        blobUniforms.uTime.value = t;
        pUniforms.uTime.value = t;
        screenUniforms.uZoom.value = smooth(0.35, 1.0, hp);
        screenLight.intensity = 0.4 + screenUniforms.uPower.value * (1.2 + zoom * 2.5);

        /* --- desk / camera --- */
        const deskVisible = ambient < 0.999;
        desk.visible = deskVisible;

        if (deskVisible) {
            updateScreenPose();
            const introE = easeInOut(state.intro);
            // idle pose with mouse parallax
            tmpPos.copy(pose.idlePos);
            tmpPos.x += mouseSmooth.x * 0.35;
            tmpPos.y += mouseSmooth.y * 0.18;
            // intro dolly: start higher and further
            tmpPos.y += (1 - introE) * 1.6;
            tmpPos.z += (1 - introE) * 3.0;
            tmpTarget.copy(pose.idleTarget);

            // zoom pose: in front of the screen
            const zoomDist = THREE.MathUtils.lerp(1.6, 0.42, smooth(0.5, 1, hp));
            zoomPos.copy(pose.screenCenter).addScaledVector(pose.screenNormal, zoomDist);
            tmpPos.lerp(zoomPos, zoom);
            tmpTarget.lerp(pose.screenCenter, zoom);

            // click-to-zoom: frame the whole screen so the text is readable
            const f = easeInOut(clamp01(smoothState.focus));
            if (f > 0.0005) {
                const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
                const fitDist = Math.max(0.98 / (2 * tanHalf), 1.55 / (2 * tanHalf * camera.aspect));
                const focusPos = pose.screenCenter.clone().addScaledVector(pose.screenNormal, fitDist);
                focusPos.x += mouseSmooth.x * 0.03;
                focusPos.y += mouseSmooth.y * 0.02;
                tmpPos.lerp(focusPos, f);
                tmpTarget.lerp(pose.screenCenter, f);
            }

            camera.position.copy(tmpPos);
            camera.lookAt(tmpTarget);
            const fo = 1 - easeInOut(clamp01(smoothState.focus));
            setOffset(pose.offsetX * (1 - zoom) * fo, pose.offsetY * (1 - zoom) * fo);

            // screen mouse
            raycaster.setFromCamera(mouseSmooth, camera);
            const hit = raycaster.intersectObject(screen, false)[0];
            if (hit && hit.uv) screenMouseTarget.copy(hit.uv);
            screenUniforms.uMouse.value.lerp(screenMouseTarget, 0.08);

            // gentle prop motion
            plant.rotation.z = Math.sin(t * 0.8) * 0.015;
            bulb.material.color.setHSL(0.9, 1, 0.92 + Math.sin(t * 2) * 0.02);
        }

        if (!deskVisible) {
            // ambient camera: floats through the particle field
            const a = smoothState.after;
            camera.position.set(mouseSmooth.x * 0.4, 0.4 - a * 1.5 + mouseSmooth.y * 0.25, 7.5);
            camera.lookAt(0, 0.3 - a * 1.5, 0);
            camera.clearViewOffset();
        }

        /* --- blob --- */
        if (deskVisible) {
            // desk mode: small liquid orb floating above the plant
            blobTarget.set(-0.95, 1.3 + Math.sin(t * 0.9) * 0.06, -0.35);
            blob.position.copy(blobTarget);
            blob.scale.setScalar(0.2 * easeInOut(state.intro));
            ambientIn = 0;
        } else {
            // ambient mode: a calm orb on the right edge that follows the page
            ambientIn = Math.min(1, ambientIn + dt * 0.8);
            const a = smoothState.after;
            const narrow = camera.aspect < 1;
            blobTarget.set(
                narrow ? 1.7 : 3.75 + Math.sin(a * Math.PI * 2) * 0.2,
                0.3 - a * 1.5 + (narrow ? 1.6 : 0.2) + Math.cos(t * 0.5) * 0.12,
                -1.2
            );
            if (ambientIn < 0.05) blob.position.copy(blobTarget);
            blob.position.lerp(blobTarget, 0.05);
            blob.scale.setScalar((narrow ? 0.6 : 0.8) * easeInOut(ambientIn));
        }
        // planet leans towards the mouse; the moon orbits
        blob.rotation.y = THREE.MathUtils.lerp(blob.rotation.y, mouseSmooth.x * 0.5, 0.05);
        blob.rotation.x = THREE.MathUtils.lerp(blob.rotation.x, -mouseSmooth.y * 0.35, 0.05);
        moonPivot.rotation.y = t * 0.35;
        blobUniforms.uOpacity.value = 1;

        /* --- particles --- */
        particles.rotation.y = t * 0.015 + mouseSmooth.x * 0.08;
        particles.rotation.x = mouseSmooth.y * 0.04;
        pUniforms.uOpacity.value = deskVisible ? 0.55 : 0.85;

        /* --- galaxy + orbits --- */
        gUniforms.uTime.value = t;
        const narrowG = camera.aspect < 1;
        if (deskVisible) {
            // behind the desk, tilted towards the viewer
            galaxy.position.set(narrowG ? 0.4 : 3.2, narrowG ? 4.2 : 1.5, -8.5);
            galaxy.rotation.set(1.05 + mouseSmooth.y * 0.1, 0, 0.4 + mouseSmooth.x * 0.1);
            orbits.position.set(0, 0.35, 0);
            orbits.scale.setScalar(narrowG ? 0.6 : 0.72);
            orbits.rotation.y = mouseSmooth.x * 0.15;
        } else {
            // ambient: galaxy fills the background and follows the camera
            galaxy.position.set(narrowG ? 0.3 : 2.6, camera.position.y + (narrowG ? 0.8 : 0.1), -4.5);
            galaxy.rotation.set(1.2 + mouseSmooth.y * 0.12, 0, 0.3 + mouseSmooth.x * 0.1);
            orbits.position.copy(blob.position);
            orbits.scale.setScalar(blob.scale.x * 1.15);
            orbits.rotation.y = mouseSmooth.x * 0.2;
        }
        galaxy.updateMatrixWorld(true);
        // mouse → galaxy plane (local y = 0)
        raycaster.setFromCamera(mouseSmooth, camera);
        const gNormal = new THREE.Vector3(0, 1, 0).applyQuaternion(galaxy.quaternion);
        const gPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(gNormal, galaxy.position);
        const gHit = new THREE.Vector3();
        const hasHit = raycaster.ray.intersectPlane(gPlane, gHit);
        if (hasHit) {
            galaxy.worldToLocal(gHit);
            gUniforms.uMouse.value.lerp(gHit, 0.15);
        }
        gUniforms.uMouseStrength.value = THREE.MathUtils.lerp(gUniforms.uMouseStrength.value, hasHit && hasPointer ? 1 : 0, 0.05);
        gUniforms.uOpacity.value = deskVisible ? 0.85 * (1 - zoom * 0.6) : 0.9;
        core.material.opacity = gUniforms.uOpacity.value * (0.8 + Math.sin(t * 1.3) * 0.1);

        const orbitFade = deskVisible ? easeInOut(state.intro) * (1 - smooth(0.2, 0.7, hp)) : easeInOut(ambientIn) * 0.9;
        orbits.visible = orbitFade > 0.01;
        orbitItems.forEach((o) => {
            const a = t * o.def.speed + o.phase;
            o.planet.position.set(Math.cos(a) * o.def.r, Math.sin(a) * o.def.r, 0);
            o.lineMat.opacity = 0.34 * orbitFade;
            o.haloMat.opacity = orbitFade;
            o.planet.material.opacity = orbitFade;
            o.planet.material.transparent = orbitFade < 1;
        });

        renderer.render(scene, camera);
        requestAnimationFrame(frame);
    }

    /* ---------- Intro (lid opens, screen powers on) ---------- */
    function playIntro(gsap) {
        if (reducedMotion || !gsap) {
            state.intro = 1;
            lidPivot.rotation.x = OPEN_ANGLE;
            screenUniforms.uPower.value = 1;
            return;
        }
        const tl = gsap.timeline();
        tl.to(state, { intro: 1, duration: 2.4, ease: 'power3.out' }, 0)
            .to(lidPivot.rotation, { x: OPEN_ANGLE, duration: 1.6, ease: 'power3.inOut' }, 0.35)
            .to(screenUniforms.uPower, { value: 1, duration: 1.0, ease: 'power2.out' }, 1.5);
        return tl;
    }

    // render a first frame immediately
    requestAnimationFrame(frame);

    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            running = false;
        } else if (!running && !contextLost) {
            running = true;
            clock.getDelta();
            requestAnimationFrame(frame);
        }
    });

    /* ---------- Public helpers for the UI ---------- */
    const ndc = new THREE.Vector2();
    function hitScreen(clientX, clientY) {
        if (!desk.visible || state.hero > 0.05) return false;
        ndc.set((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
        const rc = new THREE.Raycaster();
        rc.setFromCamera(ndc, camera);
        return rc.intersectObjects([screen, bezel, lid], false).length > 0;
    }
    function setFocus(on) {
        focusTarget = on ? 1 : 0;
    }

    return { state, playIntro, renderer, hitScreen, setFocus };
}
