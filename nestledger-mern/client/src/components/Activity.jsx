import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { request } from "../api/client";
import { useSession } from "../context/AuthContext";
export function ContactOwner({ p }) {
  const { user, toast } = useSession(),
    [visit, choose] = useState(false);
  const {
    register,
    setValue,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm();
  const [slots, list] = useState([]);
  useEffect(() => {
    if (visit && user)
      request("/activity/slots/" + p._id)
        .then(list)
        .catch(() => list([]));
  }, [visit, p._id]);
  if (!user)
    return (
      <Link
        className="btn primary"
        state={{ from: "/properties/" + p._id }}
        to="/login"
      >
        Log in to inquire
      </Link>
    );
  if (user._id === p.owner) return null;
  async function send({ message, when }) {
    try {
      await request(
        "/activity/" + (visit ? "visits" : "inquiries") + "/" + p._id,
        {
          method: "POST",
          body: {
            message,
            scheduledAt: visit ? new Date(when).toISOString() : undefined,
          },
        },
      );
      toast("Request saved. Track it on your dashboard.");
      reset();
    } catch (e) {
      toast(e.message);
    }
  }
  return (
    <form className="stack" onSubmit={handleSubmit(send)}>
      {!p.owner && (
        <small>
          Requests go to the platform administrator. Demo visits are
          simulations.
        </small>
      )}
      {p.availability === "Available" && (
        <label>
          Request
          <select
            value={visit ? "visit" : "message"}
            onChange={(e) => choose(e.target.value === "visit")}
          >
            <option value="message">Property inquiry</option>
            <option value="visit">Schedule a visit</option>
          </select>
        </label>
      )}
      {visit && (
        <label>
          Suggested times · subject to approval
          <select
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) {
                const d = new Date(e.target.value);
                setValue(
                  "when",
                  new Date(+d - d.getTimezoneOffset() * 60000)
                    .toISOString()
                    .slice(0, 16),
                );
              }
            }}
          >
            <option value="">Choose or enter a custom time</option>
            {slots.map((t) => (
              <option value={t} key={t}>
                {new Date(t).toLocaleString()}
              </option>
            ))}
          </select>
        </label>
      )}
      {visit && (
        <label>
          Visit time (local)
          <input type="datetime-local" {...register("when")} required />
        </label>
      )}
      <label>
        Message
        <textarea maxLength={1000} required={!visit} {...register("message")} />
      </label>
      <small>The recipient will see your account email.</small>
      <button className="btn primary" disabled={isSubmitting}>
        {visit ? "Request visit" : "Send inquiry"}
      </button>
    </form>
  );
}
export function Activity() {
  const { user, toast } = useSession(),
    [data, set] = useState(),
    [version, reload] = useState(0);
  useEffect(() => {
    request("/activity")
      .then(set)
      .catch((e) => toast(e.message));
  }, [version]);
  async function change(path, status) {
    try {
      await request("/activity/" + path, { method: "PATCH", body: { status } });
      reload((n) => n + 1);
    } catch (e) {
      toast(e.message);
    }
  }
  return (
    <section className="panel inbox">
      <h2>{user.role === "admin" ? "Administration" : "Visits & inquiries"}</h2>
      <div className="row">
        <Link to="/favorites">Favorites</Link>
        <Link to="/recently-viewed">Recently viewed</Link>
        <Link to="/compare">Compare</Link>
        <Link to="/profile">Profile</Link>
      </div>
      {data &&
        Object.entries(data).map(([type, entries]) => (
          <details key={type} open={entries.length > 0}>
            <summary>
              {type === "visits" ? "Visits" : "Inquiries"} ({entries.length})
            </summary>
            {entries.map((item) => {
              const mine = item.sender === user._id,
                manage = user.role === "admin" || item.owner === user._id;
              let actions = [];
              if (manage)
                actions =
                  {
                    Pending: ["Approved", "Declined"],
                    Approved: ["Completed", "Cancelled"],
                    Open: ["Resolved"],
                  }[item.status] || [];
              if (
                mine &&
                ["Pending", "Approved"].includes(item.status) &&
                !actions.includes("Cancelled")
              )
                actions.push("Cancelled");
              return (
                <article key={item._id}>
                  <b>
                    {mine ? "Sent" : "Received"} ·{" "}
                    {item.title || "Website contact"} ·{" "}
                    {item.status === "Approved"
                      ? "Confirmed"
                      : item.status || "Open"}
                  </b>
                  <p>
                    {item.email}{" "}
                    {item.scheduledAt &&
                      new Date(item.scheduledAt).toLocaleString()}
                  </p>
                  <p>{item.message}</p>
                  <div className="row">
                    {actions.map((a) => (
                      <button
                        className="btn"
                        key={a}
                        onClick={() => change(type + "/" + item._id, a)}
                      >
                        {
                          {
                            Approved: "Approve",
                            Declined: "Decline",
                            Completed: "Complete",
                            Cancelled: "Cancel",
                            Resolved: "Resolve",
                          }[a]
                        }
                      </button>
                    ))}
                  </div>
                </article>
              );
            })}
          </details>
        ))}
    </section>
  );
}
