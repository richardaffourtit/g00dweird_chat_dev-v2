import fs from "fs";
import path from "path";
import {
    ASSETS, BOUGHS, DEFAULTS, LAYERS, MOON_TRAVEL, RIVERSIDE_FIRS,
    SIZE, VILLAGE_FIRS, moonPosition, sceneAt,
} from "./village";
import { paintVillage } from "./paintVillage";

function frame({ hidden = [], time = 0, ...overrides } = {}) {
    const settings = sceneAt(time, { ...DEFAULTS, ...overrides }, !hidden.includes("moon"));
    const commands = { sprite: [], glow: [], ellipse: [], flakes: [] };
    const painter = Object.fromEntries(Object.keys(commands).map((type) =>
        [type, (...args) => commands[type].push(args)]
    ));
    paintVillage(painter, settings, hidden, time);
    return commands;
}

describe("Christmas Village", () => {
    test("keeps the motion settings from the selected preview", () => {
        expect(DEFAULTS).toMatchObject({ wind: 1.92, current: 1.99, snow: 1.79 });
        expect(frame().flakes).toEqual([[313]]);
    });

    test("light follows moonrise, the summit and the offscreen wrap", () => {
        const at = (t) => sceneAt(t, DEFAULTS);
        const atX = (x) => sceneAt(0, { ...DEFAULTS, moonX: x / SIZE });
        expect(at(0)).toMatchObject(DEFAULTS);
        expect(at(MOON_TRAVEL)).toMatchObject({ lanterns: DEFAULTS.lanterns, moonlight: DEFAULTS.moonlight });
        expect(at(5)).toMatchObject({ lanterns: 3, moonlight: 0 });
        expect(at(12.5)).toMatchObject({ lanterns: 0, moonlight: 1.5 });
        expect(frame({ time: 12.5 }).glow.slice(2).every((args) => args[5] === 0)).toBe(true);
        expect(at(17.5)).toMatchObject({ lanterns: 0, moonlight: 0 });
        expect(frame({ time: 17.5 }).glow.every((args) => args[5] === 0)).toBe(true);
        expect(at(22).lanterns).toBeGreaterThan(.3);
        expect(at(22).moonlight).toBeGreaterThan(1);
        const summit = atX(898);
        expect(summit.moonlight).toBeGreaterThan(.5);
        expect(summit.moonlight).toBeLessThan(.8);
        expect(atX(828).moonlight).toBeGreaterThan(summit.moonlight);
        expect(atX(949).moonlight).toBeGreaterThan(summit.moonlight);
        expect(at(99)).toMatchObject({ lanterns: 3, moonlight: 0 });
        expect(at(112).moonlight).toBeGreaterThan(1);
        expect(at(112).lanterns).toBeLessThan(1);
    });

    test("smooth fades repeat through the orbit, with short rests under the stars", () => {
        const fps = 24;
        let previous = sceneAt(0, DEFAULTS);
        let peaks = 0;
        let darkFrames = 0;
        let mostChange = 0;
        for (let i = 1; i <= MOON_TRAVEL * fps; i++) {
            const current = sceneAt(i / fps, DEFAULTS);
            const { lanterns, moonlight, moon } = current;
            if (lanterns === 3 && moonlight === 0 && previous.lanterns < 3) peaks++;
            if (lanterns === 0 && moonlight === 0) darkFrames++;
            if (moon[0] < -39 || moon[0] > SIZE + 39) {
                if (lanterns !== 3 || moonlight !== 0) throw new Error("Lights changed while moon was offscreen");
            }
            mostChange = Math.max(mostChange, Math.abs(lanterns - previous.lanterns),
                Math.abs(moonlight - previous.moonlight));
            previous = current;
        }
        expect(peaks).toBeGreaterThanOrEqual(6);
        expect(darkFrames / fps).toBeGreaterThan(1);
        expect(darkFrames / fps).toBeLessThan(3);
        expect(mostChange).toBeLessThan(.04);
    });

    test("independent motion swells favor high settings and respect zero controls", () => {
        const frames = Array.from({ length: MOON_TRAVEL * 10 }, (_, i) => sceneAt(i / 10, DEFAULTS));
        for (const [key, max] of [["wind", 3], ["current", 3], ["snow", 2]]) {
            const samples = frames.map((f) => f[key]);
            expect(samples[0]).toBe(DEFAULTS[key]);
            expect(Math.min(...samples)).toBeLessThan(DEFAULTS[key] - .2);
            expect(Math.max(...samples)).toBeGreaterThan(max - .05);
            expect(Math.max(...samples)).toBeLessThanOrEqual(max);
            expect(samples.filter((n) => n > DEFAULTS[key]).length).toBeGreaterThan(.6 * frames.length);
            expect(sceneAt(5, { ...DEFAULTS, [key]: 0 })[key]).toBe(0);
        }
    });

    test("moon travels right, wrapping out of view without jumping the light", () => {
        const position = (time) => moonPosition(time, DEFAULTS.moonX);
        const start = position(0);
        expect(start[0]).toBeCloseTo(SIZE * DEFAULTS.moonX);
        expect(start[2]).toBe(1);
        expect(moonPosition(0, DEFAULTS.moonX, false)[2]).toBe(0);
        expect(position(MOON_TRAVEL)[0]).toBeCloseTo(start[0]);
        let [x, , halo] = start;
        let wraps = 0;
        for (let t = 1; t <= MOON_TRAVEL; t++) {
            const [next, , glow] = position(t);
            if (next < x) {
                expect(x).toBeGreaterThan(SIZE + 39);
                expect(next).toBeLessThan(-39);
                expect(halo + glow).toBeLessThan(.01);
                wraps++;
            } else {
                expect(next - x).toBeLessThan(8);
            }
            x = next;
            halo = glow;
        }
        expect(wraps).toBe(1);
    });

    test("all referenced sprites ship as separate RGBA textures", () => {
        const names = new Set(frame().sprite.map(([name]) => name));
        expect([...names].sort()).toEqual([...ASSETS].sort());
        for (const id of names) {
            const data = fs.readFileSync(path.join(process.cwd(), "public/assets/christmas", id + ".png"));
            expect(data.toString("ascii", 1, 4)).toBe("PNG");
            expect(data[25]).toBe(6);
        }
    });

    test("all layers can be isolated, including river without bridge", () => {
        const ids = LAYERS.map(({ id }) => id);
        const empty = frame({ hidden: ids });
        expect(empty).toEqual({ sprite: [], ellipse: [], glow: [], flakes: [] });
        for (const id of ids) {
            const solo = frame({ hidden: ids.filter((other) => other !== id) });
            expect(solo).not.toEqual(empty);
            if (id === "water") expect(solo.sprite.map(([name]) => name)).toEqual(["water"]);
        }
    });

    test("the wind bends each tier without sliding the trees", () => {
        const boughs = (options) => frame(options).sprite.filter((args) => args[3] === "bough");
        const before = boughs({ time: 0 });
        const after = boughs({ time: 2 });
        const count = VILLAGE_FIRS.length + RIVERSIDE_FIRS.length;
        expect(before).toHaveLength(6 * count);
        expect(after.map((args) => args.slice(0, 6))).toEqual(before.map((args) => args.slice(0, 6)));
        expect(after.every((args, i) => args[6] !== before[i][6])).toBe(true);
        expect(boughs({ wind: 0 }).every((args) => args[6] === 0)).toBe(true);
        for (const { asset } of BOUGHS) {
            expect(boughs({ hidden: [asset] })).toEqual(before.filter(([name]) => name !== asset));
        }
    });

    test("moon and snow controls work independently of village lights", () => {
        const a = frame();
        const b = frame({ moonX: .5, snow: 0 });
        expect(a.sprite.find(([id]) => id === "moon")).not.toEqual(b.sprite.find(([id]) => id === "moon"));
        expect(b.flakes).toEqual([]);
        expect(frame({ lanterns: 0, moonlight: 0 }).glow.every((args) => args[5] === 0)).toBe(true);
    });
});
