// Run with `npm test` (Node strips the TypeScript types).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { details, garments, placements } from "../../data/printing.ts";
import { fileName, readDesign } from "./design.ts";
import { step } from "./history.ts";
import { CUTS, cmOf, uvOf } from "./pattern.ts";
import { artworkBox, clampTransform, printDimensions } from "./geometry.ts";
import { validateContact } from "./validation.ts";

const area = { x: 0, y: 0, w: 400, h: 500 };
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≈ ${b}`);

test("clampTransform keeps unrotated artwork inside the area", () => {
    const t = clampTransform(area, 1, { x: 0.95, y: -1, s: 2, r: 0 });
    close(t.s, 1); // width hits the area width first
    close(t.x, 0.5);
    close(t.y, 0.4); // half of 400/500
    const box = artworkBox(area, 1, t);
    assert.ok(box.bw <= area.w + 1e-9 && box.bh <= area.h + 1e-9);
});

test("clampTransform shrinks rotated artwork to fit its bounding box", () => {
    const t = clampTransform(area, 1, { x: 0.5, y: 0.5, s: 1, r: 45 });
    const box = artworkBox(area, 1, t);
    close(box.bw, area.w);
    assert.ok(box.bh <= area.h);
});

test("clampTransform normalises rotation and keeps a minimum size", () => {
    const t = clampTransform(area, 2, { x: 0.5, y: 0.5, s: 0, r: 370 });
    close(t.r, 10);
    close(t.s, 0.05);
    close(clampTransform(area, 2, { x: 0.5, y: 0.5, s: 0.5, r: -190 }).r, 170);
});

test("clampTransform leaves a valid transform untouched", () => {
    assert.deepEqual(clampTransform(area, 1, { x: 0.5, y: 0.5, s: 0.5, r: 0 }), { x: 0.5, y: 0.5, s: 0.5, r: 0 });
});

test("printDimensions reads the area as cm", () => {
    const size = printDimensions({ ...area, w: 30, h: 40 }, 2, { x: 0.5, y: 0.5, s: 0.5, r: 0 }, 1772);
    close(size.widthCm, 15);
    close(size.heightCm, 7.5);
    assert.equal(Math.round(size.dpi), 300);
});

test("print areas lie on the cloth of every cut", () => {
    for (const cut of CUTS) for (const { side, area } of placements) {
        if (side === "left" || side === "right") {
            assert.ok(Math.max(-area.x, area.x + area.w) < cut.cuff / 2 && area.y > 5 && area.y + area.h < cut.sleeve - 3, `${cut.id} ${side}`);
            continue;
        }
        assert.ok(Math.max(-area.x, area.x + area.w) < cut.half - 1.2, `${cut.id} ${side}`);
        assert.ok(area.y >= (side === "front" && area.x < 0 ? cut.neckFront : cut.neckBack) && area.y + area.h < cut.long - 3);
        for (const [u, v] of [uvOf(-cut.half, 0), uvOf(cut.half, cut.long)]) assert.ok(u > 0 && u < 1 && v > 0 && v < 1);
    }
    for (const garment of garments) {
        assert.ok(CUTS.some(cut => cut.id === garment.cut));
        assert.ok(existsSync(`public/printing/tee/${garment.cut}.glb`));
    }
    const [x, y] = cmOf(...uvOf(7, 21));
    close(x, 7);
    close(y, 21);
});

test("undo and redo go step by step, a whole drag at once", () => {
    const to = (value, tag) => ({ type: "edit", make: () => value, tag });
    let state = [to(1), to(2, "drag 1"), to(3, "drag 1"), to(4, "drag 2")].reduce(step, { past: [], now: 0, future: [] });
    const seen = ["undo", "undo", "undo", "undo", "redo", "redo"].map(type => (state = step(state, { type })).now);
    assert.deepEqual(seen, [3, 1, 0, 0, 1, 3]);
    state = step(state, to(9, "drag 1")); // a tag from before an undo starts a new step
    assert.deepEqual([state.past.at(-1), state.now, state.future], [3, 9, []]);
});

const saved = {
    innoir: 1, garment: "oversized", color: "black", sizes: { M: 2 },
    prints: [{ name: "FLAME", side: "front", placement: "front-center", transform: { x: 0.5, y: 0.4, s: 0.5, r: 10 }, art: details[7].url }],
};

test("readDesign returns what was saved", () => {
    assert.deepEqual(readDesign(JSON.stringify(saved)), {
        garment: "oversized", color: "black", sizes: { M: 2 },
        prints: [{ name: "FLAME", side: "front", placement: "front-center", transform: { x: 0.5, y: 0.4, s: 0.5, r: 10 }, art: details[7].url }],
    });
});

test("fileName lists the prints", () => {
    const of = (...names) => fileName(names.map(name => ({ name })));
    assert.equal(of("FLAME", "INNOIR DA NANG", "FLAME"), "INNOIR-FLAME-INNOIR DA NANG");
    assert.equal(of("Ảnh của tôi.PNG", "a/b:c?.jpg"), "INNOIR-ẢNH CỦA TÔI-A B C");
    assert.ok(of("x".repeat(300)).length <= 120);
});

test("readDesign keeps a mirrored print mirrored", () => {
    const [print] = readDesign(JSON.stringify({ ...saved, prints: [{ ...saved.prints[0], flipX: true, flipY: "yes" }] })).prints;
    assert.deepEqual([print.flipX, print.flipY], [true, undefined]);
});

test("readDesign refuses files that are broken or point elsewhere", () => {
    const print = saved.prints[0];
    for (const bad of ["{", "null", "[]", JSON.stringify({ ...saved, innoir: 9 }), JSON.stringify({ ...saved, garment: "hat" }), JSON.stringify({ ...saved, color: "pink" }),
        ...[{ art: "https://example.com/a.png" }, { art: "data:text/html,x" }, { placement: "sleeve" }, { side: "back" }, { transform: { x: 0, y: 0, s: null, r: 0 } }, { transform: null }]
            .map(change => JSON.stringify({ ...saved, prints: [{ ...print, ...change }] }))]) assert.equal(readDesign(bad), null, bad);
    assert.deepEqual(readDesign(JSON.stringify({ ...saved, sizes: { M: -4, L: 1e9, hack: 3 } })).sizes, { M: 0, L: 999 });
});

const contact = { name: "Nguyen Van A", phone: "", dueDate: "", notes: "", rush: false, consent: true };

test("validateContact accepts a minimal valid contact", () => {
    assert.deepEqual(validateContact(contact, "2026-12-21"), {});
    assert.deepEqual(validateContact({ ...contact, phone: "+84 905 123 456", dueDate: "2026-12-21" }, "2026-12-21"), {});
});

test("validateContact reports each invalid field", () => {
    const errors = validateContact({ name: " A ", phone: "12ab", dueDate: "2026-12-20", notes: "x".repeat(1001), rush: true, consent: false }, "2026-12-21");
    assert.deepEqual(Object.keys(errors).sort(), ["consent", "dueDate", "name", "notes", "phone"]);
    assert.ok("phone" in validateContact({ ...contact, phone: "0905" }, "2026-12-21"));
});
