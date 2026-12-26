"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { VIEWBOX, type Side } from "@/data/printing";
import { clampTransform, type Transform } from "@/lib/printing/geometry";
import { layout, loadCloth, paintSide, type Cloth, type Layer, type Shirt } from "./tee";
import type TeeModel from "./teeModel";

const HALF = Math.PI;
const faceOf = (angle: number): Side => (Math.abs(Math.round(angle / HALF)) % 2 ? "back" : "front");

type Props = Shirt & {
    side: Side;
    onSide: (side: Side) => void;
    active?: Layer;
    onSelect: (id: number) => void;
    onChange: (transform: Transform) => void;
    label: string;
};

/** The tee: a print is dragged where it lies, anything else turns the tee, which always comes to rest on one side. */
export default function TeeStage({ garment, color, layers, side, onSide, active, onSelect, onChange, label }: Props) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const model = useRef<TeeModel | null>(null);
    const [cloth, setCloth] = useState<Cloth | null>(null);
    const [mode, setMode] = useState<"loading" | "3d" | "flat">("loading");
    const [still, setStill] = useState(true);
    const turn = useRef({ angle: 0, goal: 0, frame: 0, drag: null as { x: number; from: number } | null });

    useEffect(() => {
        let gone = false;
        const spin = turn.current;
        const element = canvas.current!;
        let watch: ResizeObserver | undefined;
        (async () => {
            const [loaded, module] = await Promise.all([loadCloth(), import("./teeModel").catch(() => null)]);
            if (gone) return;
            setCloth(loaded);
            try {
                if (!module) throw new Error("three");
                const made = new module.default(element, loaded);
                model.current = made;
                watch = new ResizeObserver(() => {
                    made.resize(element.clientWidth, element.clientHeight);
                    made.draw(spin.angle);
                });
                watch.observe(element);
                setMode("3d");
            } catch {
                setMode("flat"); // no WebGL: the same tee, painted flat
            }
        })().catch(() => {});
        return () => {
            gone = true;
            watch?.disconnect();
            cancelAnimationFrame(spin.frame);
            model.current?.dispose();
            model.current = null;
        };
    }, []);

    useEffect(() => {
        const shirt = { garment, color, layers };
        if (mode === "3d") {
            model.current?.dress(shirt);
            model.current?.draw(turn.current.angle);
        }
        if (mode === "flat" && cloth) {
            canvas.current!.width = VIEWBOX.w * 2;
            canvas.current!.height = VIEWBOX.h * 2;
            paintSide(canvas.current!, cloth, shirt, side);
        }
    }, [mode, cloth, garment, color, layers, side]);

    const settle = () => {
        const spin = turn.current;
        cancelAnimationFrame(spin.frame);
        const jump = mode !== "3d" || matchMedia("(prefers-reduced-motion: reduce)").matches;
        const step = () => {
            spin.angle = jump || Math.abs(spin.goal - spin.angle) < 0.004 ? spin.goal : spin.angle + (spin.goal - spin.angle) * 0.13;
            model.current?.draw(spin.angle);
            if (spin.angle !== spin.goal) spin.frame = requestAnimationFrame(step);
            else setStill(true);
        };
        step();
    };
    const turnTo = useRef(settle);
    useEffect(() => { turnTo.current = settle; });
    useEffect(() => {
        const spin = turn.current;
        if (faceOf(spin.goal) === side) return;
        spin.goal += side === "back" ? HALF : -HALF;
        setStill(false);
        turnTo.current();
    }, [side]);

    const release = () => {
        const spin = turn.current;
        if (!spin.drag) return;
        // A short pull is enough to turn it over.
        const pulled = spin.angle - spin.drag.from;
        spin.goal = Math.round((spin.angle + Math.sign(pulled) * Math.min(Math.abs(pulled), 0.9)) / HALF) * HALF;
        spin.drag = null;
        settle();
        onSide(faceOf(spin.goal));
    };

    return (
        <div className="group relative w-full" style={{ aspectRatio: `${VIEWBOX.w} / ${VIEWBOX.h}` }}>
            <canvas ref={canvas} aria-hidden="true" className={`absolute inset-0 size-full transition-opacity duration-500 ${mode === "loading" ? "opacity-0" : ""}`} />
            {/* White that inverts what is under it, so the handles show on any tee. */}
            <svg viewBox={`0 0 ${VIEWBOX.w} ${VIEWBOX.h}`} role="group" aria-label={label}
                className="absolute inset-0 size-full cursor-grab touch-pan-y mix-blend-difference select-none active:cursor-grabbing"
                onPointerDown={event => {
                    if (mode !== "3d" || event.button) return;
                    const spin = turn.current;
                    cancelAnimationFrame(spin.frame);
                    event.currentTarget.setPointerCapture(event.pointerId);
                    spin.drag = { x: event.clientX, from: spin.angle };
                }}
                onPointerMove={event => {
                    const spin = turn.current;
                    if (!spin.drag) return;
                    const pulled = event.clientX - spin.drag.x;
                    if (still && Math.abs(pulled) < 4) return;
                    setStill(false);
                    spin.angle = spin.drag.from + pulled * 0.009;
                    model.current?.draw(spin.angle);
                }}
                onPointerUp={release} onPointerCancel={release}>
                {still && layers.filter(item => item.side === side).map(item => (
                    <Decal key={item.id} state={item} editable={active === item} onSelect={onSelect} onChange={onChange} />
                ))}
            </svg>
        </div>
    );
}

type Drag = { mode: "move" | "scale" | "rotate"; start: Transform; px: number; py: number; cx: number; cy: number; d0: number; a0: number };

/** Handles over a print; the print itself is painted on the cloth. */
function Decal({ state, editable, onSelect, onChange }: Pick<Props, "onSelect" | "onChange"> & { state: Layer; editable: boolean }) {
    const drag = useRef<Drag | null>(null);
    const t = state.transform;
    const box = layout(state);
    const point = (event: PointerEvent<SVGElement>) => {
        const matrix = event.currentTarget.ownerSVGElement?.getScreenCTM();
        return matrix ? new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse()) : null;
    };

    const begin = (mode: Drag["mode"]) => (event: PointerEvent<SVGElement>) => {
        const p = point(event);
        if (!p || event.button) return;
        onSelect(state.id);
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = {
            mode, start: t, px: p.x, py: p.y, cx: box.cx, cy: box.cy,
            d0: Math.max(Math.hypot(p.x - box.cx, p.y - box.cy), 1),
            a0: Math.atan2(p.y - box.cy, p.x - box.cx),
        };
    };

    const move = (event: PointerEvent<SVGElement>) => {
        const d = drag.current;
        const p = d && point(event);
        if (!d || !p) return;
        const next = d.mode === "move"
            ? { ...d.start, x: d.start.x + (p.x - d.px) / box.area.w, y: d.start.y + (p.y - d.py) / box.area.h }
            : d.mode === "scale"
                ? { ...d.start, s: (d.start.s * Math.hypot(p.x - d.cx, p.y - d.cy)) / d.d0 }
                : { ...d.start, r: d.start.r + ((Math.atan2(p.y - d.cy, p.x - d.cx) - d.a0) * 180) / Math.PI };
        // Close to the middle or to upright, it clicks into place.
        if (d.mode === "move" && Math.abs(next.x - 0.5) < 0.015) next.x = 0.5;
        if (d.mode === "rotate" && Math.abs(next.r) < 3) next.r = 0;
        onChange(clampTransform(box.area, box.aspect, next));
    };
    const end = () => { drag.current = null; };

    const keyboard = (event: KeyboardEvent) => {
        const step = event.shiftKey ? 0.05 : 0.01;
        const angle = event.shiftKey ? 15 : 1;
        const changes: Record<string, Partial<Transform>> = {
            ArrowLeft: { x: t.x - step }, ArrowRight: { x: t.x + step },
            ArrowUp: { y: t.y - step }, ArrowDown: { y: t.y + step },
            "+": { s: t.s * 1.05 }, "=": { s: t.s * 1.05 }, "-": { s: t.s / 1.05 },
            "[": { r: t.r - angle }, "]": { r: t.r + angle },
        };
        const change = changes[event.key];
        if (!change) return;
        event.preventDefault();
        onChange(clampTransform(box.area, box.aspect, { ...t, ...change }));
    };

    return (
        <g transform={`translate(${box.cx} ${box.cy}) rotate(${t.r})`} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
            <rect x={-box.w / 2} y={-box.h / 2} width={box.w} height={box.h} fill="transparent" className="cursor-move touch-none" onPointerDown={begin("move")} />
            {editable && (
                <g tabIndex={0} role="img" aria-label={state.name} aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown + - [ ]" onKeyDown={keyboard}
                    className="outline-none transition-opacity focus-visible:opacity-100 [&:focus-visible>rect]:[stroke-width:4] [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus-visible:opacity-100">
                    <rect x={-box.w / 2} y={-box.h / 2} width={box.w} height={box.h} fill="none" stroke="#fff" strokeWidth={1.5} vectorEffect="non-scaling-stroke" pointerEvents="none" />
                    <line x1={0} y1={-box.h / 2} x2={0} y2={-box.h / 2 - 34} stroke="#fff" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
                    {/* Large transparent circles give touch-sized handles. */}
                    <g className="cursor-grab touch-none" onPointerDown={begin("rotate")}>
                        <circle cx={0} cy={-box.h / 2 - 34} r={42} fill="transparent" />
                        <circle cx={0} cy={-box.h / 2 - 34} r={9} fill="#fff" />
                    </g>
                    <g className="cursor-nwse-resize touch-none" onPointerDown={begin("scale")}>
                        <circle cx={box.w / 2} cy={box.h / 2} r={42} fill="transparent" />
                        <rect x={box.w / 2 - 9} y={box.h / 2 - 9} width={18} height={18} fill="#fff" />
                    </g>
                </g>
            )}
        </g>
    );
}
