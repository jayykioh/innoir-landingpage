"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import * as THREE from "three";
import { useMarket } from "@/components/Market";
import { COUNTRIES, DA_NANG } from "@/data/communityCountries";
import { LAND_COUNT, LAND_MASK } from "@/data/landMask";
import { START, angleBetween, arcPoint, landPositions, toVector } from "@/lib/globe";

const INK = 0x050505;
const RAD = Math.PI / 180;
const CAMERA = 5.2;
/** Share of the canvas taken by the globe's radius. The rest is room for arcs and glow. */
const GLOBE_RADIUS = 0.4;

const SECONDS_PER_TURN = 105;
const MAX_PITCH = 60 * RAD;
const SEGMENTS = 72;
const HOVER_MOUSE = 16;
const HOVER_TOUCH = 28;

const home = toVector(DA_NANG.lat, DA_NANG.lng);
const places = COUNTRIES.map(({ lat, lng }) => toVector(lat, lng));

// Every route gets its own rhythm. Golden-ratio steps look random but are the same on every visit.
const routes = places.map((place, i) => {
    const spread = (i * 0.618034) % 1;
    const crowd = places.filter((other) => angleBetween(place, other) < 12 * RAD).length;
    return {
        phase: (i * 0.754877) % 1,
        period: 15 + spread * 13,
        travel: 2.2 + angleBetween(home, place) * 1.1 + spread,
        opacity: Math.max(0.09, 0.25 / Math.sqrt(crowd)),
    };
});

const FACING = /* glsl */ `
    // 1 facing the viewer, 0 on the limb, negative on the far side.
    float facing(vec3 p) {
        vec3 world = normalize(mat3(modelMatrix) * p);
        vec3 eye = normalize(cameraPosition - (modelMatrix * vec4(p, 1.0)).xyz);
        return dot(world, eye);
    }
    float lit(vec3 p) {
        return 0.5 + 0.5 * dot(normalize(mat3(modelMatrix) * p), normalize(vec3(-0.55, 0.6, 0.6)));
    }
`;

const DISC = /* glsl */ `
    float d = length(gl_PointCoord - 0.5) * 2.0;
`;

type Uniforms = Record<string, THREE.IUniform>;

/** Light that never adds up: overlapping lines keep the brightest value, so Europe cannot clot into white. */
function lightMaterial(uniforms: Uniforms, vertexShader: string, fragmentShader: string) {
    return new THREE.ShaderMaterial({
        uniforms, vertexShader: FACING + vertexShader, fragmentShader,
        transparent: true, depthWrite: false,
        blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    });
}

function geometry(attributes: Record<string, [ArrayLike<number>, number]>) {
    const result = new THREE.BufferGeometry();
    for (const [name, [data, size]] of Object.entries(attributes)) result.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
    return result;
}

function buildScene() {
    const shared: Uniforms = {
        uTime: { value: 0 }, uPx: { value: 1 }, uLight: { value: 0 }, uDraw: { value: 0 },
        uHover: { value: -1 }, uFocus: { value: 0 }, uHome: { value: new THREE.Vector3(...home) },
    };
    const scene = new THREE.Scene();
    const globe = new THREE.Group();
    scene.add(globe);

    // The dark ball: hides the far side and carries the rim light.
    globe.add(new THREE.Mesh(new THREE.SphereGeometry(0.996, 128, 96), new THREE.ShaderMaterial({
        uniforms: shared,
        vertexShader: `${FACING}
            varying float vFacing; varying float vLit;
            void main() { vFacing = facing(position); vLit = lit(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
            uniform float uLight; varying float vFacing; varying float vLit;
            void main() {
                float edge = 1.0 - max(vFacing, 0.0);
                float rim = pow(edge, 9.0) * 0.55 * smoothstep(0.25, 0.95, vLit) + pow(edge, 3.0) * 0.05 * vLit;
                float sheen = 0.022 * vLit * vLit;
                gl_FragColor = vec4(vec3(0.0196 + (rim + sheen) * uLight), 1.0);
            }`,
    })));

    globe.add(new THREE.Points(
        geometry({ position: [landPositions(LAND_MASK, LAND_COUNT), 3] }),
        lightMaterial(shared, /* glsl */ `
            uniform float uPx; uniform float uLight; uniform vec3 uHome; varying float vAlpha;
            void main() {
                float f = facing(position);
                // Light spreads over the land outwards from Da Nang.
                float reach = acos(clamp(dot(position, uHome), -1.0, 1.0)) / 3.1416;
                float on = smoothstep(reach * 0.75, reach * 0.75 + 0.25, uLight);
                vAlpha = on * smoothstep(0.0, 0.45, f) * mix(0.14, 0.74, pow(lit(position), 1.7)) * mix(0.55, 1.0, f);
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                gl_PointSize = uPx * mix(0.0032, 0.0047, f);
            }`, /* glsl */ `
            varying float vAlpha;
            void main() { ${DISC} gl_FragColor = vec4(vec3(vAlpha * (1.0 - smoothstep(0.6, 1.0, d))), 1.0); }`),
    ));

    const grid: number[] = [];
    const line = (point: (a: number) => [number, number], from: number, to: number) => {
        for (let a = from; a < to; a += 3) grid.push(...toVector(...point(a)), ...toVector(...point(a + 3)));
    };
    for (let lng = 0; lng < 360; lng += 20) line((a) => [a, lng], -80, 79);
    for (let lat = -60; lat <= 60; lat += 20) line((a) => [lat, a], 0, 360);
    globe.add(new THREE.LineSegments(geometry({ position: [grid, 3] }), lightMaterial(shared, /* glsl */ `
        uniform float uLight; varying float vAlpha;
        void main() { vAlpha = 0.075 * uLight * smoothstep(0.0, 0.5, facing(position)) * lit(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    /* glsl */ `varying float vAlpha; void main() { gl_FragColor = vec4(vec3(vAlpha + 0.0196), 1.0); }`)));

    // All arcs in one draw call. Each vertex knows its route and how far along it sits.
    const arc = { position: [] as number[], along: [] as number[], route: [] as number[], rhythm: [] as number[], opacity: [] as number[] };
    places.forEach((place, i) => {
        const { phase, period, travel, opacity } = routes[i];
        for (let s = 0; s < SEGMENTS; s++) for (const t of [s / SEGMENTS, (s + 1) / SEGMENTS]) {
            arc.position.push(...arcPoint(home, place, t));
            arc.along.push(t); arc.route.push(i); arc.rhythm.push(phase, period, travel); arc.opacity.push(opacity);
        }
    });
    globe.add(new THREE.LineSegments(
        geometry({ position: [arc.position, 3], along: [arc.along, 1], route: [arc.route, 1], rhythm: [arc.rhythm, 3], opacity: [arc.opacity, 1] }),
        lightMaterial(shared, /* glsl */ `
            attribute float along; attribute float route; attribute vec3 rhythm; attribute float opacity;
            uniform float uTime; uniform float uHover; uniform float uFocus;
            varying float vAlpha; varying float vAlong; varying float vHead;
            void main() {
                float chosen = (1.0 - step(0.5, abs(route - uHover))) * uFocus;
                float others = uFocus * (1.0 - chosen);
                vAlpha = mix(opacity, 0.85, chosen) * mix(1.0, 0.22, others) * smoothstep(-0.32, 0.12, facing(position));
                vAlong = along;
                vHead = fract(uTime / rhythm.y + rhythm.x) * rhythm.y / rhythm.z;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }`, /* glsl */ `
            uniform float uDraw; uniform float uFocus; varying float vAlpha; varying float vAlong; varying float vHead;
            void main() {
                if (vAlong > uDraw) discard;
                float trail = vHead - vAlong;
                float signal = trail > 0.0 && uDraw >= 1.0 ? exp(-trail * 16.0) * (1.0 - smoothstep(1.0, 1.35, vHead)) : 0.0;
                gl_FragColor = vec4(vec3(vAlpha * (1.0 + signal * 2.6 * (1.0 - 0.7 * uFocus))), 1.0);
            }`),
    ));

    const signals = geometry({ position: [new Float32Array(places.length * 3), 3], alpha: [new Float32Array(places.length), 1] });
    const signalPoints = new THREE.Points(signals, lightMaterial(shared, /* glsl */ `
        attribute float alpha; uniform float uPx; uniform float uFocus; varying float vAlpha;
        void main() {
            vAlpha = alpha * (1.0 - 0.75 * uFocus) * smoothstep(-0.25, 0.15, facing(position));
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = uPx * 0.013;
        }`, /* glsl */ `
        varying float vAlpha;
        void main() { ${DISC} gl_FragColor = vec4(vec3(vAlpha * (exp(-d * d * 14.0) + 0.22 * exp(-d * d * 4.0) * (1.0 - d))), 1.0); }`));
    signalPoints.frustumCulled = false;
    globe.add(signalPoints);

    globe.add(new THREE.Points(
        geometry({ position: [[...places, home].flatMap((p) => p.map((v) => v * 1.003)), 3], route: [[...places.keys(), places.length], 1] }),
        lightMaterial(shared, /* glsl */ `
            attribute float route; uniform float uPx; uniform float uDraw; uniform float uHover; uniform float uFocus; uniform float uLight;
            varying float vAlpha;
            void main() {
                float isHome = step(${(places.length - 0.5).toFixed(1)}, route);
                float chosen = (1.0 - step(0.5, abs(route - uHover))) * uFocus;
                float on = mix(smoothstep(0.75, 1.0, uDraw), smoothstep(0.0, 0.25, uLight), isHome);
                vAlpha = on * smoothstep(0.02, 0.3, facing(position)) * mix(mix(0.85, 0.4, uFocus), 1.0, max(isHome, chosen));
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                gl_PointSize = uPx * mix(mix(0.0135, 0.026, chosen), 0.036, isHome);
            }`, /* glsl */ `
            varying float vAlpha;
            void main() { ${DISC} gl_FragColor = vec4(vec3(vAlpha * (1.0 - smoothstep(0.36, 0.5, d) + 0.34 * exp(-d * d * 5.0) * (1.0 - smoothstep(0.6, 1.0, d)))), 1.0); }`),
    ));

    // Two slow rings lying flat on the surface at Da Nang.
    const pulse = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), lightMaterial(shared, /* glsl */ `
        varying vec2 vUv; varying float vFade;
        void main() { vUv = uv; vFade = smoothstep(0.05, 0.35, dot(normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0)), normalize(cameraPosition - (modelMatrix * vec4(position, 1.0)).xyz))); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    /* glsl */ `
        uniform float uTime; uniform float uLight; varying vec2 vUv; varying float vFade;
        float ring(float d, float t) { return (1.0 - smoothstep(0.0, 0.05, abs(d - 0.18 - t * 0.75))) * (1.0 - t) * (1.0 - t) * smoothstep(0.0, 0.15, t); }
        void main() {
            float d = length(vUv - 0.5) * 2.0;
            gl_FragColor = vec4(vec3(0.6 * vFade * uLight * max(ring(d, fract(uTime / 3.6)), ring(d, fract(uTime / 3.6 + 0.5)))), 1.0);
        }`));
    pulse.position.set(...home).multiplyScalar(1.004);
    pulse.lookAt(pulse.position.clone().multiplyScalar(2));
    globe.add(pulse);

    // A thin breath of light outside the edge, on the lit side only.
    const limb = 1 / Math.sqrt(1 - 1 / CAMERA ** 2);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.ShaderMaterial({
        uniforms: shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */ `varying vec2 vPos; void main() { vPos = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
            uniform float uLight; varying vec2 vPos;
            float noise(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
            void main() {
                float out_ = length(vPos) - ${limb.toFixed(5)};
                if (out_ < -0.01) discard;
                float side = smoothstep(-0.35, 1.0, dot(normalize(vPos), normalize(vec2(-0.55, 0.6))));
                float glow = (exp(-max(out_, 0.0) * 70.0) * 0.3 + exp(-max(out_, 0.0) * 11.0) * 0.085) * side;
                gl_FragColor = vec4(vec3(1.0), max(0.0, glow * uLight + (noise(gl_FragCoord.xy) - 0.5) / 255.0));
            }`,
    }));
    scene.add(halo);

    function moveSignals(time: number) {
        const position = signals.getAttribute("position") as THREE.BufferAttribute;
        const alpha = signals.getAttribute("alpha") as THREE.BufferAttribute;
        routes.forEach(({ phase, period, travel }, i) => {
            const head = ((((time / period + phase) % 1) * period) / travel);
            const live = head < 1 && shared.uDraw.value >= 1;
            alpha.setX(i, live ? Math.min(1, head * 12, (1 - head) * 12) : 0);
            if (live) position.setXYZ(i, ...arcPoint(home, places[i], head));
        });
        position.needsUpdate = true;
        alpha.needsUpdate = true;
    }

    function dispose() {
        scene.traverse((item) => {
            if (item instanceof THREE.Mesh || item instanceof THREE.Points || item instanceof THREE.LineSegments) {
                item.geometry.dispose();
                item.material.dispose();
            }
        });
    }

    return { scene, globe, halo, shared, moveSignals, dispose };
}

export default function Globe({ reduced, onFail }: { reduced: boolean; onFail: () => void }) {
    const host = useRef<HTMLDivElement>(null);
    const homeLabel = useRef<HTMLParagraphElement>(null);
    const tooltip = useRef<HTMLParagraphElement>(null);
    const { market } = useMarket();
    const locale = useRef<string>(market.locale);
    useEffect(() => { locale.current = market.locale; }, [market.locale]);

    useEffect(() => {
        const box = host.current!;
        let renderer: THREE.WebGLRenderer;
        try {
            renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "low-power" });
        } catch {
            onFail();
            return;
        }
        const canvas = renderer.domElement;
        // pan-y: a vertical swipe always scrolls the page, only a sideways one turns the globe.
        canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab";
        renderer.setClearColor(INK, 1);
        box.prepend(canvas);

        const { scene, globe, halo, shared, moveSignals, dispose } = buildScene();
        const limb = 1 / Math.sqrt(1 - 1 / CAMERA ** 2);
        const camera = new THREE.PerspectiveCamera((2 * Math.atan(limb / GLOBE_RADIUS / 2 / CAMERA)) / RAD, 1, 1, 10);
        camera.position.z = CAMERA;
        camera.updateMatrixWorld(); // labels are placed before the first render does this

        let size = 1;
        let yaw = -START.lng * RAD;
        let pitch = START.lat * RAD;
        let spin = 0; // stays still until the arcs are drawn
        const velocity = { yaw: 0, pitch: 0 };
        let drag: { id: number; x: number; y: number; at: number; moved: number } | null = null;
        let pointer: { x: number; y: number; reach: number } | null = null;
        let hovered = -1;
        let dirty = true;
        let previous = 0;

        const spot = new THREE.Vector3();
        /** Canvas position of a surface point, and how squarely it faces the viewer. */
        function locate(place: readonly [number, number, number]) {
            spot.set(...place).applyMatrix4(globe.matrixWorld);
            const front = (spot.x * -spot.x + spot.y * -spot.y + spot.z * (CAMERA - spot.z)) / Math.hypot(spot.x, spot.y, CAMERA - spot.z);
            spot.project(camera);
            return { x: ((spot.x + 1) / 2) * size, y: ((1 - spot.y) / 2) * size, front };
        }

        function pin(el: HTMLElement, x: number, y: number, opacity: number) {
            el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
            el.style.opacity = opacity.toFixed(2);
        }

        function hover(index: number) {
            if (index === hovered) return;
            hovered = index;
            dirty = true;
            if (index >= 0) {
                shared.uHover.value = index;
                const { id, name } = COUNTRIES[index];
                tooltip.current!.firstElementChild!.textContent = new Intl.DisplayNames([locale.current], { type: "region" }).of(id) ?? name;
            }
            gsap.to(shared.uFocus, { value: index >= 0 ? 1 : 0, duration: reduced ? 0 : 0.35, ease: "power2.out", overwrite: true, onUpdate: () => { dirty = true; } });
        }

        function findCountry() {
            if (!pointer || drag) return -1;
            let best = pointer.reach;
            let found = -1;
            places.forEach((place, i) => {
                const { x, y, front } = locate(place);
                // The current country holds on for longer, so it is not lost while the globe slows down.
                const distance = Math.hypot(x - pointer!.x, y - pointer!.y) * (i === hovered ? 0.5 : 1);
                if (front > 0.12 && distance < best) { best = distance; found = i; }
            });
            return found;
        }

        function frame(now: number) {
            const dt = Math.min(0.05, (now - previous) / 1000);
            previous = now;
            if (!reduced) {
                shared.uTime.value += dt;
                spin += ((drag || hovered >= 0 || shared.uDraw.value < 1 ? 0 : 1) - spin) * Math.min(1, dt * (hovered >= 0 ? 9 : 2.5));
                yaw += ((Math.PI * 2) / SECONDS_PER_TURN) * spin * dt;
                if (!drag) {
                    yaw += velocity.yaw * dt;
                    pitch = THREE.MathUtils.clamp(pitch + velocity.pitch * dt, -MAX_PITCH, MAX_PITCH);
                    const glide = Math.exp(-dt * 3.8);
                    velocity.yaw *= glide;
                    velocity.pitch *= glide;
                }
                moveSignals(shared.uTime.value);
            } else if (!dirty) return;
            dirty = false;

            globe.rotation.set(pitch, yaw, 0);
            globe.updateMatrixWorld();
            hover(findCountry());

            const base = locate(home);
            pin(homeLabel.current!, base.x, base.y, THREE.MathUtils.smoothstep(base.front, 0.35, 0.6) * shared.uLight.value * (hovered >= 0 ? 0.35 : 1));
            // Slides to the left of its dot near the right edge, so a phone screen never cuts it off.
            homeLabel.current!.style.transform += ` translateX(${-100 * THREE.MathUtils.clamp((base.x / size - 0.6) * 4, 0, 1)}%)`;
            if (hovered >= 0) {
                const { x, y } = locate(places[hovered]);
                pin(tooltip.current!, x, y, 1);
            } else tooltip.current!.style.opacity = "0";
            renderer.render(scene, camera);
        }

        const at = (event: PointerEvent) => {
            const rect = canvas.getBoundingClientRect();
            return { x: event.clientX - rect.left, y: event.clientY - rect.top, reach: event.pointerType === "mouse" ? HOVER_MOUSE : HOVER_TOUCH };
        };
        const down = (event: PointerEvent) => {
            if (event.button !== 0 || drag) return;
            drag = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, moved: 0 };
            velocity.yaw = velocity.pitch = 0;
            canvas.setPointerCapture(event.pointerId);
            canvas.style.cursor = "grabbing";
        };
        const move = (event: PointerEvent) => {
            dirty = true;
            if (!drag) { if (event.pointerType === "mouse") pointer = at(event); return; }
            if (event.pointerId !== drag.id) return;
            const turn = 1 / (size * GLOBE_RADIUS);
            const dx = (event.clientX - drag.x) * turn;
            const dy = event.pointerType === "mouse" ? (event.clientY - drag.y) * turn : 0;
            const dt = Math.max(0.008, (event.timeStamp - drag.at) / 1000);
            yaw += dx;
            pitch = THREE.MathUtils.clamp(pitch + dy, -MAX_PITCH, MAX_PITCH);
            velocity.yaw = THREE.MathUtils.clamp(velocity.yaw * 0.6 + (dx / dt) * 0.4, -1.2, 1.2);
            velocity.pitch = THREE.MathUtils.clamp(velocity.pitch * 0.6 + (dy / dt) * 0.4, -0.8, 0.8);
            drag = { ...drag, x: event.clientX, y: event.clientY, at: event.timeStamp, moved: drag.moved + Math.abs(dx) + Math.abs(dy) };
        };
        const up = (event: PointerEvent) => {
            if (event.pointerId !== drag?.id) return;
            const held = event.timeStamp - drag.at > 80;
            const tapped = drag.moved * size * GLOBE_RADIUS < 6;
            if (held || tapped || event.type === "pointercancel") velocity.yaw = velocity.pitch = 0;
            // On touch there is no hover: a tap picks a country, or clears it.
            pointer = event.pointerType === "mouse" || (tapped && event.type === "pointerup") ? at(event) : null;
            drag = null;
            dirty = true;
            canvas.style.cursor = "grab";
        };
        const leave = (event: PointerEvent) => { if (event.pointerType === "mouse") { pointer = null; dirty = true; } };
        const lost = (event: Event) => { event.preventDefault(); onFail(); };
        canvas.addEventListener("pointerdown", down);
        canvas.addEventListener("pointermove", move);
        canvas.addEventListener("pointerup", up);
        canvas.addEventListener("pointercancel", up);
        canvas.addEventListener("pointerleave", leave);
        canvas.addEventListener("webglcontextlost", lost);

        const resizer = new ResizeObserver(([{ contentRect }]) => {
            size = contentRect.width;
            const cap = window.matchMedia("(pointer: coarse)").matches ? 1.5 : 2;
            renderer.setPixelRatio(Math.min(window.devicePixelRatio, cap));
            renderer.setSize(size, size, false);
            shared.uPx.value = size * renderer.getPixelRatio();
            dirty = true;
        });
        resizer.observe(box);

        const intro = gsap.timeline({ paused: true })
            .fromTo([globe.scale, halo.scale], { x: 0.9, y: 0.9, z: 0.9 }, { x: 1, y: 1, z: 1, duration: 2.4, ease: "power3.out" }, 0)
            .fromTo(shared.uLight, { value: 0 }, { value: 1, duration: 2.6, ease: "power1.inOut" }, 0)
            .fromTo(shared.uDraw, { value: 0 }, { value: 1, duration: 1.8, ease: "power2.inOut" }, 1.1);
        if (reduced) intro.progress(1);

        const watcher = new IntersectionObserver((entries) => {
            // A fast scroll can deliver several entries at once; only the last one is current.
            const { isIntersecting, intersectionRatio } = entries[entries.length - 1];
            if (intersectionRatio > 0.25 && !reduced) intro.play();
            previous = performance.now();
            dirty = true;
            renderer.setAnimationLoop(isIntersecting ? frame : null);
        }, { threshold: [0, 0.3] });
        watcher.observe(box);

        return () => {
            canvas.removeEventListener("webglcontextlost", lost);
            renderer.setAnimationLoop(null);
            watcher.disconnect();
            resizer.disconnect();
            intro.kill();
            gsap.killTweensOf(shared.uFocus);
            dispose();
            renderer.dispose();
            renderer.forceContextLoss();
            canvas.remove(); // its listeners go with it
        };
    }, [reduced, onFail]);

    const label = "pointer-events-none absolute top-0 left-0 font-mono whitespace-nowrap text-white opacity-0 [text-shadow:0_0_6px_#050505,0_0_2px_#050505]";
    return (
        <div ref={host} aria-hidden="true" className="absolute inset-0 [mask-image:radial-gradient(closest-side,black_86%,transparent)]">
            <p ref={homeLabel} lang="en" className={`${label} text-[10px] tracking-[0.18em] md:text-[11px]`}><span className="block translate-x-2.5 translate-y-3">DA NANG, VIETNAM</span></p>
            <p ref={tooltip} className={`${label} text-xs tracking-wide`}><span className="block -translate-x-1/2 -translate-y-8" /></p>
        </div>
    );
}
