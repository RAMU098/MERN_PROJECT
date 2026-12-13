import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCollections } from "../context/Collections";
import { useSession, useData } from "../context/AuthContext";
import { request } from "../api/client";
import { Grid } from "./PropertyCard";
export function SaveSearch({ params }) {
  const { user, toast } = useSession();
  if (!user) return null;
  return (
    <button
      className="btn"
      onClick={async () => {
        try {
          await request("/tools/searches", {
            method: "POST",
            body: { query: params.toString() },
          });
          toast("Search saved to dashboard");
        } catch (e) {
          toast(e.message);
        }
      }}
    >
      Save search
    </button>
  );
}
export function Personal() {
  const { user, toast, account } = useSession(),
    go = useNavigate();
  const [data, show] = useState(),
    [version, bump] = useState(0);
  useEffect(() => {
    request("/tools")
      .then(show)
      .catch((e) => toast(e.message));
  }, [version]);
  async function update(path, method = "PUT") {
    try {
      await request("/tools/" + path, { method });
      bump((n) => n + 1);
    } catch (e) {
      toast(e.message);
    }
  }
  return (
    <div className="panel workspace">
      <div className="row">
        {user.avatar && (
          <img className="profile-image" src={user.avatar} alt={user.name} />
        )}
        <div>
          <h2>{user.name}</h2>
          {user.googleLinked ? "Google · " : ""}
          {user.email}
        </div>
        <Link to="/profile" className="btn">
          Account settings
        </Link>
        <button
          className="btn"
          onClick={() =>
            account("logout")
              .then(() => go("/"))
              .catch((e) => toast(e.message))
          }
        >
          Logout
        </button>
      </div>
      {data && (
        <>
          <details>
            <summary>Saved searches ({data.searches.length})</summary>
            {data.searches.map((s) => (
              <p className="row between" key={s._id}>
                <Link to={"/properties?" + s.query}>
                  {Array.from(
                    new URLSearchParams(s.query),
                    ([k, v]) => k + " " + v,
                  ).join(" · ")}
                </Link>
                <button onClick={() => update("searches/" + s._id, "DELETE")}>
                  Remove
                </button>
              </p>
            ))}
          </details>
          <details>
            <summary>
              Notifications ({data.notifications.filter((n) => !n.read).length}{" "}
              unread)
            </summary>
            {data.notifications.length > 0 && (
              <button className="btn" onClick={() => update("read")}>
                Mark all read
              </button>
            )}
            {data.notifications.map((n) => (
              <p key={n._id}>
                {n.read ? "" : "● "}
                {n.text} · {new Date(n.createdAt).toLocaleDateString()}
              </p>
            ))}
          </details>
          {user.role === "admin" && (
            <details>
              <summary>Open reports ({data.reports.length})</summary>
              {data.reports.map((r) => (
                <p key={r._id} className="row between">
                  <Link to={"/properties/" + r.property}>
                    {r.title} · {r.reason}
                  </Link>
                  <button
                    className="btn"
                    onClick={() => update("reports/" + r._id)}
                  >
                    Resolve
                  </button>
                </p>
              ))}
            </details>
          )}
        </>
      )}
    </div>
  );
}
export function Recommendations({ p }) {
  const { user } = useSession(),
    { history } = useCollections(),
    { data } = useData(null, "map=1");
  if (!data) return null;
  const liked = new Set([...(user?.saved || []), ...history.slice(0, 8)]);
  const refs = data.filter((x) => liked.has(x._id));
  function score(a, b) {
    const same = a.listingType === b.listingType;
    return (
      Number(a.city === b.city) * 4 +
      Number(a.propertyType === b.propertyType) * 4 +
      Number(same) * 2 +
      Number(same && Math.abs(a.price / b.price - 1) < 0.35) * 3 +
      Number(
        (b.area && a.area && Math.abs(a.area / b.area - 1) < 0.3) || false,
      ) *
        2
    );
  }
  const rank = (x) =>
    (p ? score(x, p) * 2 : 0) + Math.max(0, ...refs.map((r) => score(x, r)));
  const items = data
    .filter(
      (x) =>
        x.availability === "Available" &&
        x._id !== p?._id &&
        (p || !liked.has(x._id)),
    )
    .map((x) => ({ x, rank: rank(x) }))
    .sort((a, b) => b.rank - a.rank)
    .slice(0, 3)
    .map((r) => r.x);
  return items.length ? (
    <section className="recommend">
      <h2>
        {p
          ? "Similar properties"
          : refs.length
            ? "Recommended for you"
            : "Recently available"}
      </h2>
      <Grid items={items} />
    </section>
  ) : null;
}
