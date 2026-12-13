import { Link, useNavigate, useLocation } from "react-router-dom";
import { Heart, BedDouble, Bath, Maximize2, ArrowUpRight } from "lucide-react";
import { motion } from "framer-motion";
import { useSession } from "../context/AuthContext";
import { formatPrice } from "../constants";
import { CompareButton } from "../context/Collections";
import LocationLink from "./LocationLink";
export const photo = (i) => "/images/" + i + ".jpg";
export function isDemo(p) {
  return p.demo || (!p.owner && p.contact?.email?.endsWith("@example.test"));
}
export function pictures(p) {
  const urls = [p.imageUrl, ...(p.images || [])].filter(Boolean);
  if (urls.length) return [...new Set(urls)];
  const first = {
    Villa: p.availability === "Sold" ? 7 : 0,
    Apartment: p.city === "Pune" ? (p.bedrooms === 1 ? 6 : 5) : 1,
    House: 11,
    Commercial: 3,
    Plot: 4,
    Studio: 6,
  }[p.propertyType];
  const index = p.city.length % 3;
  return (
    p.propertyType === "Plot"
      ? [
          [4, 9, 8],
          [9, 4, 8],
          [8, 9, 4],
        ][index]
      : p.propertyType === "Commercial"
        ? [3, 10]
        : [first, first === 5 ? 1 : 5, first === 6 ? 7 : 6]
  ).map(photo);
}
export function sources(src) {
  return /^\/images\/\d+\.jpg$/.test(src)
    ? [640, 1280, 1800]
        .map((w) => src.replace(".jpg", "-" + w + ".webp") + " " + w + "w")
        .join(", ")
    : undefined;
}
export function Photo({ src, ...props }) {
  return (
    <img
      srcSet={sources(src)}
      sizes="(max-width:680px) 95vw, 40vw"
      decoding="async"
      {...props}
      src={src}
      onError={(e) => {
        if (e.currentTarget.getAttribute("src") === photo(2)) return;
        e.currentTarget.removeAttribute("srcset");
        e.currentTarget.src = photo(2);
        e.currentTarget.alt = "Representative home";
        e.currentTarget.closest("figure")?.classList.add("fallback");
      }}
    />
  );
}
export function Favorite({ p }) {
  const { user, account, toast } = useSession(),
    go = useNavigate(),
    loc = useLocation();
  const saved = user?.saved.includes(p._id);
  async function toggle() {
    if (!user)
      return go("/login", { state: { from: loc.pathname + loc.search } });
    try {
      await account("saved/" + p._id, { saved: !saved }, "PUT");
      toast(saved ? "Removed from saved" : "Property saved");
    } catch (e) {
      toast(e.message);
    }
  }
  return (
    <motion.button
      whileTap={{ scale: 0.75 }}
      className="heart"
      aria-label={saved ? "Unsave property" : "Save property"}
      aria-pressed={!!saved}
      onClick={toggle}
    >
      <Heart size={19} fill={saved ? "currentColor" : "none"} />
    </motion.button>
  );
}
export function Specs({ p }) {
  return (
    <div className="row specs">
      {p.bedrooms != null && (
        <span>
          <BedDouble />
          {p.bedrooms} beds
        </span>
      )}
      {p.bathrooms != null && (
        <span>
          <Bath />
          {p.bathrooms} baths
        </span>
      )}
      {p.area && (
        <span>
          <Maximize2 />
          {p.area.toLocaleString("en-IN")} ft²
        </span>
      )}
      {p.landCategory && <span>{p.landCategory}</span>}
    </div>
  );
}
export function Grid({ items }) {
  return items.length ? (
    <div className="grid">
      {items.map((p) => (
        <PropertyCard key={p._id} property={p} />
      ))}
    </div>
  ) : (
    <p className="state-box">No properties here yet.</p>
  );
}
export default function PropertyCard({ property: p }) {
  const to = "/properties/" + p._id;
  return (
    <article className="listing">
      <figure
        onClick={(e) => {
          if (
            !e.currentTarget.closest("main")?.querySelector(".gallery") &&
            e.target.tagName === "IMG" &&
            !matchMedia("(prefers-reduced-motion: reduce)").matches
          )
            e.currentTarget.style.viewTransitionName = "listing-photo";
        }}
        onMouseLeave={(e) => (e.currentTarget.style.viewTransitionName = "")}
      >
        <Link
          viewTransition={
            !matchMedia("(prefers-reduced-motion: reduce)").matches
          }
          to={to}
        >
          <Photo src={pictures(p)[0]} loading="lazy" alt={p.title} />
        </Link>
        <span>
          For {p.listingType}
          {isDemo(p) ? " · Demo" : ""}
        </span>
        <Favorite p={p} />
      </figure>
      <div>
        <small>
          {p.propertyType} · {p.availability}
          {!p.imageUrl && !p.images?.length ? " · Representative photo" : ""}
        </small>
        <h3>
          <Link
            viewTransition={
              !matchMedia("(prefers-reduced-motion: reduce)").matches
            }
            to={to}
          >
            {p.title}
          </Link>
        </h3>
        <p>
          <LocationLink p={p} />
        </p>
        <Specs p={p} />
        <CompareButton id={p._id} />
        <div className="row between">
          <strong>{formatPrice(p.price, p.listingType)}</strong>
          <Link
            viewTransition={
              !matchMedia("(prefers-reduced-motion: reduce)").matches
            }
            to={to}
          >
            View Details <ArrowUpRight size={15} />
          </Link>
        </div>
      </div>
    </article>
  );
}
