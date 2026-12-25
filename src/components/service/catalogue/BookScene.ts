// The catalogue as a real object: board covers, stacked paper and one bending sheet, lit from the upper left.
import * as THREE from "three";
import { bendRow, nextStop, settle, type Bend, type Opening } from "@/lib/printing/book";
import { COVER, RATIO, type PageStore } from "./pageArt";

const COLUMNS = 44; // along the sheet
const ROWS = 14; // up the sheet
const THICK = 0.075; // all pages together, in page widths
const BOARD = 0.012;
const OVERHANG = 0.018; // the boards stick out past the paper
const LAYERS = 7; // visible sheet edges per side
const FOV = 26;
const TILT = 0.17;
const LEAN = 0.56; // a closed book stands turned, showing its paper edge
const TAP = 8; // px a press may wander and still be a tap
const HOLD = 260; // ms of holding still before a press turns the book instead of a page
const YAW = 0.95; // furthest the hand can turn the book, in radians
const PITCH = 0.6;
const PEEKS = 3; // times the closed book lifts its own cover before it gives up

type Turn = {
    lo: number;
    hi: number;
    p: number;
    v: number;
    /** 0 or 1 while the sheet moves by itself; null while it is held. */
    target: number | null;
    curl: number;
    peel: number;
    peelTo: number;
    grab: number;
    rigid: boolean;
};

type Options = {
    openings: Opening[];
    single: boolean;
    start: number;
    reduced: boolean;
    store: PageStore;
    onRest: (at: number) => void;
    onMove: () => void;
    onLost: () => void;
    /** What is printed at this point of a page: a tap runs it, otherwise it only answers whether there is anything. */
    onSpot: (page: number, x: number, y: number, run: boolean) => boolean;
};

/** A sheet of paper: a grid whose cross-section is recomputed when it bends. */
class Paper {
    readonly geometry = new THREE.BufferGeometry();
    private position: THREE.BufferAttribute;
    private row = new Float32Array((COLUMNS + 1) * 2);

    constructor(mirrored: boolean) {
        const count = (COLUMNS + 1) * (ROWS + 1);
        const uv = new Float32Array(count * 2);
        const index: number[] = [];
        for (let j = 0; j <= ROWS; j++) {
            for (let i = 0; i <= COLUMNS; i++) {
                const at = j * (COLUMNS + 1) + i;
                uv[at * 2] = mirrored ? 1 - i / COLUMNS : i / COLUMNS;
                uv[at * 2 + 1] = j / ROWS;
                if (i < COLUMNS && j < ROWS) index.push(at, at + 1, at + COLUMNS + 2, at, at + COLUMNS + 2, at + COLUMNS + 1);
            }
        }
        this.position = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
        this.geometry.setAttribute("position", this.position);
        this.geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
        this.geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
        this.geometry.setIndex(index);
    }

    bend(bend: Bend, { width = 1, lift = 0 } = {}) {
        for (let j = 0; j <= ROWS; j++) {
            const v = j / ROWS;
            bendRow(bend, v, COLUMNS, this.row);
            for (let i = 0; i <= COLUMNS; i++) {
                this.position.setXYZ(j * (COLUMNS + 1) + i, this.row[i * 2] * width, (v - 0.5) * RATIO, this.row[i * 2 + 1] + lift);
            }
        }
        this.commit();
    }

    /** A board: flat, turning around a hinge that sinks as the cover opens. */
    hinge(p: number, from: number) {
        const angle = Math.PI * p;
        const z = from * (1 - p);
        for (let j = 0; j <= ROWS; j++) {
            for (let i = 0; i <= COLUMNS; i++) {
                const s = (i / COLUMNS) * (1 + OVERHANG);
                this.position.setXYZ(j * (COLUMNS + 1) + i, Math.cos(angle) * s, (j / ROWS - 0.5) * RATIO * (1 + OVERHANG * 1.6), z + Math.sin(angle) * s);
            }
        }
        this.commit();
    }

    private commit() {
        this.position.needsUpdate = true;
        this.geometry.computeVertexNormals();
        this.geometry.computeBoundingSphere();
    }
}

const flat = (side: "left" | "right", height: number): Bend => ({ p: side === "left" ? 1 : 0, curl: 0, peel: 0, grab: 0, left: height, right: height });

function clothBump() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    const data = ctx.createImageData(256, 256);
    for (let y = 0; y < 256; y++) {
        for (let x = 0; x < 256; x++) {
            // Woven threads: over and under in turn.
            const over = ((x >> 2) + (y >> 2)) % 2;
            const thread = over ? Math.sin(((x % 4) / 4) * Math.PI) : Math.sin(((y % 4) / 4) * Math.PI);
            const value = 90 + thread * 90 + Math.random() * 50;
            data.data.set([value, value, value, 255], (y * 256 + x) * 4);
        }
    }
    ctx.putImageData(data, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(3, 3 * RATIO);
    return texture;
}

function softShadow() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    ctx.filter = "blur(22px)";
    ctx.fillStyle = "#000";
    ctx.fillRect(56, 56, 144, 144);
    return new THREE.CanvasTexture(canvas);
}

function edgeLines(along: "x" | "y") {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 32;
    const ctx = canvas.getContext("2d")!;
    for (let i = 0; i < 32; i++) {
        ctx.fillStyle = i % 3 ? "#e9e1cf" : "#a89c83";
        if (along === "x") ctx.fillRect(i, 0, 1, 32);
        else ctx.fillRect(0, i, 32, 1);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

export default class BookScene {
    private renderer: THREE.WebGLRenderer;
    private scene = new THREE.Scene();
    private camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 40);
    private stand = new THREE.Group(); // book, shadow and ground, turned together by the pointer
    private book = new THREE.Group();
    private textures = new Map<number, THREE.CanvasTexture>();
    private bump = clothBump();
    private shadow: THREE.Mesh;
    private leftPage: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
    private rightPage: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
    private sheetFront: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
    private sheetBack: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
    private papers = { left: new Paper(true), right: new Paper(false), front: new Paper(false), back: new Paper(true) };
    private boards: Record<"left" | "right" | "spine", THREE.Mesh>;
    private blocks: Record<"left" | "right", THREE.Mesh>;
    private layers: Record<"left" | "right", { paper: Paper; mesh: THREE.Mesh }[]> = { left: [], right: [] };

    private at: number;
    private last: number;
    private turn: Turn | null = null;
    private goal: number | null = null;
    private press: { id: number; x: number; y: number; bookX: number; bookY: number; moved: boolean; from: number; orbit: { x: number; y: number; yaw: number; pitch: number } | null } | null = null;
    private hold = 0;
    private peeks = 0;
    private peeking = 0;
    private view = { yaw: 0, pitch: 0 };
    private held = { yaw: 0, pitch: 0 }; // where the hand left the book
    private lean = { yaw: 0, pitch: 0 }; // how far it follows the pointer
    private pullTo = 0;
    private time = 0;
    private size = { w: 1, h: 1, top: 0 };
    private disposed = false;

    constructor(private canvas: HTMLCanvasElement, private o: Options) {
        this.at = o.start;
        this.last = o.openings.length - 1;
        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFShadowMap;
        canvas.addEventListener("webglcontextlost", this.lost);
        canvas.addEventListener("touchmove", this.still, { passive: false });

        const key = new THREE.DirectionalLight("#fffaf0", 2.5);
        key.position.set(-2.2, 2.4, 4.6);
        key.castShadow = true;
        key.shadow.mapSize.set(2048, 2048);
        key.shadow.radius = 5;
        key.shadow.bias = -0.0006;
        key.shadow.normalBias = 0.012;
        Object.assign(key.shadow.camera, { left: -1.7, right: 1.7, top: 1.5, bottom: -1.5, near: 1, far: 10 });
        this.scene.add(key, new THREE.AmbientLight("#ffffff", 1.15), this.stand);
        this.stand.add(this.book);

        const page = (paper: Paper, side: THREE.Side) => {
            const mesh = new THREE.Mesh(paper.geometry, new THREE.MeshLambertMaterial({ side }));
            mesh.castShadow = mesh.receiveShadow = true;
            this.book.add(mesh);
            return mesh;
        };
        this.leftPage = page(this.papers.left, THREE.BackSide);
        this.rightPage = page(this.papers.right, THREE.FrontSide);
        this.sheetFront = page(this.papers.front, THREE.FrontSide);
        this.sheetBack = page(this.papers.back, THREE.BackSide);

        const cloth = new THREE.MeshLambertMaterial({ color: COVER, bumpMap: this.bump, bumpScale: 0.5 });
        const box = (material: THREE.Material | THREE.Material[]) => {
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
            mesh.castShadow = mesh.receiveShadow = true;
            this.book.add(mesh);
            return mesh;
        };
        this.boards = { left: box(cloth), right: box(cloth), spine: box(cloth) };
        // Page edges run along the block on every side of it.
        const [across, up] = (["x", "y"] as const).map(along => new THREE.MeshLambertMaterial({ map: edgeLines(along) }));
        const face = new THREE.MeshLambertMaterial({ color: "#e6dfcd" });
        const edges = [across, across, up, up, face, face];
        this.blocks = { left: box(edges), right: box(edges) };
        this.blocks.left.receiveShadow = this.blocks.right.receiveShadow = false; // too thin for the shadow map: it would show as stripes
        for (const side of ["left", "right"] as const) {
            for (let i = 0; i < LAYERS; i++) {
                const paper = new Paper(false);
                const mesh = new THREE.Mesh(paper.geometry, new THREE.MeshLambertMaterial({ color: i % 2 ? "#e6dfcd" : "#d3cab5", side: THREE.DoubleSide }));
                this.book.add(mesh);
                this.layers[side].push({ paper, mesh });
            }
        }

        this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: softShadow(), transparent: true, opacity: 0.85, depthWrite: false }));
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: 0.5 }));
        floor.position.z = -BOARD - 0.004;
        floor.receiveShadow = true;
        this.stand.add(this.shadow, floor);
        this.pose();
        if (!o.reduced) this.peeking = window.setInterval(() => this.peek(), 4500);
    }

    /** Lifts the cover a little and lets it fall, to show that the book opens. */
    private peek() {
        if (++this.peeks > PEEKS) return clearInterval(this.peeking);
        if (this.at !== 0 || this.turn || this.press) return;
        const turn = this.open(1);
        turn.p = 0.01;
        turn.v = 1.9;
        this.wake();
    }

    private lost = (event: Event) => {
        event.preventDefault();
        if (!this.disposed) this.o.onLost();
    };

    /** While a finger turns the book, the page underneath must not scroll. */
    private still = (event: TouchEvent) => {
        if (this.press?.orbit && event.cancelable) event.preventDefault();
    };

    // ---- pages ----

    private texture(page: number) {
        let texture = this.textures.get(page);
        if (!texture) {
            texture = new THREE.CanvasTexture(this.o.store.get(page).canvas);
            texture.colorSpace = THREE.SRGBColorSpace;
            texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
            this.textures.set(page, texture);
        }
        return texture;
    }

    redrawn(page: number) {
        const texture = this.textures.get(page);
        if (texture) texture.needsUpdate = true;
        this.wake();
    }

    private dress(mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>, page: number | null) {
        mesh.visible = page !== null || mesh === this.sheetBack;
        const cover = page !== null && (page === 0 || page === this.o.openings[this.last].right || (!this.o.single && page === this.o.openings[this.last].left));
        const map = page === null ? null : this.texture(page);
        const { material } = mesh;
        if (Boolean(material.map) !== Boolean(map) || Boolean(material.bumpMap) !== cover) material.needsUpdate = true;
        material.map = map;
        material.bumpMap = cover ? this.bump : null;
        material.bumpScale = 0.4;
        // On a phone the back of a turning sheet is plain paper.
        material.color.set(map ? "#ffffff" : this.turn?.rigid ? COVER : "#eee9dd");
    }

    /** Everything needed now and one stop either way; the rest is freed. */
    private stock() {
        const near = new Set<number>();
        const around = this.turn ? [this.turn.lo, this.turn.hi] : [this.at - 1, this.at, this.at + 1];
        for (const i of [this.at, ...around]) {
            const opening = this.o.openings[i];
            if (opening) for (const page of [opening.left, opening.right]) if (page !== null) near.add(page);
        }
        for (const [page, texture] of this.textures) {
            if (near.has(page)) continue;
            texture.dispose();
            this.textures.delete(page);
        }
        this.o.store.keep(near);
        return near;
    }

    private prefetch() {
        // One page per frame, so drawing never stalls a turn that starts right away.
        const queue = [...this.stock()].filter(page => !this.textures.has(page));
        const step = () => {
            const page = queue.shift();
            if (page === undefined || this.disposed) return;
            if (!this.turn) this.renderer.initTexture(this.texture(page));
            setTimeout(step, 30);
        };
        setTimeout(step, 60);
    }

    // ---- shape ----

    private pose() {
        const { openings, single } = this.o;
        const { turn, last } = this;
        const lo = turn ? turn.lo : this.at;
        const hi = turn ? turn.hi : this.at;
        const k = turn ? lo + (hi - lo) * turn.p : this.at;
        const leftHeight = (THICK * k) / last;
        const rightHeight = (THICK * (last - k)) / last;
        const first = lo === 0 && !turn;
        const end = hi === last && !turn;

        const leftPage = openings[lo].left;
        const rightPage = openings[hi].right;
        this.dress(this.leftPage, leftPage);
        this.dress(this.rightPage, rightPage);
        if (single) this.leftPage.visible = false;

        // A cover lies on top as a board; everything else follows its stack.
        if (first) this.papers.right.hinge(0, THICK + BOARD);
        else if (!single && hi === last - 1) this.papers.right.hinge(0, 0.004);
        else this.papers.right.bend(flat("right", rightHeight));
        this.leftPage.position.z = 0;
        if (end) {
            this.papers.left.hinge(1, 0);
            this.leftPage.position.z = THICK + BOARD;
        } else if (lo === 1) {
            this.papers.left.hinge(1, 0);
            this.leftPage.position.z = 0.004;
        } else this.papers.left.bend(flat("left", leftHeight));

        this.sheetFront.visible = this.sheetBack.visible = Boolean(turn);
        if (turn) {
            this.dress(this.sheetFront, openings[lo].right);
            this.dress(this.sheetBack, openings[hi].left);
            if (turn.rigid) {
                const from = lo === 0 ? THICK + BOARD : 0.004;
                const to = lo === 0 ? 0.004 : THICK + BOARD;
                for (const paper of [this.papers.front, this.papers.back]) paper.hinge(turn.p, from - to);
                this.sheetFront.position.z = this.sheetBack.position.z = to;
            } else {
                const bend = { p: turn.p, curl: turn.curl, peel: turn.peel, grab: turn.grab, left: leftHeight, right: rightHeight };
                for (const paper of [this.papers.front, this.papers.back]) paper.bend(bend);
                this.sheetFront.position.z = this.sheetBack.position.z = 0.003;
            }
        }

        // Boards, paper block and the fanned edges under the open pages.
        const coverTurning = turn?.rigid && lo === 0;
        const backTurning = turn?.rigid && hi === last;
        const height = RATIO * (1 + OVERHANG * 1.6);
        const board = (mesh: THREE.Mesh, x: number, width: number, visible: boolean, z = -BOARD / 2, depth = BOARD) => {
            mesh.visible = visible;
            mesh.position.set(x, 0, z);
            mesh.scale.set(width, height, depth);
        };
        const span = 1 + OVERHANG;
        board(this.boards.left, -span / 2, span, !first && !coverTurning);
        board(this.boards.right, span / 2, span, !(end && !single) && !backTurning);
        const closed = first ? 1 : end && !single ? 1 : coverTurning ? 1 - turn!.p : backTurning ? turn!.p : 0;
        const rise = BOARD + (THICK + BOARD) * closed;
        board(this.boards.spine, (first || coverTurning ? -0.012 : end || backTurning ? 0.012 : 0) * closed, 0.03, true, -BOARD - 0.004 + rise / 2, rise);

        for (const side of ["left", "right"] as const) {
            const sign = side === "left" ? -1 : 1;
            const tall = side === "left" ? leftHeight : rightHeight;
            const show = tall > 0.003 && !(single && side === "left");
            const block = this.blocks[side];
            block.visible = show;
            // The block starts beyond the slope into the binding, except when the book is shut.
            const inset = closed > 0.5 ? 0.004 : 0.2;
            const depth = Math.max(tall * 0.9 - 0.003, 0.001);
            const out = 0.012 * closed; // shut, the paper comes out to the boards so its edge shows
            block.scale.set(1 - inset - 0.006 + out, RATIO - 0.004, depth);
            block.position.set(sign * (inset + (1 - inset + out) / 2 - 0.004), 0, depth / 2);
            this.layers[side].forEach(({ paper, mesh }, i) => {
                const share = (i + 0.5) / LAYERS;
                mesh.visible = show && closed < 0.5 && tall > THICK * 0.06;
                if (!mesh.visible) return;
                paper.bend(flat(side, tall * share * 0.96), { width: 1 + (1 - share) * 0.022 * Math.min(tall / THICK + 0.25, 1) });
            });
        }

        // A closed book sits in the middle; an open one is centred on its spine.
        const shift = single ? -0.5 : k <= 1 ? -0.5 * (1 - k) : k >= last - 1 ? 0.5 * (k - last + 1) : 0;
        const lean = Math.max(1 - k, 0);
        this.book.rotation.set(0, -LEAN * lean, -0.04 * lean);
        this.book.position.set(shift, 0, 0.03 * lean);
        const spread = single || first || end ? 1 : 2;
        this.shadow.scale.set(spread * 1.78 + 0.1, RATIO * 1.86, 1);
        this.shadow.position.set(shift + (single || k < 0.5 ? 0.52 : k > last - 0.5 ? -0.48 : 0.02), -0.04, -BOARD - 0.002);
        this.stand.rotation.set(this.view.pitch, this.view.yaw, 0);
        this.stand.updateMatrixWorld(true);
    }

    // ---- motion ----

    private wake() {
        if (this.disposed || this.time) return;
        this.time = performance.now();
        this.renderer.setAnimationLoop(this.frame);
    }

    private frame = (now: number) => {
        const dt = Math.min(Math.max((now - this.time) / 1000, 0.001), 1 / 30);
        this.time = now;
        const { turn } = this;
        let moving = false;
        if (turn) {
            moving = true;
            const before = turn.p;
            const heading = turn.target === null ? Math.sign(this.pullTo - turn.p) || 1 : turn.target ? 1 : -1;
            if (turn.target === null) {
                turn.p += (this.pullTo - turn.p) * (1 - Math.exp(-dt * 20));
                turn.v += ((turn.p - before) / dt - turn.v) * 0.35;
            } else {
                // A light spring: thrown harder, it lands sooner; let go gently, it drifts over.
                const stiff = turn.rigid ? 17 : 24, damp = turn.rigid ? 6.4 : 7.4;
                turn.v += ((turn.target - turn.p) * stiff - turn.v * damp) * dt;
                turn.p += turn.v * dt;
            }
            // The held edge runs ahead of the spine; past the middle the air holds it back.
            const side = this.press && turn.target === null ? this.press.from : heading;
            const along = side > 0 ? turn.p : 1 - turn.p;
            const curl = turn.target === null ? 0.26 * side : 0.27 * side * Math.cos(Math.PI * along);
            turn.curl += (curl - turn.curl) * (1 - Math.exp(-dt * 9));
            turn.peel += (turn.peelTo - turn.peel) * (1 - Math.exp(-dt * 11));

            turn.p = Math.min(Math.max(turn.p, 0), 1);
            if (turn.target !== null && Math.abs(turn.target - turn.p) < 0.0015) {
                turn.p = turn.target;
                turn.v = 0;
                if (!turn.peelTo && turn.peel < 0.01) {
                    this.land();
                    moving = Boolean(this.turn);
                } else if (Math.abs(turn.peelTo - turn.peel) < 0.004) {
                    moving = false; // the corner is held up by the pointer: nothing to animate
                }
            }
        }
        const follow = 1 - Math.exp(-dt * (this.press?.orbit ? 18 : 6));
        for (const axis of ["yaw", "pitch"] as const) {
            const left = this.held[axis] + this.lean[axis] - this.view[axis];
            this.view[axis] += Math.abs(left) < 0.0005 ? left : left * follow;
            if (Math.abs(left) >= 0.0005) moving = true;
        }
        this.pose();
        this.renderer.render(this.scene, this.camera);
        if (!moving) {
            this.time = 0;
            this.renderer.setAnimationLoop(null);
        }
    };

    /** The side a sheet was lying on before it was touched. */
    private home(turn: Turn) {
        return turn.lo === this.at ? 0 : 1;
    }

    private land() {
        const turn = this.turn!;
        this.at = turn.p > 0.5 ? turn.hi : turn.lo;
        this.turn = null;
        if (this.goal === this.at) this.goal = null;
        if (this.goal !== null) {
            this.start(nextStop(this.at, this.goal, this.last));
            return;
        }
        this.prefetch();
        this.o.onRest(this.at);
    }

    private open(to: number, grab = 0): Turn {
        const lo = Math.min(this.at, to), hi = Math.max(this.at, to);
        const p = to > this.at ? 0 : 1;
        const rigid = lo === 0 || (hi === this.last && !this.o.single);
        this.turn = { lo, hi, p, v: 0, target: p, curl: 0, peel: 0, peelTo: 0, grab, rigid };
        return this.turn;
    }

    private start(to: number) {
        if (this.o.reduced) {
            this.turn = null;
            this.at = this.goal ?? to;
            this.goal = null;
            this.prefetch();
            this.o.onRest(this.at);
        } else {
            const same = this.turn && Math.min(this.at, to) === this.turn.lo && Math.max(this.at, to) === this.turn.hi;
            const turn = same ? this.turn! : this.open(to);
            turn.target = to > this.at ? 1 : 0;
            turn.peelTo = 0;
            turn.v += (turn.target ? 1 : -1) * 0.9;
            this.o.onMove();
        }
        this.wake();
    }

    go(to: number) {
        clearInterval(this.peeking);
        const goal = Math.min(Math.max(to, 0), this.last);
        const busy = this.turn && this.turn.target !== this.home(this.turn);
        if (busy) {
            this.goal = goal; // finish this sheet first, then carry on
            return;
        }
        if (goal === this.at) return;
        this.goal = goal;
        this.start(nextStop(this.at, goal, this.last));
    }

    /** One page on or back, counted from where the reader is already heading. */
    step(by: 1 | -1) {
        const heading = this.goal ?? (this.turn ? (this.turn.target === 0 ? this.turn.lo : this.turn.hi) : this.at);
        const idle = !this.turn || this.turn.target === this.home(this.turn);
        this.go((idle ? this.at : heading) + by);
    }

    // ---- pointer ----

    private ray = new THREE.Raycaster();
    private plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -THICK / 2);
    private hit = new THREE.Vector3();
    private toStand = new THREE.Matrix4();
    private locate(event: MouseEvent) {
        const box = this.canvas.getBoundingClientRect();
        this.ray.setFromCamera(new THREE.Vector2(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2), this.camera);
        this.ray.ray.applyMatrix4(this.toStand.copy(this.stand.matrixWorld).invert());
        if (!this.ray.ray.intersectPlane(this.plane, this.hit)) return { x: 9, y: 9 };
        return { x: this.hit.x - this.book.position.x, y: this.hit.y / RATIO + 0.5 };
    }

    down(event: PointerEvent) {
        if (event.button || this.press) return;
        clearInterval(this.peeking);
        const { x, y } = this.locate(event);
        this.press = { id: event.pointerId, x: event.clientX, y: event.clientY, bookX: x, bookY: y, moved: false, from: 0, orbit: null };
        clearTimeout(this.hold);
        this.hold = window.setTimeout(() => this.orbit(event.clientX, event.clientY), HOLD);
    }

    /** From here on the hand turns the whole book. */
    private orbit(x: number, y: number) {
        if (!this.press) return;
        this.press.moved = true;
        // Continue from what is on screen, so picking the book up does not make it jump.
        this.held = { ...this.view };
        this.lean = { yaw: 0, pitch: 0 };
        this.press.orbit = { x, y, ...this.held };
        if (this.turn?.peelTo) this.turn.peelTo = 0;
        this.canvas.style.cursor = "move";
        this.wake();
    }

    /** True once the press has become a drag. */
    move(event: PointerEvent): boolean {
        const { press } = this;
        if (!press) {
            if (event.pointerType === "mouse") this.hover(event);
            return false;
        }
        if (press.id !== event.pointerId) return press.moved;
        const dx = event.clientX - press.x;
        if (!press.moved) {
            if (Math.hypot(dx, event.clientY - press.y) < TAP) return false;
            press.moved = true;
            clearTimeout(this.hold);
            const upright = event.pointerType === "mouse" && Math.abs(event.clientY - press.y) > Math.abs(dx);
            if (upright || !this.grab(Math.sign(dx))) this.orbit(event.clientX, event.clientY);
        }
        if (press.orbit) {
            const limit = (value: number, most: number) => Math.min(Math.max(value, -most), most);
            this.held = {
                yaw: limit(press.orbit.yaw + (event.clientX - press.orbit.x) * 0.005, YAW),
                pitch: limit(press.orbit.pitch + (event.clientY - press.orbit.y) * 0.004, PITCH),
            };
            this.wake();
            return true;
        }
        if (press.from && this.turn?.target === null) {
            const { x } = this.locate(event);
            // The free edge follows the hand along the arc it can really take.
            const gain = this.o.single ? 1.7 : 1.15;
            const edge = Math.min(Math.max(press.from + (x - press.bookX) * gain, -1), 1);
            this.pullTo = Math.acos(edge) / Math.PI;
            this.wake();
        }
        return true;
    }

    /** Takes hold of a page; false when there is none to turn that way. */
    private grab(direction: number): boolean {
        const press = this.press!;
        const { single } = this.o;
        const ahead = direction < 0;
        const inside = Math.abs(press.bookX) < 1.12 && (single || this.at === 0 || this.at === this.last || (ahead ? press.bookX > 0 : press.bookX < 0));
        if (!direction || !inside || press.bookY < -0.04 || press.bookY > 1.04) return false;
        const caught = this.turn && this.turn.target !== this.home(this.turn);
        const to = this.at + (ahead ? 1 : -1);
        if (!caught && (to < 0 || to > this.last)) return false;
        const y = Math.min(Math.max(press.bookY, 0), 1);
        const turn = caught ? this.turn! : this.open(to, y);
        turn.grab = y;
        turn.target = null;
        turn.peelTo = 0;
        this.goal = null;
        // from: where the free edge was, +1 on the right and −1 on the left.
        press.from = caught ? Math.cos(Math.PI * turn.p) || 0.001 : ahead ? 1 : -1;
        this.pullTo = turn.p;
        this.canvas.style.cursor = "grabbing";
        this.o.onMove();
        this.wake();
        return true;
    }

    /** True when the press was more than a tap. */
    up(event: PointerEvent, cancelled = false): boolean {
        const { press, turn } = this;
        if (!press || press.id !== event.pointerId) return false;
        clearTimeout(this.hold);
        this.press = null;
        this.canvas.style.cursor = "";
        if (turn && turn.target === null) {
            turn.target = cancelled ? this.home(turn) : settle(turn.p, turn.v);
            if (this.o.reduced) {
                turn.p = turn.target;
                turn.peel = 0;
            }
            this.wake();
        }
        return press.moved;
    }

    private spot(x: number, y: number, run: boolean) {
        const opening = this.o.openings[this.at];
        const page = x < 0 ? opening.left : opening.right;
        const resting = !this.turn || this.turn.target === this.home(this.turn);
        return resting && page !== null && this.o.onSpot(page, (x < 0 ? x + 1 : x) * 1000, (1 - y) * 1000 * RATIO, run);
    }

    /** Runs what is printed there, or turns the page. */
    tap(event: MouseEvent) {
        const { single } = this.o;
        const { x, y } = this.locate(event);
        if (Math.abs(y - 0.5) > 0.53 || Math.abs(x) > 1.05 || (single && x < 0)) return;
        if (this.spot(x, y, true)) return;
        this.step(this.at === 0 ? 1 : this.at === this.last ? -1 : x > (single ? 0.3 : 0) ? 1 : -1);
    }

    private hover(event: PointerEvent) {
        if (this.o.reduced) return;
        const box = this.canvas.getBoundingClientRect();
        this.lean = {
            yaw: ((event.clientX - box.left) / box.width - 0.5) * 0.5,
            pitch: ((event.clientY - box.top) / box.height - 0.5) * 0.32,
        };
        this.wake();
        const { x, y } = this.locate(event);
        const side = x > 0 ? 1 : -1;
        const near = Math.abs(x) > 0.9 && Math.abs(x) < 1.04 && (y < 0.08 || y > 0.92) && y > -0.03 && y < 1.03;
        const to = this.at + side;
        const allowed = near && to >= 0 && to <= this.last && !(this.o.single && side < 0)
            && !(this.at === 0 && side > 0) && !(this.at === this.last) && !(!this.o.single && (to === 0 || to === this.last));
        this.canvas.style.cursor = Math.abs(x) < 1.04 && y > -0.03 && y < 1.03 ? (this.spot(x, y, false) ? "pointer" : "grab") : "move";
        const { turn } = this;
        const resting = turn && turn.target === this.home(turn);
        if (turn && !resting) return;
        if (!allowed) {
            if (turn?.peelTo) { turn.peelTo = 0; this.wake(); }
            return;
        }
        const wanted = turn && Math.min(this.at, to) === turn.lo && Math.max(this.at, to) === turn.hi ? turn : this.open(to);
        const corner = y > 0.5 ? 1 : 0;
        if (wanted.peelTo && wanted.grab === corner) return;
        wanted.grab = corner;
        wanted.peelTo = 1;
        this.wake();
    }

    leave() {
        if (this.press?.moved) return; // still held: the pointer is captured
        clearTimeout(this.hold);
        this.press = null;
        this.held = { yaw: 0, pitch: 0 };
        this.lean = { yaw: 0, pitch: 0 };
        this.wake();
        if (this.turn?.peelTo) {
            this.turn.peelTo = 0;
            this.wake();
        }
    }

    // ---- view ----

    /** The book is framed in w × h; `top` and `bottom` give a lifted page room beyond that frame. */
    resize(w: number, h: number, top: number, bottom: number, ratio: number) {
        this.size = { w, h: h + top + bottom, top };
        this.renderer.setPixelRatio(ratio);
        this.renderer.setSize(w, this.size.h, false);
        this.camera.setViewOffset(w, h, 0, -top, w, this.size.h);
        this.camera.aspect = w / h;
        // Close enough to fill the stage in whichever direction runs out first.
        const { single } = this.o;
        const tan = Math.tan((FOV * Math.PI) / 360);
        const tall = (RATIO * (single ? 1.07 : 1.075)) / (2 * tan);
        const wide = ((single ? 1 : 2) * (single ? 1.09 : 1.17)) / (2 * tan * this.camera.aspect);
        const distance = Math.max(tall, wide) + 0.09;
        this.camera.position.set(0, -Math.sin(TILT) * distance, Math.cos(TILT) * distance);
        this.camera.lookAt(0, 0, 0.02);
        this.camera.updateProjectionMatrix();
        this.camera.updateMatrixWorld();
        this.pose();
        this.wake();
        if (!this.turn) this.prefetch();
    }

    /** Screen box, in px of the stage, of a rectangle on a resting page. */
    project(page: number, box: { x: number; y: number; w: number; h: number }) {
        const opening = this.o.openings[this.at];
        const left = opening.left === page;
        const z = THICK * (left ? this.at : this.last - this.at) / this.last;
        const point = new THREE.Vector3();
        const xs: number[] = [], ys: number[] = [];
        for (const [u, v] of [[box.x, box.y], [box.x + box.w, box.y], [box.x, box.y + box.h], [box.x + box.w, box.y + box.h]]) {
            point.set(u / 1000 - (left ? 1 : 0) + this.book.position.x, (0.5 - v / (1000 * RATIO)) * RATIO, z).project(this.camera);
            xs.push(((point.x + 1) / 2) * this.size.w);
            ys.push(((1 - point.y) / 2) * this.size.h - this.size.top);
        }
        const x = Math.min(...xs), y = Math.min(...ys);
        return { left: x, top: y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
    }

    dispose() {
        this.disposed = true;
        clearTimeout(this.hold);
        clearInterval(this.peeking);
        this.canvas.removeEventListener("touchmove", this.still);
        this.renderer.setAnimationLoop(null);
        this.canvas.removeEventListener("webglcontextlost", this.lost);
        this.textures.forEach(texture => texture.dispose());
        this.scene.traverse(item => {
            if (!(item instanceof THREE.Mesh)) return;
            item.geometry.dispose();
            for (const material of [item.material].flat() as THREE.MeshLambertMaterial[]) {
                material.map?.dispose();
                material.dispose();
            }
        });
        this.bump.dispose();
        this.renderer.dispose();
        this.renderer.forceContextLoss();
    }
}
