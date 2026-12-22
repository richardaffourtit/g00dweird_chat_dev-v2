import { ASSETS, SIZE, lightingAt, moonPosition } from "./village";
import { paintVillage } from "./paintVillage";
import { MATERIAL, vertex, fragment, resolveVertex, resolveFragment } from "./shaders";

export async function loadArt() {
    const pairs = await Promise.all(ASSETS.map(async (id) => {
        const img = new Image();
        img.src = `/assets/christmas/${id}.png`;
        await img.decode();
        return [id, img];
    }));
    return Object.fromEntries(pairs);
}

// The two passes share a context, but never sample from the active draw target.
export function createRenderer(canvas, art) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
    if (!gl?.getExtension("EXT_color_buffer_float")) throw new Error("Floating point target unavailable");
    const resources = [];
    const dispose = () => resources.splice(0).forEach((remove) => remove());

    function program(vs, fs, names) {
        const p = gl.createProgram();
        resources.push(() => gl.deleteProgram(p));
        for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            gl.attachShader(p, shader);
            gl.deleteShader(shader);
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
        }
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
        return { program: p, ...Object.fromEntries(names.map((key) => [key, gl.getUniformLocation(p, key)])) };
    }

    function texture(img) {
        const item = gl.createTexture();
        resources.push(() => gl.deleteTexture(item));
        gl.bindTexture(gl.TEXTURE_2D, item);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (img) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        return item;
    }

    try {
        const layer = program(vertex, fragment,
            ["box", "time", "flow", "size", "kind", "tint", "bend", "moon", "moonArt", "moonlight", "lanterns"]);
        const output = program(resolveVertex, resolveFragment, ["exposure"]);
        const textures = Object.fromEntries(ASSETS.map((id) => [id, texture(art[id])]));
        // Keep the same crescent available to the water pass as a second texture.
        gl.useProgram(layer.program);
        gl.uniform1i(layer.moonArt, 1);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, textures.moon);
        gl.activeTexture(gl.TEXTURE0);
        const hdr = texture();
        const framebuffer = gl.createFramebuffer();
        resources.push(() => gl.deleteFramebuffer(framebuffer));

        const resize = () => {
            const size = Math.min(SIZE, Math.max(1, Math.round(canvas.clientWidth * window.devicePixelRatio)));
            canvas.width = canvas.height = size;
            gl.viewport(0, 0, size, size);
            gl.bindTexture(gl.TEXTURE_2D, hdr);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, size, size, 0, gl.RGBA, gl.HALF_FLOAT, null);
            gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, hdr, 0);
            if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
                throw new Error("Incomplete village light buffer");
            }
        };
        resize();

        function disc(kind, x, y, rx, ry, rgb, strength) {
            gl.uniform1i(layer.kind, kind);
            gl.uniform4f(layer.box, x - rx, y - ry, rx * 2, ry * 2);
            gl.uniform4f(layer.tint, ...rgb, strength);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }

        const painter = {
            glow: disc.bind(null, MATERIAL.light),
            ellipse: disc.bind(null, MATERIAL.ellipse),
            sprite(id, x, y, material = "surface", w = art[id].width, h = art[id].height, bend = 0) {
                gl.bindTexture(gl.TEXTURE_2D, textures[id]);
                gl.uniform1i(layer.kind, MATERIAL[material]);
                gl.uniform4f(layer.box, x, y, w, h);
                gl.uniform1f(layer.bend, bend);
                gl.drawArrays(gl.TRIANGLE_STRIP, 0, material === "bough" ? 34 : 4);
            },
            flakes(count) {
                gl.uniform1i(layer.kind, MATERIAL.snow);
                gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
            },
        };

        function render(controls, hidden, time, flow) {
            const settings = lightingAt(time, controls);
            const moon = moonPosition(time, settings.moonX, !hidden.includes("moon"));
            gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
            gl.bindTexture(gl.TEXTURE_2D, textures.sky);
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
            gl.clearColor(.002, .004, .012, 1);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.useProgram(layer.program);
            gl.uniform1f(layer.time, time);
            gl.uniform1f(layer.flow, flow);
            gl.uniform1f(layer.size, SIZE);
            gl.uniform3f(layer.moon, ...moon);
            gl.uniform1f(layer.moonlight, settings.moonlight);
            gl.uniform1f(layer.lanterns, settings.lanterns);
            paintVillage(painter, settings, hidden, time, moon);

            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.disable(gl.BLEND);
            gl.useProgram(output.program);
            gl.uniform1f(output.exposure, settings.exposure);
            gl.bindTexture(gl.TEXTURE_2D, hdr);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
        return { render, resize, dispose };
    } catch (error) {
        dispose();
        throw error;
    }
}
