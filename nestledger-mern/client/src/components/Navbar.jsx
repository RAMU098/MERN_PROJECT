import { useState, useEffect } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Bell } from "./Notices";
import { request } from "../api/client";
import { Menu, Sun, Moon, X, Heart } from "lucide-react";
import { useCollections } from "../context/Collections";
import { useSession } from "../context/AuthContext";
const links = [
  ["/", "Home"],
  ["/buy", "Buy"],
  ["/rent", "Rent"],
  ["/lands", "Lands"],
  ["/properties", "All Properties"],
  ["/explore-map", "Explore Map"],
  ["/about", "About"],
  ["/contact", "Contact"],
];
function Brand() {
  return (
    <Link className="logo" to="/">
      <svg
        width="42"
        height="42"
        aria-hidden="true"
        viewBox="0 0 100 100"
        fill="none"
        stroke="#e7c17a"
        strokeWidth="4.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <rect width="100" height="100" rx="20" fill="#123b31" stroke="none" />
        <path d="M50 60 91 76 50 94 9 76Z" />
        <path
          className="walls"
          d="M22 70V34L48 20V80L32 48V72M58 22L78 34V69L58 79V22"
        />
        <path
          className="pin"
          fill="#123b31"
          d="M78 45Q93 29 93 20A15 15 0 1 0 63 20Q63 29 78 45Z"
        />
        <circle className="pin" cx="78" cy="20" r="5" />
      </svg>
      NestLedger
    </Link>
  );
}
export function Footer() {
  return (
    <footer>
      <Brand />
      <p>Homes, workspaces and land across India.</p>
      <div className="row">
        {links.map(([to, label]) => (
          <Link key={to} to={to}>
            {label}
          </Link>
        ))}
      </div>
      <hr />
      <small>
        © {new Date().getFullYear()} NestLedger · Assessment demo. Sample
        listings and representative photography are illustrative.
      </small>
    </footer>
  );
}
function MarketSnapshot() {
  const [data, set] = useState();
  useEffect(() => {
    const controller = new AbortController();
    request("/properties?home=1", { signal: controller.signal })
      .then((r) => set(r.data))
      .catch(() => {
        if (!controller.signal.aborted) set(null);
      });
    return () => controller.abort();
  }, []);
  if (!data)
    return (
      <small role="status">
        {data === null ? "Listing counts unavailable" : "Loading listings…"}
      </small>
    );
  const stats = data.stats[0] || {};
  return (
    <section className="market-snapshot" aria-label="Listing summary">
      <Link to="/properties">
        <strong>{data.total} listings</strong> · {data.locations} cities
      </Link>
      <Link to="/properties?availability=Available">
        {data.available} available now →
      </Link>
      <div>
        {[
          ["buy", "Buy", stats.sale],
          ["rent", "Rent", stats.rent],
          ["lands", "Land", stats.plots],
        ].map(([path, label, n]) => (
          <Link key={path} to={"/" + path}>
            <b>{n ?? 0}</b>
            {label}
          </Link>
        ))}
      </div>
    </section>
  );
}
export default function Navbar() {
  const { ids, history } = useCollections();
  const [toolsOpen, setToolsOpen] = useState(false);
  const { user, account, toast } = useSession(),
    loc = useLocation(),
    go = useNavigate();
  const [dark, theme] = useState(
    document.documentElement.dataset.theme === "dark",
  );
  const [open, toggle] = useState(false),
    [solid, set] = useState(false);
  useEffect(() => {
    const scroll = () => set(scrollY > 32);
    scroll();
    addEventListener("scroll", scroll);
    return () => removeEventListener("scroll", scroll);
  }, []);
  useEffect(() => {
    toggle(false);
    window.scrollTo(0, 0);
  }, [loc.pathname]);
  return (
    <header
      className={
        "navigation " +
        (loc.pathname === "/" && !solid && !open ? "clear " : "") +
        (open ? "expanded" : "")
      }
      onKeyDown={(e) => e.key === "Escape" && toggle(false)}
    >
      <Brand />
      {ids.length > 0 && (
        <Link
          className="compare-dock"
          aria-label="Compare properties"
          to="/compare"
        >
          ⇄ {ids.length}/3
        </Link>
      )}
      <button
        className="hamb"
        aria-expanded={open}
        aria-label="Menu"
        onClick={() => toggle(!open)}
      >
        {open ? <X /> : <Menu />}
      </button>
      <nav onClick={() => toggle(false)}>
        {links.map(([to, label]) => (
          <NavLink key={to} to={to}>
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="account">
        <details
          className="discover"
          key={"discover" + loc.pathname}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget))
              e.currentTarget.open = false;
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") e.currentTarget.open = false;
          }}
        >
          <summary>Discover</summary>
          <div>
            {[
              ["NestMatch", "Rank listings", "/match"],
              ["NestSpace", "Personal board", "/space"],
              ["NestVerify", "Document review", "/verify"],
              ["Nest360", "Tour listings", "/properties?tour=1"],
              ["NestInsights", "Estimate costs", "/insights"],
              ["NestConnect", "Messages", "/messages"],
              ["Calendar", "Manage visits", "/calendar"],
            ].map(([name, hint, path]) => (
              <Link
                key={name}
                to={path}
                onClick={(e) => {
                  e.currentTarget.closest("details").open = false;
                  toggle(false);
                }}
              >
                <strong>{name}</strong>
                <small>{hint}</small>
              </Link>
            ))}
            <button
              onClick={(e) => {
                e.currentTarget.closest("details").open = false;
                toggle(false);
                window.dispatchEvent(new Event("nest-assist"));
              }}
            >
              NestAI<small>Ask about listings</small>
            </button>
          </div>
        </details>
        <button
          aria-label="Dark mode"
          aria-pressed={dark}
          onClick={() => {
            const next = dark ? "light" : "dark";
            document.documentElement.dataset.theme = next;
            localStorage.setItem("nestTheme", next);
            theme(!dark);
          }}
        >
          {dark ? <Sun size={19} /> : <Moon size={19} />}
        </button>
        <Link to="/favorites" aria-label="Saved properties" title="Favorites">
          <Heart size={19} />
        </Link>
        {user && <Bell />}
        <details
          className="tools"
          onToggle={(event) => setToolsOpen(event.currentTarget.open)}
          key={loc.pathname}
          onKeyDown={(e) => {
            if (e.key === "Escape") e.currentTarget.open = false;
          }}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget))
              e.currentTarget.open = false;
          }}
        >
          <summary>
            {user ? (
              user.avatar ? (
                <img
                  src={user.avatar}
                  referrerPolicy="no-referrer"
                  alt="Profile"
                />
              ) : (
                user.name.slice(0, 12)
              )
            ) : (
              "Tools"
            )}
          </summary>
          <div>
            {toolsOpen && <MarketSnapshot />}
            <Link to="/insights">Property Insights</Link>
            <Link to="/messages">Messages</Link>
            <Link to="/compare">
              Compare <small>{ids.length}/3</small>
            </Link>
            <Link to="/recently-viewed">
              Recently viewed <small>{history.length}</small>
            </Link>
            {user && (
              <Link to="/saved">
                Saved listings <small>{user.saved?.length || 0}</small>
              </Link>
            )}
            {user && (
              <>
                <Link to="/profile">Profile</Link>
                <Link to="/dashboard">Dashboard</Link>
                <button
                  onClick={() =>
                    account("logout")
                      .then(() => go("/"))
                      .catch((e) => toast(e.message))
                  }
                >
                  Logout
                </button>
              </>
            )}
          </div>
        </details>
        {!user && (
          <>
            <Link to="/login">Login</Link>
            <Link className="join" to="/register">
              Sign Up
            </Link>
          </>
        )}
      </div>
    </header>
  );
}
