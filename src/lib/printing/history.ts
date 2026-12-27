// Undo and redo for the tee editor. Steps with the same tag (one drag, a run of arrow presses) are undone together.
export type History<T> = { past: T[]; now: T; future: T[]; tag?: string };
export type Step<T> = { type: "edit"; make: (now: T) => T; tag?: string } | { type: "undo" } | { type: "redo" };

const DEPTH = 100;

export function step<T>({ past, now, future, tag }: History<T>, action: Step<T>): History<T> {
    if (action.type === "undo") return past.length ? { past: past.slice(0, -1), now: past[past.length - 1], future: [now, ...future] } : { past, now, future };
    if (action.type === "redo") return future.length ? { past: [...past, now], now: future[0], future: future.slice(1) } : { past, now, future };
    const joined = action.tag !== undefined && action.tag === tag;
    return { past: joined ? past : [...past, now].slice(-DEPTH), now: action.make(now), future: [], tag: action.tag };
}
