import { PROPERTY_TYPES, LISTING_TYPES } from "../constants";
import LocationInput from "./LocationInput";
import { structured, remember } from "../utils/locations";
export function Select({ name, label, options, value, onChange }) {
  return (
    <label>
      {label}
      <select name={name} value={value} onChange={onChange}>
        <option value="">Any</option>
        {options.map((t) => (
          <option key={t}>{t}</option>
        ))}
      </select>
    </label>
  );
}
export default function FilterBar({ query, set, fixed }) {
  const land =
    fixed.propertyType === "Plot" ||
    query.get("propertyType") === "Plot" ||
    !!query.get("landCategory");
  function change(e) {
    const { name, value } = e.target;
    const next = new URLSearchParams(query);
    next.delete("page");
    if (name === "propertyType" || name === "landCategory") {
      for (const k of [
        "bedrooms",
        "bathrooms",
        "furnishing",
        "roadWidth",
        "facing",
      ])
        next.delete(k);
      if (name === "propertyType" && value !== "Plot")
        next.delete("landCategory");
      if (name === "landCategory" && value) next.set("propertyType", "Plot");
    }
    if (value) next.set(name, value);
    else next.delete(name);
    set(next, { replace: true });
  }
  const props = (name) => ({
    name,
    value: query.get(name) || "",
    onChange: change,
  });
  return (
    <div className="filters panel">
      <label>
        Location or title
        <LocationInput
          {...props("search")}
          placeholder="Search listings"
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              remember(e.target.value);
              set({
                ...Object.fromEntries(query),
                ...structured(e.target.value),
                page: "1",
              });
            }
          }}
        />
      </label>
      {[
        ["propertyType", "Property type", PROPERTY_TYPES],
        ["listingType", "Listing type", LISTING_TYPES],
        ["availability", "Availability", ["Available", "Sold", "Rented"]],
        [
          "landCategory",
          "Land category",
          ["Residential", "Commercial", "Agricultural", "Industrial"],
        ],
      ].map(
        ([k, label, options]) =>
          !fixed[k] && (
            <Select key={k} {...props(k)} label={label} options={options} />
          ),
      )}
      {[
        ["minPrice", "Min price ₹"],
        ["maxPrice", "Max price ₹"],
        ["minArea", "Min area (ft²)"],
        ["maxArea", "Max area (ft²)"],
        ...(land
          ? [["roadWidth", "Min road width (ft)"]]
          : [
              ["bedrooms", "Min bedrooms"],
              ["bathrooms", "Min bathrooms"],
            ]),
      ].map(([k, label]) => (
        <label key={k}>
          {label}
          <input type="number" min="0" {...props(k)} />
        </label>
      ))}
      <label>
        Amenity
        <input {...props("amenity")} placeholder="e.g. Parking" />
      </label>
      {land ? (
        <label>
          Facing
          <input {...props("facing")} />
        </label>
      ) : (
        <Select
          {...props("furnishing")}
          label="Furnishing"
          options={["Furnished", "Semi-furnished", "Unfurnished"]}
        />
      )}
      <label>
        Sort
        <select {...props("sort")}>
          <option value="">Newest</option>
          <option value="priceAsc">Price ↑</option>
          <option value="priceDesc">Price ↓</option>
        </select>
      </label>
      <button className="btn" onClick={() => set({})}>
        Clear filters
      </button>
    </div>
  );
}
