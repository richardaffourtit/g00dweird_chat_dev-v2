import React, { useEffect, useMemo, useState } from "react";
import { Eye, EyeOff, Layers, Pause, Play, RotateCcw, SlidersHorizontal } from "lucide-react";
import ChristmasScene from "./ChristmasScene";
import { BOUGHS, DEFAULTS, LAYERS, SIZE } from "./village";
import "./ChristmasLab.css";

const CONTROLS = {
    Lighting: [
        ["exposure", "Exposure", -2, 2],
        ["lanterns", "Village lights", 0, 3],
        ["moonlight", "Moonlight", 0, 3],
        ["moonX", "Moon position", 0, 1],
    ],
    Motion: [
        ["wind", "Branch sway", 0, 3],
        ["current", "River current", 0, 3],
        ["snow", "Snowfall", 0, 2],
    ],
};

function reading(id, values) {
    if (id === "exposure") return `${values.exposure.toFixed(2)} EV`;
    const value = id === "moonX" && values.moon ? values.moon[0] / SIZE : values[id];
    if (id === "moonX" && (value < 0 || value > 1)) return "—";
    return Math.round(value * 100) + "%";
}

export default function ChristmasLab() {
    const [settings, setSettings] = useState(DEFAULTS);
    const [sample, setSample] = useState(DEFAULTS);
    const [paused, setPaused] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    useEffect(() => {
        const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
        const followPreference = () => setPaused(motion.matches);
        motion.addEventListener("change", followPreference);
        return () => motion.removeEventListener("change", followPreference);
    }, []);
    const [status, setStatus] = useState("loading");
    const [layersOpen, setLayersOpen] = useState(false);
    const [hidden, setHidden] = useState([]);
    const [mutedTiers, setMutedTiers] = useState([]);
    const [solo, setSolo] = useState(null);
    const disabled = useMemo(() => [
        ...(solo === null ? hidden : LAYERS.filter(({ id }) => id !== solo).map(({ id }) => id)),
        ...mutedTiers,
    ], [hidden, solo, mutedTiers]);

    const toggleLayer = (id) => {
        setHidden(LAYERS.map((entry) => entry.id).filter((key) =>
            key === id ? !disabled.includes(key) : disabled.includes(key)
        ));
        setSolo(null);
    };

    const reset = () => {
        setSettings(DEFAULTS);
        setHidden([]);
        setMutedTiers([]);
        setSolo(null);
    };

    return (
        <main className="christmas-lab">
            <div className="village-workspace">
                <header>
                    <img src="/assets/world-icons/christmas.png" alt="" width="48" height="48" />
                    <h1 className="font-pixel">Christmas Village</h1>
                    <button type="button" aria-label={paused ? "Resume" : "Pause"} disabled={status !== "ready"}
                        onClick={() => setPaused(!paused)}>
                        {paused ? <Play /> : <Pause />}
                        <span>{paused ? "Resume" : "Pause"}</span>
                    </button>
                    <button type="button" aria-label="Reset" title="Reset controls and layers" onClick={reset}>
                        <RotateCcw /><span>Reset</span>
                    </button>
                </header>
                <div className="village-stage">
                    <ChristmasScene settings={settings} paused={paused} hidden={disabled}
                        onStatus={setStatus} onSample={setSample} />
                </div>
                <aside aria-label="Village controls">
                    {status === "fallback" ? (
                        <p role="status">Static preview. Animation controls are unavailable.</p>
                    ) : (
                        <>
                            <div className="village-switch">
                                <button type="button" aria-pressed={!layersOpen} onClick={() => setLayersOpen(false)}>
                                    <SlidersHorizontal />Controls
                                </button>
                                <button type="button" aria-pressed={layersOpen} onClick={() => setLayersOpen(true)}>
                                    <Layers />Layers
                                </button>
                            </div>
                            {layersOpen ? (
                                <div className="village-layers">
                                    <fieldset>
                                        <legend>Fir branches</legend>
                                        <div className="village-tiers">
                                            {BOUGHS.map(({ asset }, index) => (
                                                <button type="button" key={asset}
                                                    title={`Branch tier ${index + 1} from the ground`}
                                                    aria-label={`Fir tier ${index + 1}`}
                                                    aria-pressed={!mutedTiers.includes(asset)}
                                                    onClick={() => setMutedTiers(mutedTiers.includes(asset)
                                                        ? mutedTiers.filter((key) => key !== asset)
                                                        : [...mutedTiers, asset])}>
                                                    <img alt="" src={`/assets/christmas/${asset}.png`} />
                                                </button>
                                            ))}
                                        </div>
                                    </fieldset>
                                    {LAYERS.map(({ id, label }) => (
                                        <div key={id}>
                                            <button type="button" aria-pressed={!disabled.includes(id)} onClick={() => toggleLayer(id)}>
                                                {disabled.includes(id) ? <EyeOff /> : <Eye />}{label}
                                            </button>
                                            <button type="button" aria-label={`Solo ${label}`} aria-pressed={solo === id}
                                                onClick={() => setSolo(solo === id ? null : id)}>Solo</button>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="village-sliders">
                                    {Object.entries(CONTROLS).map(([group, sliders]) => (
                                        <section key={group}>
                                            <h2 className="font-pixel">{group}<span>Base</span><span>Live</span></h2>
                                            {sliders.map(([id, name, min, max]) => {
                                                const value = settings[id];
                                                const display = reading(id, settings);
                                                return (
                                                    <label key={id}>
                                                        {name}<span>{display}</span><span>{reading(id, sample)}</span>
                                                        <input type="range" aria-label={name} aria-valuetext={display}
                                                            min={min} max={max} step="0.01" value={value}
                                                            style={{ "--fill": `${100 * (value - min) / (max - min)}%` }}
                                                            onChange={(event) => setSettings({ ...settings, [id]: event.target.valueAsNumber })}
                                                        />
                                                    </label>
                                                );
                                            })}
                                        </section>
                                    ))}
                                </div>
                            )}
                        </>
                    )}
                </aside>
            </div>
        </main>
    );
}
