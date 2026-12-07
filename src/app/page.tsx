"use client";

import { useCallback, useEffect, useState } from "react";

type Feed = {
  entry_id: number;
  created_at: string;
  field1: string | null;
  field2: string | null;
  field3: string | null;
  field4: string | null;
  field5: string | null;
};

type Telemetry = { last: Feed; feeds: Feed[]; fetchedAt: string; error?: string };

const LAT = 30.0444;
const LNG = 31.2357;

const num = (v: string | null | undefined) => {
  const n = Number.parseFloat(v ?? "");
  return Number.isFinite(n) ? n : null;
};

function ago(iso: string) {
  const ms = Date.now() - new Date(iso).getTime();
  const m = Math.round(ms / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}

function sparkline(feeds: Feed[], pick: (f: Feed) => number | null, min: number, max: number) {
  const vals = feeds.map(pick).map((v) => (v === null ? min : v));
  if (!vals.length) return "";
  const span = Math.max(1, max - min);
  return vals
    .map((v, i) => {
      const x = (i / Math.max(1, vals.length - 1)) * 300;
      const y = 120 - ((v - min) / span) * 105 - 7;
      return `${x.toFixed(1)},${Math.max(4, Math.min(116, y)).toFixed(1)}`;
    })
    .join(" ");
}

export default function Page() {
  const [data, setData] = useState<Telemetry | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [ai, setAi] = useState<string | null>(null);
  const [aiErr, setAiErr] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/telemetry", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "read failed");
      setData(json);
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "read failed");
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, [load]);

  const last = data?.last;
  const temp = num(last?.field1);
  const hum = num(last?.field2);
  const gas = num(last?.field3);
  const hr = num(last?.field4);
  const alarm = num(last?.field5) === 1;

  const stale = last ? Date.now() - new Date(last.created_at).getTime() > 10 * 60 * 1000 : true;
  const feeds = data?.feeds ?? [];

  async function runAi() {
    setBusy(true);
    setAi(null);
    setAiErr(false);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ temperature: temp, humidity: hum, gas, heartRate: hr, alarm }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAiErr(true);
        setAi(json.error ?? "AI request failed");
      } else {
        setAi(json.text);
      }
    } catch {
      setAiErr(true);
      setAi("Could not reach the diagnostics endpoint.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="shell">
      <div className="bar">
        <div className="mark">
          <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3v18M5 8l7-5 7 5M5 16l7 5 7-5" fill="none" stroke="#35e0d6" strokeWidth="1.6" />
          </svg>
          safety station
        </div>
        <div className="live">
          <span className={`pip ${err ? "off" : stale ? "stale" : ""}`} />
          {err ? "THINGSPEAK UNREACHABLE" : stale ? "LAST READING IS OLD" : "LIVE"}
        </div>
      </div>

      <header className="head">
        <h1>Human &amp; Environmental Safety Station</h1>
        <p>
          An ESP32 node publishes temperature, humidity, gas concentration and pulse to ThingSpeak. This
          page polls the channel every five seconds, plots the last twenty samples, maps where the reading
          came from, and can send the current values to a language model for a plain-language verdict.
        </p>
        <p className="sub">
          {last
            ? `channel 3566946 · entry ${last.entry_id} · recorded ${new Date(last.created_at).toUTCString()} (${ago(last.created_at)})`
            : "waiting for the first reading"}
        </p>
      </header>

      <div className="banner" data-alarm={alarm}>
        <div className="t">
          <i /> {alarm ? "ALARM: hazardous environment" : "All parameters stable"}
        </div>
        <div className="meta">
          {stale ? "data is not live right now: the node has stopped publishing" : "refreshing every 5 s"}
        </div>
      </div>

      <div className="grid">
        <div className="tile" data-state={temp !== null && temp > 45 ? "bad" : "ok"}>
          <div className="k">
            <span>Temperature</span>
          </div>
          <div className="v">
            {temp ?? "—"}
            <small>°C</small>
          </div>
          <div className="hint">limit 45 °C</div>
        </div>
        <div className="tile">
          <div className="k">
            <span>Humidity</span>
          </div>
          <div className="v">
            {hum ?? "—"}
            <small>%</small>
          </div>
          <div className="hint">no hard limit</div>
        </div>
        <div className="tile" data-state={alarm || (gas !== null && gas > 1000) ? "bad" : "ok"}>
          <div className="k">
            <span>Gas</span>
          </div>
          <div className="v">
            {gas ?? "—"}
            <small>ppm</small>
          </div>
          <div className="hint">alarm above 1000 ppm</div>
        </div>
        <div className="tile" data-state={hr !== null && (hr < 50 || hr > 120) ? "bad" : "ok"}>
          <div className="k">
            <span>Pulse</span>
          </div>
          <div className="v">
            {hr ?? "—"}
            <small>bpm</small>
          </div>
          <div className="hint">band 50 to 120</div>
        </div>
      </div>

      <div className="cols">
        <div>
          <div className="panel">
            <h2>
              Last 20 samples <span>{feeds.length ? `entry ${feeds[0].entry_id} to ${feeds[feeds.length - 1].entry_id}` : "no history"}</span>
            </h2>
            <svg className="chart" viewBox="0 0 300 120" preserveAspectRatio="none" role="img" aria-label="History of gas, temperature and pulse">
              {[24, 54, 84].map((y) => (
                <line key={y} x1="0" y1={y} x2="300" y2={y} stroke="rgba(255,255,255,0.05)" />
              ))}
              <polyline points={sparkline(feeds, (f) => num(f.field3), 0, 3000)} fill="none" stroke="#ff4d4d" strokeWidth="2" />
              <polyline points={sparkline(feeds, (f) => num(f.field1), 15, 50)} fill="none" stroke="#35e0d6" strokeWidth="1.8" />
              <polyline points={sparkline(feeds, (f) => num(f.field4), 40, 140)} fill="none" stroke="#ffb020" strokeWidth="1.6" strokeDasharray="4 3" />
            </svg>
            <div className="legend">
              <span>
                <i style={{ background: "#ff4d4d" }} /> gas ppm
              </span>
              <span>
                <i style={{ background: "#35e0d6" }} /> temperature °C
              </span>
              <span>
                <i style={{ background: "#ffb020" }} /> pulse bpm
              </span>
            </div>
          </div>

          <div className="panel ai">
            <h2>
              AI diagnostics <span>Groq · gpt-oss-120b</span>
            </h2>
            <button className="ai-btn" onClick={runAi} disabled={busy || !last}>
              {busy ? "Analysing the current readings…" : "Run diagnostics on the latest reading"}
            </button>
            {ai && (
              <div className="ai-out" data-error={aiErr}>
                {ai}
              </div>
            )}
          </div>
        </div>

        <div className="panel">
          <h2>
            Station location <span>fixed coordinates</span>
          </h2>
          <div className="map-frame">
            <iframe
              title="Station location"
              src={`https://www.openstreetmap.org/export/embed.html?bbox=${LNG - 0.02}%2C${LAT - 0.014}%2C${LNG + 0.02}%2C${LAT + 0.014}&layer=mapnik&marker=${LAT}%2C${LNG}`}
              loading="lazy"
            />
          </div>
          <div className="map-meta">
            <span>
              {LAT}, {LNG}
            </span>
            <a href={`https://www.google.com/maps?q=${LAT},${LNG}`} target="_blank" rel="noreferrer" style={{ color: "#98a1aa" }}>
              open in Maps
            </a>
          </div>
          <div className="map-meta" style={{ marginTop: 14 }}>
            <span>source</span>
            <span>ESP32 → ThingSpeak</span>
          </div>
        </div>
      </div>

      <footer className="foot">
        <span>Mina Youssef · environmental &amp; human safety station</span>
        <a href="https://github.com/zicola2019-netizen/Humanity-Environmental-Station" target="_blank" rel="noreferrer">
          Source on GitHub
        </a>
      </footer>
    </div>
  );
}
