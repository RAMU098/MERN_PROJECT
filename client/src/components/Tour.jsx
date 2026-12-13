import { useState, useRef, useEffect } from "react";
function Panorama({ url }) {
  const box = useRef(),
    [error, set] = useState("");
  useEffect(() => {
    let active = true,
      viewer;
    const photo = new Image();
    photo.crossOrigin = "anonymous";
    photo.src = url;
    photo
      .decode()
      .then(async () => {
        if (photo.naturalWidth !== 2 * photo.naturalHeight) throw Error();
        await Promise.all([
          import("pannellum/build/pannellum.css"),
          import("pannellum/build/pannellum.js"),
        ]);
        if (active)
          viewer = window.pannellum.viewer(box.current, {
            type: "equirectangular",
            panorama: url,
            autoLoad: true,
            escapeHTML: true,
          });
      })
      .catch(() => {
        if (active)
          set(
            "Cannot open this image. A CORS-enabled 2:1 panorama is required.",
          );
      });
    return () => {
      active = false;
      viewer?.destroy();
    };
  }, [url]);
  return error ? <p>{error}</p> : <div style={{ height: 380 }} ref={box} />;
}
export default function Tour({ p }) {
  const [zoom, set] = useState(1),
    [open, toggle] = useState(false);
  return (
    <>
      {p.floorPlan && (
        <details>
          <summary>Explore floor plan</summary>
          <label>
            Zoom
            <input
              type="range"
              min="1"
              max="4"
              step=".25"
              value={zoom}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <div style={{ overflow: "auto", maxHeight: 450 }}>
            <img
              loading="lazy"
              style={{ width: zoom * 100 + "%", maxWidth: "none" }}
              alt="Floor plan"
              src={p.floorPlan}
            />
          </div>
        </details>
      )}
      {p.panoramaUrl && (
        <>
          <button className="btn" onClick={() => toggle(!open)}>
            {open ? "Close" : "Open"} 360° tour
          </button>
          {open && <Panorama url={p.panoramaUrl} />}
        </>
      )}
    </>
  );
}
