import { useState, useEffect } from "react";
import { request } from "../api/client";
import Calculator from "../components/Calculator";
import { formatPrice } from "../constants";
const money = (n) => "₹" + Math.round(n).toLocaleString("en-IN");
function Estimate({ p }) {
  const [rent, set] = useState(""),
    [years, term] = useState("5");
  return (
    <>
      <h2>{p.title}</h2>
      <b>{money(p.price)}</b>
      <p>
        {p.area
          ? money(p.price / p.area) +
            " / sq ft · " +
            money((9 * p.price) / p.area) +
            " / sq yd"
          : "Area unavailable"}
      </p>
      <label>
        Expected monthly rent (₹)
        <input
          type="number"
          min="1"
          value={rent}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <label>
        Holding period (years)
        <input
          type="number"
          min="1"
          max="50"
          value={years}
          onChange={(e) => term(e.target.value)}
        />
      </label>
      {rent > 0 && years >= 1 && years <= 50 && (
        <output>
          Gross annual rental yield · {((rent * 1200) / p.price).toFixed(2)}%
          <br />
          Buy versus rent · {money(p.price)} cash purchase or{" "}
          {money(rent * years * 12)} cumulative rent.
        </output>
      )}
      <h3>Recorded asking prices</h3>
      {p.priceRecords?.length ? (
        p.priceRecords.map((r) => (
          <p key={r._id}>
            {new Date(r.at).toLocaleDateString()} ·{" "}
            {formatPrice(r.price, r.listingType)}
          </p>
        ))
      ) : (
        <p>No recorded price changes.</p>
      )}
      <Calculator p={p} />
      {rent > 0 && <Calculator p={{ listingType: "Rent", price: +rent }} />}
    </>
  );
}
export default function Insights() {
  const [items, list] = useState([]),
    [error, show] = useState("Loading listings…"),
    [ids, set] = useState([]);
  useEffect(() => {
    request("/properties?map=1&listingType=Sale")
      .then((r) => {
        list(r.data);
        show("No sale listings available.");
      })
      .catch((e) => show(e.message));
  }, []);
  return (
    <>
      <h1>Property Insights</h1>
      <p>
        Compare two asking prices. Enter rent for affordability and yield
        estimates. Assumes constant rent and full occupancy. Cash outlays
        exclude resale value, financing, maintenance, fees and taxes. Returns
        are uncertain.
      </p>
      {!items.length ? (
        error
      ) : (
        <div className="trial-grid">
          {[0, 1].map((i) => {
            const p =
              items.find((x) => x._id === ids[i]) || items[i] || items[0];
            return (
              <section className="panel" key={i}>
                <label>
                  Investment {i + 1}
                  <select
                    value={p._id}
                    onChange={(e) => set({ ...ids, [i]: e.target.value })}
                  >
                    {items.map((x) => (
                      <option key={x._id} value={x._id}>
                        {x.title} · {x.city}
                      </option>
                    ))}
                  </select>
                </label>
                <Estimate key={p._id} p={p} />
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
