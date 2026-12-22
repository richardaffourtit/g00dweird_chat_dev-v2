import {
    BOUGHS, COTTAGES, LAMPS, RIVERSIDE_FIRS, SIZE, TREE, VILLAGE_FIRS, sway,
} from "./village";

// Each texture is a separate draw, so light, depth and wind can be keyed
// independently. All drawing stays below the chat's actor and tag layers.
export function paintVillage(painter, settings, hidden, time) {
    const { sprite, glow, ellipse, flakes } = painter;
    const { lanterns, moonlight, moon, wind, snow } = settings;
    const show = (id) => !hidden.includes(id);
    const amber = [1, 0.36, 0.055];
    const frost = [0.32, 0.59, 1];
    const shadow = (x, y, w, h) => ellipse(x, y, w, h, [0.012, 0.021, 0.13], 0.62);
    const candle = (x, y, radius, strength = 1) => {
        const brightness = lanterns * strength * (1 + .21 * Math.sin(time * 1.55 + x) + .08 * Math.sin(time * 3.1 + y));
        glow(x, y, radius * 1.25, radius * 1.25, amber, brightness * 0.22);
        glow(x, y, radius * 0.36, radius * 0.36, amber, brightness * 0.42);
    };

    if (show("sky")) sprite("sky", 0, 0, "sky", SIZE, 215);
    if (show("moon")) {
        const [x, y, edge] = moon;
        glow(x, y, 155, 155, frost, moonlight * edge * 0.17);
        glow(x, y, 90, 90, [1, .77, .35], moonlight * edge * 0.15);
        sprite("moon", x - 39, y - 41, "moon");
    }
    if (show("mountains")) sprite("mountains", 0, 14, "lit");
    if (show("water")) sprite("water", 0, 1110, "water");
    if (show("plaza")) sprite("plaza", 0, 351);
    if (show("bridge")) {
        shadow(639, 1146, 217, 58);
        sprite("bridge", 335, 958);
    }

    function firs(trees) {
        for (const [x, y, width, height, phase] of trees) {
            BOUGHS.forEach((joint, tier) => {
                if (!show(joint.asset)) return;
                sprite(joint.asset, x - width / 2, y + height * joint.y, "bough", width,
                    height * joint.height, sway(time, phase, tier, wind));
            });
        }
    }
    if (show("firs")) firs(VILLAGE_FIRS);
    if (show("clock")) {
        sprite("clock", 1060, 12, "lit");
        candle(1128, 213, 78, 0.74);
    }
    for (const [id, house] of Object.entries(COTTAGES)) {
        if (show(id)) {
            const [x, y] = house.lamp;
            glow(x, y + 123, 159, 65, amber, lanterns * 0.72);
            shadow(x, y + 123, 27, 8);
            sprite(id, house.x, house.y, "lit");
            house.windows.forEach(([wx, wy]) => candle(wx, wy, 54, 0.66));
            candle(x, y, 77, 1.35);
        }
        if (show("smoke")) {
            for (const [x, y] of house.chimneys) {
                for (let i = 0; i < 7; i++) {
                    const u = (time / 5.4 + i / 7 + x / 90) % 1;
                    const drift = u * (27 + 10 * Math.sin(time * 1.15 + u * 7 + x));
                    const radius = 9 + 19 * u;
                    ellipse(x + drift, y - 115 * u, radius, radius * .8, [.65, .74, .95],
                        .34 * (1 - u) * Math.min(1, u * 15));
                }
            }
        }
    }
    if (show("tree")) {
        const { x, y, width, height } = TREE;
        const center = x + width / 2;
        shadow(center, y + height - 24, width * .52, 61);
        glow(center, y + height - 9, 221, 87, amber, lanterns * .39);
        sprite("tree", x, y, "tree", width, height);
        candle(center, y + height * .08, 97, 1.6 + .65 * Math.sin(time * 2.2));
    }
    if (show("snowman")) {
        shadow(248, 741, 78, 19);
        sprite("snowman", 172, 584, "surface", 139, 162);
    }
    if (show("lamp")) {
        for (const [x, y] of LAMPS) {
            glow(x, y + 161, 211, 111, amber, lanterns * (1.07 + .14 * Math.sin(time * 1.55 + x)));
            shadow(x, y + 186, 42, 12);
            sprite("lamp", x - 33, y - 72, "lit");
            candle(x, y, 109, 1.65);
        }
    }
    if (show("foreground")) firs(RIVERSIDE_FIRS);
    if (show("snow") && snow > 0) flakes(Math.round(snow * 175));
}
