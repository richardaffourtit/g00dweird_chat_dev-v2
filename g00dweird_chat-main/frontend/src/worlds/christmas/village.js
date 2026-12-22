// All positions are pixels on the square artwork, independent of the chat's
// 1000 x 500 movement grid. The layer list also drives the inspection view.
export const SIZE = 1254;
export const DEFAULTS = {
    exposure: 0.01, lanterns: 1.22, moonlight: 1.04, moonX: 0.44,
    wind: 1.92, current: 1.99, snow: 1.79,
};

export const LAYERS = [
    { id: "sky", label: "Aurora & stars" },
    { id: "moon", label: "Moon" },
    { id: "mountains", label: "Mountain valley" },
    { id: "plaza", label: "Snow & riverbanks" },
    { id: "water", label: "River" },
    { id: "bridge", label: "Bridge" },
    { id: "firs", label: "Village firs" },
    { id: "clock", label: "Clock tower" },
    { id: "west", label: "West cottages" },
    { id: "east", label: "East cottages" },
    { id: "smoke", label: "Chimney smoke" },
    { id: "lamp", label: "Street lamps" },
    { id: "tree", label: "Christmas tree" },
    { id: "snowman", label: "Snowman" },
    { id: "foreground", label: "Riverside firs" },
    { id: "snow", label: "Snowfall" },
];

// Six independent alpha sprites, drawn from the lowest bough upwards.
// y and height are fractions of the fir height. Each joint is centered
// over the trunk at x = 0.5, leaving the limb tips free to flex.
export const BOUGHS = [
    { asset: "fir-5", y: 0.704, height: 0.296 },
    { asset: "fir-4", y: 0.559, height: 0.26 },
    { asset: "fir-3", y: 0.416, height: 0.254 },
    { asset: "fir-2", y: 0.285, height: 0.225 },
    { asset: "fir-1", y: 0.149, height: 0.212 },
    { asset: "fir-0", y: 0, height: 0.215 },
];
export const ASSETS = [
    "sky", "moon", "mountains", "plaza", "water", "bridge", "clock",
    "west", "east", "lamp", "tree", "snowman", ...BOUGHS.map(({ asset }) => asset),
];

// [trunk x, crown y, width, height, phase] for each tree.
export const VILLAGE_FIRS = [
    [17, 116, 132, 250, 1.5], [239, 159, 106, 225, 3.7],
    [1034, 136, 115, 219, 3.2], [1235, 136, 128, 222, 0.5],
    [558, 257, 100, 154, 3.1], [509, 193, 144, 228, 1.2],
    [698, 242, 94, 166, 4.1], [761, 207, 132, 216, 0.1],
];
export const RIVERSIDE_FIRS = [
    [3, 744, 604, 590, 0.4], [1251, 745, 566, 564, 2.9],
];

export const COTTAGES = {
    west: {
        x: 0, y: 145,
        chimneys: [[73, 165], [282, 154]],
        windows: [[34, 335], [44, 480], [121, 486], [189, 343], [242, 458], [341, 254], [358, 391], [433, 380]],
        lamp: [337, 423],
    },
    east: {
        x: 749, y: 159,
        chimneys: [[974, 168], [1242, 266]],
        windows: [[816, 395], [879, 397], [953, 400], [1029, 278], [1039, 392], [1118, 492], [1202, 373], [1228, 499]],
        lamp: [997, 420],
    },
};
export const TREE = { x: 455, y: 89, width: 354, height: 472 };
export const LAMPS = [[102, 688], [1150, 688]];

export const MOON_TRAVEL = 180;
const MOON_MARGIN = 72;

// [moon center in artwork pixels, village light, moonlight]. The lights
// follow the moon in the sky and river, even when scrubbed in the lab.
// Keep the lights constant from the last sliver until the next moonrise.
const LIGHT_CUES = [
    [-MOON_MARGIN, 3, 0], [-39, 3, 0],
    [24, .54, 1.24], [57, 1.36, .88], [101, 0, 1.52], [111, 0, 1.52],
    [162, 3, 0], [179, 3, 0], [227, .33, 1.32], [265, 1.73, .73],
    [310, .26, 1.43], [338, 0, 0], [346, 0, 0], [379, .48, 1.18],
    [422, 3, 0], [439, 3, 0], [497, .12, 1.48],
    [SIZE * DEFAULTS.moonX, DEFAULTS.lanterns, DEFAULTS.moonlight],
    [585, 3, 0], [598, 3, 0], [643, 0, 1.5], [654, 0, 1.5],
    // A beat of starlight before the first lamps come back.
    [668, .31, .89], [683, 0, 0], [692, 0, 0], [726, .46, 1.19],
    [767, 3, 0], [781, 3, 0], [828, .23, 1.46],
    // The crescent passes behind the tallest summit at x = 898.
    [898, 2.34, .61], [949, .38, 1.34],
    [1002, 3, 0], [1015, 3, 0], [1061, 0, 1.52], [1071, 0, 1.52],
    [1118, 2.36, .48], [1163, .28, 1.4], [1212, 1.73, .69],
    [SIZE + 39, 3, 0], [SIZE + MOON_MARGIN, 3, 0],
];

// Different periods keep the gusts, current and snowfall from cresting
// together. Short lulls give way to longer stretches of strong motion.
const WIND = [[0, DEFAULTS.wind], [4, 2.98], [9, 2.26], [13, 2.91], [18, 1.35], [22, DEFAULTS.wind]];
const CURRENT = [[0, DEFAULTS.current], [7, 2.78], [11, 1.62], [17, 2.97], [22, 2.31], [26, 2.86], [31, DEFAULTS.current]];
const SNOW = [[0, DEFAULTS.snow], [5, 2], [9, 1.84], [14, 2], [19, 1.55], [24, 2], [29, DEFAULTS.snow]];

function ease(t) {
    return t * t * (3 - 2 * t);
}

function sample(cues, at, column = 1) {
    let i = 1;
    while (i < cues.length - 1 && cues[i][0] < at) i++;
    const a = cues[i - 1];
    const b = cues[i];
    if (a[column] === b[column]) return a[column];
    const t = ease((at - a[0]) / (b[0] - a[0]));
    return a[column] * (1 - t) + b[column] * t;
}

function motion(cues, time, setting, max) {
    const t = time % cues[cues.length - 1][0];
    return Math.min(max, sample(cues, t) * (setting / cues[0][1]));
}

export function moonPosition(time, position, visible = true) {
    const span = SIZE + 2 * MOON_MARGIN;
    const x = (SIZE * position + MOON_MARGIN + time * span / MOON_TRAVEL) % span - MOON_MARGIN;
    const progress = (x + MOON_MARGIN) / span;
    const y = 65 - 19 * Math.sin(Math.PI * progress);
    const edge = ease(Math.min(1, Math.min(progress, 1 - progress) * span / 115));
    return [x, y, visible ? edge : 0];
}

export function sceneAt(time, controls, moonVisible = true) {
    const moon = moonPosition(time, controls.moonX, moonVisible);
    return {
        ...controls,
        moon,
        lanterns: Math.min(3, sample(LIGHT_CUES, moon[0]) * (controls.lanterns / DEFAULTS.lanterns)),
        moonlight: Math.min(3, sample(LIGHT_CUES, moon[0], 2) * (controls.moonlight / DEFAULTS.moonlight)),
        wind: motion(WIND, time, controls.wind, 3),
        current: motion(CURRENT, time, controls.current, 3),
        snow: motion(SNOW, time, controls.snow, 2),
    };
}

export function sway(time, phase, tier, wind) {
    const gust = Math.sin(time * 1.36 + tier * 0.28 + phase)
        + 0.44 * Math.sin(time * 2.57 - tier * 0.31 + phase);
    return wind * (0.014 + tier * 0.0045) * gust;
}
