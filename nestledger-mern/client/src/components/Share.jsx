import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
export default function Share({ ids }) {
  const [open, toggle] = useState(false),
    [status, set] = useState("");
  const url =
    location.origin +
    (ids.length === 1
      ? "/properties/" + ids[0]
      : "/properties?ids=" + ids.join(","));
  if (!ids.length) return null;
  return (
    <details className="panel" onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary>
        Share public {ids.length === 1 ? "listing" : "collection"} · QR code
      </summary>
      {open && (
        <>
          <p>
            Only public listing links are included. Private notes and documents
            stay private.
          </p>
          <QRCodeSVG value={url} size={165} marginSize={4} />
          <input
            aria-label="Public link"
            readOnly
            value={url}
            onFocus={(e) => e.target.select()}
          />
          <button
            className="btn"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url);
                set("Copied");
              } catch {
                set("Select the link to copy it manually");
              }
            }}
          >
            Copy link
          </button>
          {status}
        </>
      )}
    </details>
  );
}
