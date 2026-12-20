"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ArrowUpRight, ChevronLeft, ChevronRight, Pointer } from "lucide-react";
import { products } from "@/data/collections";
import { outfits } from "@/data/outfits";
import { Price, useMarket } from "@/components/Market";
import "./WallLight.css";

// World units are metres. The rail axis is the origin; outfits hang below it.
const SPACING = 0.8; // between two hangers
// Enough hangers for the rail to loop out of sight; a whole number of passes through the tees.
const HANGERS = outfits.length * Math.ceil(6 / outfits.length);
const LOOP = SPACING * HANGERS;
const TOP_WIDTH = 0.6; // the tee's real width sets the photo's scale
const COLLAR_DROP = 0.078; // rail axis to the top of the collar
const RAIL_R = 0.008;
const HOOK_R = 0.022;
const WIRE_R = 0.002;
const WALL_Z = -0.059;
const SPOT = 13;
const SWIPE_PX = 8; // movement before a press becomes a drag
const BACK_Z = -0.03; // the back photo sits in front of the hanger body once turned round

const wrap = (value: number, size: number) => ((value % size) + size) % size;
const indexAt = (offset: number) => wrap(Math.round(-offset / SPACING), outfits.length);
const findProduct = (slug: string | null) => products.find(product => product.slug === slug);

// Rest the inside of the hook on the rail. The open end curves behind it.
function hangerGeometry() {
    const hook: THREE.Vector3[] = [];
    const turn = THREE.MathUtils.degToRad(46);
    const centreY = RAIL_R + WIRE_R - HOOK_R;
    for (let a = -125; a <= 120; a += 5) {
        const r = THREE.MathUtils.degToRad(a);
        const across = HOOK_R * Math.sin(r);
        hook.push(new THREE.Vector3(across * Math.sin(turn), centreY + HOOK_R * Math.cos(r), across * Math.cos(turn)));
    }
    hook.push(new THREE.Vector3(0.003, -0.035, 0.002), new THREE.Vector3(0, -0.045, -0.008), new THREE.Vector3(0, -0.066, -0.008));
    const neck = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hook), 56, WIRE_R, 12);
    const tip = new THREE.SphereGeometry(WIRE_R, 12, 8).translate(...hook[0].toArray());
    const socket = new THREE.CylinderGeometry(0.004, 0.005, 0.008, 20).translate(0, -0.059, -0.008);

    // Keep the front bevel behind the photographed collar.
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.064);
    shape.bezierCurveTo(0.016, -0.064, 0.03, -0.078, 0.055, -0.088);
    shape.lineTo(0.194, -0.147);
    shape.quadraticCurveTo(0.215, -0.158, 0.198, -0.168);
    shape.lineTo(0.055, -0.098);
    shape.bezierCurveTo(0.03, -0.088, 0.016, -0.074, 0, -0.074);
    shape.bezierCurveTo(-0.016, -0.074, -0.03, -0.088, -0.055, -0.098);
    shape.lineTo(-0.198, -0.168);
    shape.quadraticCurveTo(-0.215, -0.158, -0.194, -0.147);
    shape.lineTo(-0.055, -0.088);
    shape.bezierCurveTo(-0.03, -0.078, -0.016, -0.064, 0, -0.064);
    const body = new THREE.ExtrudeGeometry(shape, {
        depth: 0.01, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 3,
    }).translate(0, 0, -0.013);
    return [mergeGeometries([neck, tip, socket]), body];
}

function shirtGeometry(height: number, collar = true) {
    const geometry = new THREE.PlaneGeometry(TOP_WIDTH, height, 96, 64);
    const { position, uv } = geometry.attributes;
    const colors = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
    for (let i = 0; i < position.count; i++) {
        // Concentrate vertices at the neckline without stretching the photo.
        const u = uv.getX(i) * 2 - 1;
        const x = TOP_WIDTH / 2 * (0.22 * u + 0.78 * u ** 3);
        const drop = height * (1 - uv.getY(i)) ** 2;
        // The back panel sits behind the hanger inside the front collar seam.
        const radius = Math.hypot(x / 0.042, drop / 0.045);
        const inside = collar ? 1 - THREE.MathUtils.smoothstep(radius, 0.8, 0.95) : 0;
        position.setXYZ(i, x, height / 2 - drop, -0.024 * inside);
        uv.setXY(i, x / TOP_WIDTH + 0.5, 1 - drop / height);
        const shade = 1 - inside * 0.48;
        colors.setXYZ(i, shade, shade, shade);
    }
    geometry.setAttribute("color", colors);
    return geometry;
}

type Hung = {
    group: THREE.Group; base: number;
    /** Hanger body and photos: flattened mid-turn so the flat tee keeps the hanger hidden. */
    card: THREE.Group;
    /** Turn around the hook, 0 = front, PI = back. */
    flip: number; flipSpin: number; flipTarget: number; hasBack: boolean;
};

function RackSign() {
    const signRef = useRef<HTMLSpanElement>(null);

    useEffect(() => {
        const sign = signRef.current!;
        const letters = sign.querySelector("span")!;
        const sparks = sign.querySelectorAll("i");
        const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
        let visible = false;
        let timer = 0;

        function shortCircuit() {
            letters.animate([
                { opacity: 1, offset: 0 },
                { opacity: 0.12, offset: 0.08 },
                { opacity: 0.85, offset: 0.21 },
                { opacity: 0.06, offset: 0.35 },
                { opacity: 0.1, offset: 0.6 },
                { opacity: 1, offset: 0.72 },
                { opacity: 0.76, offset: 0.8 },
                { opacity: 1, offset: 1 },
            ], 480);

            // One faulty contact per burst. Streaks follow the velocity of each falling spark.
            const origin = [6, 24, 45, 64, 79, 94][Math.floor(Math.random() * 6)];
            sparks.forEach(spark => {
                spark.style.left = origin + "%";
                const vx = (Math.random() - 0.5) * 6;
                const vy = Math.random() * 2.4 - 1.8;
                const life = 0.46 + Math.random() * 0.36;
                const frames = Array.from({ length: 13 }, (_, i) => {
                    const t = life * i / 12;
                    const y = vy * t + 7 * t * t;
                    const angle = Math.atan2(vy + 14 * t, vx);
                    return {
                        transform: `translate(${vx * t}em, ${y}em) rotate(${angle}rad) scaleX(${0.4 + t})`,
                        opacity: Math.min(1, (12 - i) / 6),
                    };
                });
                spark.animate(frames, { delay: 140 + Math.random() * 95, duration: life * 1000 });
            });
        }

        function sync() {
            window.clearTimeout(timer);
            if (visible && !document.hidden && !motion.matches) {
                timer = window.setTimeout(() => {
                    shortCircuit();
                    sync();
                }, 5000 + Math.random() * 1000);
            } else {
                sign.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
            }
        }
        const observer = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            sync();
        });
        observer.observe(sign);
        motion.addEventListener("change", sync);
        document.addEventListener("visibilitychange", sync);
        return () => {
            observer.disconnect();
            window.clearTimeout(timer);
            motion.removeEventListener("change", sync);
            document.removeEventListener("visibilitychange", sync);
        };
    }, []);

    return (
        <span ref={signRef} className="rack-wordmark font-display font-black tracking-tighter" aria-hidden="true">
            <span>INNOIR</span>
            {Array.from({ length: 12 }, (_, i) => <i key={i} />)}
        </span>
    );
}

export default function WallLight() {
    const [index, setIndex] = useState(0);
    const [lit, setLit] = useState(false);
    const [back, setBack] = useState(false);
    const stageRef = useRef<HTMLDivElement>(null);
    const stepRef = useRef<(direction: 1 | -1) => void>(() => {});

    useEffect(() => {
        const stage = stageRef.current;
        if (!stage) return;

        const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
        renderer.setPixelRatio(THREE.MathUtils.clamp(window.devicePixelRatio, 1.5, 2));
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

        // The transparent wall catches the moving shadows over the CSS stage lights.
        const wall = new THREE.Mesh(keep(new THREE.PlaneGeometry(8, 4)), keep(new THREE.ShadowMaterial({ opacity: 0.76, depthWrite: false })));
        // No depth: a tee turning on its hook swings past the wall plane instead of being cut by it.
        wall.position.set(0, -0.6, WALL_Z);
        wall.receiveShadow = true;
        scene.add(wall);

        // Offset the brackets so a resting hook never overlaps a mount.
        const metal = keep(new THREE.MeshStandardMaterial({ color: "#484848", metalness: 0.82, roughness: 0.38 }));
        const rail = new THREE.Mesh(keep(new THREE.CylinderGeometry(RAIL_R, RAIL_R, 8, 24)), metal);
        rail.rotation.z = Math.PI / 2;
        rail.receiveShadow = true;
        scene.add(rail);
        const bracketGeometry = keep(new THREE.CylinderGeometry(0.006, 0.006, -WALL_Z, 12));
        for (let x = -3.6; x <= 3.6; x += 2 * SPACING) {
            const bracket = new THREE.Mesh(bracketGeometry, metal);
            bracket.rotation.x = Math.PI / 2;
            bracket.position.set(x, 0, WALL_Z / 2);
            bracket.castShadow = true;
            scene.add(bracket);
        }

        const spot = new THREE.SpotLight("#ffffff", 0, 3.5, 0.64, 0.65, 1.4);
        spot.position.set(-0.06, 0.74, 1.08);
        spot.target.position.set(0, -0.3, WALL_Z);
        spot.castShadow = true;
        spot.shadow.mapSize.set(1024, 1024);
        spot.shadow.bias = -0.0004;
        spot.shadow.normalBias = 0.01;
        spot.shadow.radius = 2;
        scene.add(spot, spot.target, new THREE.AmbientLight("#ffffff", 0.48));

        // Rack motion: offset slides every hanger along the rail.
        let offset = 0;
        let velocity = 0;
        let target = 0;
        let drag: { id: number; x: number; y: number; start: number; active: boolean; lastT: number } | null = null;
        let disposed = false;
        let committed = indexAt(offset);
        let changeElapsed = -1;
        let changeFrom = 1;
        let lightStart = -1;
        let inView = false;
        let visibleEnough = false;
        let flickerTimer = 0;
        let flickerStart = -1;

        function resetFlicker() {
            window.clearTimeout(flickerTimer);
            flickerTimer = 0;
            flickerStart = -1;
        }

        function onVisibilityChange() {
            changeElapsed = -1;
            resetFlicker();
            if (inView && !document.hidden) start();
        }
        let frame = 0;
        let last = performance.now();

        // Outfits: photo cut-outs on planes, hung under a real hanger.
        const [neckGeometry, bodyGeometry] = hangerGeometry().map(keep);
        const steel = keep(new THREE.MeshStandardMaterial({
            color: "#909296", metalness: 0.95, roughness: 0.24, envMap: environment, envMapIntensity: 0.6,
        }));
        const matteBlack = keep(new THREE.MeshStandardMaterial({ color: "#111111", roughness: 0.76 }));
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
        const photo = (texture: THREE.Texture, side: THREE.Side, collar = true) => {
            texture.colorSpace = THREE.SRGBColorSpace;
            texture.anisotropy = 8;
            const { width, height } = texture.image as HTMLImageElement;
            const h = TOP_WIDTH * height / width;
            const mesh = new THREE.Mesh(
                keep(shirtGeometry(h, collar)),
                // The mockup already contains fabric lighting. Preserve the original seam
                // and leave headroom for the key light without filmic highlight compression.
                // Edges are decontaminated in the image files, so soft alpha blends without a halo.
                keep(new THREE.MeshLambertMaterial({
                    map: texture, color: "#bdbdbd", vertexColors: true, toneMapped: false,
                    transparent: true, alphaTest: 0.02, side,
                })),
            );
            mesh.castShadow = true;
            mesh.position.y = -COLLAR_DROP - h / 2;
            return mesh;
        };

        const hung: Hung[] = Array.from({ length: HANGERS }, (_, i) => {
            const outfit = outfits[i % outfits.length];
            const group = new THREE.Group();
            const neck = new THREE.Mesh(neckGeometry, steel);
            const body = new THREE.Mesh(bodyGeometry, matteBlack);
            neck.castShadow = body.castShadow = true;
            const card = new THREE.Group();
            card.add(body);
            group.add(neck, card);
            scene.add(group);

            const item: Hung = {
                group, card, base: i * SPACING,
                flip: 0, flipSpin: 0, flipTarget: 0, hasBack: false,
            };
            const backImage = findProduct(outfit.topSlug)?.images[1];

            load(outfit.topImage).then(top => {
                if (disposed) return;
                card.add(photo(top, backImage ? THREE.FrontSide : THREE.DoubleSide));
                start();
            }).catch(() => {}); // a missing photo leaves the empty hanger
            if (backImage) load(backImage).then(texture => {
                if (disposed) return;
                const back = photo(texture, THREE.FrontSide, false); // seen from behind: no collar opening
                back.rotation.y = Math.PI;
                back.position.z = BACK_Z;
                card.add(back);
                item.hasBack = true;
                start();
            }).catch(() => {}); // no back photo: the tee simply does not turn

            return item;
        });

        const centre = () => hung.reduce((a, b) => Math.abs(b.group.position.x) < Math.abs(a.group.position.x) ? b : a);
        const flip = (item: Hung) => {
            if (!item.hasBack) return;
            item.flipTarget = item.flipTarget ? 0 : Math.PI;
            if (item === centre()) setBack(item.flipTarget !== 0);
            start();
        };

        const resize = () => {
            const { clientWidth: w, clientHeight: h } = stage;
            if (!w || !h) return;
            renderer.setSize(w, h, false);
            camera.aspect = w / h;
            const fit = 1 / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
            camera.position.set(0, -0.155, fit * Math.max(0.96, 0.76 / camera.aspect));
            camera.lookAt(0, -0.155, 0);
            camera.updateProjectionMatrix();
        };
        const raycaster = new THREE.Raycaster();
        const pointer = new THREE.Vector2();
        const metresPerPixel = () => (2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect) / stage.clientWidth;

        // Start with the input, not the spring's arrival. Repeated steps continue
        // from the current brightness without jumping back to full light.
        const beginChange = () => {
            resetFlicker();
            changeFrom = spot.intensity / SPOT;
            changeElapsed = motion.matches ? -1 : 0;
            start();
        };
        stepRef.current = direction => {
            if (lightStart < 0) return;
            target = Math.round(target / SPACING) * SPACING - direction * SPACING;
            beginChange();
        };

        const tick = (now: number) => {
            const elapsed = THREE.MathUtils.clamp((now - last) / 1000, 0, 1 / 20);
            const steps = Math.max(1, Math.ceil(elapsed * 120));
            const dt = elapsed / steps;
            last = now;
            const reduced = motion.matches;
            let busy = Boolean(drag?.active);

            for (let step = 0; step < steps; step++) {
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

                for (const item of hung) {
                    const x = wrap(item.base + offset + LOOP / 2, LOOP) - LOOP / 2;
                    item.group.position.x = x;
                    if (reduced) item.flip = item.flipTarget;
                    else {
                        // Turning round on the hook: critically damped, so it stops without a wobble.
                        item.flipSpin += (60 * (item.flipTarget - item.flip) - 16 * item.flipSpin) * dt;
                        item.flip += item.flipSpin * dt;
                        if (Math.abs(item.flipTarget - item.flip) + Math.abs(item.flipSpin) > 1e-3) busy = true;
                        else item.flip = item.flipTarget;
                    }
                    item.group.rotation.set(0, item.flip, 0);
                    item.card.scale.z = 1 - 0.95 * Math.abs(Math.sin(item.flip));
                    item.card.position.z = -0.008 * (1 - item.card.scale.z); // squash about the hook socket
                }
            }

            const current = indexAt(offset);
            if (current !== committed) {
                committed = current;
                setIndex(current);
                setBack(centre().flipTarget !== 0);
            }

            const settled = !drag?.active && Math.abs(offset - target) < 0.005 && Math.abs(velocity) < 0.025;
            if (!settled || changeElapsed >= 0 || reduced || !visibleEnough || document.hidden) {
                resetFlicker();
            } else if (!flickerTimer && flickerStart < 0) {
                flickerTimer = window.setTimeout(() => {
                    flickerTimer = 0;
                    flickerStart = performance.now();
                    start();
                }, 6000 + Math.random() * 5000);
            }

            let level = lightStart < 0 ? 0 : reduced ? 1 : THREE.MathUtils.smoothstep(now - lightStart, 0, 280);
            if (lightStart >= 0 && level < 1) busy = true;
            if (changeElapsed >= 0) {
                changeElapsed += elapsed * 1000;
                const t = changeElapsed;
                if (t < 100) {
                    level = 0.2 + (changeFrom - 0.2) * (1 - t / 100) ** 2;
                } else if (t < 380) {
                    level = THREE.MathUtils.lerp(0.2, 1.18, THREE.MathUtils.smoothstep(t, 100, 380));
                } else {
                    level = 1.18 - 0.18 * THREE.MathUtils.smoothstep(t, 380, 680);
                }
                if (t >= 680) changeElapsed = -1;
                busy = true;
            } else if (flickerStart >= 0) {
                const t = now - flickerStart;
                const dip = (centre: number, width: number) =>
                    1 - THREE.MathUtils.smoothstep(Math.abs(t - centre), 0, width);
                level = 1 - 0.42 * dip(95, 95) - 0.22 * dip(335, 105);
                if (t >= 440) flickerStart = -1;
                busy = true;
            }
            spot.intensity = SPOT * level;
            stage.style.setProperty("--stage-level", String(level));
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
            if (event.target instanceof Element && event.target.closest("button")) return;
            drag = { id: event.pointerId, x: event.clientX, y: event.clientY, start: offset, active: false, lastT: event.timeStamp };
        };
        const teeAt = (event: PointerEvent) => {
            const rect = stage.getBoundingClientRect();
            pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
            raycaster.setFromCamera(pointer, camera);
            const hit = raycaster.intersectObjects(hung.map(item => item.group), true)[0];
            return hit && hung.find(entry => entry.group === hit.object.parent || entry.card === hit.object.parent);
        };
        const onPointerMove = (event: PointerEvent) => {
            if (!drag && event.pointerType === "mouse") {
                // Hand over a tee that can turn round; the grab cursor everywhere else.
                const over = !(event.target instanceof Element && event.target.closest("button")) && teeAt(event)?.hasBack;
                stage.style.cursor = over ? "pointer" : "";
                return;
            }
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
                stage.style.cursor = "";
                stage.setPointerCapture(event.pointerId);
                beginChange();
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
            if (!active) {
                // A tap turns the tee under the pointer round, if it has a back.
                const item = teeAt(event);
                if (item) flip(item);
                return;
            }
            // Throw: carry the release speed (unless the finger stopped first), land on the nearest hanger.
            if (event.timeStamp - lastT > 80) velocity = 0;
            const current = Math.round(offset / SPACING);
            const projected = Math.round((offset + velocity * 0.18) / SPACING);
            target = THREE.MathUtils.clamp(projected, current - 2, current + 2) * SPACING;
            start();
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
                if (!inView) changeElapsed = -1;
                visibleEnough = entry.intersectionRatio >= 0.6;
                if (!visibleEnough) resetFlicker();
                if (inView && lightStart < 0) {
                    lightStart = performance.now();
                    setLit(true);
                }
                if (inView) start();
            },
            { threshold: [0, 0.6] },
        );
        const sizeObserver = new ResizeObserver(() => {
            resize();
            start();
        });

        resize();
        observer.observe(stage);
        document.addEventListener("visibilitychange", onVisibilityChange);
        motion.addEventListener("change", onVisibilityChange);
        sizeObserver.observe(stage);
        stage.addEventListener("pointerdown", onPointerDown);
        stage.addEventListener("pointermove", onPointerMove);
        stage.addEventListener("pointerup", onPointerEnd);
        stage.addEventListener("pointercancel", onPointerEnd);
        window.addEventListener("keydown", onKeyDown);

        return () => {
            cancelAnimationFrame(frame);
            disposed = true;
            resetFlicker();
            document.removeEventListener("visibilitychange", onVisibilityChange);
            motion.removeEventListener("change", onVisibilityChange);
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

    const { t } = useMarket();
    const product = findProduct(outfits[index].topSlug);
    // Dimmed like the tees beside the spotlight: present but never louder than the shirt.
    const arrow = "absolute top-1/2 z-10 grid size-12 -translate-y-1/2 cursor-pointer place-items-center text-white/40 drop-shadow-[0_0_8px_#000] transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-white";

    return (
        <section
            id="outfits"
            aria-label={t("Rack áo")}
            className="border-grid-t border-grid-b grid min-h-[100dvh] grid-rows-[max(23rem,64dvh)_auto] lg:min-h-0 lg:h-[calc(100dvh-5rem)] lg:scroll-mt-20 bg-background lg:grid-cols-[64fr_36fr] lg:grid-rows-1"
        >
            <div ref={stageRef} className="rack-stage relative cursor-grab touch-pan-y overflow-hidden bg-background select-none active:cursor-grabbing">
                <div className="rack-lights" aria-hidden="true" />
                <RackSign />
                <div className={`transition-opacity duration-300 motion-reduce:transition-none ${lit ? "opacity-100" : "pointer-events-none opacity-0"}`}>
                    <button type="button" onClick={() => stepRef.current(-1)} aria-label={t("Áo trước")} className={`${arrow} left-1 md:left-3`}>
                        <ChevronLeft size={36} strokeWidth={1.25} aria-hidden="true" />
                    </button>
                    <button type="button" onClick={() => stepRef.current(1)} aria-label={t("Áo tiếp theo")} className={`${arrow} right-1 md:right-3`}>
                        <ChevronRight size={36} strokeWidth={1.25} aria-hidden="true" />
                    </button>
                    {product?.images[1] && (
                        <p aria-live="polite" className="pointer-events-none absolute bottom-4 left-4 z-10 flex items-center gap-2 font-mono text-[11px] tracking-widest text-white/45 uppercase md:bottom-5 md:left-5">
                            <Pointer size={14} aria-hidden="true" className="motion-safe:animate-pulse" />
                            {t(back ? "Chạm vào áo để xem mặt trước" : "Chạm vào áo để xem mặt sau")}
                        </p>
                    )}
                </div>
            </div>

            <div className="flex min-w-0 flex-col justify-center gap-4 px-4 py-4 md:px-6 lg:border-l lg:border-white/10 lg:px-[2.6vw] lg:py-12">
                {product && (
                    <div className={`flex flex-col gap-6 text-white transition-opacity duration-200 motion-reduce:transition-none lg:gap-6 ${lit ? "opacity-100" : "opacity-0"}`}>
                        <div className="flex items-center gap-4">
                            <div className="grid min-w-0 gap-2 lg:gap-5">
                                <h2 className="text-balance text-xl leading-none sm:text-3xl lg:text-[3.1vw]">{product.name}</h2>
                                <p className="font-mono text-sm lg:text-lg"><Price value={product.priceVnd} /></p>
                                <p className="max-w-md text-pretty text-sm leading-relaxed text-white/70 lg:border-t lg:border-white/20 lg:pt-4 lg:text-base">{t(product.description)}</p>
                            </div>
                        </div>
                        <Link
                            href={`/collections/${product.collectionSlug}/${product.slug}`}
                            className="group flex min-h-12 items-center justify-center gap-3 bg-white px-5 font-mono text-sm tracking-widest text-black uppercase transition-colors hover:bg-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white lg:min-h-14 lg:justify-between"
                        >
                            {t("Xem áo")}
                            <ArrowUpRight size={19} aria-hidden="true" className="motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5" />
                        </Link>
                    </div>
                )}
            </div>
        </section>
    );
}
