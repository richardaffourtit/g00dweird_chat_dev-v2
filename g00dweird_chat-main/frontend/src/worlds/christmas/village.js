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

// [seconds, intensity]. Unevenly spaced swells and short rests between
// fades. The two ends match in brightness and velocity at the loop seam.
const LIGHT_CUES = [
    [0, 1.22], [6, 3], [9, 3], [16, .55], [20, 0], [22, 0],
    [27, 1.3], [35, 2.45], [40, 2.45], [48, .75], [54, 0], [57, 0],
    [61, 1.1], [67, 3], [71, 3], [77, .46], [81, 0], [83, 0],
    [89, 1.22],
];
export const LIGHT_CYCLE = LIGHT_CUES[LIGHT_CUES.length - 1][0];
// Opposite the village peaks and troughs. The moon eases through each
// hold, spreading a much smaller change over the whole rise or fall.
const MOON_CUES = [
    [0, 1], [7.5, .81], [21, 1.18], [37.5, .86],
    [55.5, 1.18], [69, .81], [82, 1.18], [LIGHT_CYCLE, 1],
];
export const MOON_TRAVEL = 180;
const MOON_MARGIN = 72;

function ease(t) {
    return t * t * t * (t * (6 * t - 15) + 10);
}

function sampleCues(cues, t) {
    const next = cues.findIndex(([at]) => at > t);
    const [start, from] = cues[next - 1];
    const [end, to] = cues[next];
    return from + (to - from) * ease((t - start) / (end - start));
}

export function lightingAt(time, settings) {
    const t = time % LIGHT_CYCLE;
    return {
        ...settings,
        lanterns: Math.min(3, sampleCues(LIGHT_CUES, t) * (settings.lanterns / DEFAULTS.lanterns)),
        moonlight: Math.min(3, sampleCues(MOON_CUES, t) * settings.moonlight),
    };
}

export function moonPosition(time, position, visible = true) {
    // Let the entire crescent leave the sky before it crosses the seam.
    const span = SIZE + 2 * MOON_MARGIN;
    const x = (SIZE * position + MOON_MARGIN + time * span / MOON_TRAVEL) % span - MOON_MARGIN;
    const progress = (x + MOON_MARGIN) / span;
    const y = 65 - 19 * Math.sin(Math.PI * progress);
    // Fade the halo and directional light at the edges, keeping the cool
    // ambient light continuous while the moon passes behind the horizon.
    const edge = ease(Math.min(1, Math.min(progress, 1 - progress) * span / 115));
    return [x, y, visible ? edge : 0];
}

export function sway(time, phase, tier, wind) {
    const gust = Math.sin(time * 1.36 + tier * 0.28 + phase)
        + 0.44 * Math.sin(time * 2.57 - tier * 0.31 + phase);
    return wind * (0.014 + tier * 0.0045) * gust;
}
