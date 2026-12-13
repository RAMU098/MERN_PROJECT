import { Link, useLocation } from "react-router-dom";
import { useCollections } from "../context/Collections";
import { useData } from "../context/AuthContext";
import { pictures, Photo } from "./PropertyCard";
function Tray({ ids, toggle }) {
  const { data } = useData(null, "ids=" + ids.join(","));
  return (
    <aside className="compare-tray" aria-label="Comparison tray">
      {ids.map((id) => {
        const p = data?.find((x) => x._id === id);
        return (
          <button
            key={id}
            onClick={() => toggle(id)}
            title={"Remove " + (p?.title || "listing")}
            aria-label={"Remove " + (p?.title || "listing")}
          >
            {p ? (
              <Photo sizes="60px" src={pictures(p)[0]} alt={p.title} />
            ) : (
              "…"
            )}
            <span>×</span>
          </button>
        );
      })}
      <Link className="btn primary" to="/compare">
        Compare {ids.length} →
      </Link>
    </aside>
  );
}
export default function CompareTray() {
  const { ids, toggle } = useCollections(),
    { pathname } = useLocation();
  return ids.length &&
    [
      "/buy",
      "/rent",
      "/lands",
      "/properties",
      "/favorites",
      "/saved",
      "/recently-viewed",
    ].includes(pathname) ? (
    <Tray ids={ids} toggle={toggle} />
  ) : null;
}
