import { useState, useEffect, useRef } from "react";
import { key } from "../utils/locations";
let loader;
export function load() {
  return (loader ??= new Promise((resolve, reject) => {
    window.nestMapsReady = () => resolve(window.google.maps);
    window.gm_authFailure = () => {
      reject();
      window.dispatchEvent(new Event("mapfailure"));
    };
    const script = document.createElement("script");
    script.src =
      "https://maps.googleapis.com/maps/api/js?loading=async&callback=nestMapsReady&key=" +
      encodeURIComponent(key);
    script.onerror = reject;
    document.head.append(script);
    setTimeout(reject, 12000);
  }));
}
import { address, locate, label, target } from "../utils/locations";
import LocationInput from "./LocationInput";
const types = {
  Roads: null,
  Highways: null,
  "Residential developments": null,
  "Commercial infrastructure": null,
  Hospitals: "hospital",
  Schools: "school",
  Colleges: "university",
  Malls: "shopping_mall",
  Restaurants: "restaurant",
  Railways: "train_station",
  Metro: "subway_station",
  "IT parks": "corporate_office",
  Airports: "airport",
  Landmarks: "tourist_attraction",
};
export default function PropertyMap({ p }) {
  const ref = useRef(),
    [status, set] = useState("Loading map…"),
    [maps, ready] = useState(),
    [results, list] = useState([]),
    [busy, wait] = useState(false),
    markers = useRef([]);
  const [origin, from] = useState("");
  const coords = p.latitude != null && p.longitude != null;
  useEffect(() => {
    if (!key) return;
    let live = true;
    function fail() {
      if (live) {
        set("Map unavailable. Use the link below.");
        ready(null);
      }
    }
    window.addEventListener("mapfailure", fail);
    load()
      .then(async (g) => {
        const { Map } = await g.importLibrary("maps");
        const { AdvancedMarkerElement } = await g.importLibrary("marker");
        const center = await locate(g, p);
        if (!live) return;
        if (!center) return fail();
        const map = new Map(ref.current, {
          center,
          zoom: coords ? 14 : 11,
          fullscreenControl: true,
          mapTypeControl: true,
          streetViewControl: true,
          mapTypeControlOptions: {
            mapTypeIds: ["roadmap", "satellite", "terrain", "hybrid"],
          },
          mapId: import.meta.env.VITE_GOOGLE_MAP_ID || "DEMO_MAP_ID",
        });
        new AdvancedMarkerElement({ map, position: center, title: p.title });
        ready({ g, map, AdvancedMarkerElement, center });
        set("");
      })
      .catch(fail);
    return () => {
      live = false;
      window.removeEventListener("mapfailure", fail);
    };
  }, [p._id]);
  async function nearby(label) {
    const { map, g, AdvancedMarkerElement, center } = maps;
    wait(true);
    set("Searching…");
    list([]);
    markers.current.forEach((m) => (m.map = null));
    try {
      const { Place } = await g.importLibrary("places");
      const { computeDistanceBetween } = await g
        .importLibrary("geometry")
        .then((m) => m.spherical);
      const fields = ["displayName", "location", "googleMapsURI"];
      const { places } =
        !types[label] || label === "IT parks"
          ? await Place.searchByText({
              fields,
              textQuery: label + " near " + address(p),
              locationBias: center,
              maxResultCount: 5,
            })
          : await Place.searchNearby({
              fields,
              includedTypes: [types[label]],
              locationRestriction: {
                center,
                radius: label === "Airports" ? 50000 : 10000,
              },
              maxResultCount: 5,
            });
      const bounds = new g.LatLngBounds();
      bounds.extend(center);
      markers.current = places.map((place) => {
        bounds.extend(place.location);
        return new AdvancedMarkerElement({
          map,
          position: place.location,
          title: place.displayName,
        });
      });
      if (places.length) map.fitBounds(bounds, 42);
      list(
        places.map((v) => ({
          name: v.displayName,
          url: v.googleMapsURI,
          km:
            coords && !p.demo && p.locationStatus === "verified"
              ? (computeDistanceBetween(center, v.location) / 1000).toFixed(2)
              : null,
        })),
      );
      set(
        places.length
          ? coords && !p.demo && p.locationStatus === "verified"
            ? "Straight-line distances"
            : "Nearby search results · distances unavailable for unverified locations"
          : "No results nearby",
      );
    } catch {
      set("Places unavailable. Try Google Maps below.");
    } finally {
      wait(false);
    }
  }
  return (
    <section className="panel">
      <h2>Location</h2>
      <p>{address(p)}</p>
      <p className="muted">{label(p)}</p>
      {key ? (
        <>
          <div className="map" ref={ref} />
          {maps && (
            <div className="row">
              {Object.keys(types).map((t) => (
                <button
                  disabled={busy}
                  className="btn"
                  key={t}
                  onClick={() => nearby(t)}
                >
                  {t}
                </button>
              ))}
            </div>
          )}
          <p>{status}</p>
          {results.map((r, i) => (
            <p key={i}>
              <a href={r.url}>{r.name}</a>
              {r.km && " · " + r.km + " km"}
            </p>
          ))}
        </>
      ) : (
        <p>
          {coords
            ? target(p)
            : "Exact coordinates unavailable. Search by city."}
        </p>
      )}
      <a
        href={
          "https://www.google.com/maps/search/?api=1&query=" +
          encodeURIComponent(target(p))
        }
      >
        Open Google Maps ↗
      </a>
      <form className="route-box" onSubmit={(e) => e.preventDefault()}>
        <label>
          Start from (optional)
          <LocationInput
            destination
            placeholder="Your current location"
            value={origin}
            onChange={(e) => from(e.target.value)}
          />
        </label>
        <a
          className="btn"
          target="_blank"
          rel="noreferrer"
          href={
            "https://www.google.com/maps/dir/?api=1&destination=" +
            encodeURIComponent(target(p)) +
            (origin ? "&origin=" + encodeURIComponent(origin) : "")
          }
        >
          Get Directions ↗
        </a>
      </form>
      {!maps && p.propertyType === "Plot" && (
        <details>
          <summary>Explore nearby infrastructure</summary>
          <div className="row">
            {Object.keys(types).map((t) => (
              <a
                key={t}
                target="_blank"
                rel="noreferrer"
                href={
                  "https://www.google.com/maps/search/?api=1&query=" +
                  encodeURIComponent(t + " near " + target(p))
                }
              >
                {t} ↗
              </a>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
