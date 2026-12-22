"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { placements, VIEWBOX, type Garment, type GarmentColor, type Ground, type Side } from "@/data/printing";
import { artworkBox, clampTransform, type Transform } from "@/lib/printing/geometry";

// file is set for a customer upload (its object URL must be revoked); pet catalogue designs have none.
export type Artwork = { url: string; name: string; width: number; height: number; file?: File; /** Backdrop a catalogue design reads on. */ ground?: Ground };
export type SideState = { artwork: Artwork | null; placementId: string; transform: Transform };

type Props = {
    garment: Garment;
    color: GarmentColor;
    side: Side;
    state: SideState;
    showArea?: boolean;
    onChange?: (transform: Transform) => void;
    label: string;
    className?: string;
};

type Drag = { mode: "move" | "scale" | "rotate"; start: Transform; px: number; py: number; cx: number; cy: number; d0: number; a0: number };

const isLight = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 140;
};

export const placementOf = (id: string) => placements.find(item => item.id === id)!;

/** Where the artwork sits in preview coordinates for a given transform. */
export function layout(state: SideState, t = state.transform) {
    const { area } = placementOf(state.placementId);
    const aspect = state.artwork ? state.artwork.width / state.artwork.height : 1;
    return { area, aspect, cx: area.x + t.x * area.w, cy: area.y + t.y * area.h, ...artworkBox(area, aspect, t) };
}

export default function GarmentPreview({ garment, color, side, state, showArea, onChange, label, className }: Props) {
    const svgRef = useRef<SVGSVGElement>(null);
    const drag = useRef<Drag | null>(null);
    // Only this component re-renders while dragging; the parent gets the result on release.
    const [draft, setDraft] = useState<Transform | null>(null);
    const draftRef = useRef<Transform | null>(null);
    const editable = Boolean(onChange && state.artwork);
    const t = draft ?? state.transform;
    const box = layout(state, t);
    const ink = isLight(color.hex) ? "#111" : "#fff";
    const photo = garment.mockups?.[color.id]?.[side];

    const point = (event: PointerEvent) => {
        const matrix = svgRef.current?.getScreenCTM();
        return matrix ? new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse()) : null;
    };

    const begin = (mode: Drag["mode"]) => (event: PointerEvent<SVGElement>) => {
        const p = point(event);
        if (!editable || !p) return;
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = {
            mode, start: t, px: p.x, py: p.y, cx: box.cx, cy: box.cy,
            d0: Math.max(Math.hypot(p.x - box.cx, p.y - box.cy), 1),
            a0: Math.atan2(p.y - box.cy, p.x - box.cx),
        };
    };

    const move = (event: PointerEvent) => {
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
        <svg
            ref={svgRef}
            viewBox={`0 0 ${VIEWBOX.w} ${VIEWBOX.h}`}
            role="group"
            aria-label={label}
            className={`block aspect-[5/6] h-auto w-full select-none ${editable ? "touch-none" : ""} ${className ?? ""}`}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
        >
            {photo
                ? <image href={photo} width={VIEWBOX.w} height={VIEWBOX.h} preserveAspectRatio="xMidYMid meet" />
                : <path d={garment.shape[side]} fill={color.hex} stroke="rgba(255,255,255,0.25)" strokeWidth={3} strokeLinejoin="round" />}

            {showArea && (
                <rect
                    x={box.area.x} y={box.area.y} width={box.area.w} height={box.area.h}
                    fill="none" stroke={ink} strokeOpacity={0.6} strokeWidth={2} strokeDasharray="10 8" vectorEffect="non-scaling-stroke"
                />
            )}

            {state.artwork && (
                <g transform={`translate(${box.cx} ${box.cy}) rotate(${t.r})`}>
                    <image
                        href={state.artwork.url}
                        x={-box.w / 2} y={-box.h / 2} width={box.w} height={box.h}
                        preserveAspectRatio="none"
                        className={editable ? "cursor-move" : undefined}
                        onPointerDown={begin("move")}
                    />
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
                            <g className="cursor-grab" onPointerDown={begin("rotate")}>
                                <circle cx={0} cy={-box.h / 2 - 50} r={45} fill="transparent" />
                                <circle cx={0} cy={-box.h / 2 - 50} r={14} fill={ink} />
                            </g>
                            <g className="cursor-nwse-resize" onPointerDown={begin("scale")}>
                                <circle cx={box.w / 2} cy={box.h / 2} r={45} fill="transparent" />
                                <rect x={box.w / 2 - 13} y={box.h / 2 - 13} width={26} height={26} fill={ink} />
                            </g>
                        </g>
                    )}
                </g>
            )}
        </svg>
    );
}

const loadImage = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
});

/** Preview PNG of one side. Marked as a preview: production uses the original upload. */
export async function exportMockup(garment: Garment, color: GarmentColor, side: Side, state: SideState, note: string): Promise<Blob> {
    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = VIEWBOX.w * scale;
    canvas.height = VIEWBOX.h * scale;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(scale, scale);
    ctx.fillStyle = "#0a0a0a";
    ctx.fillRect(0, 0, VIEWBOX.w, VIEWBOX.h);

    const photo = garment.mockups?.[color.id]?.[side];
    if (photo) {
        const image = await loadImage(photo);
        const fit = Math.min(VIEWBOX.w / image.width, VIEWBOX.h / image.height);
        ctx.drawImage(image, (VIEWBOX.w - image.width * fit) / 2, (VIEWBOX.h - image.height * fit) / 2, image.width * fit, image.height * fit);
    } else {
        const shape = new Path2D(garment.shape[side]);
        ctx.fillStyle = color.hex;
        ctx.fill(shape);
        ctx.strokeStyle = "rgba(255,255,255,0.25)";
        ctx.lineWidth = 3;
        ctx.stroke(shape);
    }

    if (state.artwork) {
        const box = layout(state);
        const image = await loadImage(state.artwork.url);
        ctx.save();
        ctx.translate(box.cx, box.cy);
        ctx.rotate((state.transform.r * Math.PI) / 180);
        ctx.drawImage(image, -box.w / 2, -box.h / 2, box.w, box.h);
        ctx.restore();
    }

    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.font = "500 22px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(note, VIEWBOX.w / 2, VIEWBOX.h - 18);

    return new Promise((resolve, reject) => canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error("export"))), "image/png"));
}

export function download(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    const link = Object.assign(document.createElement("a"), { href: url, download: name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
