import { useState } from "react";
import { api } from "../api/client.js";
import { averageRating } from "../constants.js";

const stars = (n) => "★".repeat(n) + "☆".repeat(5 - n);

export default function ReviewSection({ propertyId, reviews, onAdded }) {
  const [form, setForm] = useState({ name: "", rating: "5", comment: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const avg = averageRating(reviews);

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const found = {};
    if (!form.name.trim()) found.name = "Enter your name";
    if (!form.comment.trim()) found.comment = "Write a short comment";
    setErrors(found);
    setFormError("");
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const res = await api.addReview(propertyId, {
        name: form.name,
        rating: Number(form.rating),
        comment: form.comment,
      });
      setForm({ name: "", rating: "5", comment: "" });
      onAdded(res.data);
    } catch (err) {
      const fe = {};
      (err.details || []).forEach((d) => {
        fe[d.field] = d.message;
      });
      setErrors(fe);
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel" aria-labelledby="reviews-h">
      <h2 id="reviews-h">
        Feedback{" "}
        {avg && (
          <span className="muted small-text">
            · ★ {avg.toFixed(1)} from {reviews.length}
          </span>
        )}
      </h2>
      {reviews.length === 0 ? (
        <p className="muted">No feedback yet. Be the first to leave a note.</p>
      ) : (
        <ul className="reviews">
          {[...reviews].reverse().map((r) => (
            <li key={r._id}>
              <div className="review-head">
                <strong>{r.name}</strong>
                <span className="stars" aria-label={`${r.rating} out of 5`}>
                  {stars(r.rating)}
                </span>
              </div>
              <p>{r.comment}</p>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit} noValidate className="review-form">
        {formError && (
          <div className="banner error" role="alert">
            {formError}
          </div>
        )}
        <div className="field">
          <label htmlFor="rv-name">Your name</label>
          <input
            id="rv-name"
            value={form.name}
            maxLength={60}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            aria-invalid={!!errors.name}
          />
          {errors.name && (
            <p className="field-error" role="alert">
              {errors.name}
            </p>
          )}
        </div>
        <div className="field narrow">
          <label htmlFor="rv-rating">Rating</label>
          <select
            id="rv-rating"
            value={form.rating}
            onChange={(e) => setForm({ ...form, rating: e.target.value })}
          >
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>
                {n} -{" "}
                {["", "Poor", "Fair", "Good", "Very good", "Excellent"][n]}
              </option>
            ))}
          </select>
        </div>
        <div className="field span-all">
          <label htmlFor="rv-comment">Comment</label>
          <textarea
            id="rv-comment"
            rows={2}
            maxLength={500}
            value={form.comment}
            onChange={(e) => setForm({ ...form, comment: e.target.value })}
            aria-invalid={!!errors.comment}
          />
          {errors.comment && (
            <p className="field-error" role="alert">
              {errors.comment}
            </p>
          )}
        </div>
        <button className="btn primary" type="submit" disabled={busy}>
          {busy ? "Posting…" : "Post feedback"}
        </button>
      </form>
    </section>
  );
}
