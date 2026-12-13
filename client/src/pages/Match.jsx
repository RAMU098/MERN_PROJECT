import { useEffect, useState } from "react";
import { request } from "../api/client";
import PropertyCard from "../components/PropertyCard";
import { score } from "../utils/match.mjs";
export default function Match() {
  const [f, set] = useState({ mode: "Sale" }),
    [data, list] = useState([]),
    [error, warn] = useState("Loading…");
  useEffect(() => {
    request("/properties?map=1&availability=Available")
      .then((r) => {
        list(r.data);
        warn("");
      })
      .catch((e) => warn(e.message));
  }, []);
  const matches = data
    .filter((p) => p.listingType === f.mode)
    .map((p) => ({ p, ...score(p, f) }))
    .sort((a, b) => b.percent - a.percent);
  return (
    <>
      <h1>NestMatch</h1>
      <section className="panel">
        <h2>What matters to you?</h2>
        <div className="smart-grid">
          <label>
            Market
            <select
              value={f.mode}
              onChange={(e) => set({ ...f, mode: e.target.value, budget: "" })}
            >
              <option>Sale</option>
              <option>Rent</option>
            </select>
          </label>
          {Object.entries({
            budget: f.mode === "Rent" ? "Monthly maximum ₹" : "Maximum ₹",
            locations: "Cities or localities",
            types: "Types (Plot, Villa…)",
            beds: "Minimum bedrooms",
            amenities: "Amenities",
            work: "Workplace area",
          }).map(([k, label]) => (
            <label key={k}>
              {label}
              <input
                type={["beds", "budget"].includes(k) ? "number" : "text"}
                min="0"
                value={f[k] || ""}
                onChange={(e) => set({ ...f, [k]: e.target.value })}
              />
            </label>
          ))}
        </div>
        <p>
          Separate choices with commas. Selected weights are normalized to 100.
          Unknowns earn zero. Workplace uses area text, not journey time.
        </p>
        {error || matches.length + " available listings"}
      </section>
      <div className="grid">
        {matches.map(({ p, parts, percent }) => (
          <div key={p._id} className="match-card">
            <section className="panel">
              {percent == null ? (
                "Set preferences to rank"
              ) : (
                <>
                  <strong>{percent}% match</strong>
                  <progress max="100" value={percent} />
                  <details>
                    <summary>Why this score?</summary>
                    {parts.map((x, i) => (
                      <p key={i}>
                        {x.label} ·{" "}
                        {x.unknown ? "Unknown" : +x.points.toFixed(2)} /{" "}
                        {+x.weight.toFixed(2)}
                      </p>
                    ))}
                  </details>
                </>
              )}
            </section>
            <PropertyCard property={p} />
          </div>
        ))}
      </div>
    </>
  );
}
