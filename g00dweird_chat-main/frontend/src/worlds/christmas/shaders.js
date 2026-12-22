// The scene pass writes premultiplied, linear light to an RGBA16F target.
// Light sprites add radiance (zero coverage), even beyond display white.
export const MATERIAL = { surface: 0, sky: 1, moon: 2, water: 3, lit: 4, bough: 5, light: 6, ellipse: 7, snow: 8, tree: 9 };

export const vertex = `#version 300 es
uniform vec4 box;
uniform float bend;
uniform float flakeCount;
uniform float time;
uniform highp int kind;
uniform float size;
out vec2 uv;
out vec2 world;

float seed(float n) { return fract(sin(n) * 4375.35); }

void main() {
    float col = float(gl_VertexID / 2);
    uv = vec2(col / (kind == ${MATERIAL.bough} ? 16. : 1.), float(gl_VertexID % 2));
    world = box.xy + uv * box.zw;
    if (kind == ${MATERIAL.bough}) {
        // A segmented strip per bough. Both ends move around a pinned joint.
        float arm = uv.x - 0.5;
        world.y += box.z * (bend * arm + abs(arm) * sin(time * 2.3 + box.y) * abs(bend) * .55);
    }
    if (kind == ${MATERIAL.snow}) {
        float i = float(gl_InstanceID) + 2.;
        float depth = seed(i * 8.1);
        float speed = .024 + depth * .039;
        float y = fract(seed(4.3 * i) + time * speed);
        float x = fract(seed(i) + sin(time * 1.12 + i) * .009 + y * .064);
        // Ease new flakes into view without restarting the ones already falling.
        float width = (1.9 + depth * 4.1) * smoothstep(0., 12., flakeCount - float(gl_InstanceID));
        world = vec2(x, y) * (size + 12.) - 6. + width * uv;
    }
    gl_Position = vec4((world / size * 2. - 1.) * vec2(1., -1.), 0., 1.);
}`;

export const fragment = `#version 300 es
precision highp float;
uniform sampler2D art;
uniform sampler2D moonArt;
uniform float size;
uniform float time;
uniform float flow;
uniform float moonlight;
uniform float lanterns;
uniform vec3 moon; // center in artwork pixels and visibility of directional light
uniform highp int kind;
uniform vec4 tint;
in vec2 uv;
in vec2 world;
out vec4 color;

void main() {
    vec2 d = uv * 2. - 1.;
    float r = dot(d,d);
    if (kind == ${MATERIAL.light}) {
        float pool = max(0., 1. - r);
        color = vec4(tint.rgb * tint.a * pool * pool * pool, 0.);
        return;
    }
    if (kind == ${MATERIAL.ellipse}) { // contact shadows and rising puffs
        float a = tint.a * max(0., 1. - r);
        color = vec4(tint.rgb * a, a);
        return;
    }
    if (kind == ${MATERIAL.snow}) {
        float a = .85 - .3 * step(.6, r);
        color = vec4(vec3(.82, .94, 1.) * a, a);
        return;
    }

    vec4 texel = texture(art, uv);
    if (kind == ${MATERIAL.sky}) {
        // Long folds travel across the sky. Smaller rays brighten along
        // their crests, independently of the stationary, twinkling stars.
        float fold = sin(uv.x * 9. - time * .47 + uv.y * 2.);
        float curl = sin(uv.x * 21. + time * .61 + fold * 1.7);
        vec2 drift = vec2(.034 * sin(time * .29 + uv.y * 4.) + .011 * curl,
                          .066 * fold + .029 * curl + .019 * sin(time * .17));
        vec2 sampleAt = uv + drift * (4. * uv * (1. - uv));
        vec3 sky = texture(art, sampleAt).rgb;
        if (sky.r > .19 && sky.g < sky.r * 1.65) {
            sky = texture(art, sampleAt + vec2(.009, .0)).rgb;
        }
        float star = smoothstep(.47, .82, texel.r);
        float ribbon = smoothstep(.08, .48, sky.g - sky.r);
        float rays = sin(sampleAt.x * 113. - time * 1.3 + 3. * fold);
        float wave = .5 + .5 * sin(uv.x * 12. - time * .54 + curl);
        vec3 curtain = mix(vec3(.18, .71, 1.08), vec3(.32, 1.18, .99), wave);
        sky = mix(sky, curtain * sky.g * (1.04 + .13 * rays + .15 * fold), .68 * ribbon);
        color = vec4(sky * sky + star * (.84 + .4 * sin(time * 2.6 + world.x)), 1.);
        return;
    }
    if (texel.a < .004) discard;
    if (kind == ${MATERIAL.moon}) {
        color = vec4(texel.rgb * texel.rgb * vec3(1.45, 1.17, .75) * (.14 + moonlight) * texel.a, texel.a);
        return;
    }

    vec3 reflection = vec3(0.);
    if (kind == ${MATERIAL.water}) {
        // Horizontal ripples are limited to open water. Never sample land
        // or displace the alpha edge under the bridge, banks or stepping stones.
        float row = floor(world.y * .32);
        float wave = sin(row * 3.1 - flow * 2.8 + world.x * .043)
            + .65 * sin(world.x * .09 - flow * 1.9 + row);
        vec4 ripple = texture(art, uv + vec2(.009 * wave, .006 * sin(flow + row)));
        if (ripple.a > .98) texel.rgb = ripple.rgb;
        // Mirror the actual crescent across the middle of the square. Its
        // broken image and its glints share the river clock and shoreline.
        vec2 offset = world - vec2(moon.x, size - moon.y);
        float chop = sin(row * 17.3 + flow * 1.24);
        vec2 reflected = offset + vec2(wave * 6. + chop * 4., 1.8 * wave);
        vec2 moonUV = reflected / (vec2(textureSize(moonArt, 0)) * vec2(1., -.62)) + .5;
        vec4 crescent = texture(moonArt, clamp(moonUV, 0., 1.));
        float band = .32 + .68 * smoothstep(-.65, .65, chop + wave * .6);
        float glint = 1. - smoothstep(0., 56., abs(offset.x + wave * 13.));
        float haze = 1. - smoothstep(0., 98., abs(offset.x));
        reflection = moonlight * moon.z * (
            crescent.rgb * crescent.a * band * vec3(1.16, 1.24, 1.48)
            + vec3(.48, .8, 1.) * (glint * max(0., wave - .49) + .13 * haze * haze)
        );
    }

    // Separate cool reflected moonlight from the warm pixels of the
    // windows, incandescent bulbs and their reflections in the river.
    vec3 base = texel.rgb * texel.rgb;
    float nearMoon = moon.z * (1. - smoothstep(0., 1050., distance(world, moon.xy)));
    // Leave just enough blue skylight to read the paths when both lights sleep.
    vec3 ambient = vec3(.085, .115, .245) + moonlight * vec3(.82, .82, .76) * (.87 + .32 * nearMoon);
    vec3 light = base * ambient;
    if (kind == ${MATERIAL.lit} || kind == ${MATERIAL.water} || kind == ${MATERIAL.tree}) {
        // The snowy roofs are as bright as the panes, but much cooler.
        float hot = smoothstep(.45, .93, texel.r) * smoothstep(.27, .75, texel.g)
            * smoothstep(.012, .12, texel.r - texel.b);
        float flame = .94 + .18 * sin(time * 1.55 + floor(world.x / 56.));
        if (kind == ${MATERIAL.tree}) flame = .95 + .68 * sin(time * 3.6 + floor(world.y / 14.) + world.x * .03);
        vec3 emission = base * vec3(2.1, 1.46, .85);
        // Keep the warm reflections below the moon's silver trail.
        if (kind == ${MATERIAL.water}) {
            light = mix(light, vec3(.01, .07, .20) * ambient + emission * lanterns * flame * .35, hot);
        } else {
            light = mix(light, base * .04 + emission * lanterns * flame, hot);
        }
    }
    color = vec4((light + reflection) * texel.a, texel.a);
}`;

export const resolveVertex = `#version 300 es
out vec2 uv;
void main() {
    uv = vec2(gl_VertexID / 2, gl_VertexID % 2);
    gl_Position = vec4(uv * 2. - 1., 0., 1.);
}`;

export const resolveFragment = `#version 300 es
precision highp float;
uniform sampler2D scene;
uniform float exposure;
in vec2 uv;
out vec4 color;

void main() {
    vec3 value = texture(scene, uv).rgb * exp2(exposure);
    // Preserve the midtones of the pixel art and roll off highlights smoothly.
    vec3 shoulder = max(value - .68, 0.);
    vec3 mapped = min(value, .68) + .32 * (1. - exp(-shoulder / .32));
    color = vec4(sqrt(mapped), 1.);
}`;
