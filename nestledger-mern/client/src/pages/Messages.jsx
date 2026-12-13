import { useState, useEffect, useRef } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { io } from "socket.io-client";
import { request } from "../api/client";
import { useSession } from "../context/AuthContext";
export default function Messages() {
  const [params, set] = useSearchParams(),
    id = params.get("thread"),
    [threads, list] = useState([]),
    [chat, show] = useState(),
    [draft, write] = useState(""),
    [typing, type] = useState(false),
    [version, refresh] = useState(0),
    last = useRef(0),
    { user, toast } = useSession();
  const sync = () => refresh((n) => n + 1);
  useEffect(() => {
    const socket = io(import.meta.env.VITE_API_URL || location.origin, {
      path: "/api/realtime",
      transports: ["websocket"],
      withCredentials: true,
    });
    let timer;
    socket.on("refresh", sync).on("typing", (thread) => {
      if (thread === id) {
        type(true);
        clearTimeout(timer);
        timer = setTimeout(() => type(false), 2400);
      }
    });
    const fallback = setInterval(sync, 20000);
    return () => {
      socket.disconnect();
      clearTimeout(timer);
      clearInterval(fallback);
    };
  }, [id]);
  const path = "/conversations/" + id;
  async function act(action, text) {
    try {
      await request(path, { method: "POST", body: { action, text } });
      if (action === "send") write("");
      if (action === "report") toast("Report sent for review");
      if (action !== "typing") sync();
    } catch (e) {
      toast(e.message);
    }
  }
  useEffect(() => {
    show(null);
    write("");
    type(false);
  }, [id]);
  useEffect(() => {
    let alive = true;
    request("/conversations")
      .then((rows) => {
        if (alive) list(rows);
      })
      .catch((e) => toast(e.message));
    if (id)
      request(path)
        .then((data) => {
          if (!alive) return;
          show((old) => ({
            ...data,
            messages: [
              ...(old?.messages || []).filter(
                (m) => m._id < data.messages[0]?._id,
              ),
              ...data.messages,
            ],
          }));
          if (data.messages.some((m) => m.to === user._id && !m.read))
            act("read");
        })
        .catch((e) => {
          if (alive) {
            show(null);
            toast(e.message);
          }
        });
    return () => {
      alive = false;
    };
  }, [id, version]);
  return (
    <>
      <h1>Messages</h1>
      <div className="trial-grid">
        <section className="panel">
          <h2>Conversations</h2>
          {!threads.length && (
            <p>Open a listing and choose Message owner to start.</p>
          )}
          {threads.map((t) => (
            <button
              className="btn"
              key={t._id}
              aria-pressed={t._id === id}
              onClick={() => set({ thread: t._id })}
            >
              {t.title} · {t.buyer === user._id ? "Owner" : "Buyer"}{" "}
              {t.unread > 0 && "(" + t.unread + " unread)"}
            </button>
          ))}
        </section>
        {chat && (
          <section className="panel" key={id}>
            <h2>{chat.name}</h2>
            <small>
              {chat.disabled
                ? "Messaging blocked"
                : chat.online
                  ? "Online in Messages"
                  : "Away"}{" "}
              {typing && !chat.disabled && " · typing…"}
            </small>
            {chat.messages.length >= 50 && (
              <button
                className="btn"
                onClick={async () => {
                  try {
                    const r = await request(
                      path + "?before=" + chat.messages[0]._id,
                    );
                    if (!r.messages.length) toast("Start of conversation");
                    else
                      show((old) =>
                        old && old.messages[0]?._id === chat.messages[0]._id
                          ? {
                              ...old,
                              messages: [...r.messages, ...old.messages],
                            }
                          : old,
                      );
                  } catch (e) {
                    toast(e.message);
                  }
                }}
              >
                Earlier messages
              </button>
            )}
            <div className="thread" role="log">
              {chat.messages.map((m) => (
                <p key={m._id}>
                  <b>{m.sender === user._id ? "You" : chat.name}</b> ·{" "}
                  <small>{new Date(m.createdAt).toLocaleString()}</small>
                  <br />
                  {m.text}
                </p>
              ))}
            </div>
            {!chat.disabled && (
              <form
                className="row"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (draft.trim()) act("send", draft);
                }}
              >
                <input
                  aria-label="Message"
                  placeholder="Write a message"
                  required
                  maxLength={1500}
                  value={draft}
                  onChange={(e) => {
                    write(e.target.value);
                    if (Date.now() - last.current > 1800) {
                      last.current = Date.now();
                      act("typing");
                    }
                  }}
                />
                <button className="btn primary">Send</button>
              </form>
            )}
            <div className="row">
              <button
                className="btn"
                onClick={() => act(chat.blocked ? "unblock" : "block")}
              >
                {chat.blocked ? "Unblock" : "Block"}
              </button>
              <button
                className="btn"
                onClick={() => {
                  const reason = prompt("Reason for reporting this person");
                  if (reason) act("report", reason);
                }}
              >
                Report user
              </button>
            </div>
          </section>
        )}
      </div>
      <Link to="/dashboard">Dashboard</Link>
    </>
  );
}
