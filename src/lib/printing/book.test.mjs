import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { bendRow, buildOpenings, buildPages, folio, folioCount, nextStop, openingOf, pageOfDesign, settle } from "./book.ts";
import { details, findPrint, petDesigns, thumb } from "../../data/printing.ts";

const total = buildPages(15).length;

test("15 designs make a 31-page book, starting right behind the cover, with every design on one spread", () => {
    assert.equal(total % 2, 0);
    assert.equal(folioCount(total), 31);
    const spreads = buildOpenings(total, false);
    for (let i = 0; i < 15; i++) {
        const page = pageOfDesign(i);
        assert.deepEqual(spreads[openingOf(spreads, page)], { left: page, right: page + 1 });
    }
    assert.deepEqual([pageOfDesign(0), folio(0, total), folio(1, total), folio(total - 3, total), folio(total - 2, total)], [1, null, 1, 31, null]);
});

test("switching between phone and desktop keeps the page", () => {
    const single = buildOpenings(total, true);
    for (const page of [0, 1, 2, 3, 20, total - 3, total - 1]) assert.equal(single[openingOf(single, page)].right, page);
});

test("covers are turned alone, everything else in one go", () => {
    assert.equal(nextStop(0, 9, 18), 1);
    assert.equal(nextStop(1, 9, 18), 9);
    assert.equal(nextStop(9, 0, 18), 1);
    assert.equal(nextStop(18, 3, 18), 17);
    assert.equal(nextStop(3, 18, 18), 17);
});

test("a bending sheet keeps its length and stays above the stacks", () => {
    const n = 40;
    const row = new Float32Array((n + 1) * 2);
    for (const p of [0, 0.2, 0.5, 0.8, 1]) {
        for (const curl of [-0.3, 0, 0.3]) {
            bendRow({ p, curl, peel: 0.5, grab: 1, left: 0.02, right: 0.05 }, 0.9, n, row);
            let length = 0;
            for (let i = 1; i <= n; i++) {
                length += Math.hypot(row[i * 2] - row[i * 2 - 2], row[i * 2 + 1] - row[i * 2 - 1]);
                assert.ok(row[i * 2 + 1] >= -1e-6);
            }
            assert.ok(Math.abs(length - 1) < 1e-4);
        }
    }
    const flat = p => { bendRow({ p, curl: 0.3, peel: 0, grab: 1, left: 0, right: 0 }, 0.5, n, row); return row[n * 2]; };
    assert.ok(Math.abs(flat(0) - 1) < 1e-4 && Math.abs(flat(1) + 1) < 1e-4);
});

test("a released sheet follows the throw", () => {
    assert.equal(settle(0.2, 0), 0);
    assert.equal(settle(0.2, 3), 1);
    assert.equal(settle(0.8, -3), 0);
});

test("every catalogue picture exists and every code is unique", () => {
    const prints = petDesigns.flatMap(design => [design, ...(design.variants ?? [])]);
    assert.equal(new Set(prints.map(print => print.id)).size, prints.length);
    for (const print of prints) {
        assert.equal(findPrint(print.id).front, print.front);
        for (const src of [print.front, print.back, print.mockup].filter(Boolean)) {
            assert.ok(existsSync(`public${src}`), src);
            assert.ok(existsSync(`public${thumb(src)}`), thumb(src));
        }
    }
    assert.equal(findPrint("nope"), undefined);
});

test("every artwork in the book has a thumbnail and can be picked by name", () => {
    assert.ok(details.length);
    assert.equal(new Set(details.map(item => item.name)).size, details.length);
    for (const { name, url } of details) {
        assert.equal(findPrint(name).front, url);
        assert.doesNotMatch(url, /mockup/);
        assert.ok(existsSync("public" + url) && existsSync("public" + thumb(url)), url);
    }
});
