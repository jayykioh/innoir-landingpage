import { COUNTRIES, DA_NANG } from "@/data/communityCountries";
import { LAND_COUNT, LAND_MASK } from "@/data/landMask";
import { START, arcPoint, landPositions, toVector, type Vec3 } from "@/lib/globe";

const RADIUS = 40;

// The same globe, drawn once from the front, for browsers without WebGL.
const [sinLat, cosLat] = [Math.sin((START.lat * Math.PI) / 180), Math.cos((START.lat * Math.PI) / 180)];
const [sinLng, cosLng] = [Math.sin((START.lng * Math.PI) / 180), Math.cos((START.lng * Math.PI) / 180)];
function view([x, y, z]: Vec3) {
    const across = x * cosLng - z * sinLng;
    const towards = x * sinLng + z * cosLng;
    return { x: (50 + across * RADIUS).toFixed(2), y: (50 - (y * cosLat - towards * sinLat) * RADIUS).toFixed(2), front: y * sinLat + towards * cosLat };
}

const home = toVector(DA_NANG.lat, DA_NANG.lng);

export default function GlobeFallback() {
    const land = landPositions(LAND_MASK, LAND_COUNT);
    let dots = "";
    for (let i = 0; i < land.length; i += 3) {
        const { x, y, front } = view([land[i], land[i + 1], land[i + 2]]);
        if (front > 0.08) dots += `M${x} ${y}h0`;
    }
    const start = view(home);
    return (
        <svg viewBox="0 0 100 100" aria-hidden="true" className="absolute inset-0 size-full">
            <circle cx="50" cy="50" r={RADIUS} fill="#080808" stroke="white" strokeOpacity="0.25" strokeWidth="0.12" />
            <path d={dots} stroke="#8a8a8a" strokeWidth="0.32" strokeLinecap="round" />
            {COUNTRIES.map(({ id, lat, lng }) => {
                const place = toVector(lat, lng);
                const end = view(place);
                if (end.front < 0.05) return null;
                const arc = Array.from({ length: 25 }, (_, i) => view(arcPoint(home, place, i / 24))).map(({ x, y }) => `${x} ${y}`).join("L");
                return (
                    <g key={id}>
                        <path d={`M${arc}`} fill="none" stroke="white" strokeOpacity="0.14" strokeWidth="0.1" />
                        <circle cx={end.x} cy={end.y} r="0.32" fill="white" />
                    </g>
                );
            })}
            <circle cx={start.x} cy={start.y} r="0.75" fill="white" />
            <text x={Number(start.x) + 1} y={Number(start.y) + 2.8} fill="white" fontSize="1.1" letterSpacing="0.18" className="font-mono">DA NANG, VIETNAM</text>
        </svg>
    );
}
