"use client";

import { Suspense, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type Ref, type RefObject } from "react";
import { Environment, Lightformer, OrbitControls, useGLTF } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Pause, Play } from "lucide-react";
import * as THREE from "three";
import type { OrbitControls as Controls } from "three-stdlib";
import { useMarket } from "@/components/Market";
import type { Side } from "@/data/printing";
import { clampTransform, type Transform } from "@/lib/printing/geometry";
import { cmOf, CUTS, standOf, TEX, type Cut } from "@/lib/printing/pattern";
import { makeCloth, type Locate } from "./cloth";
import { cutOf, layout, paintPanel, type Layer, type Shirt } from "./tee";

export type StageApi = {
    /** Turns the tee until this side is straight ahead. */
    face: (side: Side) => void;
    zoom: (by: number) => void;
    shoot: (side: Side, size: number) => HTMLCanvasElement;
};
export type StageProps = Shirt & {
    side: Side;
    onSide: (side: Side) => void;
    active?: Layer;
    onSelect: (id: number) => void;
    onChange: (transform: Transform) => void;
    label: string;
    ref?: Ref<StageApi>;
};

const FOV = 24;
const TILT = Math.PI / 2 - 0.05;
const NEAREST = 0.3; // of the distance that shows the whole tee
const model = (cut: string) => `/printing/tee/${cut}.glb`;
CUTS.forEach(cut => useGLTF.preload(model(cut.id), false, false));
const yawOf = (side: Side) => (side === "back" ? Math.PI : 0);
const BREEZE = 0.5; // of the wind the cloth was recorded in
const HEADROOM = 100; // px at the top of the stage that the side buttons and the page header take
/** How far to stand back to see the whole tee. */
const fit = (aspect: number) => Math.max(0.51, 0.47 / aspect) / Math.tan((FOV * Math.PI) / 360);
/** Stands around the tee; closer in, the eye rises to the chest, where the prints are. */
function stand(camera: THREE.Camera, target: THREE.Vector3, yaw: number, tilt: number, distance: number, aspect: number, height = Infinity) {
    const rest = (HEADROOM / height) * fit(aspect) * Math.tan((FOV * Math.PI) / 360) - 0.015;
    target.set(0, THREE.MathUtils.lerp(rest, 0.12, THREE.MathUtils.clamp((1 - distance / fit(aspect)) / (1 - NEAREST), 0, 1)), 0);
    camera.position.setFromSphericalCoords(distance, tilt, yaw).add(target);
    camera.lookAt(target);
}

function repaint(texture: THREE.CanvasTexture, shirt: Shirt, panel: Side | "sleeve") {
    paintPanel(texture.image as HTMLCanvasElement, shirt, panel);
    texture.needsUpdate = true;
}

type Panels = Record<Side | "sleeve", THREE.CanvasTexture>;
/** What the parts of the scene tell each other between renders. */
type Shared = RefObject<{ overPrint: boolean; overHandle: boolean; rest: () => void }>;

/** Tiling relief of the cloth from a height map: knit for the body, ribs for the collar. */
function relief(size: number, repeatCm: number, height: (x: number, y: number) => number) {
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const at = (dx: number, dy: number) => height(((x + dx + size) % size) / size, ((y + dy + size) % size) / size);
        const normal = new THREE.Vector3(at(-1, 0) - at(1, 0), at(0, -1) - at(0, 1), 1).normalize();
        data.set([normal.x * 127 + 128, normal.y * 127 + 128, normal.z * 127 + 128, 255], (y * size + x) * 4);
    }
    const texture = new THREE.DataTexture(data, size, size);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.setScalar(TEX / repeatCm);
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    return texture;
}
const wave = (value: number) => Math.sin(value * 2 * Math.PI);
/** Columns of V-shaped loops, a little uneven. */
const knit = (x: number, y: number) => {
    const column = Math.abs(((x * 12) % 1) - 0.5) * 2;
    return 0.55 * Math.sqrt(1 - column * column * 0.96) + 0.3 * wave(y * 16 + column * 0.5) + 0.35 * wave(x + wave(y) * 0.2) * wave(y * 2 + wave(x) * 0.3);
};
const rib = (x: number) => 1.6 * Math.sqrt(Math.abs(Math.sin(x * 4 * Math.PI)));

/** The print under a spot on a panel, the topmost first. */
const layerAt = (layers: Layer[], side: Side, x: number, y: number) => layers.findLast(layer => {
    if (layer.side !== side) return false;
    const box = layout(layer), turn = (-layer.transform.r * Math.PI) / 180, dx = x - box.cx, dy = y - box.cy;
    return Math.abs(dx * Math.cos(turn) - dy * Math.sin(turn)) <= box.w / 2 && Math.abs(dx * Math.sin(turn) + dy * Math.cos(turn)) <= box.h / 2;
});

type Drag = { layer: Layer; mesh: THREE.Object3D; x: number; y: number };

function Tee({ garment, color, layers, active, onSelect, onChange, frame, sharedRef, moving }: Omit<StageProps, "ref" | "side" | "onSide" | "label"> & { frame: Frame; sharedRef: Shared; moving: boolean }) {
    const { nodes, animations } = useGLTF(model(garment.cut), false, false) as unknown as { nodes: Record<string, THREE.Mesh>; animations: THREE.AnimationClip[] };
    const cut = cutOf(garment);
    const invalidate = useThree(state => state.invalidate);
    const get = useThree(state => state.get);
    const drag = useRef<Drag | null>(null);
    const change = useRef(onChange);
    useEffect(() => { change.current = onChange; });

    const relieved = useMemo(() => ({ knit: relief(256, 2, knit), rib: relief(64, 0.9, rib) }), []);
    const panels = useMemo(() => Object.fromEntries((["front", "back", "sleeve"] as const).map(name => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = name === "sleeve" ? 1024 : 2048;
        const texture = new THREE.CanvasTexture(canvas);
        texture.flipY = false; // like the UVs of a GLB
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 8;
        return [name, texture];
    })) as Panels, []);
    useEffect(() => () => [...Object.values(panels), ...Object.values(relieved)].forEach(texture => texture.dispose()), [panels, relieved]);

    // Only the panel that changed is painted again.
    const painted = useRef<Partial<Record<keyof Panels, unknown[]>>>({});
    useLayoutEffect(() => {
        for (const name of ["front", "back", "sleeve"] as const) {
            const state = [garment, color, ...layers.filter(layer => layer.side === name)];
            const before = painted.current[name];
            if (before?.length === state.length && state.every((value, i) => value === before[i])) continue;
            painted.current[name] = state;
            repaint(panels[name], { garment, color, layers }, name);
        }
        invalidate();
    }, [panels, garment, color, layers, invalidate]);

    const cloth = useMemo(() => makeCloth(nodes, animations[0], cut), [nodes, animations, cut]);
    useEffect(() => () => cloth.dispose(), [cloth]);
    const sway = useRef({ time: 0, strength: 0, twist: 0, speed: 0, yaw: 0, turning: 0 });
    useEffect(() => { sharedRef.current.rest = () => cloth.move(0, 0, 0); }, [cloth, sharedRef]);
    useFrame(({ camera, size, controls }, delta) => {
        const state = sway.current, step = Math.min(delta, 0.04), { overPrint, overHandle } = sharedRef.current;
        // The cloth settles while a print is being handled.
        const wanted = moving && !overPrint && !overHandle && !drag.current ? BREEZE : 0;
        state.time += step;
        state.strength += (wanted - state.strength) * (1 - Math.exp(-(wanted ? 1.5 : 6) * step));
        if (!wanted && state.strength < 0.002) state.strength = 0;
        // Turning the tee leaves its hem behind; a damped spring brings it back.
        const yaw = (controls as Controls | null)?.getAzimuthalAngle() ?? 0;
        const turning = step ? (THREE.MathUtils.euclideanModulo(yaw - state.yaw + Math.PI, 2 * Math.PI) - Math.PI) / step : 0;
        state.speed += moving ? (turning - state.turning) * 0.35 : 0;
        state.speed -= (48 * state.twist + 4 * state.speed) * step;
        state.twist = THREE.MathUtils.clamp(state.twist + state.speed * step, -0.5, 0.5);
        state.yaw = yaw;
        state.turning = turning;
        if (!moving || Math.abs(state.twist) + Math.abs(state.speed) < 1e-4) state.twist = state.speed = 0;
        cloth.move(state.time, state.strength, state.twist);
        drawFrame(frame, active, active && cloth.locate[active.side], camera, size);
        if (state.strength || state.twist) invalidate();
    });
    useEffect(() => invalidate(), [active, cloth, moving, invalidate]);

    useEffect(() => {
        const ray = new THREE.Raycaster(), pointer = new THREE.Vector2();
        const move = (event: globalThis.PointerEvent) => {
            const held = drag.current;
            if (!held) return;
            const box = get().gl.domElement.getBoundingClientRect();
            pointer.set(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2);
            ray.setFromCamera(pointer, get().camera);
            const uv = ray.intersectObject(held.mesh, false)[0]?.uv;
            if (!uv) return;
            const [x, y] = cmOf(uv.x, uv.y), { area, aspect } = layout(held.layer), from = held.layer.transform;
            const next = { ...from, x: from.x + (x - held.x) / area.w, y: from.y + (y - held.y) / area.h };
            if (Math.abs(next.x - 0.5) < 0.015) next.x = 0.5; // clicks into the middle
            change.current(clampTransform(area, aspect, next));
        };
        const end = () => {
            if (!drag.current) return;
            drag.current = null;
            (get().controls as Controls | null)!.enabled = true;
        };
        // A finger on a print moves the print, not the page.
        const hold = (event: TouchEvent) => { if (drag.current) event.preventDefault(); };
        const element = get().gl.domElement;
        addEventListener("pointermove", move);
        addEventListener("pointerup", end);
        addEventListener("pointercancel", end);
        element.addEventListener("touchstart", hold, { passive: false });
        return () => {
            removeEventListener("pointermove", move);
            removeEventListener("pointerup", end);
            removeEventListener("pointercancel", end);
            element.removeEventListener("touchstart", hold);
        };
    }, [get]);

    const spot = (event: ThreeEvent<globalThis.PointerEvent>) => {
        const side = event.object.name;
        if ((side !== "front" && side !== "back") || !event.uv) return;
        const [x, y] = cmOf(event.uv.x, event.uv.y);
        const layer = layerAt(layers, side, x, y);
        return layer && { layer, x, y, mesh: event.object };
    };
    const fuzz = useMemo(() => new THREE.Color(color.hex).lerp(new THREE.Color("#fff"), 0.3), [color]);
    const cursor = (value: string) => { get().gl.domElement.style.cursor = value; };

    return (
        <group
            onPointerDown={event => {
                event.stopPropagation();
                const found = event.nativeEvent.isPrimary && !event.nativeEvent.button && spot(event);
                if (!found) return;
                (get().controls as Controls | null)!.enabled = false;
                drag.current = found;
                onSelect(found.layer.id);
            }}
            onPointerMove={event => {
                event.stopPropagation();
                if (drag.current || event.nativeEvent.buttons || event.nativeEvent.pointerType === "touch") return;
                sharedRef.current.overPrint = !!spot(event);
                cursor(sharedRef.current.overPrint ? "move" : "");
            }}
            onPointerOut={() => { sharedRef.current.overPrint = false; if (!drag.current) cursor(""); }}>
            {(["front", "back", "sleeve", "collar"] as const).map(name => (
                <group key={name}>
                    <mesh name={name} geometry={cloth.geometry[name]} castShadow receiveShadow>
                        <meshPhysicalMaterial vertexColors roughness={0.92} sheen={0.5} sheenRoughness={0.55} sheenColor={fuzz}
                            color={name === "collar" ? color.hex : "#fff"} map={name === "collar" ? null : panels[name]}
                            normalMap={name === "collar" ? relieved.rib : relieved.knit} normalScale={name === "collar" ? [0.8, 0.8] : [0.35, 0.35]} />
                    </mesh>
                    {/* The inside of the cloth: no print shows through. */}
                    <mesh geometry={cloth.geometry[name]} receiveShadow>
                        <meshStandardMaterial vertexColors side={THREE.BackSide} color={color.hex} roughness={1} envMapIntensity={0.6} />
                    </mesh>
                </group>
            ))}
            <Stand cut={cut} />
        </group>
    );
}

/** The pole the tee hangs on, with the shoulders and sleeve rods the cloth was draped over. */
function Stand({ cut }: { cut: Cut }) {
    const { post, arms } = standOf(cut);
    const steel = <meshStandardMaterial color="#c9c9c9" metalness={1} roughness={0.32} />;
    return (
        <group scale={0.01} position-y={cut.long / 200}>
            {/* Runs out of the picture at both ends. */}
            <mesh castShadow receiveShadow><cylinderGeometry args={[post, post, 400, 48]} />{steel}</mesh>
            {[1, -1].map(side => arms.map(({ from, to, thick, flat }, i) => {
                const x = (to[0] - from[0]) * side, y = to[1] - from[1];
                return (
                    <mesh key={`${side}${i}`} position={[((from[0] + to[0]) / 2) * side, (from[1] + to[1]) / 2, 0]} rotation-z={Math.atan2(-x, y)} scale-z={1 / flat} castShadow receiveShadow>
                        <capsuleGeometry args={[thick * 0.85, Math.hypot(x, y), 8, 20]} />{steel}
                    </mesh>
                );
            }))}
        </group>
    );
}

/** Light that stays with the viewer, as if the tee turned and not the room. */
function light(key: THREE.Object3D, scene: THREE.Scene, yaw: number) {
    key.position.set(-1.7, 1.5, 1.35).applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
    scene.environmentRotation.set(0, yaw, 0);
}

function Studio({ side, onSide, awake, sharedRef, ref }: Pick<StageProps, "side" | "onSide" | "ref"> & { awake: boolean; sharedRef: Shared }) {
    const get = useThree(state => state.get);
    const invalidate = useThree(state => state.invalidate);
    const aspect = useThree(state => state.size.width / state.size.height), height = useThree(state => state.size.height);
    const key = useRef<THREE.DirectionalLight>(null);
    const controls = useRef<Controls>(null);
    const goal = useRef<{ yaw?: number; tilt: number; distance: number } | null>(null);
    const shown = useRef(side);

    // The whole tee stays in view when the stage changes shape.
    const last = useRef(0);
    useLayoutEffect(() => {
        const orbit = controls.current!, { camera } = get();
        const zoom = last.current ? orbit.getDistance() / fit(last.current) : 1;
        const yaw = last.current ? orbit.getAzimuthalAngle() : yawOf(shown.current);
        stand(camera, orbit.target, yaw, last.current ? orbit.getPolarAngle() : TILT, fit(aspect) * zoom, aspect, height);
        last.current = aspect;
        invalidate();
    }, [aspect, height, get, invalidate]);

    useFrame(({ camera, scene }, delta) => {
        const orbit = controls.current!, to = goal.current;
        let yaw = orbit.getAzimuthalAngle(), tilt = orbit.getPolarAngle(), distance = orbit.getDistance();
        if (to) {
            const ease = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 1 - Math.exp(-7 * Math.min(delta, 0.05));
            const turn = to.yaw === undefined ? 0 : THREE.MathUtils.euclideanModulo(to.yaw - yaw + Math.PI, 2 * Math.PI) - Math.PI;
            yaw += turn * ease;
            tilt += (to.tilt - tilt) * ease;
            distance += (to.distance - distance) * ease;
            if (Math.abs(turn) + Math.abs(to.tilt - tilt) + Math.abs(to.distance - distance) < 0.004) goal.current = null;
            else invalidate();
        }
        stand(camera, orbit.target, yaw, tilt, distance, aspect, height);
        light(key.current!, scene, yaw);
        // The buttons follow the side in view, not a turn they started themselves.
        const facing: Side = Math.abs(yaw) > Math.PI / 2 ? "back" : "front";
        if (!to && facing !== shown.current) {
            shown.current = facing;
            onSide(facing);
        }
    }, -1);

    useImperativeHandle(ref, () => ({
        face(to) {
            shown.current = to;
            goal.current = { yaw: yawOf(to), tilt: TILT, distance: goal.current?.distance ?? controls.current!.getDistance() };
            invalidate();
        },
        zoom(by) {
            const orbit = controls.current!, distance = goal.current?.distance ?? orbit.getDistance();
            goal.current = { tilt: orbit.getPolarAngle(), ...goal.current, distance: THREE.MathUtils.clamp(distance * by, fit(aspect) * NEAREST, fit(aspect)) };
            invalidate();
        },
        shoot(face, size) {
            const { gl, scene } = get(), pixels = gl.getPixelRatio(), before = gl.getSize(new THREE.Vector2());
            const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 10), picture = document.createElement("canvas");
            stand(camera, new THREE.Vector3(), yawOf(face), TILT, fit(1) * 0.92, 1);
            picture.width = picture.height = size;
            try {
                sharedRef.current.rest();
                light(key.current!, scene, yawOf(face));
                gl.setPixelRatio(1);
                gl.setSize(size, size, false);
                gl.render(scene, camera);
                picture.getContext("2d")!.drawImage(gl.domElement, 0, 0);
            } finally {
                gl.setPixelRatio(pixels);
                gl.setSize(before.x, before.y, false);
                invalidate();
            }
            return picture;
        },
    }), [get, invalidate, aspect, sharedRef]);

    return (
        <>
            <OrbitControls ref={controls} makeDefault enablePan={false} enableZoom={awake} rotateSpeed={0.9} dampingFactor={0.12}
                minDistance={fit(aspect) * NEAREST} maxDistance={fit(aspect)} minPolarAngle={0.9} maxPolarAngle={1.95} onStart={() => { goal.current = null; }} />
            <directionalLight ref={key} intensity={2.3} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.004} shadow-radius={5}>
                <orthographicCamera attach="shadow-camera" args={[-0.6, 0.6, 0.6, -0.6, 0.5, 5]} />
            </directionalLight>
            {/* Soft boxes drawn on the spot; no picture is loaded for them. */}
            <Environment resolution={128} frames={1} environmentIntensity={0.7}>
                <Lightformer intensity={2.2} position={[0, 4, 1]} rotation-x={Math.PI / 2} scale={[6, 4, 1]} />
                <Lightformer intensity={1.6} position={[-4, 1, 2]} rotation-y={Math.PI / 2} scale={[4, 4, 1]} />
                <Lightformer intensity={2.4} position={[4, 1, -1.5]} rotation-y={-Math.PI / 2} scale={[2, 5, 1]} />
                <Lightformer intensity={0.5} position={[0, 0, 5]} rotation-y={Math.PI} scale={[8, 5, 1]} />
            </Environment>
        </>
    );
}

// ---------- the frame around the chosen print ----------

type Frame = RefObject<{ box: SVGPathElement; stem: SVGLineElement; knob: SVGGElement; corner: SVGGElement; all: SVGGElement; cx: number; cy: number } | null>;

/** Lays the frame on the folds of the cloth and puts the handles at its edge. */
function drawFrame(frame: Frame, active: Layer | undefined, locate: Locate | undefined, camera: THREE.Camera, size: { width: number; height: number }) {
    const parts = frame.current;
    if (!parts) return;
    const point = new THREE.Vector3(), normal = new THREE.Vector3(), eye = new THREE.Vector3();
    const project = (x: number, y: number) => {
        if (!locate!(x, y, point, normal)) return null;
        eye.copy(camera.position).sub(point);
        const seen = normal.dot(eye.normalize());
        point.addScaledVector(normal, 0.002).project(camera);
        return [((point.x + 1) / 2) * size.width, ((1 - point.y) / 2) * size.height, seen];
    };
    const box = active && layout(active);
    const centre = box && locate && project(box.cx, box.cy);
    parts.all.style.display = centre && centre[2] > 0.4 ? "" : "none";
    if (!centre || !box) return;
    const turn = (active!.transform.r * Math.PI) / 180, cos = Math.cos(turn), sin = Math.sin(turn);
    const at = (x: number, y: number) => project(box.cx + x * cos - y * sin, box.cy + x * sin + y * cos);
    const w = box.w / 2, h = box.h / 2, corners = [[-w, -h], [w, -h], [w, h], [-w, h], [-w, -h]];
    let path = "", pen = "M";
    for (let i = 0; i < 4; i++) for (let k = 0; k < 24; k++) {
        const t = k / 24, spot = at(corners[i][0] * (1 - t) + corners[i + 1][0] * t, corners[i][1] * (1 - t) + corners[i + 1][1] * t);
        if (!spot) { pen = "M"; continue; }
        path += `${pen}${spot[0].toFixed(1)} ${spot[1].toFixed(1)}`;
        pen = "L";
    }
    parts.box.setAttribute("d", path + (path.lastIndexOf("M") ? "" : "Z"));
    const top = at(0, -h) ?? centre, end = at(w, h) ?? centre;
    const reach = Math.hypot(top[0] - centre[0], top[1] - centre[1]) || 1;
    const knob = [top[0] + ((top[0] - centre[0]) / reach) * 30, top[1] + ((top[1] - centre[1]) / reach) * 30];
    Object.entries({ x1: top[0], y1: top[1], x2: knob[0], y2: knob[1] }).forEach(([name, value]) => parts.stem.setAttribute(name, value.toFixed(1)));
    parts.knob.setAttribute("transform", `translate(${knob[0]} ${knob[1]})`);
    parts.corner.setAttribute("transform", `translate(${end[0]} ${end[1]})`);
    parts.cx = centre[0];
    parts.cy = centre[1];
}

type Pull = { mode: "scale" | "rotate"; from: Transform; reach: number; angle: number };

/** Handles over the 3D view, in white that inverts what is under it, so they show on any tee. */
function Handles({ frame, active, onChange, sharedRef }: Pick<StageProps, "active" | "onChange"> & { frame: Frame; sharedRef: Shared }) {
    const svg = useRef<SVGSVGElement>(null);
    const pull = useRef<Pull | null>(null);
    useImperativeHandle(frame, () => {
        const find = <T extends SVGElement>(name: string) => svg.current!.querySelector<T>(`[data-part=${name}]`)!;
        return { all: find<SVGGElement>("all"), box: find<SVGPathElement>("box"), stem: find<SVGLineElement>("stem"), knob: find<SVGGElement>("knob"), corner: find<SVGGElement>("corner"), cx: 0, cy: 0 };
    }, []);

    const polar = (event: PointerEvent) => {
        const area = svg.current!.getBoundingClientRect(), dx = event.clientX - area.left - frame.current!.cx, dy = event.clientY - area.top - frame.current!.cy;
        return { reach: Math.max(Math.hypot(dx, dy), 1), angle: (Math.atan2(dy, dx) * 180) / Math.PI };
    };
    const set = (next: Transform) => { const { area, aspect } = layout(active!); onChange(clampTransform(area, aspect, next)); };
    const grip = (mode: Pull["mode"]) => ({
        onPointerEnter() { sharedRef.current.overHandle = true; },
        onPointerLeave() { sharedRef.current.overHandle = !!pull.current; },
        onPointerDown(event: PointerEvent<SVGGElement>) {
            if (event.button || !active) return;
            event.preventDefault();
            event.stopPropagation();
            event.currentTarget.setPointerCapture(event.pointerId);
            pull.current = { mode, from: active.transform, ...polar(event) };
        },
        onPointerMove(event: PointerEvent) {
            const held = pull.current;
            if (!held || !active) return;
            const now = polar(event);
            if (held.mode === "scale") return set({ ...held.from, s: (held.from.s * now.reach) / held.reach });
            const r = held.from.r + now.angle - held.angle;
            set({ ...held.from, r: Math.abs(((r + 540) % 360) - 180) < 3 ? 0 : r }); // clicks upright
        },
        onLostPointerCapture() { pull.current = null; sharedRef.current.overHandle = false; },
    });
    const keyboard = (event: KeyboardEvent) => {
        if (!active) return;
        const t = active.transform, step = event.shiftKey ? 0.05 : 0.01, angle = event.shiftKey ? 15 : 1;
        const changes: Record<string, Partial<Transform>> = {
            ArrowLeft: { x: t.x - step }, ArrowRight: { x: t.x + step }, ArrowUp: { y: t.y - step }, ArrowDown: { y: t.y + step },
            "+": { s: t.s * 1.05 }, "=": { s: t.s * 1.05 }, "-": { s: t.s / 1.05 }, "[": { r: t.r - angle }, "]": { r: t.r + angle },
        };
        const change = changes[event.key];
        if (!change) return;
        event.preventDefault();
        set({ ...t, ...change });
    };

    return (
        <svg ref={svg} className="pointer-events-none absolute inset-0 size-full mix-blend-difference select-none">
            <g data-part="all" style={{ display: "none" }} tabIndex={active ? 0 : -1} role="img" aria-label={active?.name} aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown + - [ ]" onKeyDown={keyboard}
                className="outline-none transition-opacity focus-visible:opacity-100 [&:focus-visible>path]:[stroke-width:3.5] [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus-visible:opacity-100">
                <path data-part="box" fill="none" stroke="#fff" strokeWidth={1.5} />
                <line data-part="stem" stroke="#fff" strokeWidth={1.5} />
                {/* Large transparent circles give touch-sized handles. */}
                <g data-part="knob" className="pointer-events-auto cursor-grab touch-none" {...grip("rotate")}>
                    <circle r={22} fill="transparent" /><circle r={6} fill="#fff" />
                </g>
                <g data-part="corner" className="pointer-events-auto cursor-nwse-resize touch-none" {...grip("scale")}>
                    <circle r={22} fill="transparent" /><rect x={-6} y={-6} width={12} height={12} fill="#fff" />
                </g>
            </g>
        </svg>
    );
}

/** The 3D tee: drag a print to move it, anything else to turn the tee. */
export default function TeeScene({ side, onSide, awake, seen, label, ref, ...tee }: StageProps & { awake: boolean; /** On screen: nothing moves unseen. */ seen: boolean }) {
    const { t } = useMarket();
    const frame: Frame = useRef(null);
    const sharedRef: Shared = useRef({ overPrint: false, overHandle: false, rest() {} });
    const [moving, setMoving] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);
    return (
        <>
            <Canvas frameloop={moving && seen ? "always" : "demand"} shadows="percentage" dpr={[1, 2]} camera={{ fov: FOV, near: 0.1, far: 10 }} role="img" aria-label={label}
                gl={{ antialias: true, alpha: true, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.12 }} className="cursor-grab mask-x-from-96% mask-t-from-95% touch-pan-y! active:cursor-grabbing [&_*]:touch-pan-y!">
                <Studio side={side} onSide={onSide} awake={awake} sharedRef={sharedRef} ref={ref} />
                <Suspense><Tee {...tee} frame={frame} sharedRef={sharedRef} moving={moving && seen} /></Suspense>
            </Canvas>
            <Handles frame={frame} active={tee.active?.side === side ? tee.active : undefined} onChange={tee.onChange} sharedRef={sharedRef} />
            <button type="button" onClick={() => setMoving(!moving)} aria-label={t(moving ? "Dừng chuyển động" : "Cho áo đung đưa")} title={t(moving ? "Dừng chuyển động" : "Cho áo đung đưa")}
                className="absolute bottom-0 left-0 grid size-11 cursor-pointer place-items-center text-white/70 hover:text-white focus-visible:outline-2 focus-visible:outline-white">
                {moving ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
            </button>
        </>
    );
}
