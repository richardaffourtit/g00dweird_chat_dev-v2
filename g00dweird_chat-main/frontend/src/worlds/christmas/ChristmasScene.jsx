import React, { useEffect, useRef, useState } from "react";
import { DEFAULTS, sceneAt } from "./village";
import { createRenderer, loadArt } from "./renderer";

const ALL_VISIBLE = [];

function ChristmasScene({ settings = DEFAULTS, hidden = ALL_VISIBLE, paused, onStatus, onSample }) {
    const canvas = useRef(null);
    const controls = useRef({ settings, hidden, paused });
    const refresh = useRef(null);
    const [status, setStatus] = useState("loading");

    useEffect(() => onStatus?.(status), [onStatus, status]);
    useEffect(() => {
        controls.current = { settings, hidden, paused };
        refresh.current?.();
    }, [settings, hidden, paused]);

    useEffect(() => {
        const node = canvas.current;
        const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
        let active = true;
        let visible = true;
        let renderer;
        let request = null;
        let last = null;
        let time = 0;
        let flow = 0;
        let sampled = -1;
        const moving = () => !(controls.current.paused ?? motion.matches);

        function stop() {
            if (request !== null) cancelAnimationFrame(request);
            request = null;
            last = null;
        }

        function fail(error) {
            stop();
            renderer?.dispose();
            renderer = null;
            if (!active) return;
            console.warn("[Christmas Village] Using still artwork", error);
            setStatus("fallback");
        }

        function draw(now, force = false) {
            request = null;
            if (!active || !renderer || !visible || document.hidden) return;
            const playing = moving();
            if (playing) request = requestAnimationFrame(draw);
            if (!force && last !== null && now - last < 1000 / 24) return;
            const { settings: current, hidden: disabled } = controls.current;
            const delta = !playing || last === null ? 0 : Math.min((now - last) / 1000, .12);
            last = playing ? now : null;
            time += delta;
            const frame = sceneAt(time, current, !disabled.includes("moon"));
            // Accumulate the changing speed so easing the river never reverses a ripple.
            flow += delta * frame.current;
            renderer.render(frame, disabled, time, flow);
            // Only the lab requests readings. Keep its meters independent of the render rate.
            if (onSample && (force || time - sampled >= .2)) {
                sampled = time;
                onSample(frame);
            }
        }
        function sync() {
            if (!visible || document.hidden) return stop();
            if (request !== null) cancelAnimationFrame(request);
            draw(performance.now(), true);
        }
        refresh.current = sync;
        const resize = new ResizeObserver(() => {
            if (!renderer || !node.clientWidth) return;
            try {
                renderer.resize();
                sync();
            } catch (error) { fail(error); }
        });
        const observer = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            sync();
        });
        observer.observe(node);
        resize.observe(node);
        motion.addEventListener("change", sync);
        document.addEventListener("visibilitychange", sync);
        const lost = (event) => {
            event.preventDefault();
            fail("WebGL context lost");
        };
        const start = async () => {
            try {
                const images = await loadArt();
                if (!active) return;
                renderer = createRenderer(node, images);
                sync();
                setStatus("ready");
            } catch (error) { fail(error); }
        };
        node.addEventListener("webglcontextlost", lost);
        node.addEventListener("webglcontextrestored", start);
        start();
        return () => {
            active = false;
            stop();
            refresh.current = null;
            resize.disconnect();
            observer.disconnect();
            motion.removeEventListener("change", sync);
            document.removeEventListener("visibilitychange", sync);
            node.removeEventListener("webglcontextlost", lost);
            node.removeEventListener("webglcontextrestored", start);
            renderer?.dispose();
            renderer = null;
        };
    }, [onSample]);

    return (
        <div
            data-testid="christmas-scene"
            data-status={status}
            aria-hidden="true"
            style={{
                position: "absolute", inset: 0, pointerEvents: "none",
                background: status === "ready" ? undefined : 'center / 100% 100% url("/worlds/christmas.png")',
            }}
        >
            <canvas ref={canvas} style={{ width: "100%", height: "100%", opacity: status === "ready" ? 1 : 0 }} />
        </div>
    );
}

export default React.memo(ChristmasScene);
