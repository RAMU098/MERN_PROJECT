import { useState } from "react";
import { createPortal } from "react-dom";
import { MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import Modal from "./Modal";
import PropertyMap from "./PropertyMap";
import { pictures, Photo } from "./PropertyCard";
import { formatPrice } from "../constants";
import { address } from "../utils/locations";
export default function LocationLink({ p }) {
  const [open, set] = useState(false);
  return (
    <>
      <button
        type="button"
        className="location-link"
        aria-label={"Map for " + p.title}
        onClick={() => set(true)}
      >
        <MapPin size={16} /> {[p.locality, p.city].filter(Boolean).join(", ")} ↗
      </button>
      {open &&
        createPortal(
          <Modal onClose={() => set(false)} title="Property location">
            <div className="map-preview">
              <Photo
                src={pictures(p)[0]}
                alt={"Representative view of " + p.title}
              />
              <div>
                <h3>{p.title}</h3>
                <p>{address(p)}</p>
                <b>{formatPrice(p.price, p.listingType)}</b>
              </div>
            </div>
            <PropertyMap p={p} />
            <Link
              to={"/properties/" + p._id}
              className="btn primary"
              onClick={() => set(false)}
            >
              View Details
            </Link>
          </Modal>,
          document.body,
        )}
    </>
  );
}
