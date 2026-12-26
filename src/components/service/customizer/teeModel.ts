// The tee as a body: the photographed outline of each side, rounded out and hung in light folds.
import * as THREE from "three";
import { VIEWBOX, type Side } from "@/data/printing";
import { paintSide, teeBox, type Cloth, type Shirt } from "./tee";

const COLS = 150, ROWS = 114;
const DEPTH = 92; // half the thickness of the worn tee, in preview units
const ROUND = 200; // how far in from the outline the body stops curving

/** Folds of hanging cotton: up from the hem, and pulled from the armpits towards the chest. */
function fold(x: number, y: number) {
    const low = Math.min(Math.max((y - 260) / 420, 0), 1);
    const hem = Math.sin(x * 0.047 + Math.sin(y * 0.011) * 1.4) * 4.5 + Math.sin(x * 0.083 - y * 0.009 + 1.7) * 2.2;
    let pull = 0;
    for (const sign of [-1, 1]) {
        const dx = (x - 500) * sign, along = 285 - dx, across = y - 285 - along * 0.55;
        if (along > -40) pull += Math.sin(across * 0.075) * 5 * Math.exp(-((across / 85) ** 2)) * Math.exp(-(((along - 60) / 105) ** 2));
    }
    return hem * low * low + pull;
}

function body(cloth: Cloth, shirt: Shirt, side: Side) {
    const box = teeBox(cloth[side], shirt.garment);
    const cell = box.w / COLS, wide = COLS + 1, tall = ROWS + 1;
    const canvas = document.createElement("canvas");
    canvas.width = wide;
    canvas.height = tall;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(cloth[side], 0, 0, wide, tall);
    const alpha = ctx.getImageData(0, 0, wide, tall).data;

    // Distance to the outline, in two sweeps over the grid.
    const far = new Float32Array(wide * tall);
    const at = (i: number, j: number) => (i < 0 || j < 0 || i >= wide || j >= tall ? 0 : far[j * wide + i]);
    for (let j = 0; j < tall; j++) for (let i = 0; i < wide; i++) {
        const near = Math.min(at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + 1.41, at(i + 1, j - 1) + 1.41);
        far[j * wide + i] = alpha[(j * wide + i) * 4 + 3] > 127 ? near : 0;
    }
    for (let j = tall - 1; j >= 0; j--) for (let i = wide - 1; i >= 0; i--) {
        far[j * wide + i] = Math.min(far[j * wide + i], at(i + 1, j) + 1, at(i, j + 1) + 1, at(i + 1, j + 1) + 1.41, at(i - 1, j + 1) + 1.41);
    }
    let depth = far.map(d => 1 - (1 - Math.min((d * cell) / ROUND, 1)) ** 2);
    for (let pass = 0; pass < 10; pass++) {
        const last = depth;
        depth = last.map((value, k) => {
            const i = k % wide, j = (k / wide) | 0;
            if (!far[k] || !i || !j || i === wide - 1 || j === tall - 1) return value;
            return (value * 4 + last[k - 1] + last[k + 1] + last[k - wide] + last[k + wide]) / 8;
        });
    }

    const geometry = new THREE.PlaneGeometry(1, 1, COLS, ROWS);
    const { position, uv } = geometry.attributes;
    for (let k = 0; k < wide * tall; k++) {
        const x = box.x + ((k % wide) / COLS) * box.w, y = box.y + (((k / wide) | 0) / ROWS) * box.h;
        position.setXYZ(k, x - VIEWBOX.w / 2, VIEWBOX.h / 2 - y, depth[k] * DEPTH + fold(x, y) * Math.min(depth[k] * 2, 1));
        uv.setXY(k, x / VIEWBOX.w, 1 - y / VIEWBOX.h);
    }
    geometry.computeVertexNormals();
    return geometry;
}

/** The knit, seen only up close. */
function knit() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext("2d")!;
    for (let y = 0; y < 64; y += 4) for (let x = 0; x < 64; x += 4) {
        const light = 120 + Math.random() * 90;
        ctx.fillStyle = `rgb(${light},${light},${light})`;
        ctx.fillRect(x, y + ((x >> 2) % 2) * 2, 3, 3);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(48, 38);
    return texture;
}

export default class TeeModel {
    private renderer: THREE.WebGLRenderer;
    private scene = new THREE.Scene();
    private camera = new THREE.OrthographicCamera(-VIEWBOX.w / 2, VIEWBOX.w / 2, VIEWBOX.h / 2, -VIEWBOX.h / 2, 1, 3000);
    private model = new THREE.Group();
    private bump = knit();
    private sides: Record<Side, { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>; canvas: HTMLCanvasElement; map: THREE.CanvasTexture }>;
    private worn: Shirt | null = null;

    constructor(canvas: HTMLCanvasElement, private cloth: Cloth) {
        this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
        this.camera.position.z = 1500;
        const key = new THREE.DirectionalLight("#fffaf2", 2.7);
        key.position.set(-0.75, 0.8, 1);
        const rim = new THREE.DirectionalLight("#dfe8ff", 1.6);
        rim.position.set(1, 0.35, 0.05);
        this.scene.add(key, rim, new THREE.AmbientLight("#ffffff", 1.25), this.model);
        const make = (side: Side) => {
            const canvas = document.createElement("canvas");
            canvas.width = VIEWBOX.w * 2;
            canvas.height = VIEWBOX.h * 2;
            const map = new THREE.CanvasTexture(canvas);
            map.colorSpace = THREE.SRGBColorSpace;
            map.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
            const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ map, bumpMap: this.bump, bumpScale: 0.5, transparent: true, alphaTest: 0.02 }));
            if (side === "back") mesh.rotation.y = Math.PI;
            this.model.add(mesh);
            return { mesh, canvas, map };
        };
        this.sides = { front: make("front"), back: make("back") };
    }

    /** Repaints only the side that changed: this runs while a print is being dragged. */
    dress(shirt: Shirt) {
        const { worn } = this;
        for (const side of ["front", "back"] as const) {
            const { mesh, canvas, map } = this.sides[side];
            const refit = worn?.garment.width !== shirt.garment.width;
            if (refit) {
                mesh.geometry.dispose();
                mesh.geometry = body(this.cloth, shirt, side);
            }
            const [before, now] = [worn, shirt].map(item => item?.layers.filter(layer => layer.side === side) ?? []);
            if (!refit && worn?.color === shirt.color && before.length === now.length && now.every((layer, i) => layer === before[i])) continue;
            paintSide(canvas, this.cloth, shirt, side);
            map.needsUpdate = true;
        }
        this.worn = shirt;
    }

    resize(width: number, height: number) {
        this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
        this.renderer.setSize(width, height, false);
    }

    draw(angle: number) {
        this.model.rotation.y = angle;
        this.renderer.render(this.scene, this.camera);
    }

    dispose() {
        for (const { mesh, map } of Object.values(this.sides)) {
            mesh.geometry.dispose();
            mesh.material.dispose();
            map.dispose();
        }
        this.bump.dispose();
        this.renderer.dispose();
    }
}
