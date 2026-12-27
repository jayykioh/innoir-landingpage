"use client";

import { Suspense, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type Ref, type RefObject } from "react";
import { Environment, Lightformer, OrbitControls, useGLTF } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Pause, Play } from "lucide-react";
import * as THREE from "three";
import type { OrbitControls as Controls } from "three-stdlib";
import { useMarket } from "@/components/Market";
import type { Side } from "@/data/printing";
import { artworkBox, clampTransform, type Transform } from "@/lib/printing/geometry";
import { cmOf, CUTS, standOf, type Cut } from "@/lib/printing/pattern";
import { knitRelief, makeCloth, PANELS, ribRelief, trail, type Locate } from "./cloth";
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
    onSelect: (id?: number) => void;
    /** `gesture` names the drag this belongs to, so that it is undone as one step. */
    onChange: (id: number, transform: Transform, gesture: string) => void;
    /** Puts a second one on the same spot and gives it back. */
    onCopy: (layer: Layer) => Layer;
    label: string;
    ref?: Ref<StageApi>;
};

const FOV = 24;
const TILT = Math.PI / 2 - 0.05;
const NEAREST = 0.3; // of the distance that shows the whole tee
const model = (cut: string) => `/printing/tee/${cut}.glb`;
CUTS.forEach(cut => useGLTF.preload(model(cut.id), false, false));
const YAW: Record<Side, number> = { front: 0, back: Math.PI, left: Math.PI / 2, right: -Math.PI / 2 };
const facing = (yaw: number): Side => (Math.abs(yaw) < Math.PI / 3 ? "front" : Math.abs(yaw) > (Math.PI * 2) / 3 ? "back" : yaw > 0 ? "left" : "right");
let gestures = 0;
const BREEZE = 0.5; // of the wind the cloth was recorded in
const HEADROOM = 90; // px at the top of the stage that the side buttons and the page header take
/** How far to stand back to see the whole tee. */
const fit = (aspect: number) => Math.max(0.525, 0.47 / aspect) / Math.tan((FOV * Math.PI) / 360);
/** Stands around the tee; closer in, the eye rises to the chest, where the prints are. */
function stand(camera: THREE.Camera, target: THREE.Vector3, yaw: number, tilt: number, distance: number, aspect: number, height = Infinity) {
    const rest = (HEADROOM / height) * fit(aspect) * Math.tan((FOV * Math.PI) / 360) - 0.015;
    target.set(0, THREE.MathUtils.lerp(rest, 0.12, THREE.MathUtils.clamp((1 - distance / fit(aspect)) / (1 - NEAREST), 0, 1)), 0);
    camera.position.setFromSphericalCoords(distance, tilt, yaw).add(target);
    camera.lookAt(target);
}

function repaint(texture: THREE.CanvasTexture, shirt: Shirt, panel: Side) {
    paintPanel(texture.image as HTMLCanvasElement, shirt, panel);
    texture.needsUpdate = true;
}

const SIDES: Side[] = ["front", "back", "left", "right"];
type Panels = Record<Side, THREE.CanvasTexture>;
/** What the parts of the scene tell each other between renders. */
type Shared = RefObject<{ overPrint: boolean; overHandle: boolean; /** A print is being moved: show when it is in the middle. */ guide: boolean; rest: () => void }>;

/** The print under a spot on a panel, the topmost first. */
const layerAt = (layers: Layer[], side: Side, x: number, y: number) => layers.findLast(layer => {
    if (layer.side !== side) return false;
    const box = layout(layer), turn = (-layer.transform.r * Math.PI) / 180, dx = x - box.cx, dy = y - box.cy;
    return Math.abs(dx * Math.cos(turn) - dy * Math.sin(turn)) <= box.w / 2 && Math.abs(dx * Math.sin(turn) + dy * Math.cos(turn)) <= box.h / 2;
});

type Drag = { layer: Layer; mesh: THREE.Object3D; x: number; y: number; gesture: string };

function Tee({ garment, color, layers, active, onSelect, onChange, onCopy, frame, sharedRef, moving }: Omit<StageProps, "ref" | "side" | "onSide" | "label"> & { frame: Frame; sharedRef: Shared; moving: boolean }) {
    const { nodes, animations } = useGLTF(model(garment.cut), false, false) as unknown as { nodes: Record<string, THREE.Mesh>; animations: THREE.AnimationClip[] };
    const cut = cutOf(garment);
    const invalidate = useThree(state => state.invalidate);
    const get = useThree(state => state.get);
    const drag = useRef<Drag | null>(null);
    const change = useRef(onChange);
    useEffect(() => { change.current = onChange; });

    const relieved = useMemo(() => ({ knit: knitRelief(), rib: ribRelief() }), []);
    const panels = useMemo(() => Object.fromEntries(SIDES.map(name => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 2048;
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
        for (const name of SIDES) {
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
        state.yaw = yaw;
        trail(state, turning, step);
        if (!moving) state.twist = state.speed = 0;
        cloth.move(state.time, state.strength, state.twist);
        drawFrame(frame, active, active && cloth.locate[active.side], camera, size, sharedRef.current.guide);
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
            let dx = x - held.x, dy = y - held.y;
            if (event.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
            const next = { ...from, x: from.x + dx / area.w, y: from.y + dy / area.h };
            if (!event.ctrlKey && !event.metaKey && Math.abs(next.x - 0.5) < 0.015) next.x = 0.5; // clicks into the middle
            sharedRef.current.guide = true;
            change.current(held.layer.id, clampTransform(area, aspect, next), held.gesture);
        };
        const end = () => {
            if (!drag.current) return;
            drag.current = null;
            sharedRef.current.guide = false;
            invalidate();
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
    }, [get, invalidate, sharedRef]);

    const spot = (event: ThreeEvent<MouseEvent>) => {
        const side = SIDES.find(name => name === event.object.name);
        if (!side || !event.uv) return;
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
                const layer = event.nativeEvent.altKey ? onCopy(found.layer) : found.layer;
                drag.current = { ...found, layer, gesture: `drag ${++gestures}` };
                onSelect(layer.id);
            }}
            onClick={event => { event.stopPropagation(); if (event.delta < 4 && !spot(event)) onSelect(); }}
            onPointerMove={event => {
                event.stopPropagation();
                if (drag.current || event.nativeEvent.buttons || event.nativeEvent.pointerType === "touch") return;
                sharedRef.current.overPrint = !!spot(event);
                cursor(sharedRef.current.overPrint ? "move" : "");
            }}
            onPointerOut={() => { sharedRef.current.overPrint = false; if (!drag.current) cursor(""); }}>
            {PANELS.map(name => (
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
        const yaw = last.current ? orbit.getAzimuthalAngle() : YAW[shown.current];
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
        const seen = facing(yaw);
        if (!to && seen !== shown.current) {
            shown.current = seen;
            onSide(seen);
        }
    }, -1);

    useImperativeHandle(ref, () => ({
        face(to) {
            const small = (side: Side) => side === "left" || side === "right"; // a sleeve is looked at from close by
            const now = goal.current?.distance ?? controls.current!.getDistance();
            const distance = small(to) ? Math.min(now, fit(aspect) * 0.6) : small(shown.current) ? fit(aspect) : now;
            shown.current = to;
            goal.current = { yaw: YAW[to], tilt: TILT, distance };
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
            stand(camera, new THREE.Vector3(), YAW[face], TILT, fit(1) * 0.92, 1);
            picture.width = picture.height = size;
            try {
                sharedRef.current.rest();
                light(key.current!, scene, YAW[face]);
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

type Spot = [number, number];
type Frame = RefObject<{ box: SVGPathElement; guide: SVGPathElement; stem: SVGLineElement; knob: SVGGElement; corners: SVGGElement[]; all: SVGGElement; centre: Spot; at: Spot[] } | null>;

/** Lays the frame on the folds of the cloth and puts the handles at its edge. */
function drawFrame(frame: Frame, active: Layer | undefined, locate: Locate | undefined, camera: THREE.Camera, size: { width: number; height: number }, guide: boolean) {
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
    const top = at(0, -h) ?? centre;
    const reach = Math.hypot(top[0] - centre[0], top[1] - centre[1]) || 1;
    const knob = [top[0] + ((top[0] - centre[0]) / reach) * 30, top[1] + ((top[1] - centre[1]) / reach) * 30];
    Object.entries({ x1: top[0], y1: top[1], x2: knob[0], y2: knob[1] }).forEach(([name, value]) => parts.stem.setAttribute(name, value.toFixed(1)));
    parts.knob.setAttribute("transform", `translate(${knob[0]} ${knob[1]})`);
    parts.centre = [centre[0], centre[1]];
    parts.corners.forEach((corner, i) => {
        const [x, y] = at(corners[i][0], corners[i][1]) ?? centre;
        corner.setAttribute("transform", `translate(${x} ${y})`);
        parts.at[i] = [x, y];
    });
    const { area } = box, middle = area.x + area.w / 2;
    const line = guide && active!.transform.x === 0.5 ? Array.from({ length: 25 }, (_, i) => project(middle, area.y + (area.h * i) / 24)).filter(spot => spot !== null) : [];
    parts.guide.setAttribute("d", line.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(""));
}

type Pull = { /** 0 to 3: the corner being pulled, clockwise from the top left. */ corner?: number; from: Transform; start: Spot; centre: Spot; opposite: Spot; gesture: string };
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const GRIP = "fill-transparent [r:15px] pointer-coarse:[r:22px]";

/** Handles over the 3D view, as in any picture editor: pull a corner to scale, the knob to turn. */
function Handles({ frame, active, onChange, sharedRef }: Pick<StageProps, "active" | "onChange"> & { frame: Frame; sharedRef: Shared }) {
    const svg = useRef<SVGSVGElement>(null);
    const pull = useRef<Pull | null>(null);
    useImperativeHandle(frame, () => {
        const find = <T extends SVGElement>(name: string) => svg.current!.querySelector<T>(`[data-part=${name}]`)!;
        const parts: NonNullable<Frame["current"]> = {
            all: find<SVGGElement>("all"), box: find<SVGPathElement>("box"), guide: find<SVGPathElement>("guide"), stem: find<SVGLineElement>("stem"), knob: find<SVGGElement>("knob"),
            corners: CORNERS.map((_, i) => find<SVGGElement>(`corner${i}`)), centre: [0, 0], at: [],
        };
        return parts;
    }, []);

    const pointer = (event: PointerEvent): Spot => {
        const area = svg.current!.getBoundingClientRect();
        return [event.clientX - area.left, event.clientY - area.top];
    };
    const grip = (corner?: number) => ({
        onPointerEnter() { sharedRef.current.overHandle = true; },
        onPointerLeave() { sharedRef.current.overHandle = !!pull.current; },
        onPointerDown(event: PointerEvent<SVGGElement>) {
            if (event.button || !active) return;
            event.stopPropagation();
            event.currentTarget.setPointerCapture(event.pointerId);
            const { centre, at } = frame.current!;
            pull.current = { corner, from: active.transform, start: pointer(event), centre, opposite: at[((corner ?? 0) + 2) % 4], gesture: `pull ${++gestures}` };
        },
        onPointerMove(event: PointerEvent) {
            const held = pull.current;
            if (!held || !active) return;
            const { area, aspect } = layout(active), { from, start } = held, [x, y] = pointer(event);
            const set = (next: Transform) => onChange(active.id, clampTransform(area, aspect, next), held.gesture);
            if (held.corner === undefined) {
                const angle = ([px, py]: Spot) => (Math.atan2(py - held.centre[1], px - held.centre[0]) * 180) / Math.PI;
                const r = from.r + angle([x, y]) - angle(start), snap = event.shiftKey ? 15 : 90, near = Math.round(r / snap) * snap;
                return set({ ...from, r: event.shiftKey || Math.abs(r - near) < 3 ? near : r }); // clicks upright and level
            }
            // The opposite corner stays where it is; with Alt, the middle does.
            const fixed = event.altKey ? held.centre : held.opposite, along = [start[0] - fixed[0], start[1] - fixed[1]];
            const wanted = ((x - fixed[0]) * along[0] + (y - fixed[1]) * along[1]) / (along[0] ** 2 + along[1] ** 2 || 1);
            const s = clampTransform(area, aspect, { ...from, s: from.s * Math.max(wanted, 0) }).s, grown = event.altKey ? 0 : s / from.s - 1;
            const { w, h } = artworkBox(area, aspect, from), turn = (from.r * Math.PI) / 180;
            const dx = (CORNERS[held.corner][0] * w * grown) / 2, dy = (CORNERS[held.corner][1] * h * grown) / 2;
            set({ ...from, s, x: from.x + (dx * Math.cos(turn) - dy * Math.sin(turn)) / area.w, y: from.y + (dx * Math.sin(turn) + dy * Math.cos(turn)) / area.h });
        },
        onLostPointerCapture() { pull.current = null; sharedRef.current.overHandle = false; },
    });

    return (
        <svg ref={svg} className="pointer-events-none absolute inset-0 size-full select-none">
            <g data-part="all" style={{ display: "none" }} className="fill-white stroke-[#2f8bff] stroke-2">
                <path data-part="guide" className="fill-none stroke-[#ff2e7e] stroke-1" />
                <path data-part="box" className="fill-none" />
                <line data-part="stem" />
                {/* Large transparent circles give touch-sized handles. */}
                <g data-part="knob" className="pointer-events-auto cursor-grab touch-none active:cursor-grabbing" {...grip()}>
                    <circle className={`${GRIP} stroke-none`} /><circle r={6} />
                </g>
                {CORNERS.map(([x, y], i) => (
                    <g key={i} data-part={`corner${i}`} className={`pointer-events-auto touch-none ${x === y ? "cursor-nwse-resize" : "cursor-nesw-resize"}`} {...grip(i)}>
                        <circle className={`${GRIP} stroke-none`} /><rect x={-5} y={-5} width={10} height={10} rx={2} />
                    </g>
                ))}
            </g>
        </svg>
    );
}

/** The 3D tee: drag a print to move it, anything else to turn the tee. */
export default function TeeScene({ side, onSide, awake, seen, label, ref, ...tee }: StageProps & { awake: boolean; /** On screen: nothing moves unseen. */ seen: boolean }) {
    const { t } = useMarket();
    const frame: Frame = useRef(null);
    const sharedRef: Shared = useRef({ overPrint: false, overHandle: false, guide: false, rest() {} });
    const [moving, setMoving] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);
    return (
        <>
            <Canvas frameloop={moving && seen ? "always" : "demand"} shadows="percentage" dpr={[1, 2]} camera={{ fov: FOV, near: 0.1, far: 10 }} role="img" aria-label={label}
                onPointerMissed={() => tee.onSelect()} gl={{ antialias: true, alpha: true, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.12 }} className="cursor-grab mask-x-from-96% mask-t-from-95% touch-pan-y! active:cursor-grabbing [&_*]:touch-pan-y!">
                <Studio side={side} onSide={onSide} awake={awake} sharedRef={sharedRef} ref={ref} />
                <Suspense><Tee {...tee} frame={frame} sharedRef={sharedRef} moving={moving && seen} /></Suspense>
            </Canvas>
            <Handles frame={frame} active={tee.active} onChange={tee.onChange} sharedRef={sharedRef} />
            <button type="button" onClick={() => setMoving(!moving)} aria-label={t(moving ? "Dừng chuyển động" : "Cho áo đung đưa")} title={t(moving ? "Dừng chuyển động" : "Cho áo đung đưa")}
                className="absolute bottom-0 left-0 grid size-11 cursor-pointer place-items-center text-white/70 hover:text-white focus-visible:outline-2 focus-visible:outline-white">
                {moving ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
            </button>
        </>
    );
}
