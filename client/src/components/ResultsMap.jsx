import { useRef, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { load } from "./PropertyMap";
export default function ResultsMap({ items }) {
  const box = useRef(),
    [failed, set] = useState(false);
  const pins = items.filter((p) => p.latitude != null && p.longitude != null);
  const enabled = pins.length > 0 && !!import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    const fail = () => live && set(true);
    window.addEventListener("mapfailure", fail);
    load()
      .then(async (g) => {
        const { Map } = await g.importLibrary("maps");
        const { AdvancedMarkerElement } = await g.importLibrary("marker");
        if (!live) return;
        const map = new Map(box.current, {
          mapId: import.meta.env.VITE_GOOGLE_MAP_ID || "DEMO_MAP_ID",
          zoom: 13,
          center: { lat: pins[0].latitude, lng: pins[0].longitude },
        });
        const bounds = new g.LatLngBounds();
        pins.forEach((p) => {
          const position = { lat: p.latitude, lng: p.longitude };
          bounds.extend(position);
          const marker = new AdvancedMarkerElement({
            map,
            position,
            title: p.title,
          });
          marker.addListener("click", () =>
            location.assign("/properties/" + p._id),
          );
        });
        if (pins.length > 1) map.fitBounds(bounds, 40);
      })
      .catch(fail);
    return () => {
      live = false;
      window.removeEventListener("mapfailure", fail);
    };
  }, [items]);
  return (
    <section className="panel">
      <h2>Locations on this page</h2>
      {enabled && !failed ? (
        <div className="map" ref={box} />
      ) : (
        <p>Use the map links below to explore each location.</p>
      )}
      <p>
        Demo pins are approximate. Listings without coordinates use city search.
      </p>
      {items.map((p) => (
        <div className="row between map-line" key={p._id}>
          <Link to={"/properties/" + p._id}>{p.title}</Link>
          <a
            href={
              "https://www.google.com/maps/search/?api=1&query=" +
              encodeURIComponent(
                p.latitude != null && p.longitude != null
                  ? [p.latitude, p.longitude].join(",")
                  : p.city,
              )
            }
            target="_blank"
            rel="noreferrer"
          >
            {p.city} ↗
          </a>
        </div>
      ))}
    </section>
  );
}
