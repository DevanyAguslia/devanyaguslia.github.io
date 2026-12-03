/* ==========================================================================
   Small floating astronaut for the Contact section.
   Built from simple shapes (no model file), rendered in its own small
   canvas and only animated while it is on screen.
   ========================================================================== */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';

export function initAstronaut(container, { reducedMotion = false, lowGpu = false } = {}) {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    container.appendChild(canvas);

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowGpu, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowGpu ? 1 : 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    camera.position.set(0, 0.1, 7.2);

    scene.add(new THREE.HemisphereLight(0xe9e4ff, 0x1a1030, 0.9));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(3, 4, 5);
    scene.add(key);
    const rimV = new THREE.DirectionalLight(0x8b5cf6, 3);
    rimV.position.set(-4, 1, -3);
    scene.add(rimV);
    const rimP = new THREE.DirectionalLight(0xec4899, 2.2);
    rimP.position.set(4, -1, -3);
    scene.add(rimP);

    /* ---------- materials ---------- */
    const suit = new THREE.MeshStandardMaterial({ color: 0xf4f1fb, roughness: 0.55, metalness: 0.05 });
    const suitDark = new THREE.MeshStandardMaterial({ color: 0xd9d3ea, roughness: 0.6 });
    const accent = new THREE.MeshStandardMaterial({ color: 0x8b5cf6, roughness: 0.4, metalness: 0.2 });
    const pink = new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.4, emissive: 0xec4899, emissiveIntensity: 0.4 });
    const visorMat = new THREE.MeshPhysicalMaterial({
        color: 0x3b1d7a, roughness: 0.12, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.05,
        emissive: 0x6d28d9, emissiveIntensity: 0.55, iridescence: 0.8, iridescenceIOR: 1.5, envMapIntensity: 1.4,
    });

    const mesh = (geo, mat, parent, pos = [0, 0, 0], rot = [0, 0, 0]) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(...pos);
        m.rotation.set(...rot);
        parent.add(m);
        return m;
    };

    /* ---------- astronaut ---------- */
    const astro = new THREE.Group();
    scene.add(astro);

    // torso + backpack
    const torso = new THREE.Group();
    astro.add(torso);
    mesh(new THREE.CapsuleGeometry(0.62, 0.55, 8, 24), suit, torso, [0, 0, 0]);
    mesh(new THREE.BoxGeometry(1.0, 1.05, 0.45), suitDark, torso, [0, 0.08, -0.55]);
    mesh(new THREE.BoxGeometry(0.42, 0.28, 0.08), accent, torso, [0, 0.12, 0.6]); // chest panel
    [-0.1, 0.06].forEach((x, i) =>
        mesh(new THREE.SphereGeometry(0.045, 12, 12), i ? pink : new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x34d399, emissiveIntensity: 0.6 }), torso, [x, 0.12, 0.65])
    );
    mesh(new THREE.TorusGeometry(0.5, 0.06, 12, 40), suitDark, torso, [0, -0.52, 0], [Math.PI / 2, 0, 0]); // belt

    // head
    const head = new THREE.Group();
    head.position.set(0, 1.12, 0.02);
    astro.add(head);
    mesh(new THREE.SphereGeometry(0.62, 40, 32), suit, head);
    // big front visor: a flattened sphere poking out of the helmet
    const visor = mesh(new THREE.SphereGeometry(0.5, 40, 32), visorMat, head, [0, 0.0, 0.34]);
    visor.scale.set(1.0, 0.78, 0.82);
    // glossy highlights so the visor reads as glass
    const shine = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
    const s1 = mesh(new THREE.SphereGeometry(0.09, 16, 12), shine, head, [-0.2, 0.14, 0.72]);
    s1.scale.set(1.4, 0.6, 0.3);
    const s2 = mesh(new THREE.SphereGeometry(0.035, 12, 10), shine, head, [-0.04, 0.22, 0.73]);
    s2.scale.set(1, 1, 0.3);
    mesh(new THREE.TorusGeometry(0.42, 0.05, 12, 40), accent, head, [0, -0.5, 0], [Math.PI / 2, 0, 0]); // neck ring
    mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.35, 8), suitDark, head, [0.32, 0.62, -0.12], [0, 0, -0.3]); // antenna
    mesh(new THREE.SphereGeometry(0.05, 12, 12), pink, head, [0.38, 0.8, -0.12]);

    // limbs
    const limb = (len) => new THREE.CapsuleGeometry(0.17, len, 6, 16);
    const armL = new THREE.Group();
    armL.position.set(-0.7, 0.35, 0);
    astro.add(armL);
    mesh(limb(0.55), suit, armL, [0, -0.38, 0]);
    mesh(new THREE.SphereGeometry(0.2, 16, 16), accent, armL, [0, -0.8, 0]);

    const armR = new THREE.Group(); // waving arm
    armR.position.set(0.7, 0.35, 0);
    astro.add(armR);
    mesh(limb(0.55), suit, armR, [0, 0.38, 0]);
    mesh(new THREE.SphereGeometry(0.2, 16, 16), accent, armR, [0, 0.8, 0]);

    const legL = new THREE.Group();
    legL.position.set(-0.28, -0.78, 0);
    astro.add(legL);
    mesh(limb(0.5), suit, legL, [0, -0.38, 0]);
    mesh(new THREE.BoxGeometry(0.34, 0.2, 0.46), suitDark, legL, [0, -0.78, 0.06]);

    const legR = new THREE.Group();
    legR.position.set(0.28, -0.78, 0);
    astro.add(legR);
    mesh(limb(0.5), suit, legR, [0, -0.38, 0]);
    mesh(new THREE.BoxGeometry(0.34, 0.2, 0.46), suitDark, legR, [0, -0.78, 0.06]);

    astro.scale.setScalar(0.72);

    // a few sparkles around
    const sparkGeo = new THREE.BufferGeometry();
    const sp = new Float32Array(60 * 3);
    for (let i = 0; i < 60; i++) {
        const r = 1.4 + Math.random() * 1.4;
        const a = Math.random() * Math.PI * 2;
        sp.set([Math.cos(a) * r, (Math.random() - 0.5) * 3.2, Math.sin(a) * r * 0.5 - 0.6], i * 3);
    }
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const sparks = new THREE.Points(
        sparkGeo,
        new THREE.PointsMaterial({ color: 0xc4b5fd, size: 0.04, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    scene.add(sparks);

    /* ---------- sizing / input ---------- */
    function resize() {
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
    }
    resize();
    window.addEventListener('resize', resize);

    const mouse = new THREE.Vector2();
    window.addEventListener('pointermove', (e) => {
        const r = container.getBoundingClientRect();
        mouse.set(
            THREE.MathUtils.clamp(((e.clientX - (r.left + r.width / 2)) / window.innerWidth) * 2, -1, 1),
            THREE.MathUtils.clamp(-((e.clientY - (r.top + r.height / 2)) / window.innerHeight) * 2, -1, 1)
        );
    });

    /* ---------- loop (only while visible) ---------- */
    const clock = new THREE.Clock();
    let visible = false;
    let raf = 0;
    const look = new THREE.Vector2();

    function frame() {
        raf = 0;
        if (!visible) return;
        const t = clock.getElapsedTime();
        const m = reducedMotion ? 0 : 1;
        look.lerp(mouse, 0.06);

        astro.position.y = Math.sin(t * 1.1) * 0.12 * m;
        astro.rotation.z = Math.sin(t * 0.7) * 0.08 * m;
        astro.rotation.y = 0.3 + look.x * 0.45;
        astro.rotation.x = -look.y * 0.2;
        head.rotation.y = 0.1 + look.x * 0.3;
        head.rotation.x = -look.y * 0.25;
        armR.rotation.z = -0.5 + Math.sin(t * 4) * 0.35 * m; // wave
        armL.rotation.z = 0.35 + Math.sin(t * 1.2) * 0.08 * m;
        legL.rotation.x = Math.sin(t * 1.1) * 0.15 * m;
        legR.rotation.x = -Math.sin(t * 1.1) * 0.15 * m;
        sparks.rotation.y = t * 0.1;

        renderer.render(scene, camera);
        if (!reducedMotion) raf = requestAnimationFrame(frame);
    }

    const io = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !raf) {
            resize();
            raf = requestAnimationFrame(frame);
        }
    });
    io.observe(container);

    canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        visible = false;
        container.classList.add('astro-failed');
    });
}
