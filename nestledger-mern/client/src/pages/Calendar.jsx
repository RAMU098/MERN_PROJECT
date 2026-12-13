import { useState, useEffect } from "react";
import { request } from "../api/client";
import { useSession } from "../context/AuthContext";
import { Link } from "react-router-dom";
export default function Calendar() {
  const { user, toast } = useSession(),
    [rows, set] = useState([]),
    [day, pick] = useState("");
  function reload() {
    request("/activity")
      .then((r) =>
        set(
          r.visits.sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)),
        ),
      )
      .catch((e) => toast(e.message));
  }
  useEffect(() => {
    reload();
  }, []);
  return (
    <>
      <h1>Visit calendar</h1>
      <section className="panel">
        <div className="row">
          <label>
            Filter by local date
            <input
              type="date"
              value={day}
              onChange={(e) => pick(e.target.value)}
            />
          </label>
          <Link to="/dashboard">Approve or cancel requests</Link>
        </div>
        <p>Agenda · latest 100 requests</p>
        {rows
          .filter(
            (v) =>
              !day ||
              new Date(v.scheduledAt).toDateString() ===
                new Date(day + "T12:00").toDateString(),
          )
          .map((v) => (
            <article className="panel" key={v._id}>
              <h3>
                {new Date(v.scheduledAt).toLocaleString()} · {v.title}
              </h3>
              {v.status}
              {v.history?.map((h) => (
                <p key={h._id}>
                  Previously {h.status} ·{" "}
                  {new Date(h.scheduledAt).toLocaleString()}
                </p>
              ))}
              {v.sender === user._id &&
                ["Approved", "Pending"].includes(v.status) && (
                  <form
                    className="row"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      try {
                        await request("/activity/reschedule/" + v._id, {
                          method: "PUT",
                          body: {
                            scheduledAt: new Date(
                              e.target.when.value,
                            ).toISOString(),
                          },
                        });
                        reload();
                      } catch (e) {
                        toast(e.message);
                      }
                    }}
                  >
                    <input
                      aria-label="New visit time"
                      name="when"
                      type="datetime-local"
                      required
                    />
                    <button className="btn">Reschedule for approval</button>
                  </form>
                )}
            </article>
          ))}
      </section>
    </>
  );
}
