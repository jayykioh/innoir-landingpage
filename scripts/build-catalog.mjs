// Turns the PET print masters into web previews for the /service catalogue. Masters are only read.
//   npm run catalog                          (reads D:/innoir/COLLECTION)
//   npm run catalog -- "E:/another/folder"
// To add a design: list its files in SOURCES, run this, then add the entry in src/data/printing.ts.
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.argv[2] ?? "D:/innoir/COLLECTION";
const OUT = "public/printing/catalog";
const LARGE = 1400; // enough for the page and the zoom view, too small to print from
const SMALL = 420; // index and picker thumbnails

// Checked by eye: some file names do not say what the picture is.
const SOURCES = {
    "999-innoir-studio": "999-innoir-studio/999-innoir-studio.png",
    "apocalypse-innoir-worldwide": "apocalypse-innoir-worldwide/apocalypse-innoir-worldwide.png",
    "apocalypse-orange": "apocalypse-orange/apocalypse-orange.png",
    "astro-badge": "astro-badge/astro-badge.png",
    "astro-flying": "astro-flying/astro-flying.png",
    "astro-outline": "astro-outline/astro-outline.png",
    "dream": "dream/dream.png",
    "flame": "flame/flame.png",
    "i-am-art": "i-am-art/i-am-art.png",
    "in-fam-no-2005": "in-fam-no-2005/in-fam-no-2005.png",
    "in-fam-no-2026": "in-fam-no-2026/in-fam-no-2026.png",
    "indecisive": "indecisive/indecisive.png",
    "inner-noir-astro-lockup": "inner-noir-astro-lockup/inner-noir-astro-lockup.png",
    "inner-noir-black-yellow": "inner-noir-black-yellow/inner-noir-black-yellow.png",
    "inner-noir-yellow-outline": "inner-noir-yellow-outline/inner-noir-yellow-outline.png",
    "innoir-chain-blue": "innoir-chain-blue/innoir-chain-blue.png",
    "innoir-chain-color": "innoir-chain-color/innoir-chain-color.png",
    "innoir-chain-color-green": "innoir-chain-color-green/innoir-chain-color-green.png",
    "innoir-collage": "innoir-collage/innoir-collage.png",
    "innoir-da-nang": "innoir-da-nang/innoir-da-nang.png",
    "innoir-fighters": "innoir-fighters/innoir-fighters.png",
    "innoir-small-black": "innoir-small-black/innoir-small-black.png",
    "innoir-wide-white": "innoir-wide-white/innoir-wide-white.png",
    "innoir-worldwide-black": "innoir-worldwide-black/innoir-worldwide-black.png",
    "innoir-worldwide-white": "innoir-worldwide-white/innoir-worldwide-white.png",
    "pet-001-front": "ADU-TEE/front-adu.png",
    "pet-001-back": "ADU-TEE/back-adu.png",
    "pet-001-mockup": "ADU-TEE/mockup-adu.png",
    "pet-002-front": "ALLRAPPER-TEE/rapper-front.png",
    "pet-002-back": "ALLRAPPER-TEE/RAPPER-TEE.png", // the collage artwork
    "pet-002-mockup": "ALLRAPPER-TEE/rapper-back.png", // a photo of both sides of the tee, not artwork
    "pet-003-front": "ARACBICIN-TEE/ARACBICIN-FRONT.png",
    "pet-003-mockup": "ARACBICIN-TEE/ARACBICIN.png", // ARACBICIN-BACK.png is fully transparent
    "pet-004-front": "CTRL+ALT-TEE/front.png",
    "pet-004-mockup": "CTRL+ALT-TEE/ctrl+alt-mockup.png",
    "pet-005-front": "DEVIL-TEE/DEVIL-FRONT.png", // the devil back print exists only in the mockup
    "pet-005-mockup": "DEVIL-TEE/DEVIL-TEE.png",
    "pet-005-b-front": "DEVIL-TEE/ChatGPT Image Sep 29, 2026, 08_36_23 PM.png",
    "pet-005-b-back": "DEVIL-TEE/ChatGPT Image Sep 29, 2026, 08_43_28 PM.png",
    "pet-005-b-mockup": "DEVIL-TEE/MAU2.png",
    "pet-006-front": "dontlookbackinanger-tee/front.png",
    "pet-006-back": "dontlookbackinanger-tee/back.png",
    "pet-006-mockup": "dontlookbackinanger-tee/mau1-3.png",
    "pet-007-front": "HAVEFUNINNOIR/mau2.png",
    "pet-007-back": "HAVEFUNINNOIR/back.png",
    "pet-007-mockup": "HAVEFUNINNOIR/tee-11.png",
    "pet-008-front": "iloveDANANG-tee/9.png",
    "pet-008-mockup": "iloveDANANG-tee/mau5-Recovered.png",
    "pet-009-front": "ILOVEWOMAN-TEE/ILOVEWOMEN-FRONT.png",
    "pet-009-back": "ILOVEWOMAN-TEE/ILOVEWOMEN-BACK.png",
    "pet-009-mockup": "ILOVEWOMAN-TEE/ILOVEWOMEN-TEE.png",
    "pet-010-front": "INNERCHILD-TEE/INNERCHILD-FRONT.png",
    "pet-010-mockup": "INNERCHILD-TEE/INNDERCHILD-TEE.png",
    "pet-011-front": "INNOIRMOTION-TEE/2.png",
    "pet-011-back": "INNOIRMOTION-TEE/mau1.png",
    "pet-011-mockup": "INNOIRMOTION-TEE/mau1-tee.png",
    "pet-012-front": "LAMBOIN-TEE/front (1).png",
    "pet-012-back": "LAMBOIN-TEE/innoir-script-black-transparent.png",
    "pet-012-mockup": "LAMBOIN-TEE/old america tee.png",
    "pet-013-front": "PORSCHE-TEE/PORSCHE-BLACK-FRONT.png", // white lettering, for black tees
    "pet-013-mockup": "PORSCHE-TEE/PORSCHE-BLACK.png",
    "pet-013-b-front": "PORSCHE-TEE/PORSCHE-FRONT.png", // black lettering, for white tees
    "pet-013-b-mockup": "PORSCHE-TEE/PORSCHE-TEE.png",
    "pet-014-front": "SKELETON/FRONT.png",
    "pet-014-back": "SKELETON/innoir-green-white-black-tee-print.png",
    "pet-014-mockup": "SKELETON/mau8.png",
    "pet-015-front": "STREETAIM-TEE/front.png",
    "pet-015-mockup": "STREETAIM-TEE/mau2.png",
};

/** Bounding box of everything visible, so only empty margin is removed and never the print itself. */
async function visibleBox(input) {
    const { data, info } = await sharp(input).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
    let left = info.width, top = info.height, right = -1, bottom = -1;
    for (let y = 0; y < info.height; y++) {
        for (let x = 0; x < info.width; x++) {
            if (data[y * info.width + x] < 6) continue;
            if (x < left) left = x;
            if (x > right) right = x;
            if (y < top) top = y;
            bottom = y;
        }
    }
    if (right < 0) throw new Error(`${input} is fully transparent`);
    return { left, top, width: right - left + 1, height: bottom - top + 1 };
}

/** Mockup with an even border in the exact colour of its own backdrop. */
async function mockupImage(input) {
    const flat = await sharp(input).flatten({ background: "#111" }).png().toBuffer();
    const tee = await sharp(flat).trim({ threshold: 24 }).png().toBuffer();
    const [r, g, b] = await sharp(tee).extract({ left: 4, top: 4, width: 1, height: 1 }).raw().toBuffer();
    return sharp(await sharp(tee).extend({ top: 60, bottom: 60, left: 60, right: 60, background: { r, g, b } }).png().toBuffer());
}

mkdirSync(OUT, { recursive: true });
let failed = 0;
async function build(name, file) {
    const input = path.join(ROOT, file);
    try {
        if (!existsSync(input)) throw new Error(`missing: ${input}`);
        const mockup = name.endsWith("-mockup");
        // Mockups keep their backdrop; only its even margin goes.
        const trimmed = mockup ? await mockupImage(input) : sharp(input).extract(await visibleBox(input));
        for (const [suffix, size] of [["", LARGE], ["-sm", SMALL]]) {
            const info = await trimmed.clone()
                .resize({ width: size, height: size, fit: "inside", withoutEnlargement: true })
                .webp({ quality: mockup ? 82 : 90, alphaQuality: 100, effort: 4 })
                .toFile(path.join(OUT, `${name}${suffix}.webp`));
            if (!suffix) console.log(name.padEnd(18), `${info.width}x${info.height}`, `${Math.round(info.size / 1024)} KB`);
        }
    } catch (error) {
        failed++;
        console.error("FAILED", name, error.message);
    }
}

// Four at a time: the masters are large, so all at once would eat the memory.
const queue = Object.entries(SOURCES);
await Promise.all(Array.from({ length: 4 }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) await build(...next);
}));

// The site logo is black on white: its darkness becomes the opacity of a white logo for the cover.
const logo = await sharp("public/photo/logo.png").trim({ threshold: 20 }).png().toBuffer();
const alpha = await sharp(logo).greyscale().negate().resize({ width: 1000 }).raw().toBuffer({ resolveWithObject: true });
const { width, height, channels } = alpha.info;
const rgba = Buffer.alloc(width * height * 4, 255);
for (let i = 0; i < width * height; i++) rgba[i * 4 + 3] = alpha.data[i * channels];
await sharp(rgba, { raw: { width, height, channels: 4 } }).webp({ quality: 95 }).toFile(path.join(OUT, "logo.webp"));
console.log("logo".padEnd(18), `${width}x${height}`);
if (!failed) await import("./build-cover.mjs");
process.exitCode = failed ? 1 : 0;
