"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { Side } from "@/data/printing";
import { drawPrints, type Shirt } from "./GarmentPreview";

// Map each fabric panel to the same 1000 × 1200 coordinates as the flat editor.
function panel(large: boolean, face: Side) {
    const cols = 96, rows = 84;
    const mesh = new THREE.PlaneGeometry(1, 1, cols, rows);
    const { position, uv } = mesh.attributes;
    const width = large ? 340 : 300;
    const arm = large ? 470 : 400;
    for (let j = 0; j <= rows; j++) {
        const v = j / rows;
        for (let i = 0; i <= cols; i++) {
            const u = i / cols * 2 - 1;
            const x = Math.abs(u) * width;
            const neck = Math.max(0, 1 - (x / 120) ** 2);
            const top = 90 + neck * (face === "front" ? large ? 60 : 55 : 10) + 60 * Math.max(0, x - 120) / (width - 120);
            const y = top + v * ((large ? 1170 : 1150) - top);
            const fold = Math.cos(17 * u + v * 3) * 4 + Math.sin(29 * u - v * 4) * 2;
            const drape = 105 + fold * (.25 + u * u + v * .5);
            const z = drape * Math.sqrt(1 - u * u) * (1 - (1 - neck * .75) * Math.exp(-v * 16));
            const k = j * (cols + 1) + i;
            position.setXYZ(k, u * width, 620 - y, z);
            uv.setXY(k, .5 + u * width / 1000, 1 - y / 1200);
        }
    }
    mesh.computeVertexNormals();
    const group = new THREE.Group();
    const canvas = document.createElement("canvas");
    canvas.width = 1000;
    canvas.height = 1200;
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 1 });
    group.add(new THREE.Mesh(mesh, material));
    for (const sign of [-1, 1]) {
        const sleeve = new THREE.PlaneGeometry(1, 1, 24, 24);
        const { position, uv } = sleeve.attributes;
        for (let j = 0; j <= 24; j++) {
            for (let i = 0; i <= 24; i++) {
                const u = i / 24, v = j / 24;
                const x = sign * (width + u * ((large ? 490 : 480) - width - v * (large ? 100 : 130)));
                const y = (150 + (arm - 150) * v) * (1 - u) + u * (arm + v * (large ? 90 : 70));
                const z = 50 * Math.sin(v * Math.PI) * Math.sin(u * Math.PI / 2);
                position.setXYZ(j * 25 + i, x, 620 - y, z);
                uv.setXY(j * 25 + i, .5 + x / 1000, 1 - y / 1200);
            }
        }
        sleeve.computeVertexNormals();
        group.add(new THREE.Mesh(sleeve, material));
    }
    if (face === "back") group.rotation.y = Math.PI;
    function paint({ color, layers }: Pick<Shirt, "color" | "layers">) {
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = color.hex;
        ctx.fillRect(0, 0, 1000, 1200);
        ctx.strokeStyle = "#8886";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(360, 96);
        ctx.quadraticCurveTo(500, face === "front" ? 245 : 158, 640, 96);
        ctx.stroke();
        drawPrints(ctx, layers, face);
        map.needsUpdate = true;
    }
    return { group, map, material, paint };
}

export default function Shirt3D({ garment, color, layers, side, onSide, onFail }: Shirt & { side: Side; onSide: (face: Side) => void; onFail: () => void }) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const view = useRef<{ panels: ReturnType<typeof panel>[]; draw: () => void } | null>(null);
    const angle = useRef(0);
    const start = useRef(0);
    const fail = useRef(onFail);

    useEffect(() => {
        const context = canvas.current!.getContext("webgl2", { antialias: true, alpha: true });
        if (!context) return fail.current();
        const renderer = new THREE.WebGLRenderer({ canvas: canvas.current!, context, alpha: true });
        renderer.setSize(900, 1080, false);
        const camera = new THREE.OrthographicCamera(-520, 520, 624, -624, 1, 3000);
        camera.position.z = 1600;
        const scene = new THREE.Scene();
        const light = new THREE.DirectionalLight(0xffffff, 2.2);
        light.position.set(-3, 5, 5);
        const model = new THREE.Group();
        const panels = (["front", "back"] as const).map(face => panel(garment.id === "oversized", face));
        model.add(...panels.map(item => item.group));
        scene.add(model, light, new THREE.AmbientLight(0xffffff, 1.25));
        view.current = { panels, draw() {
            model.rotation.y = angle.current;
            renderer.render(scene, camera);
        } };
        return () => {
            view.current = null;
            for (const { group, material, map } of panels) {
                group.children.forEach(child => (child as THREE.Mesh).geometry.dispose());
                material.dispose();
                map.dispose();
            }
            renderer.dispose();
        };
    }, [garment]);

    useEffect(() => {
        angle.current = (side === "back" ? Math.PI : 0) + .28;
        view.current?.draw();
    }, [side]);

    useEffect(() => {
        if (!view.current) return;
        for (const panel of view.current.panels) panel.paint({ color, layers });
        view.current.draw();
    }, [garment, color, layers]);

    const selectFace = () => onSide(Math.cos(angle.current) < 0 ? "back" : "front");

    return <canvas ref={canvas} tabIndex={0} aria-label="INNOIR 3D" className="block aspect-[5/6] w-full cursor-grab touch-pan-y active:cursor-grabbing"
        onPointerDown={event => {
            event.currentTarget.setPointerCapture(event.pointerId);
            start.current = angle.current - event.clientX * .012;
        }}
        onPointerMove={event => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
            angle.current = start.current + event.clientX * .012;
            view.current?.draw();
        }}
        onLostPointerCapture={selectFace}
        onKeyDown={event => {
            if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
            event.preventDefault();
            angle.current += event.key === "ArrowLeft" ? -.2 : .2;
            selectFace();
            view.current?.draw();
        }} />;
}
