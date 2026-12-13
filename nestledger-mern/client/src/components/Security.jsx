import { useEffect, useState } from "react";
import { request } from "../api/client";
import { useSession } from "../context/AuthContext";
export default function Security() {
  const [data, set] = useState(),
    [code, write] = useState(""),
    { toast } = useSession();
  function load() {
    request("/smart/security")
      .then(set)
      .catch((e) => toast(e.message));
  }
  useEffect(() => {
    load();
  }, []);
  async function verify(body) {
    try {
      await request("/smart/security", { method: "POST", body });
      toast(body.code ? "Email verified" : "Check your email for a code");
      load();
    } catch (e) {
      toast(e.message);
    }
  }
  return data ? (
    <section className="panel">
      <h3>Account security</h3>
      {data.verified ? (
        "Email verified"
      ) : !data.emailEnabled ? (
        "Email verification requires mail setup."
      ) : (
        <>
          <button className="btn" type="button" onClick={() => verify({})}>
            Send verification code
          </button>
          <input
            aria-label="Verification code"
            value={code}
            onChange={(e) => write(e.target.value.trim())}
          />
          <button
            type="button"
            className="btn"
            disabled={!code}
            onClick={() => verify({ code })}
          >
            Verify email
          </button>
        </>
      )}
      <details>
        <summary>Recent sign-ins and activity</summary>
        {data.events.map((e) => (
          <p key={e._id}>
            {e.action} · {new Date(e.createdAt).toLocaleString()}
          </p>
        ))}
      </details>
    </section>
  ) : null;
}
