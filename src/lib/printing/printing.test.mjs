// Run with `npm test` (Node strips the TypeScript types).
import { test } from "node:test";
import assert from "node:assert/strict";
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

test("printDimensions needs a calibrated width", () => {
    assert.equal(printDimensions(area, 1, { x: 0.5, y: 0.5, s: 0.5, r: 0 }, 1000), null);
    const size = printDimensions({ ...area, widthCm: 30 }, 2, { x: 0.5, y: 0.5, s: 0.5, r: 0 }, 1772);
    close(size.widthCm, 15);
    close(size.heightCm, 7.5);
    assert.equal(Math.round(size.dpi), 300);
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
