/* ==========================================================================
   UI + scroll orchestration
   ========================================================================== */
const gsap = window.gsap;
const ScrollTrigger = window.ScrollTrigger;
const hasGsap = !!(gsap && ScrollTrigger);

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isTouch = window.matchMedia('(hover: none), (pointer: coarse)').matches;
const isMobile = isTouch || window.innerWidth < 760;

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

if (reducedMotion || !hasGsap) document.documentElement.classList.add('reduced-motion');
if (hasGsap) gsap.registerPlugin(ScrollTrigger);

/* ---------- Loader ---------- */
const loaderBar = $('#loader-progress');
let loadPct = 10;
const loadTick = setInterval(() => {
    loadPct = Math.min(90, loadPct + Math.random() * 18);
    loaderBar.style.width = loadPct + '%';
}, 160);

function hideLoader() {
    clearInterval(loadTick);
    loaderBar.style.width = '100%';
    setTimeout(() => {
        $('#loader').classList.add('done');
        document.body.classList.remove('is-loading');
    }, 250);
}

/* ---------- 3D scene ---------- */
let scene = null;

// Integrated / software GPUs (and any device whose GPU crashed here before) get the light scene.
function isLowGpu(gl) {
    try {
        if (localStorage.getItem('portfolio-gpu-crashed')) return true;
    } catch (e) { /* storage blocked */ }
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    return /Radeon\(TM\) Graphics|Radeon Graphics|Vega \d|Intel|UHD|Iris|Mali|Adreno|PowerVR|SwiftShader|llvmpipe|Basic Render/i.test(name);
}
async function initScene() {
    try {
        if (location.protocol === 'file:') throw new Error('FILE_PROTOCOL');
        const test = document.createElement('canvas');
        const gl = window.WebGLRenderingContext && (test.getContext('webgl2') || test.getContext('webgl'));
        if (!gl) throw new Error('WEBGL_BLOCKED');
        const lowGpu = isLowGpu(gl);
        gl.getExtension('WEBGL_lose_context')?.loseContext(); // free the test context
        const { createScene } = await import('./scene.js');
        scene = createScene($('#webgl'), { isMobile, reducedMotion, lowGpu });
        document.body.classList.remove('no-webgl');
        // astronaut in the Contact section: its WebGL context is only created when the
        // section is about to scroll into view, so two scenes never start up at once
        const astroEl = $('#astronaut');
        if (astroEl) {
            const io = new IntersectionObserver(([entry]) => {
                if (!entry.isIntersecting) return;
                io.disconnect();
                if (document.body.classList.contains('no-webgl')) return; // GPU already dropped 3D
                import('./astronaut.js')
                    .then(({ initAstronaut }) => initAstronaut(astroEl, { reducedMotion, lowGpu }))
                    .catch((err) => console.warn('[portfolio] astronaut disabled:', err));
            }, { rootMargin: '300px 0px' });
            io.observe(astroEl);
        }
    } catch (err) {
        console.warn('[portfolio] 3D scene disabled:', err);
        showDiagnostic(err);
        document.body.classList.add('no-webgl');
    }
}

/* ---------- Developer hint when 3D fails (only on a local server) ---------- */
function showDiagnostic(err) {
    const local = /^(localhost|127\.0\.0\.1|)$/.test(location.hostname);
    if (!local) return;
    const code = String(err && err.message);
    const msg = {
        FILE_PROTOCOL: 'File dibuka langsung (file://). Buka lewat VS Code → klik kanan index.html → "Open with Live Server".',
        WEBGL_BLOCKED: 'WebGL dimatikan/diblokir browser. Tutup SEMUA jendela Chrome lalu buka lagi (Chrome memblokir 3D setelah GPU crash). Cek juga chrome://settings/system → "Use graphics acceleration" ON, dan buka chrome://gpu → WebGL harus "Hardware accelerated".',
        CONTEXT_LOST: 'GPU laptop kewalahan dan Chrome mematikan 3D. Tutup tab lain, colokkan charger, lalu refresh (Ctrl+Shift+R).',
    }[code] || 'Gagal memuat file 3D: ' + code + '. Pastikan folder js/vendor ikut terekstrak lengkap.';
    const box = document.createElement('div');
    box.className = 'dev-diagnostic';
    box.innerHTML = '<b>3D tidak tampil</b><span></span><button type="button" aria-label="Tutup">×</button>';
    box.querySelector('span').textContent = msg;
    box.querySelector('button').onclick = () => box.remove();
    document.body.appendChild(box);
}
window.__portfolioDiagnostic = showDiagnostic;

/* ---------- Typing effect ---------- */
function startTyping() {
    const el = $('#typing-text');
    const words = ['AI Engineer', 'Project Manager', 'Software Engineer', 'Web Developer', 'UI/UX Designer'];
    if (reducedMotion) {
        el.textContent = words[0];
        return;
    }
    let w = 0, c = words[0].length, del = true;
    const tick = () => {
        const word = words[w];
        c += del ? -1 : 1;
        el.textContent = word.slice(0, c);
        let delay = del ? 35 : 70;
        if (!del && c === word.length) { del = true; delay = 1800; }
        else if (del && c === 0) { del = false; w = (w + 1) % words.length; delay = 350; }
        setTimeout(tick, delay);
    };
    setTimeout(tick, 2600);
}

/* ---------- Header / nav ---------- */
function initHeader() {
    const header = $('#header');
    const menuBtn = $('#menu-btn');
    let lastY = 0;

    const onScroll = () => {
        const y = window.scrollY;
        header.classList.toggle('scrolled', y > 40);
        const open = document.body.classList.contains('menu-open');
        header.classList.toggle('hidden', !open && y > lastY && y > 400);
        lastY = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const closeMenu = () => {
        document.body.classList.remove('menu-open');
        menuBtn.setAttribute('aria-expanded', 'false');
    };
    menuBtn.addEventListener('click', () => {
        const open = document.body.classList.toggle('menu-open');
        menuBtn.setAttribute('aria-expanded', String(open));
    });

    // smooth anchor scrolling
    $$('a[href^="#"]').forEach((a) => {
        a.addEventListener('click', (e) => {
            const id = a.getAttribute('href');
            const target = id.length > 1 ? $(id) : null;
            if (!target && id !== '#home') return;
            e.preventDefault();
            closeMenu();
            const y = id === '#home' ? 0 : target.getBoundingClientRect().top + window.scrollY - 70;
            window.scrollTo({ top: y, behavior: reducedMotion ? 'auto' : 'smooth' });
        });
    });

    // active link
    const links = $$('.nav a');
    const sections = links.map((l) => $(l.getAttribute('href'))).filter(Boolean);
    const io = new IntersectionObserver(
        (entries) => {
            entries.forEach((en) => {
                if (en.isIntersecting) {
                    links.forEach((l) => l.classList.toggle('active', l.getAttribute('href') === '#' + en.target.id));
                }
            });
        },
        { rootMargin: '-45% 0px -50% 0px' }
    );
    sections.forEach((s) => io.observe(s));
}

/* ---------- Scroll: hero zoom into the laptop ---------- */
function initHeroScroll() {
    const wipe = $('#screen-wipe');
    const heroContent = $('.hero-content');
    const scrollHint = $('.scroll-hint');

    if (!hasGsap || reducedMotion) {
        // simple fallback: fade the desk out once past the hero
        const onScroll = () => {
            const vh = window.innerHeight;
            const past = window.scrollY / vh;
            if (scene) {
                scene.state.hero = 0;
                scene.state.afterLen = past > 0.6 ? 1 : 0;
                scene.state.after = Math.min(1, window.scrollY / (document.body.scrollHeight - vh));
            }
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll();
        return;
    }

    const heroST = ScrollTrigger.create({
        trigger: '.hero',
        start: 'top top',
        end: () => '+=' + window.innerHeight * 1.3,
        pin: true,
        pinSpacing: true,
        scrub: true,
        onUpdate(self) {
            const p = self.progress;
            const fade = Math.min(1, p / 0.35);
            heroContent.style.opacity = String(1 - fade);
            heroContent.style.transform = `translate3d(0, ${-fade * 80}px, 0)`;
            heroContent.style.pointerEvents = fade > 0.5 ? 'none' : '';
            scrollHint.style.opacity = String(1 - Math.min(1, p / 0.1));
        },
    });

    // Every frame: feed scroll state to the scene and drive the "screen wipe"
    // overlay that hides the swap from the desk to the ambient background.
    const tick = () => {
        const vh = window.innerHeight;
        const y = window.scrollY;
        const heroP = Math.min(1, Math.max(0, (y - heroST.start) / (heroST.end - heroST.start)));
        const past = Math.max(0, (y - heroST.end) / vh);
        const maxY = Math.max(heroST.end + 1, document.documentElement.scrollHeight - vh);
        if (scene) {
            scene.state.hero = heroP;
            scene.state.afterLen = past;
            scene.state.after = Math.min(1, Math.max(0, (y - heroST.end) / (maxY - heroST.end)));
        }
        const inV = smoothstep(0.84, 0.98, heroP);
        const outV = 1 - smoothstep(0.07, 0.35, past);
        wipe.style.opacity = String(inV * outV);
        requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
}

function smoothstep(a, b, v) {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
}

/* ---------- Reveal animations ---------- */
function initReveals() {
    if (!hasGsap || reducedMotion) {
        $$('.bar i').forEach((b) => (b.style.width = b.dataset.width + '%'));
        return;
    }

    ScrollTrigger.batch('.reveal', {
        start: 'top 88%',
        once: true,
        onEnter: (els) =>
            gsap.to(els, { opacity: 1, y: 0, duration: 1.1, ease: 'power3.out', stagger: 0.09, overwrite: true }),
    });

    $$('.skill-card').forEach((card) => {
        ScrollTrigger.create({
            trigger: card,
            start: 'top 85%',
            once: true,
            onEnter: () => $$('.bar i', card).forEach((b, i) => setTimeout(() => (b.style.width = b.dataset.width + '%'), 250 + i * 120)),
        });
    });

    // section titles: subtle parallax
    $$('.section-title').forEach((t) => {
        gsap.fromTo(t, { yPercent: 12 }, {
            yPercent: -8, ease: 'none',
            scrollTrigger: { trigger: t, start: 'top bottom', end: 'bottom top', scrub: true },
        });
    });

    // About photo parallax
    gsap.fromTo('.about-photo img', { scale: 1.15, yPercent: -6 }, {
        scale: 1.02, yPercent: 6, ease: 'none',
        scrollTrigger: { trigger: '.about-photo', start: 'top bottom', end: 'bottom top', scrub: true },
    });
}

/* ---------- Intro ---------- */
function playIntro() {
    if (!hasGsap || reducedMotion) {
        scene?.playIntro(null);
        return;
    }
    const tl = gsap.timeline({ delay: 0.2 });
    tl.from('.hero-title .line > span', { yPercent: 110, duration: 1.3, ease: 'power4.out', stagger: 0.12 }, 0.3)
        .from('.eyebrow', { y: 20, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.2)
        .from(['.hero-role', '.hero-desc', '.hero-actions'], { y: 24, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.1 }, 0.7)
        .fromTo('.header', { opacity: 0 }, { opacity: 1, duration: 1, ease: 'power2.out', clearProps: 'opacity' }, 0.5)
        .from('.scroll-hint', { opacity: 0, duration: 1 }, 1.6);
    scene?.playIntro(gsap);
}

/* ---------- Experience tabs ---------- */
function initTabs() {
    const tabs = $$('.tab');
    const cards = $$('.exp-card');
    const apply = (filter, animate) => {
        const show = cards.filter((c) => c.dataset.cat === filter);
        cards.forEach((c) => (c.hidden = c.dataset.cat !== filter));
        if (animate && hasGsap && !reducedMotion) {
            gsap.fromTo(show, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out', stagger: 0.06 });
        }
        ScrollTrigger?.refresh();
    };
    tabs.forEach((tab) =>
        tab.addEventListener('click', () => {
            tabs.forEach((t) => {
                t.classList.toggle('active', t === tab);
                t.setAttribute('aria-selected', String(t === tab));
            });
            apply(tab.dataset.filter, true);
        })
    );
    apply('competition', false);
}

/* ---------- Pointer effects (desktop) ---------- */
function initPointer() {
    // glass spotlight
    $$('.glass').forEach((el) => {
        el.addEventListener('pointermove', (e) => {
            const r = el.getBoundingClientRect();
            el.style.setProperty('--mx', `${e.clientX - r.left}px`);
            el.style.setProperty('--my', `${e.clientY - r.top}px`);
        });
    });

    if (isTouch || reducedMotion) return;

    // cursor
    const cursor = $('#cursor');
    const dot = $('#cursor-dot');
    let cx = innerWidth / 2, cy = innerHeight / 2, tx = cx, ty = cy;
    document.body.classList.add('has-cursor');
    window.addEventListener('pointermove', (e) => {
        tx = e.clientX;
        ty = e.clientY;
        dot.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
    });
    (function loop() {
        cx += (tx - cx) * 0.18;
        cy += (ty - cy) * 0.18;
        cursor.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
        requestAnimationFrame(loop);
    })();
    $$('a, button, .tab, input, textarea').forEach((el) => {
        el.addEventListener('pointerenter', () => cursor.classList.add('is-hover'));
        el.addEventListener('pointerleave', () => cursor.classList.remove('is-hover'));
    });
    document.addEventListener('pointerleave', () => document.body.classList.remove('has-cursor'));
    document.addEventListener('pointerenter', () => document.body.classList.add('has-cursor'));

    // magnetic buttons
    $$('.magnetic').forEach((el) => {
        el.addEventListener('pointermove', (e) => {
            const r = el.getBoundingClientRect();
            const x = e.clientX - (r.left + r.width / 2);
            const y = e.clientY - (r.top + r.height / 2);
            el.style.transform = `translate(${x * 0.25}px, ${y * 0.35}px)`;
        });
        el.addEventListener('pointerleave', () => {
            el.style.transition = 'transform 0.6s cubic-bezier(0.22,1,0.36,1)';
            el.style.transform = '';
            setTimeout(() => (el.style.transition = ''), 600);
        });
    });

    // 3D tilt
    $$('.tilt').forEach((el) => {
        el.addEventListener('pointermove', (e) => {
            const r = el.getBoundingClientRect();
            const px = (e.clientX - r.left) / r.width - 0.5;
            const py = (e.clientY - r.top) / r.height - 0.5;
            el.style.transform = `perspective(900px) rotateY(${px * 8}deg) rotateX(${-py * 8}deg)`;
        });
        el.addEventListener('pointerleave', () => {
            el.style.transition = 'transform 0.8s cubic-bezier(0.22,1,0.36,1)';
            el.style.transform = '';
            setTimeout(() => (el.style.transition = ''), 800);
        });
    });
}

/* ---------- Laptop screen zoom ---------- */
function initScreenZoom() {
    const hint = $('#screen-hint');
    const close = $('#screen-close');
    if (!scene) {
        hint.remove();
        return;
    }
    let focused = false;
    const setFocused = (on) => {
        focused = on;
        scene.setFocus(on);
        document.body.classList.toggle('screen-focus', on);
        if (on) hint.classList.add('used');
    };
    const isUi = (el) => el.closest('a, button, input, textarea, .header, .nav');

    window.addEventListener('click', (e) => {
        if (focused) {
            if (!e.target.closest('#screen-close')) setFocused(false);
            return;
        }
        if (isUi(e.target)) return;
        if (scene.hitScreen(e.clientX, e.clientY)) setFocused(true);
    });
    hint.addEventListener('click', (e) => {
        e.stopPropagation();
        if (window.scrollY > 10) window.scrollTo({ top: 0 });
        setFocused(true);
    });
    close.addEventListener('click', (e) => {
        e.stopPropagation();
        setFocused(false);
    });
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && focused) setFocused(false);
    });
    window.addEventListener('wheel', () => focused && setFocused(false), { passive: true });
    window.addEventListener('touchmove', () => focused && setFocused(false), { passive: true });
    window.addEventListener('scroll', () => focused && window.scrollY > 40 && setFocused(false), { passive: true });

    // pointer cursor while hovering the screen
    let raf = 0;
    window.addEventListener('pointermove', (e) => {
        if (raf) return;
        raf = requestAnimationFrame(() => {
            raf = 0;
            const over = !focused && !isUi(e.target) && scene.hitScreen(e.clientX, e.clientY);
            document.body.classList.toggle('over-screen', over);
            $('#cursor')?.classList.toggle('is-hover', over || !!e.target.closest('a, button, .tab, input, textarea'));
        });
    });
}

/* ---------- Contact form → mailto ---------- */
function initForm() {
    $('#contact-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const f = new FormData(e.target);
        const subject = encodeURIComponent(f.get('subject') || 'Hello Devany');
        const body = encodeURIComponent(`${f.get('message')}\n\n— ${f.get('name')} (${f.get('email')})`);
        window.location.href = `mailto:devanyagusliaa@gmail.com?subject=${subject}&body=${body}`;
    });
}

/* ---------- Boot ---------- */
(async function boot() {
    $('#year').textContent = new Date().getFullYear();
    initHeader();
    initTabs();
    initPointer();
    initForm();

    const fontsReady = document.fonts ? document.fonts.ready.catch(() => {}) : Promise.resolve();
    await Promise.all([initScene(), fontsReady]);

    initHeroScroll();
    initScreenZoom();
    initReveals();
    startTyping();
    hideLoader();
    playIntro();

    if (hasGsap) {
        window.addEventListener('load', () => ScrollTrigger.refresh());
    }
})();
