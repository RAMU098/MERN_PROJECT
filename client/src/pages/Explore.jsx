import { useMemo, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { MarkerClusterer } from "@googlemaps/markerclusterer";
import { request } from "../api/client";
import { load } from "../components/PropertyMap";
import {
  key,
  locate,
  address,
  label,
  mapLink,
  structured,
  remember,
} from "../utils/locations";
import { pictures, Photo } from "../components/PropertyCard";
import LocationLink from "../components/LocationLink";
import LocationInput from "../components/LocationInput";
import { PROPERTY_TYPES, formatPrice } from "../constants";
import { useSession } from "../context/AuthContext";
function Preview({ p }) {
  return (
    <div className="map-preview">
      <Photo src={pictures(p)[0]} alt={p.title} />
      <div>
        <strong>{formatPrice(p.price, p.listingType)}</strong>
        <h3>{p.title}</h3>
        <small>
          {address(p)} · {label(p)}
        </small>
        <div className="row">
          <Link to={"/properties/" + p._id}>View Details →</Link>
          <a href={mapLink(p)} target="_blank" rel="noreferrer">
            Google Maps ↗
          </a>
        </div>
      </div>
    </div>
  );
}
function Canvas({ items, active, choose, area, near, draw, heat }) {
  const [ready, enable] = useState(false),
    [points, change] = useState(null);
  useEffect(() => {
    if (!ready || !points || !state.current) return;
    const { map, Polygon } = state.current;
    const shape = new Polygon({
      map,
      paths: points,
      clickable: false,
      strokeColor: "#155943",
      fillColor: "#c09954",
    });
    const handle = map.addListener("click", (e) => {
      if (e.latLng) change([...points, e.latLng.toJSON()]);
    });
    return () => {
      handle.remove();
      shape.setMap(null);
    };
  }, [points, ready, items]);
  const box = useRef(),
    state = useRef(),
    [fail, set] = useState(false),
    [missing, unmapped] = useState(0);
  useEffect(() => {
    if (!key) return;
    set(false);
    enable(false);
    let live = true,
      cluster;
    const failure = () => live && set(true);
    window.addEventListener("mapfailure", failure);
    load()
      .then(async (g) => {
        const {
            Map: GoogleMap,
            Polygon,
            Circle,
          } = await g.importLibrary("maps"),
          { AdvancedMarkerElement } = await g.importLibrary("marker");
        if (!live) return;
        const map = new GoogleMap(box.current, {
          center: { lat: 20.59, lng: 78.96 },
          zoom: 5,
          mapId: import.meta.env.VITE_GOOGLE_MAP_ID || "DEMO_MAP_ID",
          fullscreenControl: true,
          mapTypeControl: true,
          zoomControl: true,
          streetViewControl: true,
          mapTypeControlOptions: {
            mapTypeIds: ["roadmap", "satellite", "hybrid", "terrain"],
          },
        });
        const bounds = new g.LatLngBounds(),
          marks = new Map();
        for (const p of items) {
          const position = await locate(g, p);
          if (!live) return;
          if (!position) continue;
          bounds.extend(position);
          if (
            heat &&
            Circle &&
            Number.isFinite(p.latitude) &&
            Date.now() - Date.parse(p.updatedAt) < 30 * 86400000
          )
            new Circle({
              map,
              center: position,
              radius: 1500,
              strokeWeight: 0,
              fillColor: "#ea7332",
              fillOpacity: 0.28,
              clickable: false,
            });
          const button = document.createElement("button");
          button.className = "price-pin";
          button.textContent = formatPrice(p.price, p.listingType).replace(
            " / month",
            "/mo",
          );
          button.title = p.title + " · " + label(p);
          button.onclick = () => choose(p._id);
          const marker = new AdvancedMarkerElement({
            position,
            content: button,
            title: p.title,
          });
          marks.set(p._id, { position, button, marker });
        }
        cluster = new MarkerClusterer({
          map,
          markers: [...marks.values()].map((m) => m.marker),
        });
        if (near) {
          map.setCenter({ lat: near.latitude, lng: near.longitude });
          map.setZoom(12);
        } else if (marks.size === 1) {
          map.setCenter(marks.values().next().value.position);
          map.setZoom(13);
        } else if (marks.size) map.fitBounds(bounds, 52);
        state.current = { map, marks, Polygon };
        unmapped(items.length - marks.size);
        enable(true);
      })
      .catch(failure);
    return () => {
      live = false;
      state.current = null;
      cluster?.setMap(null);
      window.removeEventListener("mapfailure", failure);
    };
  }, [items, heat]);
  useEffect(() => {
    if (!state.current) return;
    const { map, marks } = state.current;
    marks.forEach(({ button }, id) =>
      button.classList.toggle("chosen", id === active?._id),
    );
    const selected = marks.get(active?._id);
    if (selected) {
      map.panTo(selected.position);
      if (map.getZoom() < 15) map.setZoom(15);
    }
  }, [active, ready]);
  return (
    <div className="atlas">
      {key && !fail ? (
        <>
          <div ref={box} className="atlas-canvas" />
          {ready && (
            <button
              className="btn primary area-search"
              onClick={() => {
                const b = state.current?.map.getBounds()?.toJSON();
                if (b) area([b.south, b.west, b.north, b.east].join(","));
              }}
            >
              Search this area
            </button>
          )}
          {ready && (
            <div className="draw-box">
              <button
                className="btn"
                onClick={() => change(points ? null : [])}
              >
                {points ? "Cancel drawing" : "Draw area"}
              </button>
              {points && (
                <button
                  className="btn primary"
                  disabled={points.length < 3}
                  onClick={() => {
                    draw(points);
                    change(null);
                  }}
                >
                  {points.length < 3 ? "Tap 3+ corners" : "Apply shape"}
                </button>
              )}
            </div>
          )}
          {missing > 0 && (
            <small>{missing} listings could not be mapped.</small>
          )}
        </>
      ) : (
        <div className="atlas-off">
          <h2>Explore by location</h2>
          <p>
            Interactive map unavailable. Choose a listing to open it in Google
            Maps.
          </p>
          {items.slice(0, 6).map((p) => (
            <button className="btn" key={p._id} onClick={() => choose(p._id)}>
              {p.city} · {formatPrice(p.price, p.listingType)}
            </button>
          ))}
        </div>
      )}
      {active && <Preview p={active} />}
    </div>
  );
}
export default function Explore() {
  const [params, set] = useSearchParams(),
    [near, center] = useState(null),
    [radius, distance] = useState(10),
    [id, pick] = useState(""),
    [all, list] = useState([]),
    [shape, draw] = useState(null),
    [destination, write] = useState(""),
    [place, select] = useState(null),
    [status, show] = useState("Loading listings…"),
    { toast } = useSession();
  const [heat, setHeat] = useState(false),
    [routes, setRoutes] = useState({}),
    [km, setKm] = useState(""),
    [minutes, setMinutes] = useState(""),
    [busy, setBusy] = useState(false);
  const items = useMemo(
    () =>
      all.filter(
        (p) =>
          (!km || routes[p._id]?.km <= +km) &&
          (!minutes || routes[p._id]?.minutes <= +minutes),
      ),
    [all, routes, km, minutes],
  );
  const run = useRef(0);
  useEffect(() => {
    run.current++;
    setBusy(false);
    setRoutes({});
    setKm("");
    setMinutes("");
  }, [place, all]);
  async function commute() {
    const token = ++run.current;
    setBusy(true);
    try {
      const { Route } = await (await load()).importLibrary("routes");
      const result = {};
      for (const p of all
        .filter(
          (p) => Number.isFinite(p.latitude) && Number.isFinite(p.longitude),
        )
        .slice(0, 25)) {
        if (run.current !== token) return;
        try {
          const { routes } = await Route.computeRoutes({
            origin: { lat: p.latitude, lng: p.longitude },
            destination: { lat: +place.latitude, lng: +place.longitude },
            travelMode: "DRIVING",
            fields: ["distanceMeters", "durationMillis"],
          });
          const route = routes[0];
          if (
            Number.isFinite(route?.durationMillis) &&
            Number.isFinite(route.distanceMeters)
          )
            result[p._id] = {
              minutes: Math.ceil(route.durationMillis / 60000),
              km: route.distanceMeters / 1000,
            };
        } catch {}
      }
      if (run.current === token) {
        setRoutes(result);
        toast(
          Object.keys(result).length +
            " driving routes returned. Missing routes are excluded from commute filters.",
        );
      }
    } catch {
      toast("Routes unavailable");
    } finally {
      if (run.current === token) setBusy(false);
    }
  }
  const rows = useRef(new Map());
  const query = new URLSearchParams(params);
  for (const k of ["scope", "ids", "page", "home", "limit", "map"])
    query.delete(k);
  const term = query.get("search") || "";
  if (term)
    for (const [k, v] of Object.entries(structured(term))) query.set(k, v);
  if (near) query.delete("bounds");
  if (shape)
    query.set("polygon", JSON.stringify(shape.map((p) => [p.lng, p.lat])));
  const qs = query.toString();
  useEffect(() => {
    let live = true;
    const timer = setTimeout(() => {
      show("Loading listings…");
      request(
        near ? "/properties/nearby?" + qs : "/properties?map=1&" + qs,
        near ? { method: "POST", body: { ...near, radius } } : {},
      )
        .then((r) => {
          if (live) {
            list(r.data);
            pick("");
            show(
              r.data.length + (r.data.length === 1 ? " result" : " results"),
            );
          }
        })
        .catch((e) => {
          if (live) {
            list([]);
            show(e.message);
          }
        });
    }, 260);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [qs, near, radius]);
  function update(k, v) {
    draw(null);
    const q = new URLSearchParams(params);
    if (k === "search" || k === "bounds") {
      center(null);
      q.delete("bounds");
    }
    if (k === "bounds") q.delete("search");
    if (v) q.set(k, v);
    else q.delete(k);
    set(q, { replace: true });
  }
  function current() {
    draw(null);
    const denied = () => {
      center(null);
      toast("Location unavailable. Enter a city or select a suggestion.");
    };
    if (!navigator.geolocation) return denied();
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const q = new URLSearchParams(params);
        q.delete("bounds");
        q.delete("search");
        set(q, { replace: true });
        center({ latitude: coords.latitude, longitude: coords.longitude });
      },
      denied,
      { timeout: 10000, maximumAge: 60000 },
    );
  }
  function choose(value) {
    pick(value);
    rows.current.get(value)?.scrollIntoView({ block: "nearest" });
  }
  const input = (k) => ({
    value: params.get(k) || "",
    onChange: (e) => update(k, e.target.value),
  });
  return (
    <>
      <h1>Explore Map</h1>
      <section className="panel explorer-controls">
        <label>
          Location or property
          <LocationInput
            {...input("search")}
            placeholder="Search by city, PIN or title"
            onBlur={() => remember(term)}
            onPlace={(fields) => {
              if (fields.city) update("search", fields.city);
            }}
          />
        </label>
        <label>
          Listing
          <select {...input("listingType")}>
            <option value="">Buy or rent</option>
            <option value="Sale">Buy</option>
            <option>Rent</option>
          </select>
        </label>
        <label>
          Type
          <select {...input("propertyType")}>
            <option value="">All types</option>
            {PROPERTY_TYPES.map((v) => (
              <option value={v} key={v}>
                {v === "Plot" ? "Lands" : v}
              </option>
            ))}
          </select>
        </label>
        {["minPrice", "maxPrice"].map((k, i) => (
          <label key={k}>
            {i ? "Maximum ₹" : "Minimum ₹"}
            <input type="number" min="0" {...input(k)} />
          </label>
        ))}
        <label>
          Radius
          <select value={radius} onChange={(e) => distance(+e.target.value)}>
            {[5, 10, 20, 50].map((v) => (
              <option key={v} value={v}>
                {v} km
              </option>
            ))}
          </select>
        </label>
        <button className="btn primary" onClick={current}>
          Properties Near Me
        </button>
        <button
          className="btn"
          onClick={() => {
            center(null);
            draw(null);
            set({});
          }}
        >
          Reset
        </button>
      </section>
      <div className="row">
        <span className="result-count" role="status">
          {shape ? (
            <button className="btn" onClick={() => draw(null)}>
              {items.length} stored pins in shape · Clear
            </button>
          ) : (
            status
          )}
          {near
            ? " within " +
              radius +
              " km · straight-line estimates to stored pins"
            : params.has("bounds")
              ? " · stored pins in this area"
              : ""}
        </span>
      </div>
      {key && (
        <label>
          Workplace or college destination
          <LocationInput
            destination
            value={destination}
            onChange={(e) => {
              write(e.target.value);
              select(null);
            }}
            onPlace={(f) => {
              select(f);
              write(f.address || f.city || "Selected place");
            }}
          />
        </label>
      )}
      {key && (
        <div className="row panel">
          <label>
            <input
              type="checkbox"
              checked={heat}
              onChange={(e) => setHeat(e.target.checked)}
            />{" "}
            Update density · last 30 days, stored pins
          </label>
          {place && (
            <>
              <button className="btn" disabled={busy} onClick={commute}>
                {busy ? "Routing…" : "Check driving routes (first 25 pins)"}
              </button>
              <label>
                Max km
                <input
                  type="number"
                  min="0"
                  value={km}
                  onChange={(e) => setKm(e.target.value)}
                />
              </label>
              <label>
                Max minutes
                <input
                  type="number"
                  min="0"
                  value={minutes}
                  onChange={(e) => setMinutes(e.target.value)}
                />
              </label>
            </>
          )}
        </div>
      )}
      <div className="explorer">
        <div className="atlas-list">
          {items.map((p) => (
            <article
              key={p._id}
              ref={(node) => {
                if (node) rows.current.set(p._id, node);
                else rows.current.delete(p._id);
              }}
              className={id === p._id ? "picked" : ""}
            >
              <button className="map-preview" onClick={() => pick(p._id)}>
                <Photo loading="lazy" src={pictures(p)[0]} alt={p.title} />
                <span>
                  <b>{formatPrice(p.price, p.listingType)}</b>
                  <br />
                  {p.title}
                  <br />
                  <small>
                    {p.nearbyInfrastructure && (
                      <span>{p.nearbyInfrastructure} · </span>
                    )}
                    {routes[p._id] && (
                      <span>
                        ≈ {routes[p._id].minutes} min /{" "}
                        {routes[p._id].km.toFixed(1)} km driving ·{" "}
                      </span>
                    )}
                    {p.demo ? "Demo · " : ""}
                    {p.metres != null
                      ? "≈ " + (p.metres / 1000).toFixed(1) + " km · "
                      : ""}
                    {label(p)}
                    {place &&
                      Number.isFinite(p.latitude) &&
                      Number.isFinite(p.longitude) && (
                        <span>
                          {" "}
                          · ≈{" "}
                          {(
                            12742 *
                            Math.asin(
                              Math.min(
                                1,
                                Math.sqrt(
                                  Math.sin(
                                    ((p.latitude - place.latitude) * Math.PI) /
                                      360,
                                  ) **
                                    2 +
                                    Math.cos((p.latitude * Math.PI) / 180) *
                                      Math.cos(
                                        (place.latitude * Math.PI) / 180,
                                      ) *
                                      Math.sin(
                                        ((p.longitude - place.longitude) *
                                          Math.PI) /
                                          360,
                                      ) **
                                        2,
                                ),
                              ),
                            )
                          ).toFixed(1)}{" "}
                          km straight-line to destination
                        </span>
                      )}
                  </small>
                </span>
              </button>
              <div className="row between">
                <LocationLink p={p} />
                <Link to={"/properties/" + p._id}>View Details →</Link>
              </div>
            </article>
          ))}
        </div>
        <Canvas
          items={items}
          heat={heat}
          draw={(s) => {
            center(null);
            draw(s);
            pick("");
          }}
          active={items.find((p) => p._id === id)}
          choose={choose}
          area={(v) => update("bounds", v)}
          near={near}
        />
      </div>
    </>
  );
}
