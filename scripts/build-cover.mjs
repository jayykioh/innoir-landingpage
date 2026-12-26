// Weaves every artwork of the book into one pattern for its covers: white, with the drawing in the opacity.
// Runs at the end of `npm run catalog`; alone: node --experimental-strip-types scripts/build-cover.mjs
import sharp from "sharp";
import { details } from "../src/data/printing.ts";

const W = 1000, H = 1300, ROW = 118, GAP = 34;

/** The lines of the artwork as opacity, whichever tee colour it was drawn for. */
async function stamp({ url, ground }) {
    const meta = await sharp("public" + url).metadata();
    const tall = meta.height > meta.width * 1.5;
    const { data, info } = await sharp(await sharp("public" + url).rotate(tall ? 90 : 0, { background: "#0000" }).png().toBuffer())
        .resize({ width: 470, height: ROW - GAP, fit: "inside" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let i = 0; i < data.length; i += 4) {
        const light = (data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) / 255;
        data[i + 3] *= ground === "dark" ? light : 1 - light;
        data[i] = data[i + 1] = data[i + 2] = 255;
    }
    return { input: await sharp(data, { raw: info }).png().toBuffer(), w: info.width, h: info.height };
}

const stamps = await Promise.all(details.map(stamp));
// Rows of a larger sheet, turned and cropped, so every edge of the cover cuts through artwork.
const side = 1800, layers = [];
for (let row = 0, next = 0; row * ROW < side; row++) {
    for (let x = -((row * 173) % 300); x < side; next++) {
        const { input, w, h } = stamps[next % stamps.length];
        const left = Math.max(x, 0);
        if (x >= 0 && x + w <= side && row * ROW + h <= side) layers.push({ input, left, top: row * ROW + Math.round((ROW - GAP - h) / 2) });
        x += w + GAP;
    }
}
const sheet = await sharp({ create: { width: side, height: side, channels: 4, background: "#fff0" } }).composite(layers).png().toBuffer();
const turned = await sharp(sheet).rotate(-14, { background: "#fff0" }).png().toBuffer({ resolveWithObject: true });
await sharp(turned.data).extract({ left: Math.round((turned.info.width - W) / 2), top: Math.round((turned.info.height - H) / 2), width: W, height: H })
    .webp({ quality: 80, alphaQuality: 80 }).toFile("public/printing/catalog/cover-pattern.webp");
console.log("cover-pattern", `${W}x${H}`);
