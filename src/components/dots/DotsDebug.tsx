"use client";

import { useEffect, useState } from "react";
import { dots } from "@/lib/dots/api";
import {
  DEFAULT_DOTS_CONFIG,
  dotsConfig,
  dotsRuntime,
  type CertsDotsMode,
  type DotsConfig,
  type PortraitSampleMode,
  type ToneMode,
  type WorkDotsMode,
} from "@/lib/dots/config";
import type { GpuTier } from "@/lib/dots/tiers";

type NumericKey = Exclude<
  keyof DotsConfig,
  "sampleMode" | "workMode" | "certsMode" | "toneMode"
>;

const SLIDERS: {
  key: NumericKey;
  label: string;
  min: number;
  max: number;
  step: number;
}[] = [
  { key: "spring", label: "Spring", min: 4, max: 60, step: 0.5 },
  { key: "damping", label: "Damping", min: 1, max: 14, step: 0.1 },
  { key: "curlAmp", label: "Curl drift", min: 0, max: 2, step: 0.02 },
  {
    key: "repelRadiusPct",
    label: "Repel rad",
    min: 0.04,
    max: 0.35,
    step: 0.01,
  },
  { key: "repelForce", label: "Repel", min: 0, max: 40, step: 0.5 },
  { key: "swirlForce", label: "Swirl", min: 0, max: 30, step: 0.5 },
  { key: "shockStrength", label: "Shockwave", min: 1, max: 35, step: 0.5 },
  { key: "attractForce", label: "Attract", min: 1, max: 40, step: 0.5 },
  { key: "orbitForce", label: "Orbit", min: 0, max: 30, step: 0.5 },
  { key: "scrollForce", label: "Scroll turb", min: 0, max: 5, step: 0.05 },
  { key: "pinWidth", label: "Pin width", min: 0.45, max: 0.98, step: 0.02 },
  { key: "pinDepth", label: "Pin length", min: 0.3, max: 2.5, step: 0.05 },
  {
    key: "pinDotSpacing",
    label: "Pin dot spacing",
    min: 2,
    max: 7,
    step: 0.25,
  },
  { key: "pointSize", label: "Dot size", min: 0.4, max: 2.8, step: 0.05 },
  { key: "boneMix", label: "Bone mix", min: 0, max: 1, step: 0.02 },
];

const QUICK_FORMATIONS = [
  "portrait",
  "name",
  "stats",
  "project:docsdrive",
  "certificates",
  "robotics",
  "opensource",
  "hackathons",
  "hello",
];

export function DotsDebug() {
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(true);
  const [stats, setStats] = useState<{
    fps: number;
    tier: GpuTier;
    count: number;
    slabs: number;
    attract: boolean;
    fromId: string;
    toId: string;
    morphT: number;
  }>({
    fps: 60,
    tier: "high",
    count: 0,
    slabs: 0,
    attract: false,
    fromId: "portrait",
    toId: "portrait",
    morphT: 0,
  });
  const [values, setValues] = useState<DotsConfig>(() => ({ ...dotsConfig }));

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("dots") !== "debug") return;
    setEnabled(true);
    setValues({ ...dotsConfig });

    const id = window.setInterval(() => {
      setStats({
        fps: dotsRuntime.fps,
        tier: dotsRuntime.tier,
        count: dotsRuntime.count,
        slabs: dotsRuntime.slabCount,
        attract: dotsRuntime.attractHold,
        fromId: dotsRuntime.fromId,
        toId: dotsRuntime.toId,
        morphT: dotsRuntime.morphT,
      });
    }, 180);
    return () => window.clearInterval(id);
  }, []);

  if (!enabled) return null;

  const updateSlider = (key: NumericKey, next: number) => {
    dotsConfig[key] = next;
    setValues((prev) => ({ ...prev, [key]: next }));
  };

  const setSampleMode = (mode: PortraitSampleMode) => {
    dotsConfig.sampleMode = mode;
    setValues((prev) => ({ ...prev, sampleMode: mode }));
    dotsRuntime.debugSetSampleMode?.(mode);
  };

  const setWorkMode = (mode: WorkDotsMode) => {
    dotsConfig.workMode = mode;
    setValues((prev) => ({ ...prev, workMode: mode }));
    dotsRuntime.debugSetWorkMode?.(mode);
  };

  const setCertsMode = (mode: CertsDotsMode) => {
    dotsConfig.certsMode = mode;
    setValues((prev) => ({ ...prev, certsMode: mode }));
    dotsRuntime.debugSetCertsMode?.(mode);
  };

  const setToneMode = (mode: ToneMode) => {
    dotsConfig.toneMode = mode;
    setValues((prev) => ({ ...prev, toneMode: mode }));
    dotsRuntime.debugSetToneMode?.(mode);
  };

  const reset = () => {
    Object.assign(dotsConfig, DEFAULT_DOTS_CONFIG);
    setValues({ ...DEFAULT_DOTS_CONFIG });
    dotsRuntime.debugSetSampleMode?.(DEFAULT_DOTS_CONFIG.sampleMode);
    dotsRuntime.debugSetWorkMode?.(DEFAULT_DOTS_CONFIG.workMode);
    dotsRuntime.debugSetCertsMode?.(DEFAULT_DOTS_CONFIG.certsMode);
    dotsRuntime.debugSetToneMode?.(DEFAULT_DOTS_CONFIG.toneMode);
  };

  return (
    <aside
      data-dots-debug
      style={{
        position: "fixed",
        right: 16,
        bottom: 16,
        zIndex: 95,
        width: open ? 304 : "auto",
        padding: "10px 12px",
        background: "rgba(11, 11, 12, 0.92)",
        border: "1px solid rgba(236, 233, 226, 0.18)",
        borderRadius: 6,
        color: "#ece9e2",
        fontFamily: "var(--mono)",
        fontSize: 11,
        lineHeight: 1.35,
        backdropFilter: "blur(8px)",
        pointerEvents: "auto",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
        }}
      >
        <span>
          DOTS · {stats.fps} fps · {stats.tier} ({stats.count.toLocaleString()})
          {stats.slabs > 0 && ` · ${stats.slabs.toLocaleString()} pins`}
        </span>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          style={{
            background: "transparent",
            border: "1px solid rgba(236,233,226,0.2)",
            color: "#ece9e2",
            padding: "2px 6px",
            borderRadius: 3,
            font: "inherit",
          }}
        >
          {open ? "−" : "+"}
        </button>
      </div>

      {open && (
        <div style={{ marginTop: 8, display: "grid", gap: 6 }}>
          <div style={{ color: "rgba(236,233,226,0.66)", fontSize: 10 }}>
            morph: {stats.fromId} → {stats.toId} ({stats.morphT.toFixed(2)})
          </div>

          <div style={{ display: "flex", gap: 4 }}>
            {(["high", "mid", "low", "2d"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => dotsRuntime.debugSetTier?.(t)}
                style={{
                  flex: 1,
                  padding: "4px 0",
                  border: "1px solid",
                  borderColor:
                    stats.tier === t ? "#ff4f1f" : "rgba(236,233,226,0.16)",
                  background:
                    stats.tier === t ? "rgba(255,79,31,0.16)" : "transparent",
                  color: "#ece9e2",
                  borderRadius: 3,
                  font: "inherit",
                  textTransform: "uppercase",
                }}
              >
                {t}
              </button>
            ))}
          </div>

          <div style={{ display: "flex", gap: 4 }}>
            {(["bright", "dark"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setSampleMode(m)}
                style={{
                  flex: 1,
                  padding: "4px 0",
                  border: "1px solid",
                  borderColor:
                    values.sampleMode === m
                      ? "#ff4f1f"
                      : "rgba(236,233,226,0.16)",
                  background:
                    values.sampleMode === m
                      ? "rgba(255,79,31,0.16)"
                      : "transparent",
                  color: "#ece9e2",
                  borderRadius: 3,
                  font: "inherit",
                }}
              >
                sample: {m}
              </button>
            ))}
          </div>

          <div style={{ display: "flex", gap: 4 }}>
            {(["auto", "text", "image"] as const).map((wm) => (
              <button
                key={wm}
                type="button"
                onClick={() => setWorkMode(wm)}
                style={{
                  flex: 1,
                  padding: "4px 0",
                  border: "1px solid",
                  borderColor:
                    values.workMode === wm
                      ? "#ff4f1f"
                      : "rgba(236,233,226,0.16)",
                  background:
                    values.workMode === wm
                      ? "rgba(255,79,31,0.16)"
                      : "transparent",
                  color: "#ece9e2",
                  borderRadius: 3,
                  font: "inherit",
                }}
              >
                work: {wm}
              </button>
            ))}
          </div>

          <div style={{ display: "flex", gap: 4 }}>
            {(["auto", "dark", "light"] as const).map((tm) => (
              <button
                key={tm}
                type="button"
                onClick={() => setToneMode(tm)}
                style={{
                  flex: 1,
                  padding: "4px 0",
                  border: "1px solid",
                  borderColor:
                    values.toneMode === tm
                      ? "#ff4f1f"
                      : "rgba(236,233,226,0.16)",
                  background:
                    values.toneMode === tm
                      ? "rgba(255,79,31,0.16)"
                      : "transparent",
                  color: "#ece9e2",
                  borderRadius: 3,
                  font: "inherit",
                }}
              >
                tone: {tm}
              </button>
            ))}
          </div>

          <div style={{ display: "flex", gap: 4 }}>
            {(["cards", "count"] as const).map((cm) => (
              <button
                key={cm}
                type="button"
                onClick={() => setCertsMode(cm)}
                style={{
                  flex: 1,
                  padding: "4px 0",
                  border: "1px solid",
                  borderColor:
                    values.certsMode === cm
                      ? "#ff4f1f"
                      : "rgba(236,233,226,0.16)",
                  background:
                    values.certsMode === cm
                      ? "rgba(255,79,31,0.16)"
                      : "transparent",
                  color: "#ece9e2",
                  borderRadius: 3,
                  font: "inherit",
                }}
              >
                certs: {cm}
              </button>
            ))}
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: 4,
            }}
          >
            {QUICK_FORMATIONS.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => void dots.morphTo(id, { duration: 1000 })}
                style={{
                  padding: "3px 4px",
                  border: "1px solid rgba(236,233,226,0.16)",
                  background:
                    stats.toId === id ? "rgba(255,79,31,0.16)" : "transparent",
                  color: "#ece9e2",
                  borderRadius: 3,
                  font: "inherit",
                  fontSize: 10,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {id.replace("project:", "")}
              </button>
            ))}
          </div>

          <div style={{ display: "flex", gap: 4 }}>
            <button
              type="button"
              onClick={() => dotsRuntime.debugBlast?.()}
              style={{
                flex: 1,
                padding: "5px 6px",
                border: "1px solid rgba(236,233,226,0.22)",
                background: "rgba(236,233,226,0.08)",
                color: "#ece9e2",
                borderRadius: 3,
                font: "inherit",
              }}
            >
              Blast centre
            </button>
            <button
              type="button"
              onClick={() => {
                dotsRuntime.debugToggleAttract?.();
              }}
              style={{
                flex: 1,
                padding: "5px 6px",
                border: "1px solid",
                borderColor: stats.attract
                  ? "#ff4f1f"
                  : "rgba(236,233,226,0.22)",
                background: stats.attract
                  ? "rgba(255,79,31,0.2)"
                  : "rgba(236,233,226,0.08)",
                color: "#ece9e2",
                borderRadius: 3,
                font: "inherit",
              }}
            >
              {stats.attract ? "Attract: ON" : "Toggle attract"}
            </button>
          </div>

          <div style={{ display: "grid", gap: 4, marginTop: 2 }}>
            {SLIDERS.map(({ key, label, min, max, step }) => (
              <label
                key={key}
                style={{
                  display: "grid",
                  gridTemplateColumns: "74px 1fr 40px",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <span style={{ color: "rgba(236,233,226,0.72)" }}>{label}</span>
                <input
                  type="range"
                  min={min}
                  max={max}
                  step={step}
                  value={values[key]}
                  onChange={(e) => updateSlider(key, Number(e.target.value))}
                  style={{ width: "100%", accentColor: "#ff4f1f" }}
                />
                <span
                  style={{
                    textAlign: "right",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {values[key].toFixed(step < 0.1 ? 2 : 1)}
                </span>
              </label>
            ))}
          </div>

          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: 2,
              padding: "4px 6px",
              border: "1px solid rgba(236,233,226,0.16)",
              background: "transparent",
              color: "rgba(236,233,226,0.72)",
              borderRadius: 3,
              font: "inherit",
            }}
          >
            Reset defaults
          </button>
        </div>
      )}
    </aside>
  );
}
