"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { products } from "@/data/collections";
import { outfits } from "@/data/outfits";
import { formatVnd } from "@/lib/format";

// World units are metres. The rail axis is the origin; outfits hang below it.
const SPACING = 0.8; // between two hangers
// Enough hangers for the rail to loop out of sight; a whole number of passes through the tees.
const HANGERS = outfits.length * Math.ceil(6 / outfits.length);
const LOOP = SPACING * HANGERS;
const TOP_WIDTH = 0.6; // the tee's real width sets the photo's scale
const COLLAR_DROP = 0.085; // rail axis to the top of the collar
const RAIL_R = 0.014;
const HOOK_R = 0.027;
const WALL_Z = -0.09;
const SPOT = 18; // steady spotlight intensity
const HALO = 0.07; // steady glow on the wall behind the centre tee
const HALO_Y = -0.3; // height of that glow
const TURN_IN = 0.22; // radians of inward turn per metre away from the centre
const SWIPE_PX = 8; // movement before a press becomes a drag

const wrap = (value: number, size: number) => ((value % size) + size) % size;
const indexAt = (offset: number) => wrap(Math.round(-offset / SPACING), outfits.length);
const findProduct = (slug: string | null) => products.find(product => product.slug === slug);

type Box = { left: number; right: number; top: number; bottom: number }; // 0..1 of the image, top = 0

// Opaque area of a cut-out. skipHook drops the top rows narrower than a tenth of the image: a hanger drawn into the photo.
function opaqueBox(image: HTMLImageElement, skipHook: boolean): Box {
    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(image, 0, 0, size, size);
    const alpha = ctx.getImageData(0, 0, size, size).data;
    const box = { left: size, right: 0, top: -1, bottom: 0 };
    for (let y = 0; y < size; y++) {
        let first = -1;
        let last = -1;
        for (let x = 0; x < size; x++)
            if (alpha[(y * size + x) * 4 + 3] > 128) {
                if (first < 0) first = x;
                last = x;
            }
        if (first < 0 || (box.top < 0 && skipHook && last - first < size / 10)) continue;
        if (box.top < 0) box.top = y + 1; // one row of margin under the cut
        box.left = Math.min(box.left, first);
        box.right = Math.max(box.right, last + 1);
        box.bottom = y + 1;
    }
    return { left: box.left / size, right: box.right / size, top: Math.max(box.top, 0) / size, bottom: box.bottom / size };
}

// Wire hanger: the hook wraps the rail, turned at an angle like a real one so its curl reads from the front.
// The shoulders sit behind the top.
function hangerGeometry() {
    const hook: THREE.Vector3[] = [];
    const turn = THREE.MathUtils.degToRad(35);
    for (let a = -150; a <= 90; a += 10) {
        const r = THREE.MathUtils.degToRad(a);
        const across = HOOK_R * Math.sin(r);
        hook.push(new THREE.Vector3(across * Math.sin(turn), HOOK_R * Math.cos(r), across * Math.cos(turn)));
    }
    hook.push(new THREE.Vector3(0.006, -0.032, 0.016), new THREE.Vector3(0, -0.062, 0.004), new THREE.Vector3(0, -0.092, -0.004));
    const neck = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hook), 48, 0.0034, 8);

    const body = new THREE.CurvePath<THREE.Vector3>();
    const corners = [[0, -0.092], [0.205, -0.138], [0.21, -0.155], [-0.21, -0.155], [-0.205, -0.138], [0, -0.092]];
    for (let i = 1; i < corners.length; i++)
        body.add(new THREE.LineCurve3(new THREE.Vector3(corners[i - 1][0], corners[i - 1][1], -0.004), new THREE.Vector3(corners[i][0], corners[i][1], -0.004)));
    return [neck, new THREE.TubeGeometry(body, 32, 0.0028, 6)];
}

type Hung = { group: THREE.Group; angle: number; spin: number; twist: number; twistSpin: number; length: number; base: number };

export default function WallLight() {
    const [index, setIndex] = useState(0);
    const [lit, setLit] = useState(false);
    const rootRef = useRef<HTMLElement>(null);
    const stageRef = useRef<HTMLDivElement>(null);
    const stepRef = useRef<(direction: 1 | -1) => void>(() => {});

    useEffect(() => {
        const root = rootRef.current;
        const stage = stageRef.current;
        if (!root || !stage) return;

        const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 0.85;
        renderer.domElement.setAttribute("aria-hidden", "true");
        renderer.domElement.className = "absolute inset-0 h-full w-full";
        stage.prepend(renderer.domElement);

        const scene = new THREE.Scene();
        const pmrem = new THREE.PMREMGenerator(renderer);
        const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        scene.environment = environment;
        scene.environmentIntensity = 0.12;

        const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
        const disposables: { dispose: () => void }[] = [pmrem, environment];
        const keep = <T extends { dispose: () => void }>(item: T) => {
            disposables.push(item);
            return item;
        };

        // Matte black wall: only the spotlight's pool and the shadows show on it. A soft glow painted on the wall
        // (emissive, so it never lights the tees) sits behind the centre tee and lifts a black tee off the black wall.
        const halo = document.createElement("canvas");
        halo.width = 512; // 64 px per metre over the 8 x 4 m wall
        halo.height = 256;
        const haloCtx = halo.getContext("2d")!;
        const [hx, hy] = [256, 128 - (HALO_Y + 0.6) * 64];
        const glow = haloCtx.createRadialGradient(hx, hy, 0, hx, hy, 46);
        glow.addColorStop(0, "rgba(255,244,230,1)");
        glow.addColorStop(0.45, "rgba(255,244,230,0.45)");
        glow.addColorStop(1, "rgba(255,244,230,0)");
        haloCtx.fillStyle = "#000";
        haloCtx.fillRect(0, 0, 512, 256);
        haloCtx.setTransform(1, 0, 0, 1.25, 0, -hy * 0.25); // a little taller than wide
        haloCtx.fillStyle = glow;
        haloCtx.fillRect(0, 0, 512, 256 / 1.25 + hy);
        const haloMap = keep(new THREE.CanvasTexture(halo));
        haloMap.colorSpace = THREE.SRGBColorSpace;
        const wallMaterial = keep(new THREE.MeshStandardMaterial({ color: "#1c1c1c", roughness: 1, emissive: "#ffffff", emissiveMap: haloMap, emissiveIntensity: 0 }));
        const wall = new THREE.Mesh(keep(new THREE.PlaneGeometry(8, 4)), wallMaterial);
        wall.position.set(0, -0.6, WALL_Z);
        wall.receiveShadow = true;
        scene.add(wall);

        // Rail, with brackets into the wall every 1.2 m
        const metal = keep(new THREE.MeshStandardMaterial({ color: "#c9c9c9", metalness: 1, roughness: 0.28 }));
        const rail = new THREE.Mesh(keep(new THREE.CylinderGeometry(RAIL_R, RAIL_R, 8, 24)), metal);
        rail.rotation.z = Math.PI / 2;
        rail.castShadow = true;
        scene.add(rail);
        const bracketGeometry = keep(new THREE.CylinderGeometry(0.006, 0.006, -WALL_Z, 12));
        for (let x = -3.6; x <= 3.6; x += 1.2) {
            const bracket = new THREE.Mesh(bracketGeometry, metal);
            bracket.rotation.x = Math.PI / 2;
            bracket.position.set(x, 0, WALL_Z / 2);
            bracket.castShadow = true;
            scene.add(bracket);
        }

        // Wall lamp above the rail
        const lamp = new THREE.Mesh(keep(new THREE.BoxGeometry(0.22, 0.035, 0.06)), keep(new THREE.MeshStandardMaterial({ color: "#111", roughness: 0.6 })));
        lamp.position.set(0, 0.32, WALL_Z + 0.03);
        const lensMaterial = keep(new THREE.MeshBasicMaterial());
        lensMaterial.color.setScalar(0.2);
        const lens = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.2, 0.05)), lensMaterial);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(0, 0.302, WALL_Z + 0.03);
        scene.add(lamp, lens);

        // Light beam: an open cone of faint additive haze from the lamp, strongest near the lamp and along its axis.
        const beamMaterial = keep(
            new THREE.ShaderMaterial({
                uniforms: { uLevel: { value: 0 } },
                transparent: true,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
                side: THREE.DoubleSide,
                vertexShader: `
                    varying float vHeight;
                    varying float vFacing;
                    void main() {
                        vHeight = uv.y;
                        vec4 view = modelViewMatrix * vec4(position, 1.0);
                        vFacing = abs(dot(normalize(normalMatrix * normal), normalize(-view.xyz)));
                        gl_Position = projectionMatrix * view;
                    }`,
                fragmentShader: `
                    uniform float uLevel;
                    varying float vHeight;
                    varying float vFacing;
                    void main() {
                        float alpha = uLevel * 0.05 * pow(vHeight, 1.6) * pow(vFacing, 2.5);
                        gl_FragColor = vec4(vec3(1.0, 0.96, 0.9) * alpha, alpha);
                    }`,
            }),
        );
        const beam = new THREE.Mesh(keep(new THREE.ConeGeometry(0.62, 1.15, 48, 1, true)), beamMaterial);
        beam.position.set(0, 0.3 - 1.15 / 2, 0.06);
        scene.add(beam);

        const spot = new THREE.SpotLight("#fff4e6", 0, 3.5, 0.55, 0.65, 1.4);
        spot.position.set(0, 0.95, 0.75);
        spot.target.position.set(0, -0.3, WALL_Z);
        spot.castShadow = true;
        spot.shadow.mapSize.set(1024, 1024);
        spot.shadow.bias = -0.0004;
        spot.shadow.normalBias = 0.01;
        spot.shadow.radius = 6; // soft edges: a spot through haze, not a cut-out
        scene.add(spot, spot.target, new THREE.AmbientLight("#ffffff", 0.06));

        // Rack motion: offset slides every hanger along the rail.
        let offset = 0;
        let velocity = 0;
        let target = 0;
        let drag: { id: number; x: number; y: number; start: number; active: boolean; lastT: number } | null = null;
        let disposed = false;
        let committed = indexAt(offset);
        let lightStart = -1;
        let bloomStart = -1;
        let dimFrom = 0;
        let bloomFrom = 0;
        let initial = true;
        let inView = false;
        let frame = 0;
        let last = performance.now();

        // Outfits: photo cut-outs on planes, hung under a real hanger.
        const [neckGeometry, bodyGeometry] = hangerGeometry().map(keep);
        const loader = new THREE.TextureLoader();
        const images = new Map<string, Promise<THREE.Texture>>();
        const load = (url: string) => {
            if (!images.has(url)) images.set(url, loader.loadAsync(url).then(texture => {
                if (disposed) texture.dispose();
                else keep(texture);
                return texture;
            }));
            return images.get(url)!;
        };
        const photo = (source: THREE.Texture, box: Box, scale: number, collarTop: number, z: number) => {
            const texture = keep(source.clone());
            texture.colorSpace = THREE.SRGBColorSpace;
            texture.anisotropy = 4;
            texture.repeat.set(box.right - box.left, box.bottom - box.top);
            texture.offset.set(box.left, 1 - box.bottom);
            const width = (box.right - box.left) * scale;
            const height = (box.bottom - box.top) * scale;
            const mesh = new THREE.Mesh(
                keep(new THREE.PlaneGeometry(width, height)),
                keep(new THREE.MeshLambertMaterial({ map: texture, transparent: true, alphaTest: 0.02, side: THREE.DoubleSide })),
            );
            // Shadows follow the garment's outline, not the plane.
            mesh.customDepthMaterial = keep(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: texture, alphaTest: 0.5 }));
            mesh.castShadow = true;
            mesh.position.set(((box.left + box.right) / 2 - 0.5) * scale, -COLLAR_DROP - ((box.top + box.bottom) / 2 - collarTop) * scale, z);
            return mesh;
        };

        const hung: Hung[] = Array.from({ length: HANGERS }, (_, i) => {
            const outfit = outfits[i % outfits.length];
            const group = new THREE.Group();
            const neck = new THREE.Mesh(neckGeometry, metal);
            const body = new THREE.Mesh(bodyGeometry, metal);
            neck.castShadow = body.castShadow = true;
            group.add(neck, body);
            scene.add(group);

            load(outfit.topImage).then(top => {
                if (disposed) return;
                const topBox = opaqueBox(top.image as HTMLImageElement, true);
                group.add(photo(top, topBox, TOP_WIDTH / (topBox.right - topBox.left), topBox.top, 0));
                start();
            }).catch(() => {}); // a missing photo leaves the empty hanger

            return { group, angle: 0, spin: 0, twist: 0, twistSpin: 0, length: 0.6 + (i % 3) * 0.05, base: i * SPACING };
        });

        const resize = () => {
            const { clientWidth: w, clientHeight: h } = stage;
            if (!w || !h) return;
            renderer.setSize(w, h, false);
            camera.aspect = w / h;
            // Fill the frame with the centre tee: lamp to hem in height, a slice of each neighbour across.
            const fit = 1 / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
            camera.position.set(0, 0.12, Math.max(1.0 * fit, (0.95 * fit) / camera.aspect));
            camera.lookAt(0, -0.2, 0);
            camera.updateProjectionMatrix();
        };
        const metresPerPixel = () => (2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect) / stage.clientWidth;

        const goTo = (next: number) => {
            target = next;
            const nextIndex = indexAt(next);
            if (nextIndex !== committed) {
                committed = nextIndex;
                initial = false;
                if (motion.matches) {
                    setIndex(committed);
                    setLit(true);
                } else {
                    dimFrom = spot.intensity / SPOT;
                    lightStart = performance.now();
                    bloomStart = -1;
                    setLit(false);
                }
            }
            start();
        };
        stepRef.current = direction => {
            if (lightStart < 0) return;
            goTo(Math.round(target / SPACING) * SPACING - direction * SPACING);
        };

        const tick = (now: number) => {
            const elapsed = THREE.MathUtils.clamp((now - last) / 1000, 0, 1 / 20);
            const steps = Math.max(1, Math.ceil(elapsed * 120));
            const dt = elapsed / steps;
            last = now;
            const reduced = motion.matches;
            let busy = Boolean(drag?.active);

            for (let step = 0; step < steps; step++) {
                const before = velocity;
                if (drag?.active) {
                    if (now - drag.lastT > 50) velocity *= Math.exp(-25 * dt);
                } else {
                    if (reduced) {
                        offset = target;
                        velocity = 0;
                    } else {
                        // Damped spring onto the chosen hanger.
                        velocity += (40 * (target - offset) - 13 * velocity) * dt;
                        offset += velocity * dt;
                        if (Math.abs(target - offset) < 1e-4 && Math.abs(velocity) < 1e-3) {
                            offset = target;
                            velocity = 0;
                        } else busy = true;
                    }
                }
                const acceleration = THREE.MathUtils.clamp((velocity - before) / Math.max(dt, 1e-3), -12, 12);

                for (const item of hung) {
                    const x = wrap(item.base + offset + LOOP / 2, LOOP) - LOOP / 2;
                    item.group.position.x = x;
                    // Side outfits turn in towards the centre for depth.
                    const turnIn = THREE.MathUtils.clamp(-x * TURN_IN, -0.25, 0.25);
                    if (reduced) {
                        item.group.rotation.set(0, turnIn, 0);
                        continue;
                    }
                    // Pendulum hanging from the hook: the rail accelerates, the outfit lags behind.
                    const g = 9.8 / item.length;
                    item.spin += (-g * Math.sin(item.angle) - 4 * item.spin - (0.3 * acceleration / item.length) * Math.cos(item.angle)) * dt;
                    item.angle = THREE.MathUtils.clamp(item.angle + item.spin * dt, -0.12, 0.12);
                    // The hook turns a little on the rail when moved, then settles.
                    item.twistSpin += (-20 * item.twist - 6 * item.twistSpin - velocity * 0.35) * dt;
                    item.twist = THREE.MathUtils.clamp(item.twist + item.twistSpin * dt, -0.1, 0.1);
                    item.group.rotation.set(0, turnIn + item.twist, item.angle);
                    if (Math.abs(item.angle) + Math.abs(item.spin) + Math.abs(item.twist) + Math.abs(item.twistSpin) > 2e-4) busy = true;
                }
            }

            if (lightStart >= 0) {
                const elapsedMs = now - lightStart;
                const near = elapsedMs >= 200 && Math.abs(target - offset) <= 0.04;
                const ready = !drag?.active && (elapsedMs >= 450 || near);
                if (bloomStart < 0 && (initial || reduced || ready)) {
                    bloomStart = now;
                    bloomFrom = initial ? 0 : 0.2;
                    setIndex(committed);
                    setLit(true);
                }

                let level = 1;
                if (reduced) {
                    bloomStart = now - 540;
                } else if (bloomStart < 0) {
                    level = THREE.MathUtils.lerp(dimFrom, 0.2, THREE.MathUtils.smoothstep(elapsedMs, 0, 140));
                    busy = true;
                } else {
                    const t = now - bloomStart;
                    const rise = initial ? 120 : 90;
                    const settle = initial ? 420 : 380;
                    const peak = initial ? 1.25 : 1.3;
                    if (t < rise) {
                        level = THREE.MathUtils.lerp(peak, bloomFrom, (1 - t / rise) ** 3);
                    } else if (t < rise + settle) {
                        level = 1 + (peak - 1) * (1 - (t - rise) / settle) ** 3;
                    }
                    if (t < rise + settle) busy = true;
                }
                spot.intensity = SPOT * level;
                lensMaterial.color.setScalar(0.2 + 0.8 * Math.min(level, 1.15));
                wallMaterial.emissiveIntensity = HALO * level;
                beamMaterial.uniforms.uLevel.value = level;
            }
            renderer.render(scene, camera);
            // Render only while something moves: a still rack costs nothing.
            frame = busy && inView ? requestAnimationFrame(tick) : 0;
        };

        function start() {
            if (disposed || frame) return;
            last = performance.now();
            frame = requestAnimationFrame(tick);
        }

        const onPointerDown = (event: PointerEvent) => {
            if (lightStart < 0 || !event.isPrimary || event.button !== 0) return;
            drag = { id: event.pointerId, x: event.clientX, y: event.clientY, start: offset, active: false, lastT: event.timeStamp };
        };
        const onPointerMove = (event: PointerEvent) => {
            if (drag?.id !== event.pointerId) return;
            const dx = event.clientX - drag.x;
            if (!drag.active) {
                if (Math.hypot(dx, event.clientY - drag.y) < SWIPE_PX) return;
                if (Math.abs(event.clientY - drag.y) > Math.abs(dx)) {
                    drag = null;
                    return;
                }
                drag.active = true;
                drag.start = offset;
                drag.x = event.clientX;
                stage.setPointerCapture(event.pointerId);
                start();
                return;
            }
            const next = drag.start + (event.clientX - drag.x) * metresPerPixel();
            const dt = Math.max((event.timeStamp - drag.lastT) / 1000, 1e-3);
            velocity = THREE.MathUtils.lerp(velocity, (next - offset) / dt, 0.4);
            offset = next;
            drag.lastT = event.timeStamp;
        };
        const onPointerEnd = (event: PointerEvent) => {
            if (drag?.id !== event.pointerId) return;
            const { active, lastT } = drag;
            drag = null;
            if (!active) return;
            // Throw: carry the release speed (unless the finger stopped first), land on the nearest hanger.
            if (event.timeStamp - lastT > 80) velocity = 0;
            const current = Math.round(offset / SPACING);
            const projected = Math.round((offset + velocity * 0.18) / SPACING);
            goTo(THREE.MathUtils.clamp(projected, current - 2, current + 2) * SPACING);
        };
        const onKeyDown = (event: KeyboardEvent) => {
            if (!inView || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
            if (event.target instanceof Element && event.target.closest("input, textarea, select")) return;
            if (event.key === "ArrowRight") stepRef.current(1);
            if (event.key === "ArrowLeft") stepRef.current(-1);
        };

        const observer = new IntersectionObserver(
            ([entry]) => {
                inView = entry.isIntersecting;
                if (inView && entry.intersectionRatio >= 0.35 && lightStart < 0) {
                    lightStart = performance.now();
                }
                if (inView) start();
            },
            { threshold: [0, 0.35] },
        );
        const sizeObserver = new ResizeObserver(() => {
            resize();
            start();
        });

        resize();
        observer.observe(root);
        sizeObserver.observe(stage);
        stage.addEventListener("pointerdown", onPointerDown);
        stage.addEventListener("pointermove", onPointerMove);
        stage.addEventListener("pointerup", onPointerEnd);
        stage.addEventListener("pointercancel", onPointerEnd);
        window.addEventListener("keydown", onKeyDown);

        return () => {
            cancelAnimationFrame(frame);
            disposed = true;
            observer.disconnect();
            sizeObserver.disconnect();
            stage.removeEventListener("pointerdown", onPointerDown);
            stage.removeEventListener("pointermove", onPointerMove);
            stage.removeEventListener("pointerup", onPointerEnd);
            stage.removeEventListener("pointercancel", onPointerEnd);
            window.removeEventListener("keydown", onKeyDown);
            stepRef.current = () => {};
            disposables.forEach(item => item.dispose());
            renderer.dispose();
            renderer.domElement.remove();
        };
    }, []);

    const pieces = [
        { product: findProduct(outfits[index].topSlug), action: "Xem áo" },
    ].flatMap(({ product, action }) => (product ? [{ product, action }] : []));

    return (
        <section
            ref={rootRef}
            id="outfits"
            aria-label="Rack áo"
            className="border-grid-b grid min-h-[100dvh] grid-rows-[65dvh_auto] bg-background lg:h-[100dvh] lg:grid-cols-[64fr_36fr] lg:grid-rows-1"
        >
            <div ref={stageRef} className="relative cursor-grab touch-pan-y overflow-hidden bg-background select-none active:cursor-grabbing">
                {/* The wall only exists inside the light; its edge melts into the page */}
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_40%,transparent_40%,rgba(5,5,5,0.6)_78%,#050505_100%)]"
                />
            </div>

            <div className="flex flex-col justify-between gap-4 px-4 py-4 md:px-6 lg:border-l lg:border-white/10 lg:px-10 lg:pt-32 lg:pb-16">
                <div className="flex items-center justify-between gap-4">
                    <p className="font-mono text-sm tracking-widest text-white/70" aria-live="polite">
                        {String(index + 1).padStart(2, "0")} / {String(outfits.length).padStart(2, "0")}
                    </p>
                    <p className="font-mono text-xs text-white/60">Kéo để đổi áo</p>
                    <div className="flex gap-2">
                        {([-1, 1] as const).map(direction => (
                            <button
                                key={direction}
                                type="button"
                                onClick={() => stepRef.current(direction)}
                                aria-label={direction < 0 ? "Áo trước" : "Áo tiếp theo"}
                                className="flex h-11 w-11 cursor-pointer items-center justify-center border border-white/20 text-white transition-colors hover:border-white hover:bg-white hover:text-black focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                            >
                                {direction < 0 ? <ArrowLeft size={18} aria-hidden="true" /> : <ArrowRight size={18} aria-hidden="true" />}
                            </button>
                        ))}
                    </div>
                </div>

                <div className={`grid gap-4 transition-opacity duration-200 motion-reduce:transition-none lg:gap-8 ${lit ? "opacity-100" : "opacity-0"}`}>
                    {pieces.map(({ product, action }) => (
                        <div key={product.id} className="grid gap-3 lg:gap-5">
                            <div className="flex items-end justify-between gap-4 lg:block">
                                <h2 className="text-balance text-xl leading-none text-white md:text-3xl lg:text-4xl xl:text-5xl">{product.name}</h2>
                                <p className="shrink-0 font-mono text-sm text-white/80 lg:mt-5 lg:text-base">{formatVnd(product.priceVnd)}</p>
                            </div>
                            <Link
                                href={`/collections/${product.collectionSlug}/${product.slug}`}
                                className="flex min-h-12 items-center justify-center bg-white px-6 font-mono text-sm tracking-widest text-black uppercase transition-[background-color,transform] duration-200 hover:bg-zinc-300 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                            >
                                {action}
                            </Link>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}
