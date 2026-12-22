import fs from "fs";
import path from "path";
import {
    ASSETS, BOUGHS, DEFAULTS, LAYERS, LIGHT_CYCLE, MOON_TRAVEL, RIVERSIDE_FIRS,
    SIZE, VILLAGE_FIRS, lightingAt, moonPosition,
} from "./village";
import { paintVillage } from "./paintVillage";

function frame({ hidden = [], time = 0, ...overrides } = {}) {
    const settings = lightingAt(time, { ...DEFAULTS, ...overrides });
    const commands = { sprite: [], glow: [], ellipse: [], flakes: [] };
    const painter = Object.fromEntries(Object.keys(commands).map((type) =>
        [type, (...args) => commands[type].push(args)]
    ));
    paintVillage(painter, settings, hidden, time, moonPosition(time, settings.moonX, !hidden.includes("moon")));
    return commands;
}

describe("Christmas Village", () => {
    test("keeps the motion settings from the selected preview", () => {
        expect(DEFAULTS).toMatchObject({ wind: 1.92, current: 1.99, snow: 1.79 });
        expect(frame().flakes).toEqual([[313]]);
    });

    test("warm lights swell, hold, fade out and rekindle under opposing moonlight", () => {
        const at = (t) => lightingAt(t, DEFAULTS);
        expect(at(0)).toEqual(DEFAULTS);
        expect(at(LIGHT_CYCLE)).toEqual(at(0));
        expect(at(6).lanterns).toBe(3);
        expect(at(9).lanterns).toBe(3);
        expect(at(20).lanterns).toBe(0);
        expect(at(22).lanterns).toBe(0);
        expect(at(27).lanterns).toBeGreaterThan(1);
        expect(frame({ time: 21 }).glow.slice(2).every((args) => args[5] === 0)).toBe(true);
        expect(at(7.5).moonlight).toBeLessThan(DEFAULTS.moonlight);
        expect(at(21).moonlight).toBeGreaterThan(DEFAULTS.moonlight);
        let previous = at(0);
        for (let i = 1; i <= LIGHT_CYCLE * 24; i++) {
            const step = at(i / 24);
            const change = step.lanterns - previous.lanterns;
            const moonChange = step.moonlight - previous.moonlight;
            if (Math.abs(change) > .000001 && change * moonChange > 0) throw new Error("Lights moved together");
            if (Math.abs(change) > .04 || Math.abs(moonChange) > .004) throw new Error("Abrupt lighting change");
            previous = step;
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
