import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Search,
  MapPin,
  House,
  Wallet,
  Pause,
  Play,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import gsap from "gsap";
import { useData } from "../context/AuthContext";
import { Grid, photo, sources } from "../components/PropertyCard";
import { CardSkeletons, ErrorBanner } from "../components/Loader";
import { PROPERTY_TYPES } from "../constants";
import LocationInput from "../components/LocationInput";
import { structured, remember } from "../utils/locations";
function Hero() {
  const reduced = useReducedMotion();
  const [slide, set] = useState(0),
    [paused, pause] = useState(false),
    [tab, select] = useState("Buy"),
    go = useNavigate();
  useEffect(() => {
    if (reduced || paused) return;
    const timer = setInterval(() => set((n) => (n + 1) % 7), 5600);
    return () => clearInterval(timer);
  }, [paused, reduced]);
  function find(e) {
    e.preventDefault();
    const q = new URLSearchParams(new FormData(e.target));
    remember(q.get("search"));
    for (const [k, v] of Object.entries(structured(q.get("search") || "")))
      q.set(k, v);
    go("/" + tab.toLowerCase() + "?" + q);
  }
  return (
    <section className="cover">
      {[0, 1, 2, 3, 4, 7, 6].map((i, index) => (
        <img
          key={i}
          alt=""
          src={photo(i)}
          srcSet={sources(photo(i))}
          sizes="100vw"
          fetchPriority={i ? "low" : "high"}
          className={slide === index ? "live" : ""}
          style={{ animationPlayState: paused ? "paused" : "running" }}
        />
      ))}
      <div className="wrap">
        <div className="kicker">Real estate across India</div>
        <h1>
          Find your place
          <br />
          <em>in the world.</em>
        </h1>
        <p>Explore homes, commercial spaces and land for sale or rent.</p>
        <div className="tabs">
          {["Buy", "Rent", "Lands"].map((t) => (
            <button key={t} aria-pressed={t === tab} onClick={() => select(t)}>
              {t}
            </button>
          ))}
        </div>
        <form
          onSubmit={find}
          className="finder"
          onPointerMove={(e) => {
            const btn = e.target.closest("button");
            if (!btn || reduced || e.pointerType !== "mouse") return;
            const r = btn.getBoundingClientRect();
            btn.style.transform =
              "translate(" +
              (e.clientX - r.left - r.width / 2) * 0.07 +
              "px," +
              (e.clientY - r.top - r.height / 2) * 0.08 +
              "px)";
          }}
          onPointerOut={(e) => {
            const btn = e.target.closest("button");
            if (btn) btn.style.transform = "";
          }}
        >
          <label>
            <MapPin />
            Location
            <LocationInput
              name="search"
              placeholder="City or locality"
              maxLength={80}
            />
          </label>
          <label>
            <House />
            {tab === "Lands" ? "Land category" : "Property type"}
            <select
              key={tab}
              name={tab === "Lands" ? "landCategory" : "propertyType"}
            >
              <option value="">All types</option>
              {(tab === "Lands"
                ? ["Residential", "Commercial", "Agricultural", "Industrial"]
                : PROPERTY_TYPES
              ).map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            <Wallet />
            Budget
            <input
              type="number"
              min="0"
              name="maxPrice"
              placeholder={tab === "Rent" ? "Max ₹ / month" : "Max price in ₹"}
            />
          </label>
          <button>
            <Search size={19} /> Search
          </button>
        </form>
        <Link className="near-link" to="/explore-map">
          Explore Map · Properties Near Me ↗
        </Link>
        <div className="slidebar">
          <span>
            0{slide + 1} <i /> 07
          </span>
          <div>
            <button
              aria-label="Previous photo"
              onClick={() => set((slide + 6) % 7)}
            >
              <ArrowLeft />
            </button>
            {!reduced && (
              <button
                aria-label={paused ? "Play" : "Pause"}
                onClick={() => pause(!paused)}
              >
                {paused ? <Play /> : <Pause />}
              </button>
            )}
            <button
              aria-label="Next photo"
              onClick={() => set((slide + 1) % 7)}
            >
              <ArrowRight />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
function Count({ value }) {
  const ref = useRef(),
    reduced = useReducedMotion();
  useEffect(() => {
    const tween = gsap.fromTo(
      ref.current,
      { innerText: 0 },
      { innerText: value, snap: { innerText: 1 }, duration: reduced ? 0 : 1.1 },
    );
    return () => tween.kill();
  }, [value, reduced]);
  return <strong ref={ref}>{value}</strong>;
}
export default function Home() {
  const { data, error, reload } = useData(null, "home=1");
  const cities = data?.cities || [];
  const groups = data && [
    ["Featured properties", "properties", data.featured],
    ["For rent", "rent", data.rent],
    ["For sale", "buy", data.sale],
    ["Land & plots", "lands", data.land],
    ["Recently added", "properties", data.recent],
  ];
  return (
    <>
      <Hero />
      <div className="wrap">
        {error ? (
          <ErrorBanner message={error} onRetry={reload} />
        ) : !data ? (
          <CardSkeletons />
        ) : (
          <>
            <div className="numbers">
              <span>
                <Count value={data.total} /> properties
              </span>
              <span>
                <Count value={data.locations} /> locations
              </span>
              <span>
                <Count value={data.available} /> available
              </span>
            </div>
            {groups.map(([name, path, list], i) => (
              <motion.section
                className="collection"
                key={name}
                initial={{ opacity: 0, y: 15 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
              >
                <div className="row between">
                  <h2>{name}</h2>
                  <Link to={"/" + path}>
                    View all <ArrowRight size={16} />
                  </Link>
                </div>
                <Grid items={list} />
                {i === 0 && (
                  <div className="places">
                    <h2>Popular locations</h2>
                    <div className="row">
                      {cities.slice(0, 8).map((c, i) => (
                        <Link
                          key={c}
                          style={{
                            backgroundImage:
                              "linear-gradient(transparent,#07201beb),url(/images/" +
                              [1, 2, 7, 3, 4, 11, 0, 9][i] +
                              "-640.webp)",
                            color: "white",
                          }}
                          to={"/properties?search=" + encodeURIComponent(c)}
                        >
                          {c} ↗
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </motion.section>
            ))}
          </>
        )}
        <section className="panel">
          <h2>Find your lifestyle</h2>
          <div className="row">
            <Link className="btn" to="/properties?bedrooms=3">
              Room for family
            </Link>
            <Link className="btn" to="/properties?amenity=Gym">
              Active living
            </Link>
            <Link className="btn" to="/rent?furnishing=Furnished">
              Move-in ready
            </Link>
            <Link className="btn" to="/insights">
              Property Insights →
            </Link>
          </div>
        </section>
        <section className="pitch">
          <h2>Have a property to list?</h2>
          <Link className="btn" to="/properties/new">
            List your property <ArrowRight size={17} />
          </Link>
        </section>
        <section className="quotes">
          <small className="kicker">
            Illustrative testimonials · Fictional
          </small>
          <h2>
            “I could compare plots by frontage and road width before making a
            shortlist.”
          </h2>
          <p>Meera · Hyderabad</p>
          <p>
            “Changing the availability took seconds after we found a tenant.” —
            Ravi, Pune
          </p>
        </section>
      </div>
    </>
  );
}
