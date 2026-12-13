import { useEffect, useState } from "react";
import { request } from "../api/client";
import { Link } from "react-router-dom";
import { useSession } from "../context/AuthContext";
export function Bell() {
  const [count, set] = useState(0);
  useEffect(() => {
    let live = true,
      socket;
    const refresh = () =>
      request("/smart/notices")
        .then((r) => {
          if (live) set(r.count);
        })
        .catch(() => {});
    refresh();
    import("socket.io-client").then(({ io }) => {
      if (live)
        socket = io(import.meta.env.VITE_API_URL || location.origin, {
          path: "/api/realtime",
          transports: ["websocket"],
          withCredentials: true,
        }).on("notice", refresh);
    });
    window.addEventListener("read-notices", refresh);
    return () => {
      live = false;
      socket?.disconnect();
      window.removeEventListener("read-notices", refresh);
    };
  }, []);
  return (
    <Link
      to="/notifications"
      aria-label={"Notifications, " + count + " unread"}
      title="Notifications"
    >
      🔔<b key={count}>{count || ""}</b>
    </Link>
  );
}
export default function Notices() {
  const [data, set] = useState(null),
    { toast } = useSession();
  function reload() {
    request("/smart/notices")
      .then(set)
      .catch((e) => toast(e.message));
  }
  useEffect(() => {
    reload();
    const t = setInterval(reload, 20000);
    return () => clearInterval(t);
  }, []);
  async function save(path, body) {
    try {
      await request(path, { method: "PUT", body });
      reload();
      window.dispatchEvent(new Event("read-notices"));
    } catch (e) {
      toast(e.message);
    }
  }
  return (
    <>
      <h1>Notifications</h1>
      {data && (
        <section className="panel">
          <div className="row">
            <h2>{data.count} unread</h2>
            <button className="btn" onClick={() => save("/tools/read")}>
              Mark all read
            </button>
            <button className="btn" onClick={reload}>
              Refresh
            </button>
          </div>
          <details>
            <summary>Alert preferences</summary>
            {[
              "matches",
              "changes",
              "activity",
              "messages",
              "reviews",
              "reminders",
            ].map((k) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={!data.muted.includes(k)}
                  onChange={(e) =>
                    save("/smart/notices", {
                      muted: e.target.checked
                        ? data.muted.filter((v) => v !== k)
                        : [...data.muted, k],
                    })
                  }
                />
                {k}
              </label>
            ))}
          </details>
          {data.rows.map((n) => (
            <p key={n._id}>
              {!n.read && "● "}
              {n.text} · {new Date(n.createdAt).toLocaleString()}
            </p>
          ))}
        </section>
      )}
    </>
  );
}
