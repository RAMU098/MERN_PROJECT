import { useEffect, useId, useRef, useState } from "react";
import { request } from "../api/client";
import { load } from "./PropertyMap";
import { key, recent } from "../utils/locations";
export default function LocationInput({
  onPlace,
  onChange,
  value,
  property = false,
  destination = false,
  ...props
}) {
  const id = useId(),
    [raw, set] = useState(""),
    [active, focus] = useState(false),
    [local, list] = useState([]),
    [predictions, places] = useState([]),
    token = useRef(),
    sequence = useRef(0);
  const term = value ?? raw;
  useEffect(() => {
    if (!active) return;
    let live = true;
    const t = setTimeout(async () => {
      request("/properties/suggestions?q=" + encodeURIComponent(term))
        .then((r) => live && list(r.data))
        .catch(() => {});
      if (!key || term.trim().length < 3) {
        places([]);
        return;
      }
      try {
        const g = await load(),
          api = await g.importLibrary("places");
        token.current ??= new api.AutocompleteSessionToken();
        const { suggestions } =
          await api.AutocompleteSuggestion.fetchAutocompleteSuggestions({
            input: term,
            sessionToken: token.current,
          });
        if (live)
          places(suggestions.map((s) => s.placePrediction).filter(Boolean));
      } catch {
        if (live) places([]);
      }
    }, 240);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [term, active]);
  function write(text) {
    set(text);
    onChange?.({ target: { value: text, name: props.name } });
  }
  async function change(e) {
    const n = ++sequence.current,
      text = e.target.value;
    const match = predictions.find((p) => p.text.toString() === text);
    write(text);
    if (!match) return;
    const place = match.toPlace();
    token.current = null;
    try {
      await place.fetchFields({
        fields: [
          "addressComponents",
          "location",
          "formattedAddress",
          "displayName",
        ],
      });
      if (sequence.current !== n) return;
      const part = (t) =>
        place.addressComponents?.find((c) => c.types.includes(t))?.longText;
      const city =
        part("locality") ||
        part("administrative_area_level_2") ||
        place.displayName;
      const locality = part("sublocality_level_1") || part("neighborhood");
      const fields = {
        city,
        locality: locality || "",
        address: place.formattedAddress || text,
        state: part("administrative_area_level_1") || "",
        country: part("country") || "",
        postalCode: part("postal_code") || "",
        latitude: String(place.location.lat()),
        longitude: String(place.location.lng()),
      };
      write(destination ? fields.address : city);
      onPlace?.(fields);
    } catch {
      if (sequence.current === n) write(text.split(",")[0]);
    }
  }
  return (
    <>
      <input
        {...props}
        value={term}
        list={id}
        autoComplete="off"
        onChange={change}
        onFocus={() => focus(true)}
        onBlur={(e) => {
          focus(false);
          props.onBlur?.(e);
        }}
      />
      <datalist id={id}>
        {!property &&
          !destination &&
          recent().map((v) => (
            <option key={"r" + v} value={v}>
              Recent
            </option>
          ))}
        {local.map((v) => (
          <option key={"l" + v} value={v}>
            {term ? "NestLedger" : "Popular city"}
          </option>
        ))}
        {predictions.map((v) => (
          <option key={v.placeId} value={v.text.toString()}>
            Google Maps
          </option>
        ))}
      </datalist>
    </>
  );
}
