import Share from "../components/Share";
import { Link } from "react-router-dom";
import { useCollections, CompareButton } from "../context/Collections";
import { useData } from "../context/AuthContext";
import { Grid, pictures, Photo } from "../components/PropertyCard";
import { formatPrice } from "../constants";
import LocationLink from "../components/LocationLink";
function Results({ ids, recent }) {
  const { data, error } = useData(null, "ids=" + ids.join(","));
  if (!data) return <p>{error || "Loading…"}</p>;
  const items = ids.map((id) => data.find((p) => p._id === id)).filter(Boolean);
  if (recent) return <Grid items={items} />;
  return (
    <div className="panel comparison">
      <table>
        <thead>
          <tr>
            <th>Property</th>
            {items.map((p) => (
              <th key={p._id}>
                <Link to={"/properties/" + p._id}>
                  <Photo src={pictures(p)[0]} alt={p.title} />
                  {p.title}
                </Link>
                <br />
                <CompareButton id={p._id} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Object.entries({
            Price: (p) => formatPrice(p.price, p.listingType),
            Location: (p) => p.city,
            "Map location": (p) => <LocationLink p={p} />,
            "₹ per ft²": (p) => (p.area ? (p.price / p.area).toFixed(2) : null),
            "₹ per yd²": (p) =>
              p.area && p.propertyType === "Plot"
                ? ((p.price * 9) / p.area).toFixed(2)
                : null,
            Parking: (p) => p.parking,
            Infrastructure: (p) => p.nearbyInfrastructure,
            Type: (p) => p.propertyType,
            Status: (p) => p.availability,
            "Area (ft²)": (p) => p.area,
            Bedrooms: (p) => p.bedrooms,
            Bathrooms: (p) => p.bathrooms,
            Furnishing: (p) => p.furnishing,
            Land: (p) => p.landCategory,
            Features: (p) => p.amenities?.join(", "),
            Source: (p) => (p.demo ? "Demo" : "Listing"),
          }).map(([k, get]) => (
            <tr
              key={k}
              className={
                k !== "Map location" && new Set(items.map(get)).size > 1
                  ? "diff"
                  : ""
              }
            >
              <th>{k}</th>
              {items.map((p) => (
                <td key={p._id}>{get(p) ?? "—"}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export default function Collection({ recent = false }) {
  const store = useCollections(),
    ids = recent ? store.history : store.ids;
  return (
    <>
      <h1>{recent ? "Recently viewed" : "Compare properties"}</h1>
      <div className="row collection-actions">
        <Link className="btn" to="/properties">
          Browse listings
        </Link>
        {ids.length > 0 && (
          <button className="btn" onClick={() => store.clear(recent)}>
            Clear all
          </button>
        )}
      </div>
      {!recent && <Share ids={ids} />}
      {ids.length ? (
        <Results ids={ids} recent={recent} />
      ) : (
        <div className="state-box">
          {recent
            ? "Open a listing to see it here."
            : "Choose up to three listings to compare."}
        </div>
      )}
    </>
  );
}
