import { useState, useEffect } from "react";
export default function Install() {
  const [online, set] = useState(navigator.onLine),
    [prompt, save] = useState();
  useEffect(() => {
    const sync = () => {
      set(navigator.onLine);
      if (navigator.onLine)
        navigator.serviceWorker?.controller?.postMessage("catalogue");
    };
    const offer = (e) => {
      e.preventDefault();
      save(e);
    };
    window.addEventListener("beforeinstallprompt", offer);
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    if (import.meta.env.PROD && "serviceWorker" in navigator)
      navigator.serviceWorker
        .register("/sw.js")
        .then(() => navigator.serviceWorker.ready)
        .then((r) => r.active?.postMessage("catalogue"))
        .catch(() => {});
    return () => {
      window.removeEventListener("beforeinstallprompt", offer);
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  return (
    <>
      {!online && (
        <div className="offline-bar" role="status">
          Offline · Changes require a connection
        </div>
      )}
      {prompt && (
        <button
          className="btn"
          onClick={() => {
            prompt.prompt();
            save(null);
          }}
        >
          Install NestLedger
        </button>
      )}
    </>
  );
}
