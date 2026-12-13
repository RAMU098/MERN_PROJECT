import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from "recharts";
import { request } from "../api/client";
import { useSession } from "../context/AuthContext";
import { Personal, Recommendations } from "../components/Personal";
import { Activity } from "../components/Activity";
export default function Overview({ customer = false }) {
  const [data, set] = useState(),
    { user, toast } = useSession();
  function reload() {
    request("/overview")
      .then(set)
      .catch((e) => toast(e.message));
  }
  useEffect(() => {
    if (!customer) reload();
  }, [customer]);
  async function change(id, body) {
    try {
      await request("/overview/" + id, { method: "PUT", body });
      reload();
    } catch (e) {
      toast(e.message);
    }
  }
  return (
    <>
      {customer && <h1>Customer dashboard</h1>}
      <nav className="row panel">
        <Link to="/customer">Customer dashboard</Link>
        <Link to="/dashboard">
          {user.role === "admin" ? "Administration" : "Owner dashboard"}
        </Link>
        <Link to="/messages">Messages</Link>
        <Link to="/saved">Saved</Link>
        <Link to="/recently-viewed">Recent</Link>
        <Link to="/compare">Compare</Link>
        <Link to="/insights">Insights</Link>
      </nav>
      {customer ? (
        <>
          <Personal />
          <Activity />
          <Recommendations />
        </>
      ) : (
        data && (
          <section className="panel">
            {data.users && (
              <>
                <h2>Platform activity</h2>
                <p>
                  {data.total} accounts · {data.listings} listings ·{" "}
                  {data.messages} messages
                </p>
                <details>
                  <summary>Manage accounts · latest 100</summary>
                  {data.users.map((u) => (
                    <p key={u._id}>
                      {u.name} · {u.email}{" "}
                      <button
                        className="btn"
                        onClick={() =>
                          change(u._id, { suspended: !u.suspended })
                        }
                      >
                        {u.suspended ? "Reactivate" : "Suspend"}
                      </button>
                    </p>
                  ))}
                </details>
                <details>
                  <summary>
                    Conversation reports ({data.reports.length})
                  </summary>
                  {data.reports.map((r) => (
                    <p key={r._id}>
                      {r.subject?.email} · {r.reason}{" "}
                      <button
                        className="btn"
                        onClick={() => change(r._id, { resolve: true })}
                      >
                        Resolve
                      </button>
                    </p>
                  ))}
                </details>
              </>
            )}
            <h2>Listing performance</h2>
            <p>
              Views count signed-in visitors who still have a property in their
              recent history. Showing up to 100 recently updated listings.
            </p>
            {data.stats.length > 0 && (
              <ResponsiveContainer width="100%" height={245}>
                <BarChart data={data.stats.slice(0, 8)}>
                  <XAxis
                    dataKey="title"
                    tickFormatter={(s) => s.slice(0, 10)}
                  />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Bar
                    dataKey="views"
                    fill="#398770"
                    isAnimationActive={
                      !matchMedia("(prefers-reduced-motion: reduce)").matches
                    }
                  />
                  <Bar
                    dataKey="inquiries"
                    fill="#bc9244"
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
            <details>
              <summary>Listing status and performance</summary>
              {data.stats.map((p) => (
                <p key={p._id}>
                  <Link to={"/properties/" + p._id + "/edit"}>{p.title}</Link> ·{" "}
                  {p.availability} · {p.views} views · {p.inquiries} inquiries{" "}
                  {p.hidden && " · Hidden"}{" "}
                  {data.users && (
                    <button
                      className="btn"
                      onClick={() => change(p._id, { hidden: !p.hidden })}
                    >
                      {p.hidden ? "Publish again" : "Hide listing"}
                    </button>
                  )}
                </p>
              ))}
            </details>
          </section>
        )
      )}
    </>
  );
}
