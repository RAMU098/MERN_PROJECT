import { Link, useSearchParams } from "react-router-dom";
import { useSession, useData } from "../context/AuthContext";
import { Activity } from "../components/Activity";
import ResultsMap from "../components/ResultsMap";
import { Grid } from "../components/PropertyCard";
import FilterBar from "../components/FilterBar";
import { CardSkeletons, ErrorBanner } from "../components/Loader";
import { Personal, SaveSearch, Recommendations } from "../components/Personal";
import { lazy, Suspense } from "react";
const Overview = lazy(() => import("./Overview"));
export default function Dashboard({ page }) {
  const { user } = useSession(),
    [query, set] = useSearchParams();
  const fixed =
    {
      buy: { listingType: "Sale" },
      rent: { listingType: "Rent" },
      lands: { propertyType: "Plot" },
    }[page] || {};
  const params = new URLSearchParams({
    ...Object.fromEntries(query),
    ...fixed,
  });
  params.set("page", query.get("page") || "1");
  params.set("limit", "9");
  params.delete("home");
  params.delete("map");
  params.delete("bounds");
  params.delete("scope");
  if (page === "dashboard" || page === "saved")
    params.set("scope", page === "dashboard" ? "mine" : "saved");
  const view = query.get("view") || "Grid";
  function choose(k, v) {
    const next = new URLSearchParams(query);
    next.set(k, v);
    set(next);
    if (k === "page") window.scrollTo(0, 0);
  }
  const {
    data,
    error,
    reload,
    count,
    available,
    pages,
    page: current,
  } = useData(null, params.toString());
  const items =
    page === "saved" ? data?.filter((p) => user.saved.includes(p._id)) : data;
  return (
    <>
      <div className="row between catalogue-title">
        <h1>
          {
            {
              properties: "All properties",
              buy: "Properties for sale",
              rent: "Properties for rent",
              lands: "Land & plots",
              dashboard:
                user?.role === "admin" ? "Manage properties" : "My properties",
              saved: "Saved properties",
            }[page]
          }
        </h1>
        <Link className="btn primary" to="/properties/new">
          + Add property
        </Link>
      </div>
      {page === "dashboard" && (
        <>
          <Suspense fallback={null}>
            <Overview />
          </Suspense>
          <Personal />
          <Activity />
          <Recommendations />
          <h2 className="my-title">My listings</h2>
        </>
      )}
      <FilterBar {...{ query, set, fixed }} />
      {error ? (
        <ErrorBanner message={error} onRetry={reload} />
      ) : !items ? (
        <CardSkeletons />
      ) : (
        <>
          <div className="row between">
            <p className="result-count">
              {count} results · {available} available
            </p>
            <div className="row">
              {page !== "dashboard" && page !== "saved" && (
                <SaveSearch params={params} />
              )}
              {["Grid", "List", "Map"].map((v) => (
                <button
                  className={"btn " + (v === view ? "primary" : "")}
                  aria-pressed={v === view}
                  key={v}
                  onClick={() => choose("view", v)}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
          {view === "Map" ? (
            <ResultsMap items={items} />
          ) : (
            <div className={view === "List" ? "list-view" : ""}>
              <Grid items={items} />
            </div>
          )}
          {(pages > 1 || current > 1) && (
            <div className="row pagination">
              <button
                className="btn"
                disabled={current === 1}
                onClick={() => choose("page", current - 1)}
              >
                Previous
              </button>
              <span>
                {current} / {pages || 1}
              </span>
              <button
                className="btn"
                disabled={current >= pages}
                onClick={() => choose("page", current + 1)}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}
