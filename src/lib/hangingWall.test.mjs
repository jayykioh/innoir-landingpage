import assert from "node:assert/strict";
import test from "node:test";
import { WALL } from "../data/community.ts";
import { createWall, layoutWall } from "./hangingWall.ts";

const photos = WALL.map(({ photo, rotate, sticky }) => ({ width: photo.width, height: photo.height, tilt: rotate * (Math.PI / 180), sticky }));
const run = (wall, seconds, each) => { for (let t = 0; t < seconds; t += 1 / 60) { wall.advance(1 / 60); each?.(); } };
const build = (width = 1440, reduced = false) => {
    const wall = createWall(layoutWall(photos, width), reduced);
    wall.rows.forEach((row) => { row.visible = true; });
    return wall;
};

test("every photo is placed once, uncropped, with the right number per row", () => {
    for (const [width, min, max] of [[320, 2, 3], [390, 2, 3], [768, 4, 5], [1024, 6, 8], [1440, 6, 8], [2560, 6, 8]]) {
        const { cards, ropes, height } = layoutWall(photos, width);
        assert.equal(cards.length, photos.length);
        cards.forEach((c, i) => {
            assert.ok(Math.abs(c.photoWidth / c.photoHeight - photos[i].width / photos[i].height) < 1e-9);
            assert.ok(c.x - c.width / 2 > -4 && c.x + c.width / 2 < width + 4, `${width}: photo ${i} is off screen`);
            assert.ok(c.y + c.height < height);
        });
        ropes.forEach((_, r) => { const n = cards.filter((c) => c.row === r).length; assert.ok(n >= min && n <= max, `${width}: ${n} in row ${r}`); });
    }
});

test("a photo trails the hand, bends the rope, then swings and comes to rest near the drop", () => {
    const wall = build();
    const body = wall.bodies[10];
    const neighbour = wall.bodies[11].row === body.row ? wall.bodies[11] : wall.bodies[9];
    const start = { x: body.x, y: body.y, near: neighbour.y };
    wall.grab(10);
    let t = 0;
    run(wall, 0.2, () => { t += 1 / 60; wall.move(start.x + t * 300, start.y + t * 300); });
    assert.ok(body.knot, "a short pull stays on the rope");
    assert.ok(body.knot.y - start.y > 25, "the rope follows the pin");
    assert.ok(Math.abs(neighbour.y - start.near) > 1, "the neighbour feels it");
    assert.ok(body.angle > body.tilt + 0.05, "moving right leaves the bottom behind on the left");
    run(wall, 0.4, () => { t += 1 / 60; wall.move(start.x + t * 300, start.y + 700); });
    assert.equal(body.knot, null, "a long pull comes off the rope");
    const drop = { x: body.x, y: body.y };
    wall.release();
    let turns = 0, side = 0;
    run(wall, 3, () => { const s = Math.sign(body.spin); if (side && s !== side) turns++; side = s; });
    assert.ok(turns >= 3, "it swings from side to side");
    run(wall, 12);
    assert.equal(wall.advance(1 / 60).moving, false, "everything goes to sleep");
    assert.ok(Math.hypot(body.x - drop.x, body.y - drop.y) < 240 && Math.abs(body.y - start.y) > 300, "it stays where it was put");
    assert.equal(wall.rows.reduce((n, row) => n + row.knots.length, 0), photos.length);
});

test("the bottom trails behind for the whole drag, in both directions, with jumpy mouse input", () => {
    for (const direction of [1, -1]) {
        const wall = build();
        const body = wall.bodies[direction > 0 ? 1 : 5];
        const start = body.x;
        wall.grab(body.index);
        let frame = 0;
        run(wall, 0.6, () => {
            frame++;
            if (frame % 2) wall.move(start + direction * frame * 17, body.y + 6);
            if (frame > 6) assert.ok((body.angle - body.tilt) * direction > 0.05, `frame ${frame}: ${body.angle}`);
        });
        const swung = Math.abs(body.angle - body.tilt);
        assert.ok(swung > 0.2 && swung < 0.9);
        wall.release();
        let far = 0;
        run(wall, 0.8, () => { far = Math.max(far, -(body.angle - body.tilt) * direction); });
        assert.ok(far > 0.1, "it swings through to the other side");
    }
});

test("wild shaking never breaks the simulation", () => {
    for (const reduced of [false, true]) {
        const wall = build(390, reduced);
        for (let i = 0; i < 60; i++) {
            wall.grab((i * 7) % photos.length);
            run(wall, 0.15, () => wall.move(((i * 137) % 700) - 100, ((i * 911) % 9000) - 500));
            wall.release();
            run(wall, 0.05);
        }
        run(wall, 15);
        assert.equal(wall.advance(1 / 60).moving, false);
        for (const b of wall.bodies) assert.ok(b.x >= 0 && b.x <= 390 && Number.isFinite(b.y + b.angle) && b.knot, `photo ${b.index}`);
    }
});
