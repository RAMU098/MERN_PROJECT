import { useEffect, useState } from "react";
import { request } from "../api/client";
import { useSession } from "../context/AuthContext";
const base = (import.meta.env.VITE_API_URL || "") + "/api/reviews/";
export default function Verify() {
  const { user, toast } = useSession(),
    [rows, set] = useState([]),
    [items, list] = useState([]);
  function reload() {
    request("/reviews")
      .then(set)
      .catch((e) => toast(e.message));
  }
  useEffect(() => {
    reload();
    request("/properties?scope=mine&map=1")
      .then((r) => list(r.data.filter((p) => p.owner === user._id)))
      .catch((e) => toast(e.message));
  }, []);
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget,
      f = new FormData(form),
      file = f.get("file");
    try {
      if (file.size > 4194304) throw Error("Maximum 4 MB");
      const r = await fetch(base + f.get("property"), {
        credentials: "include",
        method: "POST",
        body: file,
      });
      if (!r.ok) throw Error("Upload failed. Check image format and size.");
      form.reset();
      reload();
    } catch (e) {
      toast(e.message);
    }
  }
  return (
    <>
      <h1>NestVerify</h1>
      <section className="panel">
        <h2>Private document review</h2>
        <p>
          Only the submitting account and administrators can access the image.
          Redact IDs and unrelated personal details before uploading. Review
          does not establish title or government approval.
        </p>
        {items.length ? (
          <form className="row" onSubmit={submit}>
            <label>
              My listing
              <select name="property">
                {items.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Supporting scan · JPG or PNG, 4 MB, 16 MP
              <input
                required
                type="file"
                name="file"
                accept="image/png,image/jpeg"
              />
            </label>
            <button className="btn primary">Submit for review</button>
          </form>
        ) : (
          <p>No owned listings available to submit.</p>
        )}
      </section>
      <div className="smart-grid">
        {rows.map((r) => (
          <article className="panel" key={r._id}>
            <h3>{r.title}</h3>
            <a href={base + r._id}>Download private image</a>
            {r.history.map((h) => (
              <p key={h._id}>
                {new Date(h.at).toLocaleString()} · {h.status} {h.note}
              </p>
            ))}
            {user.role === "admin" &&
              r.owner !== user._id &&
              r.status === "Submitted" && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await request("/reviews/" + r._id, {
                        method: "PATCH",
                        body: Object.fromEntries(new FormData(e.target)),
                      });
                      reload();
                    } catch (e) {
                      toast(e.message);
                    }
                  }}
                >
                  <select name="status" aria-label="Decision">
                    <option>Reviewed</option>
                    <option>Rejected</option>
                  </select>
                  <textarea
                    name="note"
                    required
                    maxLength="600"
                    placeholder="Review note or rejection reason"
                  />
                  <button className="btn">Record decision</button>
                </form>
              )}
          </article>
        ))}
      </div>
    </>
  );
}
