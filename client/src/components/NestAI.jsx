import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { Mic, X } from "lucide-react";
import { structured } from "../utils/locations";
import { request } from "../api/client";
import { CompareButton } from "../context/Collections";
import { formatPrice } from "../constants";
const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
export default function NestAI() {
  const [open, toggle] = useState(false),
    [query, set] = useState(""),
    [results, list] = useState([]),
    [status, say] = useState(""),
    voice = useRef(),
    seq = useRef(0),
    loc = useLocation();
  useEffect(() => {
    const show = () => toggle(true);
    window.addEventListener("nest-assist", show);
    return () => window.removeEventListener("nest-assist", show);
  }, []);
  useEffect(() => {
    toggle(false);
  }, [loc]);
  useEffect(
    () => () => {
      voice.current?.abort();
    },
    [open],
  );
  async function find(term) {
    const token = ++seq.current;
    const compare = term.match(
      /^compare(?: properties)?(?: in)? (.+?) and (.+?)[?.]?$/i,
    );
    const filters = compare
      ? compare.slice(1).map((search) => ({ search }))
      : [structured(term)];
    say("Searching…");
    list([]);
    try {
      const groups = await Promise.all(
        filters.map(async (f) => {
          const qs = new URLSearchParams(f).toString();
          const { data, count } = await request("/properties?limit=6&" + qs);
          return {
            qs,
            data,
            count,
            label: Object.values(f).filter(Boolean).join(" · "),
          };
        }),
      );
      if (token === seq.current) {
        list(groups);
        say(
          "Matches use listing text and filters. Bedrooms are a minimum. Proximity is unverified.",
        );
      }
    } catch (e) {
      if (token === seq.current) say(e.message);
    }
  }
  function listen() {
    try {
      voice.current?.abort();
      const mic = (voice.current = new Speech());
      mic.lang = "en-IN";
      mic.onresult = (e) => {
        const term = e.results[0][0].transcript;
        set(term);
        find(term);
      };
      mic.onerror = () => say("Voice unavailable. Type a search instead.");
      mic.start();
      say("Listening…");
    } catch {
      say("Type a search instead.");
    }
  }
  return (
    <aside className="nest-ai">
      {open && (
        <section className="panel" aria-label="NestAI">
          <div className="row between">
            <h2>NestAI</h2>
            <button aria-label="Close assistant" onClick={() => toggle(false)}>
              <X />
            </button>
          </div>
          <p>What are you looking for?</p>
          {[
            "3 BHK in Hyderabad under 80 lakhs",
            "Residential lands near Shamshabad",
            "Compare Gachibowli and Kondapur",
          ].map((t) => (
            <button
              className="example"
              key={t}
              onClick={() => {
                set(t);
                find(t);
              }}
            >
              {t}
            </button>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              find(query);
            }}
          >
            <input
              aria-label="Ask NestAI"
              autoFocus
              required
              value={query}
              onChange={(e) => set(e.target.value)}
              placeholder="Describe your ideal home"
            />
            <div className="row">
              <button className="btn primary">Find properties</button>
              {Speech && (
                <button type="button" className="btn" onClick={listen}>
                  <Mic size={16} /> Speak
                </button>
              )}
            </div>
          </form>
          <small role="status">{status}</small>
          {results.map(({ qs, label, data, count }, i) => (
            <section key={i}>
              <h3>
                {label} · {count} {count === 1 ? "match" : "matches"}
              </h3>
              {data.map((p) => (
                <div key={p._id}>
                  <Link to={"/properties/" + p._id}>
                    {p.title} · {formatPrice(p.price, p.listingType)}
                  </Link>{" "}
                  <CompareButton id={p._id} />
                </div>
              ))}
              {count > 0 && (
                <Link to={"/properties?" + qs}>View all matches →</Link>
              )}
            </section>
          ))}
        </section>
      )}
      <button
        className="ai-button"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        <img src="/nestledger.svg" width="30" alt="" /> NestAI
      </button>
    </aside>
  );
}
