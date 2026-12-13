import { createContext, useEffect, useState, useContext, useRef } from "react";
import { request, api } from "../api/client";
import { Navigate, useLocation } from "react-router-dom";
const Session = createContext(null);
export const useSession = () => useContext(Session);
export function Provider({ children }) {
  const [user, set] = useState(),
    [message, show] = useState("");
  const timer = useRef(),
    logoutKey = useRef(),
    location = useLocation(),
    sessionRevision = useRef(0);
  useEffect(() => {
    logoutKey.current = undefined;
  }, [location.key]);
  function toast(m) {
    show(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => show(""), 3500);
  }
  async function account(path, body, method = "POST") {
    const r = await request("/account/" + path, { method, body });
    sessionRevision.current++;
    logoutKey.current = path === "logout" ? location.key : undefined;
    set(r?.data || null);
    if (path === "logout") {
      // A blocked identity script must not interrupt local sign-out.
      try { window.google?.accounts?.id?.disableAutoSelect?.(); } catch {}
    }
  }
  useEffect(() => {
    const revision = sessionRevision.current;
    let active = true;
    request("/account/me")
      .then(
        (r) => active && revision === sessionRevision.current && set(r.data),
      )
      .catch((e) => {
        if (active && revision === sessionRevision.current) {
          set(null);
          if (e.status !== 401) toast(e.message);
        }
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <Session.Provider
      value={{ user, account, toast, logoutKey: logoutKey.current }}
    >
      {children}
      {message && (
        <div className="notice" role="status">
          {message}
        </div>
      )}
    </Session.Provider>
  );
}
export function Protected({ children }) {
  const { user, logoutKey } = useSession(),
    loc = useLocation();
  // The initiating logout control owns its redirect. Do not race it with the access guard.
  if (!user && logoutKey === loc.key) return null;
  return user === undefined ? (
    <p>Loading account…</p>
  ) : user ? (
    children
  ) : (
    <Navigate replace to="/login" state={{ from: loc.pathname + loc.search }} />
  );
}
export function useData(id, query = "") {
  const [result, set] = useState({}),
    [version, bump] = useState(0);
  useEffect(() => {
    let active = true;
    set({});
    const task = id
      ? api.getProperty(id)
      : api.listProperties(Object.fromEntries(new URLSearchParams(query)));
    task
      .then((r) => active && set(r))
      .catch((e) => active && set({ error: e.message }));
    return () => {
      active = false;
    };
  }, [id, query, version]);
  return {
    ...result,
    reload: () => bump((n) => n + 1),
    replace: (data) => set({ data }),
  };
}
