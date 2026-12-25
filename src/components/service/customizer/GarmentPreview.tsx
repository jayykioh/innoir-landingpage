"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { placements, VIEWBOX, type Garment, type GarmentColor, type Side } from "@/data/printing";
import { artworkBox, clampTransform, type Transform } from "@/lib/printing/geometry";

export type Layer = {
    id: number;
    side: Side;
    image: HTMLImageElement;
    name: string;
    placementId: string;
    transform: Transform;
};

export type Shirt = { garment: Garment; color: GarmentColor; layers: Layer[] };

type Props = Shirt & {
    side: Side;
    active?: Layer;
    onSelect: (id: number) => void;
    onChange: (transform: Transform) => void;
    label: string;
};

type Drag = { mode: "move" | "scale" | "rotate"; start: Transform; px: number; py: number; cx: number; cy: number; d0: number; a0: number };

const isLight = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 140;
};

export const placementOf = (id: string) => placements.find(item => item.id === id)!;

/** Where the artwork sits in preview coordinates for a given transform. */
export function layout(state: Layer, t = state.transform) {
    const { area } = placementOf(state.placementId);
    const aspect = state.image.naturalWidth / state.image.naturalHeight;
    return { area, aspect, cx: area.x + t.x * area.w, cy: area.y + t.y * area.h, ...artworkBox(area, aspect, t) };
}

export default function GarmentPreview({ garment, color, side, layers, active, onSelect, onChange, label }: Props) {
    const ink = isLight(color.hex) ? "#111" : "#fff";
    return (
        <svg viewBox="0 0 1000 1200" role="group" aria-label={label} className="block w-full select-none">
            <path d={garment.shape[side]} fill={color.hex} stroke="#888" strokeWidth={2} strokeLinejoin="round" />
            <path d={side === "front" ? "M365 95 Q500 243 635 95" : "M365 95 Q500 155 635 95"} fill="none" stroke={ink} opacity=".2" strokeWidth="3" />
            {layers.filter(item => item.side === side).map(item => (
                <Decal key={item.id} state={item} editable={active === item} ink={ink} label={item.name}
                    onSelect={onSelect} onChange={onChange} />
            ))}
        </svg>
    );
}

function Decal({ state, editable, ink, label, onSelect, onChange }: Pick<Props, "onSelect" | "onChange" | "label"> & { state: Layer; editable: boolean; ink: string }) {
    const drag = useRef<Drag | null>(null);
    // Only this component re-renders while dragging; the parent gets the result on release.
    const [draft, setDraft] = useState<Transform | null>(null);
    const draftRef = useRef<Transform | null>(null);
    const t = draft ?? state.transform;
    const box = layout(state, t);
    const point = (event: PointerEvent<SVGElement>) => {
        const matrix = event.currentTarget.ownerSVGElement?.getScreenCTM();
        return matrix ? new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse()) : null;
    };

    const begin = (mode: Drag["mode"]) => (event: PointerEvent<SVGElement>) => {
        const p = point(event);
        if (!p) return;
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
        draftRef.current = clampTransform(box.area, box.aspect, next);
        setDraft(draftRef.current);
    };

    const end = () => {
        if (drag.current && draftRef.current) onChange?.(draftRef.current);
        drag.current = null;
        draftRef.current = null;
        setDraft(null);
    };

    const keyboard = (event: KeyboardEvent) => {
        const step = event.shiftKey ? 0.05 : 0.01;
        const turn = event.shiftKey ? 15 : 1;
        const changes: Record<string, Partial<Transform>> = {
            ArrowLeft: { x: t.x - step }, ArrowRight: { x: t.x + step },
            ArrowUp: { y: t.y - step }, ArrowDown: { y: t.y + step },
            "+": { s: t.s * 1.05 }, "=": { s: t.s * 1.05 }, "-": { s: t.s / 1.05 },
            "[": { r: t.r - turn }, "]": { r: t.r + turn },
        };
        const change = changes[event.key];
        if (!change || !onChange) return;
        event.preventDefault();
        onChange(clampTransform(box.area, box.aspect, { ...t, ...change }));
    };

    return (
        <g transform={`translate(${box.cx} ${box.cy}) rotate(${t.r})`}
            onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
            <image href={state.image.src} x={-box.w / 2} y={-box.h / 2} width={box.w} height={box.h}
                preserveAspectRatio="none" className="touch-none cursor-move" onPointerDown={begin("move")} />
            {editable && (
                <g
                    tabIndex={0}
                    role="img"
                    aria-label={label}
                    aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown + - [ ]"
                    onKeyDown={keyboard}
                    className="outline-none [&:focus-visible>rect]:stroke-[#3b82f6]"
                >
                    <rect
                        x={-box.w / 2} y={-box.h / 2} width={box.w} height={box.h}
                        fill="none" stroke={ink} strokeWidth={2} vectorEffect="non-scaling-stroke" pointerEvents="none"
                    />
                    <line x1={0} y1={-box.h / 2} x2={0} y2={-box.h / 2 - 50} stroke={ink} strokeWidth={2} vectorEffect="non-scaling-stroke" />
                    {/* Large transparent circles give touch-sized handles. */}
                    <g className="touch-none cursor-grab" onPointerDown={begin("rotate")}>
                        <circle cx={0} cy={-box.h / 2 - 50} r={45} fill="transparent" />
                        <circle cx={0} cy={-box.h / 2 - 50} r={14} fill={ink} />
                    </g>
                    <g className="touch-none cursor-nwse-resize" onPointerDown={begin("scale")}>
                        <circle cx={box.w / 2} cy={box.h / 2} r={45} fill="transparent" />
                        <rect x={box.w / 2 - 13} y={box.h / 2 - 13} width={26} height={26} fill={ink} />
                    </g>
                </g>
            )}
        </g>
    );
}

export function drawPrints(ctx: CanvasRenderingContext2D, layers: Layer[], side: Side) {
    for (const layer of layers) {
        if (layer.side !== side) continue;
        const box = layout(layer);
        ctx.save();
        ctx.translate(box.cx, box.cy);
        ctx.rotate(layer.transform.r * Math.PI / 180);
        ctx.drawImage(layer.image, -box.w / 2, -box.h / 2, box.w, box.h);
        ctx.restore();
    }
}

export async function exportMockup({ garment, color, layers }: Shirt, labels: Record<Side, string>, summary: string) {
    const canvas = document.createElement("canvas");
    canvas.width = VIEWBOX.w * 3;
    canvas.height = (VIEWBOX.h + 180) * 1.5;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(1.5, 1.5);
    ctx.fillStyle = "#383838";
    ctx.fillRect(0, 0, 2000, 1380);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 34px sans-serif";
    ctx.fillText("INNOIR   /   " + summary, 40, 58, 1920);
    for (const side of ["front", "back"] as const) {
        ctx.save();
        ctx.translate(side === "front" ? 0 : VIEWBOX.w, 30);
        ctx.fillStyle = color.hex;
        ctx.fill(new Path2D(garment.shape[side]));
        drawPrints(ctx, layers, side);
        ctx.fillStyle = "#fff";
        ctx.textAlign = "center";
        ctx.fillText(labels[side], 500, 1230);
        ctx.font = "24px sans-serif";
        ctx.fillText(layers.filter(item => item.side === side).map(item => item.name).join("  /  "), 500, 1280, 930);
        ctx.restore();
    }
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("PNG")), "image/png"));
    const url = URL.createObjectURL(blob);
    const link = Object.assign(document.createElement("a"), { href: url, download: "innoir-" + garment.id + "-" + color.id + ".png" });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
