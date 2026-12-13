import {
  createContext,
  useState,
  useContext,
  useCallback,
  useLayoutEffect,
} from "react";

import { request } from "../api/client";
import { useSession } from "./AuthContext";
const Store = createContext(null);
export const useCollections = () => useContext(Store);
function read(key) {
  try {
    const ids = JSON.parse(localStorage.getItem(key));
    return Array.isArray(ids)
      ? ids.filter((i) => /^[a-f0-9]{24}$/.test(i))
      : [];
  } catch {
    return [];
  }
}
export function Collections({ children }) {
  const { user } = useSession();
  const key = "nest:" + (user?._id || "guest");
  return (
    <Shelf key={key} prefix={key} user={user}>
      {children}
    </Shelf>
  );
}
function Shelf({ children, prefix, user }) {
  const [ids, update] = useState(() => read(prefix + "compare").slice(0, 3)),
    [history, record] = useState(
      () => user?.recent || read(prefix + "recent").slice(0, 20),
    );
  const { toast } = useSession();
  useLayoutEffect(() => {
    localStorage.setItem(prefix + "compare", JSON.stringify(ids));
    if (!user) localStorage.setItem(prefix + "recent", JSON.stringify(history));
  }, [ids, history, prefix]);
  const visit = useCallback((id) => {
    record((old) => [id, ...old.filter((i) => i !== id)].slice(0, 20));
    if (user)
      request("/tools/recent/" + id, { method: "PUT" }).catch((e) =>
        toast(e.message),
      );
  }, []);
  function toggle(id) {
    if (ids.includes(id)) update(ids.filter((i) => i !== id));
    else if (ids.length < 3) update([...ids, id]);
    else toast("Compare up to three properties. Remove one to add another.");
  }
  return (
    <Store.Provider
      value={{
        ids,
        history,
        visit,
        toggle,
        clear: async (recent) => {
          if (!recent) return update([]);
          try {
            if (user) await request("/tools/recent", { method: "DELETE" });
            record([]);
          } catch (e) {
            toast(e.message);
          }
        },
      }}
    >
      {children}
    </Store.Provider>
  );
}
export function CompareButton({ id }) {
  const { ids, toggle } = useCollections();
  return (
    <button
      type="button"
      className="compare-button"
      aria-pressed={ids.includes(id)}
      onClick={() => toggle(id)}
    >
      {ids.includes(id) ? "✓ Comparing" : "+ Compare"}
    </button>
  );
}
