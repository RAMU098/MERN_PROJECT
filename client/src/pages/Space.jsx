import { useState, useEffect } from "react";
import Share from "../components/Share";
import { Link } from "react-router-dom";
import { request } from "../api/client";
import { useSession } from "../context/AuthContext";
import { CompareButton } from "../context/Collections";
const stages = [
  "Interested",
  "Shortlisted",
  "Visit scheduled",
  "Visited",
  "Negotiating",
  "Finalized",
];
export default function Space() {
  const [cards, set] = useState([]),
    [items, list] = useState([]),
    [filter, choose] = useState(""),
    { user, toast } = useSession();
  useEffect(() => {
    Promise.all([request("/smart/space"), request("/properties?map=1")])
      .then(([c, r]) => {
        set(c);
        list(r.data);
      })
      .catch((e) => toast(e.message));
  }, []);
  async function save(card, remove = false) {
    try {
      const response = await request("/smart/space/" + card.property, {
        method: remove ? "DELETE" : "PUT",
        body: remove ? undefined : card,
      });
      set((old) => [
        ...old.filter((c) => c.property !== card.property),
        ...(response ? [response] : []),
      ]);
    } catch (e) {
      toast(e.message);
    }
  }
  const shown = cards.filter((c) => !filter || c.folder === filter);
  return (
    <>
      <h1>NestSpace</h1>
      <section className="panel">
        <div className="row">
          <label>
            Add a listing
            <select
              value=""
              onChange={(e) => save({ property: e.target.value })}
            >
              <option value="" disabled>
                Choose a property
              </option>
              {items
                .filter((p) => !cards.some((c) => c.property === p._id))
                .map((p) => (
                  <option key={p._id} value={p._id}>
                    {user.saved.includes(p._id) ? "♥ " : ""}
                    {p.title}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Collection
            <select value={filter} onChange={(e) => choose(e.target.value)}>
              <option value="">All collections</option>
              {[...new Set(cards.map((c) => c.folder).filter(Boolean))].map(
                (f) => (
                  <option key={f}>{f}</option>
                ),
              )}
            </select>
          </label>
          <Link to="/compare">Compare</Link>
        </div>
        <p>
          Drag a card or choose a stage. Save notes before moving. Stages are
          private labels and do not book visits.
        </p>
      </section>
      {Array.from({ length: Math.ceil(shown.length / 9) }, (_, i) => (
        <Share
          key={i}
          ids={shown.slice(i * 9, i * 9 + 9).map((c) => c.property)}
        />
      ))}
      <div className="smart-grid">
        {stages.map((s, i) => (
          <section
            key={s}
            className="panel"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const c = cards.find(
                (c) => c.property === e.dataTransfer.getData("text/plain"),
              );
              if (c) save({ ...c, stage: i });
            }}
          >
            <h3>{s}</h3>
            {shown
              .filter((c) => c.stage === i)
              .map((c) => (
                <form
                  className="space-card"
                  key={c._id}
                  draggable
                  onDragStart={(e) =>
                    e.dataTransfer.setData("text/plain", c.property)
                  }
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = Object.fromEntries(new FormData(e.target));
                    save({ ...c, ...f, rating: +f.rating });
                  }}
                >
                  <Link to={"/properties/" + c.property}>
                    {items.find((p) => p._id === c.property)?.title ||
                      "Unavailable"}
                  </Link>
                  <select
                    aria-label="Stage"
                    value={i}
                    onChange={(e) => save({ ...c, stage: +e.target.value })}
                  >
                    {stages.map((v, n) => (
                      <option key={v} value={n}>
                        {v}
                      </option>
                    ))}
                  </select>
                  <input
                    name="folder"
                    aria-label="Collection name"
                    placeholder="New collection name"
                    defaultValue={c.folder}
                    maxLength={60}
                  />
                  <textarea
                    aria-label="Private note"
                    name="note"
                    placeholder="Private note"
                    defaultValue={c.note}
                    maxLength={2000}
                  />
                  <label>
                    Rating / 5
                    <input
                      type="number"
                      name="rating"
                      min="0"
                      max="5"
                      defaultValue={c.rating}
                    />
                  </label>
                  <button className="btn primary">Save</button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => save(c, true)}
                  >
                    Remove
                  </button>
                  <div onClick={(e) => e.preventDefault()}>
                    <CompareButton id={c.property} />
                  </div>
                </form>
              ))}
          </section>
        ))}
      </div>
    </>
  );
}
