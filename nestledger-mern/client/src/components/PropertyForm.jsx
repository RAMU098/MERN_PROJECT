import { draft } from "../utils/description.mjs";
import { useState } from "react";
import {
  PROPERTY_TYPES,
  LISTING_TYPES,
  STATUS_BY_LISTING,
} from "../constants.js";

import LocationInput from "./LocationInput";
const numeric = {
  floorNumber: "Floor number",
  totalFloors: "Total floors",
  bedrooms: "Bedrooms",
  bathrooms: "Bathrooms",
  area: "Area (sq ft)",
  latitude: "Latitude",
  longitude: "Longitude",
  roadWidth: "Road width (ft)",
};
const extras = {
  address: "Public address",
  locality: "Locality",
  state: "State",
  country: "Country",
  postalCode: "Postal code",
  contactMode: "Publish contact details",
  ...numeric,
  furnishing: "Furnishing",
  roomNames: "Room names in photo order, comma separated",
  panoramaUrl: "360° panorama URL (2:1 equirectangular only)",
  floorPlan: "Floor plan image URL",
  nearbyInfrastructure: "Nearby infrastructure",
  parking: "Parking",
  dimensions: "Plot dimensions",
  facing: "Facing",
  approval: "Approval information (unverified)",
  landCategory: "Land category",
  images: "Gallery URLs (one per line)",
  amenities: "Amenities (comma separated)",
};
const plot = ["landCategory", "roadWidth", "approval", "dimensions", "facing"];
const BLANK = {
  title: "",
  description: "",
  city: "",
  propertyType: "Apartment",
  listingType: "Rent",
  price: "",
  availability: "Available",
  imageUrl: "",
  contactName: "",
  contactPhone: "",
  contactEmail: "",
};

// Turn a stored listing into flat form values (every value is a string).
const fromProperty = (p) => ({
  title: p.title,
  description: p.description,
  city: p.city,
  propertyType: p.propertyType,
  listingType: p.listingType,
  price: String(p.price),
  availability: p.availability,
  imageUrl: p.imageUrl || "",
  contactName: p.contact.name,
  contactPhone: p.contact.phone,
  contactEmail: p.contact.email,
});

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[\d\s-]{7,20}$/;

function check(v) {
  const e = {};
  if (!v.title.trim()) e.title = "Enter a title";
  if (!v.description.trim()) e.description = "Enter a short description";
  if (!v.city.trim()) e.city = "Enter a city";
  const price = Number(v.price);
  if (v.price.trim() === "" || !Number.isFinite(price) || price <= 0)
    e.price = "Enter a price above 0";
  if (v.imageUrl.trim()) {
    try {
      if (!/^https?:$/.test(new URL(v.imageUrl.trim()).protocol))
        throw new Error();
    } catch {
      e.imageUrl = "Enter a valid http or https URL";
    }
  }
  if (!v.contactName.trim()) e.contactName = "Enter a contact name";
  if (!PHONE.test(v.contactPhone.trim()))
    e.contactPhone = "Enter a valid phone number";
  if (!EMAIL.test(v.contactEmail.trim()))
    e.contactEmail = "Enter a valid email address";
  return e;
}

// Server field names -> form field names
const SERVER_FIELD = {
  "contact.name": "contactName",
  "contact.phone": "contactPhone",
  "contact.email": "contactEmail",
};

// Defined OUTSIDE the form component so React keeps the same input element between keystrokes
// (an inner component would be re-created on every render and the input would lose focus).
function Field({ name, label, error, children, className = "" }) {
  return (
    <div className={`field ${className}`}>
      <label htmlFor={`pf-${name}`}>{label}</label>
      {children}
      {error && (
        <p className="field-error" id={`pf-${name}-err`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

// Reusable for both "add" (initial = null) and "edit" (initial = a listing).
// The parent mounts a fresh copy each time the dialog opens, so values never leak between sessions.
export default function PropertyForm({ initial = null, onSubmit, onCancel }) {
  const isEdit = Boolean(initial);
  const [values, setValues] = useState(() => ({
    ...(initial ? fromProperty(initial) : BLANK),
    ...Object.fromEntries(
      Object.keys(extras).map((k) => [
        k,
        Array.isArray(initial?.[k])
          ? initial[k].join(k === "images" ? "\n" : ", ")
          : String(initial?.[k] ?? ""),
      ]),
    ),
  }));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const allowed = STATUS_BY_LISTING[values.listingType];

  const update = (name, value) => {
    setValues((prev) => {
      const next = { ...prev, [name]: value };
      if (
        [
          "address",
          "locality",
          "city",
          "country",
          "state",
          "postalCode",
        ].includes(name) &&
        prev[name] !== value
      ) {
        next.latitude = "";
        next.longitude = "";
      }

      // Keep status compatible: a Sale can't stay "Rented" and a Rent can't stay "Sold"
      if (
        name === "listingType" &&
        !STATUS_BY_LISTING[value].includes(next.availability)
      )
        next.availability = "Available";
      return next;
    });
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };
  const on = (name) => (e) => update(name, e.target.value);

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;
    setFormError("");
    const found = check(values);
    setErrors(found);
    if (Object.keys(found).length) {
      document.getElementById(`pf-${Object.keys(found)[0]}`)?.focus();
      return;
    }
    const payload = {
      title: values.title,
      description: values.description,
      city: values.city,
      propertyType: values.propertyType,
      listingType: values.listingType,
      price: Number(values.price),
      availability: values.availability,
      imageUrl: values.imageUrl,
      contact: {
        name: values.contactName,
        phone: values.contactPhone,
        email: values.contactEmail,
      },
    };
    for (const key of Object.keys(extras)) {
      const value = values[key].trim();
      payload[key] = ["images", "amenities"].includes(key)
        ? value
            .split(key === "images" ? "\n" : ",")
            .map((v) => v.trim())
            .filter(Boolean)
        : !value || (plot.includes(key) && values.propertyType !== "Plot")
          ? null
          : key in numeric
            ? Number(value)
            : value;
    }
    if (values.propertyType === "Plot")
      payload.furnishing =
        payload.floorNumber =
        payload.totalFloors =
        payload.parking =
        payload.bedrooms =
        payload.bathrooms =
          null;
    setSubmitting(true);
    try {
      await onSubmit(payload);
    } catch (err) {
      // Show server-side field errors next to the fields; keep what the person typed.
      const fieldErrors = {};
      (err.details || []).forEach((d) => {
        fieldErrors[SERVER_FIELD[d.field] || d.field] = d.message;
      });
      setErrors(fieldErrors);
      setFormError(err.message);
      setSubmitting(false);
    }
  }

  const aria = (name) => ({
    id: `pf-${name}`,
    "aria-invalid": !!errors[name],
    "aria-describedby": errors[name] ? `pf-${name}-err` : undefined,
  });

  return (
    <form onSubmit={handleSubmit} noValidate className="form-grid">
      {formError && (
        <div className="banner error span-3" role="alert">
          {formError}
        </div>
      )}
      <Field error={errors.title} name="title" label="Title" className="span-2">
        <input
          {...aria("title")}
          value={values.title}
          onChange={on("title")}
          maxLength={120}
          placeholder="3 BHK with lake view"
        />
      </Field>
      <Field error={errors.city} name="city" label="City">
        <LocationInput
          property
          onPlace={(fields) => setValues((old) => ({ ...old, ...fields }))}
          {...aria("city")}
          value={values.city}
          onChange={on("city")}
          maxLength={60}
          placeholder="Pune"
        />
      </Field>
      <Field
        error={errors.propertyType}
        name="propertyType"
        label="Property type"
      >
        <select
          {...aria("propertyType")}
          value={values.propertyType}
          onChange={on("propertyType")}
        >
          {PROPERTY_TYPES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </Field>
      <Field error={errors.listingType} name="listingType" label="Listing type">
        <select
          {...aria("listingType")}
          value={values.listingType}
          onChange={on("listingType")}
        >
          {LISTING_TYPES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </Field>
      <Field
        error={errors.availability}
        name="availability"
        label="Availability"
      >
        <select
          {...aria("availability")}
          value={values.availability}
          onChange={on("availability")}
        >
          {allowed.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </Field>
      <Field
        error={errors.price}
        name="price"
        label={
          values.listingType === "Rent" ? "Monthly rent (₹)" : "Sale price (₹)"
        }
      >
        <input
          {...aria("price")}
          type="number"
          min="1"
          inputMode="numeric"
          value={values.price}
          onChange={on("price")}
          placeholder="45000"
        />
      </Field>
      <Field
        error={errors.imageUrl}
        name="imageUrl"
        label="Image URL (optional)"
        className="span-2"
      >
        <input
          {...aria("imageUrl")}
          type="url"
          value={values.imageUrl}
          onChange={on("imageUrl")}
          maxLength={500}
          placeholder="https://example.com/photo.jpg"
        />
      </Field>
      <button
        type="button"
        className="btn"
        onClick={() => {
          if (
            !values.description ||
            window.confirm("Replace the description with an editable draft?")
          )
            setValues({ ...values, description: draft(values) });
        }}
      >
        Draft from listing details
      </button>
      <Field
        error={errors.description}
        name="description"
        label="Description"
        className="span-3"
      >
        <textarea
          {...aria("description")}
          rows={3}
          value={values.description}
          onChange={on("description")}
          maxLength={2000}
          placeholder="What makes this place worth a visit?"
        />
      </Field>
      {Object.entries(extras)
        .filter(([k]) =>
          plot.includes(k)
            ? values.propertyType === "Plot"
            : values.propertyType !== "Plot" ||
              ![
                "bedrooms",
                "bathrooms",
                "floorNumber",
                "totalFloors",
                "furnishing",
                "parking",
              ].includes(k),
        )
        .map(([k, label]) => {
          const props = { ...aria(k), value: values[k], onChange: on(k) };
          return (
            <Field name={k} key={k} error={errors[k]} label={label}>
              {k === "contactMode" ? (
                <select {...props}>
                  <option value="">Private (inbox only)</option>
                  {["Email", "Call", "Call and WhatsApp", "All"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              ) : k === "landCategory" || k === "furnishing" ? (
                <select {...props}>
                  <option value="">Choose</option>
                  {(k === "furnishing"
                    ? ["Furnished", "Semi-furnished", "Unfurnished"]
                    : [
                        "Residential",
                        "Agricultural",
                        "Commercial",
                        "Industrial",
                      ]
                  ).map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              ) : k === "images" ? (
                <textarea {...props} />
              ) : (
                <input
                  {...props}
                  type={k in numeric ? "number" : "text"}
                  step="any"
                />
              )}
            </Field>
          );
        })}
      <Field error={errors.contactName} name="contactName" label="Contact name">
        <input
          {...aria("contactName")}
          value={values.contactName}
          onChange={on("contactName")}
          maxLength={80}
          placeholder="Asha Rao"
        />
      </Field>
      <Field
        error={errors.contactPhone}
        name="contactPhone"
        label="Contact phone"
      >
        <input
          {...aria("contactPhone")}
          type="tel"
          value={values.contactPhone}
          onChange={on("contactPhone")}
          maxLength={20}
          placeholder="+91 90000 01234"
        />
      </Field>
      <Field
        error={errors.contactEmail}
        name="contactEmail"
        label="Contact email"
      >
        <input
          {...aria("contactEmail")}
          type="email"
          value={values.contactEmail}
          onChange={on("contactEmail")}
          maxLength={120}
          placeholder="asha@example.test"
        />
      </Field>
      <p className="hint span-3">
        Your contact name and listing location are public. All enables email,
        calls and WhatsApp. Use a country code for WhatsApp.
      </p>
      <div className="actions span-3">
        <button
          type="button"
          className="btn"
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </button>
        <button type="submit" className="btn primary" disabled={submitting}>
          {submitting ? "Saving…" : isEdit ? "Save changes" : "Add listing"}
        </button>
      </div>
    </form>
  );
}
