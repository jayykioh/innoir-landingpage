// The blank INNOIR tee for the editor, taken from the shop's own mockups: how light falls on the cloth, in grey, cut out.
// The editor multiplies it with the tee colour and with the print.
//   npm run tee   (reads D:/innoir/COLLECTION, or the folder given)
import { mkdirSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.argv[2] ?? "D:/innoir/COLLECTION";
const OUT = "public/printing/tee";
// The same photo with a different print each time: the middle one of the light values of a pixel is bare cloth.
const FILES = ["ADU-TEE/mockup-adu.png", "CTRL+ALT-TEE/ctrl+alt-mockup.png", "ILOVEWOMAN-TEE/ILOVEWOMEN-TEE.png", "LAMBOIN-TEE/old america tee.png", "STREETAIM-TEE/mau2.png"];
// Backs without any print.
const BACKS = [FILES[1], FILES[4]];
// Where the prints overlap on every photo; the cloth there is smooth, so each row runs on from one side to the other. In photo pixels.
const CHEST = { x: 1240, y: 560, w: 640, h: 540 };
const LOW = 195, STRETCH = 4.25; // the cloth uses only the lightest tones: spread out before smoothing, or it would show steps
const SIZE = 3000, HALF = 1500;

const read = (file, top) => sharp(path.join(ROOT, file)).flatten({ background: "#111" }).extract({ left: 0, top, width: SIZE, height: HALF })
    .greyscale().extractChannel(0).raw().toBuffer();
const grey = { raw: { width: SIZE, height: HALF, channels: 1 } };

mkdirSync(OUT, { recursive: true });
for (const [name, top] of [["front", 0], ["back", HALF]]) {
    const bare = Buffer.alloc(SIZE * HALF);
    const photos = [];
    for (const photo of await Promise.all((name === "front" ? FILES : BACKS).map(file => read(file, top)))) {
        photos.push(photo);
    }
    for (let i = 0; i < bare.length; i++) {
        const light = photos.map(photo => photo[i]).filter(value => value > 200).sort((a, b) => a - b);
        bare[i] = light.length ? light[light.length >> 1] : photos[0][i];
    }
    const mask = Buffer.from(bare, 0).map(value => (value > 140 ? 255 : 0));
    if (name === "front") for (let y = CHEST.y; y < CHEST.y + CHEST.h; y++) mask.fill(255, y * SIZE + CHEST.x, y * SIZE + CHEST.x + CHEST.w);
    // Blurred and cut again a little further in: a smooth outline without the dark fringe of the old backdrop.
    const alpha = await sharp(mask, grey).blur(5).linear(5, -5 * 170).extractChannel(0).raw().toBuffer();
    // Outside the tee the cloth goes on, so nothing dark bleeds in at the edge.
    const sum = await sharp(bare.map((value, i) => (alpha[i] > 250 ? value : 0)), grey).blur(12).extractChannel(0).raw().toBuffer();
    const part = await sharp(alpha.map(value => (value > 250 ? 255 : 0)), grey).blur(12).extractChannel(0).raw().toBuffer();
    // The photos are almost burnt out: the folds are there, squeezed into a few steps, and are stretched back.
    const whole = bare.map((value, i) => (alpha[i] > 250 ? value : Math.min(255, (sum[i] * 255) / Math.max(part[i], 1))));
    const blur = async (data, sigma) => sharp(data, grey).blur(sigma).extractChannel(0).raw().toBuffer();
    if (name === "front") {
        const mean = (x, y) => { let total = 0; for (let j = -12; j <= 12; j++) for (let i = -20; i < 20; i++) total += whole[(y + j) * SIZE + x + i]; return total / 1000; };
        for (let y = CHEST.y; y < CHEST.y + CHEST.h; y++) {
            const from = mean(CHEST.x - 20, y), to = mean(CHEST.x + CHEST.w + 20, y);
            for (let i = 0; i < CHEST.w; i++) whole[y * SIZE + CHEST.x + i] = Math.round(from + ((to - from) * i) / CHEST.w);
        }
    }
    const spread = whole.map(value => Math.min(Math.max((value - LOW) * STRETCH, 0), 255));
    // The mockups were JPEGs once: steps of a level or two are blocks, not folds.
    const cloth = alpha.map(value => (value > 250 ? 255 : 0));
    const [fine, near, share] = await Promise.all([blur(spread, 1.3), blur(spread.map((value, i) => (cloth[i] ? value : 0)), 42), blur(cloth, 42)]);
    const wide = Float32Array.from(near, (value, i) => (value * 255) / Math.max(share[i], 1)); // only cloth counts, up to the very edge
    const calm = Float32Array.from(fine, (value, i) => {
        const fold = value - wide[i], keep = Math.min(Math.max((Math.abs(fold) - 7) / 12, 0), 1);
        return wide[i] + fold * keep;
    });
    const inside = [...calm.filter((_, i) => alpha[i] > 250)].sort((a, b) => a - b);
    const middle = inside[inside.length >> 1];
    const out = Buffer.alloc(SIZE * HALF * 4);
    let left = SIZE, right = 0, up = HALF, down = 0;
    for (let i = 0; i < calm.length; i++) {
        const away = (calm[i] - middle) / 255 / STRETCH;
        const value = 0.92 + (away < 0 ? -0.7 * (1 - Math.exp(away * 9)) : away * 2.4);
        out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = Math.min(255, value * 255);
        out[i * 4 + 3] = alpha[i];
        if (alpha[i] < 128) continue;
        const x = i % SIZE, y = (i / SIZE) | 0;
        left = Math.min(left, x); right = Math.max(right, x); up = Math.min(up, y); down = Math.max(down, y);
    }
    const info = await sharp(out, { raw: { width: SIZE, height: HALF, channels: 4 } }).extract({ left, top: up, width: right - left + 1, height: down - up + 1 })
        .webp({ quality: 90, alphaQuality: 95 }).toFile(`${OUT}/${name}.webp`);
    console.log(name, `${info.width}x${info.height}`, `${Math.round(info.size / 1024)} KB`, "median", middle);
}
