import { useState } from "react";
import { formatPrice } from "../constants";
export default function Calculator({ p }) {
  const rent = p.listingType === "Rent";
  const [values, set] = useState({
    income: "",
    share: "30",
    down: String(Math.round(p.price * 0.2)),
    rate: "8.5",
    years: "20",
  });
  const principal = p.price - Number(values.down);
  const n = Number(values.years) * 12,
    r = Number(values.rate) / 1200;
  const result = rent
    ? (values.income * values.share) / 100
    : r
      ? (principal * r) / (1 - (1 + r) ** -n)
      : principal / n;
  const fields = rent
    ? [
        ["income", "Monthly take-home (₹)", 1, 1e10],
        ["share", "Rent budget (%)", 1, 100],
      ]
    : [
        ["down", "Down payment (₹)", 0, p.price],
        ["rate", "Annual interest (%)", 0, 100],
        ["years", "Term (years)", 1, 50],
      ];
  const valid = fields.every(
    ([key, , min, max]) =>
      values[key] !== "" && +values[key] >= min && +values[key] <= max,
  );
  return (
    <section className="panel">
      <h2>{rent ? "Rent affordability" : "Monthly EMI"}</h2>
      {!rent && <p>Property price · {formatPrice(p.price, "Sale")}</p>}
      <div className="row">
        {fields.map(([key, label, min, max]) => (
          <label key={key}>
            {label}
            <input
              type="number"
              min={min}
              max={max}
              step="any"
              value={values[key]}
              onChange={(e) => set({ ...values, [key]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <output>
        {valid
          ? formatPrice(Math.round(result), "Rent") +
            (rent
              ? result >= p.price
                ? " · Within budget"
                : " · Over budget"
              : "")
          : "Enter valid amounts"}
      </output>
      {valid && !rent && (
        <div className="row">
          {[
            ["Loan amount", principal],
            ["Total interest", Math.max(0, result * n - principal)],
            ["Total repayment", result * n],
          ].map(([title, v]) => (
            <p key={title}>
              {title}
              <br />
              <b>₹{Math.round(v).toLocaleString("en-IN")}</b>
            </p>
          ))}
        </div>
      )}
      <small>
        Illustrative estimate using your inputs. Excludes taxes and fees.
      </small>
    </section>
  );
}
