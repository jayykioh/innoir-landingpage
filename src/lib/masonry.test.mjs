import assert from "node:assert/strict";
import test from "node:test";
import { pack } from "./masonry.ts";

const ratios = Array.from({ length: 60 }, (_, i) => [3 / 4, 4 / 3, 2 / 3, 3 / 2][(i * 7) % 11 % 4]);

for (const columns of [2, 3, 4, 5]) {
    test(`${columns} columns: no overlap, no overflow, holes of at most 2 rows`, () => {
        const filled = Array(columns).fill(0);
        for (const { col, row, span, rows } of pack(ratios, columns)) {
            assert.ok(col + span <= columns);
            for (let c = col; c < col + span; c++) {
                assert.ok(row >= filled[c] && row - filled[c] <= 2);
                filled[c] = row + rows;
            }
        }
    });
    test(`${columns} columns: appending keeps earlier photos in place`, () => {
        assert.deepEqual(pack(ratios, columns).slice(0, 20), pack(ratios.slice(0, 20), columns));
    });
}
