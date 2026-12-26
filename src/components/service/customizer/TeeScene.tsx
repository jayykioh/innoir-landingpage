"use client";

import { Suspense, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, type KeyboardEvent, type PointerEvent, type Ref, type RefObject } from "react";
import { Environment, Lightformer, OrbitControls, useGLTF } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import type { OrbitControls as Controls } from "three-stdlib";
import type { Side } from "@/data/printing";
import { clampTransform, type Transform } from "@/lib/printing/geometry";
import { cmOf, CUTS, TEX, uvOf } from "@/lib/printing/pattern";
import { layout, paintPanel, type Layer, type Shirt } from "./tee";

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
/** How far to stand back to see the whole tee. */
const fit = (aspect: number) => Math.max(0.45, 0.52 / aspect) / Math.tan((FOV * Math.PI) / 360);
/** Stands around the tee; closer in, the eye rises to the chest, where the prints are. */
function stand(camera: THREE.Camera, target: THREE.Vector3, yaw: number, tilt: number, distance: number, aspect: number) {
    target.set(0, 0.12 * THREE.MathUtils.clamp((1 - distance / fit(aspect)) / (1 - NEAREST), 0, 1), 0);
    camera.position.setFromSphericalCoords(distance, tilt, yaw).add(target);
    camera.lookAt(target);
}

function repaint(texture: THREE.CanvasTexture, shirt: Shirt, panel: Side | "sleeve") {
    paintPanel(texture.image as HTMLCanvasElement, shirt, panel);
    texture.needsUpdate = true;
}

type Panels = Record<Side | "sleeve", THREE.CanvasTexture>;
/** Spot on the cloth of a panel, given in cm; false outside the panel. */
type Locate = (x: number, y: number, point: THREE.Vector3, normal: THREE.Vector3) => boolean;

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

/** Reads places on the flat pattern back from the model: a grid of half-centimetres per panel. */
function locator(geometry: THREE.BufferGeometry): Locate {
    const N = TEX * 2, grid = new Float32Array(N * N * 6), known = new Uint8Array(N * N);
    const { position, normal, uv } = geometry.attributes, index = geometry.index!;
    for (let i = 0; i < index.count; i += 3) {
        const v = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
        const [[ax, ay], [bx, by], [cx, cy]] = v.map(k => [uv.getX(k) * N, uv.getY(k) * N]);
        const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
        if (Math.abs(area) < 1e-6) continue;
        for (let y = Math.ceil(Math.min(ay, by, cy)); y <= Math.max(ay, by, cy); y++) for (let x = Math.ceil(Math.min(ax, bx, cx)); x <= Math.max(ax, bx, cx); x++) {
            const g = ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) / area, h = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / area;
            if (g < -1e-3 || h < -1e-3 || g + h > 1.001) continue;
            const mix = (get: (k: number) => number) => get(v[0]) * (1 - g - h) + get(v[1]) * g + get(v[2]) * h;
            const cell = y * N + x;
            known[cell] = 1;
            grid.set([mix(k => position.getX(k)), mix(k => position.getY(k)), mix(k => position.getZ(k)), mix(k => normal.getX(k)), mix(k => normal.getY(k)), mix(k => normal.getZ(k))], cell * 6);
        }
    }
    return (x, y, point, turned) => {
        const [u, v] = uvOf(x, y).map(value => value * N);
        const sum = [0, 0, 0, 0, 0, 0];
        let weight = 0;
        for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
            const cx = Math.floor(u) + i, cy = Math.floor(v) + j;
            if (cx < 0 || cy < 0 || cx >= N || cy >= N || !known[cy * N + cx]) continue;
            const w = (1 - Math.abs(u - cx)) * (1 - Math.abs(v - cy));
            weight += w;
            for (let k = 0; k < 6; k++) sum[k] += grid[(cy * N + cx) * 6 + k] * w;
        }
        if (weight < 1e-3) return false;
        point.set(sum[0], sum[1], sum[2]).divideScalar(weight);
        turned.set(sum[3], sum[4], sum[5]).normalize();
        return true;
    };
}

/** The print under a spot on a panel, the topmost first. */
const layerAt = (layers: Layer[], side: Side, x: number, y: number) => layers.findLast(layer => {
    if (layer.side !== side) return false;
    const box = layout(layer), turn = (-layer.transform.r * Math.PI) / 180, dx = x - box.cx, dy = y - box.cy;
    return Math.abs(dx * Math.cos(turn) - dy * Math.sin(turn)) <= box.w / 2 && Math.abs(dx * Math.sin(turn) + dy * Math.cos(turn)) <= box.h / 2;
});

type Drag = { layer: Layer; mesh: THREE.Object3D; x: number; y: number };

function Tee({ garment, color, layers, active, onSelect, onChange, frame }: Omit<StageProps, "ref" | "side" | "onSide" | "label"> & { frame: Frame }) {
    const { nodes } = useGLTF(model(garment.cut), false, false) as unknown as { nodes: Record<string, THREE.Mesh> };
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

    const locate = useMemo(() => ({ front: locator(nodes.front.geometry), back: locator(nodes.back.geometry) }), [nodes]);
    useFrame(({ camera, size }) => drawFrame(frame, active, active && locate[active.side], camera, size));
    useEffect(() => invalidate(), [active, locate, invalidate]);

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
            onPointerMove={event => { event.stopPropagation(); if (!drag.current && !event.nativeEvent.buttons) cursor(spot(event) ? "move" : ""); }}
            onPointerOut={() => { if (!drag.current) cursor(""); }}>
            {(["front", "back", "sleeve", "collar"] as const).map(name => (
                <group key={name}>
                    <mesh name={name} geometry={nodes[name].geometry} castShadow receiveShadow>
                        <meshPhysicalMaterial vertexColors roughness={0.92} sheen={0.5} sheenRoughness={0.55} sheenColor={fuzz}
                            color={name === "collar" ? color.hex : "#fff"} map={name === "collar" ? null : panels[name]}
                            normalMap={name === "collar" ? relieved.rib : relieved.knit} normalScale={name === "collar" ? [0.8, 0.8] : [0.35, 0.35]} />
                    </mesh>
                    {/* The inside of the cloth: no print shows through. */}
                    <mesh geometry={nodes[name].geometry} receiveShadow>
                        <meshStandardMaterial vertexColors side={THREE.BackSide} color={color.hex} roughness={1} envMapIntensity={0.6} />
                    </mesh>
                </group>
            ))}
        </group>
    );
}

/** Light that stays with the viewer, as if the tee turned and not the room. */
function light(key: THREE.Object3D, scene: THREE.Scene, yaw: number) {
    key.position.set(-1.7, 1.5, 1.35).applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
    scene.environmentRotation.set(0, yaw, 0);
}

function Studio({ side, onSide, awake, ref }: Pick<StageProps, "side" | "onSide" | "ref"> & { awake: boolean }) {
    const get = useThree(state => state.get);
    const invalidate = useThree(state => state.invalidate);
    const aspect = useThree(state => state.size.width / state.size.height);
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
        stand(camera, orbit.target, yaw, last.current ? orbit.getPolarAngle() : TILT, fit(aspect) * zoom, aspect);
        last.current = aspect;
        invalidate();
    }, [aspect, get, invalidate]);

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
        stand(camera, orbit.target, yaw, tilt, distance, aspect);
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
            stand(camera, new THREE.Vector3(), yawOf(face), TILT, fit(1) * 0.9, 1);
            picture.width = picture.height = size;
            try {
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
    }), [get, invalidate, aspect]);

    return (
        <>
            <OrbitControls ref={controls} makeDefault enablePan={false} enableZoom={awake} rotateSpeed={0.9} dampingFactor={0.12}
                minDistance={fit(aspect) * NEAREST} maxDistance={fit(aspect)} minPolarAngle={0.9} maxPolarAngle={1.95} onStart={() => { goal.current = null; }} />
            <directionalLight ref={key} intensity={2.3} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.004} shadow-radius={5}>
                <orthographicCamera attach="shadow-camera" args={[-0.6, 0.6, 0.6, -0.6, 0.5, 5]} />
            </directionalLight>
            {/* Soft boxes drawn on the spot; no picture is loaded for them. */}
            <Environment resolution={128} frames={1} environmentIntensity={0.55}>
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
function Handles({ frame, active, onChange }: Pick<StageProps, "active" | "onChange"> & { frame: Frame }) {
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
        onPointerUp() { pull.current = null; },
        onPointerCancel() { pull.current = null; },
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
export default function TeeScene({ side, onSide, awake, label, ref, ...tee }: StageProps & { awake: boolean }) {
    const frame: Frame = useRef(null);
    return (
        <>
            <Canvas frameloop="demand" shadows="percentage" dpr={[1, 2]} camera={{ fov: FOV, near: 0.1, far: 10 }} role="img" aria-label={label}
                gl={{ antialias: true, alpha: true, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.12 }} className="cursor-grab mask-x-from-96% mask-y-from-97% touch-pan-y! active:cursor-grabbing [&_*]:touch-pan-y!">
                <Studio side={side} onSide={onSide} awake={awake} ref={ref} />
                <Suspense><Tee {...tee} frame={frame} /></Suspense>
            </Canvas>
            <Handles frame={frame} active={tee.active?.side === side ? tee.active : undefined} onChange={tee.onChange} />
        </>
    );
}
