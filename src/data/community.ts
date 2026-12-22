export type Category = "store" | "street" | "events" | "friends";

export type CommunityPhoto = {
    src: string;
    width: number;
    height: number;
    category: Category;
    /** Capture date from the photo's own metadata. Leave it out when unknown. */
    date?: string;
    /** Video file. When set, `src` is its poster and the lightbox plays the video. */
    video?: string;
};

export const CATEGORIES: { id: Category; label: string; alt: string }[] = [
    { id: "store", label: "IN STORE", alt: "Khách ghé INNOIR Store, Đà Nẵng" },
    { id: "street", label: "STREET STYLE", alt: "Phong cách đường phố cùng INNOIR" },
    { id: "events", label: "EVENTS", alt: "Ngày khai trương INNOIR, Đà Nẵng" },
    { id: "friends", label: "FRIENDS", alt: "Anh em INNOIR" },
];

export const altOf = (photo: CommunityPhoto) => CATEGORIES.find(({ id }) => id === photo.category)!.alt;

// Archive order. The number shown on each photo is its position here, so add new photos at the end.
export const PHOTOS: CommunityPhoto[] = [
    { src: "/photo/community/innoir-90.jpg", width: 2000, height: 1333, category: "events", date: "2026-06-03" },
    { src: "/photo/z7407913812380_f9cbee645b9e7d3737f22d2b6ed4844c.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-14.jpg", width: 1500, height: 2000, category: "store" },
    { src: "/photo/z7407913817344_4d0210e0e7154c305f910ae5da233596.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-36.jpg", width: 1500, height: 2000, category: "street", date: "2026-05-24" },
    { src: "/photo/z7407913827839_b50e0d2f2b634172de706c2b052aa6d7.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-43.jpg", width: 1500, height: 2000, category: "store", date: "2026-08-02" },
    { src: "/photo/community/innoir-28.jpg", width: 2000, height: 1500, category: "store" },
    { src: "/photo/z7407913828663_44e4143792ecff672fbd504533baef08.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/portrait.jpg", width: 1333, height: 2000, category: "street" },
    { src: "/photo/z7407913834487_49735fe8bf1022a640133153d95902f2.jpg", width: 2568, height: 1926, category: "store" },
    { src: "/photo/community/innoir-41.jpg", width: 1500, height: 2000, category: "events", date: "2026-06-03" },
    { src: "/photo/community/innoir-66.jpg", width: 2000, height: 1500, category: "store" },
    { src: "/photo/z7407913836208_764cb75256d2ef550f0f1b0e6d6b9c63.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-20.jpg", width: 1500, height: 2000, category: "store" },
    { src: "/photo/z7407913842119_f1b16d9e27088ce13bf317ba034a5555.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-45.jpg", width: 1500, height: 2000, category: "store", date: "2026-08-14" },
    { src: "/photo/z7407913850436_d33438aac20f028eb979fcdd4223bd73.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-02.jpg", width: 1500, height: 2000, category: "street" },
    { src: "/photo/community/innoir-13.jpg", width: 2000, height: 1500, category: "store" },
    { src: "/photo/z7407913851998_eee7d9c5aa0b25c3e89d05a6a2b05b37.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-30.jpg", width: 1500, height: 2000, category: "store" },
    { src: "/photo/z7407913854920_e1c75afd1d209ab8350686f02ab2d885.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-33.jpg", width: 2000, height: 1500, category: "friends", date: "2026-05-09" },
    { src: "/photo/community/innoir-64.jpg", width: 1500, height: 2000, category: "store" },
    { src: "/photo/z7407913859336_3b24c8ade5313af5e00a246ae36659ee.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-11.jpg", width: 2000, height: 1500, category: "store" },
    { src: "/photo/z7407913870251_0868c55efbb8bf4eac049e2e12bf7f36.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-35.jpg", width: 1500, height: 2000, category: "store", date: "2026-05-24" },
    { src: "/photo/z7407913872727_f9bfb58d56cf9ad4fee8b63ab8782181.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-88.jpg", width: 1333, height: 2000, category: "events", date: "2026-06-03" },
    { src: "/photo/community/innoir-25.jpg", width: 1500, height: 2000, category: "store" },
    { src: "/photo/z7407913875001_c6677f8077b8a45723d48d9deca40f57.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-74.jpg", width: 2000, height: 1500, category: "store" },
    { src: "/photo/z7407913881371_72d0eee954bd1de0a03592f2afb7707b.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/screen-printing.jpg", width: 1080, height: 1920, category: "street" },
    { src: "/photo/community/innoir-27.jpg", width: 2000, height: 1500, category: "store" },
    { src: "/photo/z7407913886762_d961ceedf55609d10fa44833b0975e13.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-17.jpg", width: 2000, height: 1500, category: "store" },
    { src: "/photo/z7407913887043_363cb2ebf1767411b5815dfb6915e0c1.jpg", width: 1926, height: 2568, category: "store" },
    { src: "/photo/community/innoir-42.jpg", width: 1500, height: 2000, category: "events", date: "2026-06-03" },
    { src: "/photo/z7407913896474_ff512fd879999580a9282216df9f0e05.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-23.jpg", width: 1500, height: 2000, category: "store" },
    { src: "/photo/community/innoir-10.jpg", width: 1500, height: 2000, category: "store" },
    { src: "/photo/z7407913901457_3ec8fb19e6ed032a9a2a6505f77bb9c6.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-19.jpg", width: 1500, height: 2000, category: "store" },
    { src: "/photo/z7407913907023_07bfb489a5cc05d268777350e3464a69.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-87.jpg", width: 2000, height: 1333, category: "events", date: "2026-06-03" },
    { src: "/photo/community/innoir-15.jpg", width: 1500, height: 2000, category: "store" },
    { src: "/photo/z7407913909558_25da14b71ca1d618e3256f4f7695264c.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-44.jpg", width: 1500, height: 2000, category: "store", date: "2026-08-14" },
    { src: "/photo/z7407913911179_301bcf883dbee0685be690e999d01eb5.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-01.jpg", width: 1500, height: 2000, category: "friends" },
    { src: "/photo/z7407913921170_0306bd1a09442186f812b70fa487a719.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-65.jpg", width: 2000, height: 1500, category: "store" },
    { src: "/photo/community/innoir-16.jpg", width: 1500, height: 2000, category: "store" },
    { src: "/photo/z7407913923852_22dc64eecd6ac6d377055d016fd62094.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-38.jpg", width: 1500, height: 2000, category: "events", date: "2026-06-03" },
    { src: "/photo/z7407913924741_edb63ef0a2b95a90299dcb34da77df5e.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-29.jpg", width: 2000, height: 1500, category: "store" },
    { src: "/photo/community/silhouette.jpg", width: 2000, height: 1125, category: "street" },
    { src: "/photo/z7407913931482_270a383689c749f681ab2bf9a4f67e3d.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-81.jpg", width: 1500, height: 2000, category: "store" },
    { src: "/photo/z7407913939764_03b5b9facd7d7838bce4aed56bb1107d.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-26.jpg", width: 1500, height: 2000, category: "store" },
    { src: "/photo/z7407913940066_3077b8917499e47d8edc7447d44090fa.jpg", width: 1536, height: 2048, category: "store" },
    { src: "/photo/community/innoir-34.jpg", width: 1500, height: 2000, category: "friends" },
    { src: "/photo/community/innoir-21.jpg", width: 1500, height: 2000, category: "store" },
    { src: "/photo/z7407913948855_8a337d454a7c6400941f2e20500927ff.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-12.jpg", width: 1500, height: 2000, category: "store" },
    { src: "/photo/z7407913953106_cbe8f064884ad0b7e6baef2c1532ef04.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-86.jpg", width: 2000, height: 1333, category: "events", date: "2026-06-03" },
    { src: "/photo/community/innoir-24.jpg", width: 1500, height: 2000, category: "store" },
    { src: "/photo/z7407913956302_10f48af5098ef6dcb6d4af2c78a1ee22.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-04.jpg", width: 1500, height: 2000, category: "friends" },
    { src: "/photo/z7407913958466_14f7211ea1d5e8c56429159092d4186a.jpg", width: 1536, height: 2048, category: "store" },
    { src: "/photo/community/innoir-84.jpg", width: 2000, height: 1500, category: "store" },
    { src: "/photo/z7407913967387_73b6a235669c04205d22f2c0f6056c8f.jpg", width: 1706, height: 2560, category: "store" },
    { src: "/photo/community/innoir-37.jpg", width: 1500, height: 2000, category: "events", date: "2026-06-03" },
    { src: "/photo/community/innoir-18.jpg", width: 2000, height: 1500, category: "store" },
    { src: "/photo/z7407913970641_d0a38e76c8334260c7f589dab452248c.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-69.jpg", width: 1500, height: 2000, category: "store" },
    { src: "/photo/z7407913973333_dd42fe3ab61370ad4978a5854f71a711.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-39.jpg", width: 1125, height: 2000, category: "events" },
    { src: "/photo/community/innoir-63.jpg", width: 1500, height: 2000, category: "friends" },
    { src: "/photo/z7407913980515_58bc7cf2038ae33108f12d65970d8fa1.jpg", width: 1920, height: 2560, category: "store" },
    { src: "/photo/community/innoir-40.jpg", width: 1500, height: 2000, category: "events", date: "2026-06-03" },
    { src: "/photo/z7407913985314_97d046cedffabfb3f023af77ee90ee38.jpg", width: 2560, height: 1920, category: "store" },
    { src: "/photo/community/innoir-89.jpg", width: 2000, height: 1333, category: "events", date: "2026-06-03" },
];

export const archiveNumber = (photo: CommunityPhoto) => String(PHOTOS.indexOf(photo) + 1).padStart(3, "0");

export const PIN_COLORS = ["#ed3426", "#ffd021", "#1688fa", "#ff8a15", "#0fbc81", "#e35096", "#8157ee"];

export const POLAROID_WALL = { src: "/photo/community/polaroid-wall.jpg", width: 2000, height: 1500 };

const NOTES: Record<string, string> = {
    "/photo/community/innoir-45.jpg": "đông đủ",
    "/photo/community/innoir-28.jpg": "cười nhắm mắt",
    "/photo/community/innoir-41.jpg": "ngày mở cửa",
    "/photo/community/innoir-10.jpg": "selfie trước đã",
    "/photo/community/innoir-18.jpg": "khoác vai nhau",
    "/photo/community/innoir-29.jpg": "chen vào khung hình",
    "/photo/community/innoir-14.jpg": "mỗi người một túi",
    "/photo/community/innoir-87.jpg": "có cả bánh",
    "/photo/community/innoir-30.jpg": "đủ bộ ba",
    "/photo/community/innoir-43.jpg": "ghé chơi",
    "/photo/community/innoir-20.jpg": "đứng sát vào",
    "/photo/community/innoir-90.jpg": "giơ túi lên",
    "/photo/community/innoir-64.jpg": "ngược nắng",
    "/photo/community/innoir-17.jpg": "hai ngón",
    "/photo/community/innoir-24.jpg": "hẹn gặp lại",
};

export const WALL = PHOTOS.map((photo, i) => ({
    photo,
    rotate: [-2.4, 1.6, -0.8, 3.4, -1.7, 0.6, -4.2, 2.1, -1.1, 2.8, -3.1, 1.2, 4.5][i % 13],
    sticky: i % 11 === 4,
    note: NOTES[photo.src] ?? (photo.category === "events" ? "ngày mở cửa" : ["INNOIR", "Đà Nẵng", "ghé chơi", "hẹn gặp lại"][i % 4]),
}));
