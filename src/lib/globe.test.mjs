import assert from "node:assert/strict";
import test from "node:test";
import { LAND_COUNT, LAND_MASK } from "../data/landMask.ts";
import { COUNTRIES, DA_NANG } from "../data/communityCountries.ts";
import { angleBetween, arcPoint, landPositions, toVector } from "./globe.ts";

const close = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 0.01, `${a} vs ${b}`));
const land = landPositions(LAND_MASK, LAND_COUNT);
const nearestLand = (v) => {
    let best = Infinity;
    for (let i = 0; i < land.length; i += 3) best = Math.min(best, angleBetween(v, [land[i], land[i + 1], land[i + 2]]));
    return (best * 180) / Math.PI;
};

test("arcs start in Da Nang, end at the country and rise in between", () => {
    const home = toVector(DA_NANG.lat, DA_NANG.lng);
    for (const { lat, lng } of COUNTRIES) {
        const end = toVector(lat, lng);
        close(arcPoint(home, end, 0), home);
        close(arcPoint(home, end, 1), end);
        assert.ok(Math.hypot(...arcPoint(home, end, 0.5)) > 1.015);
    }
});

test("every country sits on dotted land, and open ocean stays empty", () => {
    for (const { id, lat, lng } of COUNTRIES) if (id !== "MU") assert.ok(nearestLand(toVector(lat, lng)) < 1.6, id);
    for (const [lat, lng] of [[0, -140], [30, -45], [-30, 80], [15, 114], [20, 65], [35, 18], [57, -30]]) assert.ok(nearestLand(toVector(lat, lng)) > 1.5, `${lat},${lng}`);
});
