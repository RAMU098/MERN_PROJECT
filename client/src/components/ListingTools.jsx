import { useState } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../context/AuthContext";
import { request } from "../api/client";
const reasons = [
  "Incorrect location",
  "Incorrect price",
  "Duplicate listing",
  "Misleading photographs",
  "Unavailable property",
  "Suspicious listing",
];
export default function ListingTools({ p }) {
  const { user, toast } = useSession(),
    [busy, wait] = useState(false);
  const key = "documents:" + (user?._id || "guest") + ":" + p._id;
  const [checked, select] = useState(() =>
    JSON.parse(localStorage.getItem(key) || "[]"),
  );
  async function report(e) {
    e.preventDefault();
    try {
      await request("/tools/reports/" + p._id, {
        method: "POST",
        body: { reason: e.target.reason.value },
      });
      toast("Report received for administrator review");
    } catch (err) {
      toast(err.message);
    }
  }
  async function download() {
    wait(true);
    try {
      const { brochure } = await import("../utils/brochure");
      await brochure(p);
    } catch (e) {
      toast("Could not create the brochure. Please retry.");
    } finally {
      wait(false);
    }
  }
  return (
    <section className="panel workspace">
      <button className="btn primary" disabled={busy} onClick={download}>
        {busy ? "Preparing PDF…" : "Download Brochure"}
      </button>
      <details>
        <summary>Document checklist</summary>
        <p>
          Private notes in this browser. Checking an item does not verify
          ownership or approvals.
        </p>
        {[
          "Title deed",
          "Survey documents",
          "Encumbrance certificate",
          "Layout approval",
          "Tax receipts",
          "Land-use documents",
        ].map((t) => (
          <label className="check" key={t}>
            <input
              type="checkbox"
              checked={checked.includes(t)}
              onChange={(e) => {
                const next = e.target.checked
                  ? [...checked, t]
                  : checked.filter((v) => v !== t);
                select(next);
                localStorage.setItem(key, JSON.stringify(next));
              }}
            />
            {t}
          </label>
        ))}
      </details>
      <details>
        <summary>Report this listing</summary>
        {user ? (
          <form className="stack" onSubmit={report}>
            <label>
              Reason
              <select name="reason">
                {reasons.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <button className="btn">Submit report</button>
          </form>
        ) : (
          <Link to="/login" state={{ from: "/properties/" + p._id }}>
            Log in to report
          </Link>
        )}
      </details>
    </section>
  );
}
