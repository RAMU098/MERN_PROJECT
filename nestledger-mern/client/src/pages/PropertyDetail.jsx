import { CompareButton, useCollections } from "../context/Collections";
import { useState, useLayoutEffect } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { useSession, useData } from "../context/AuthContext";
import Tour from "../components/Tour";
import { request, api } from "../api/client";
import { formatPrice } from "../constants";
import Calculator from "../components/Calculator";
import { ContactOwner } from "../components/Activity";
import Gallery from "../components/PropertyGallery";
import Map from "../components/PropertyMap";
import { Specs, Favorite, isDemo } from "../components/PropertyCard";
import ReviewSection from "../components/ReviewSection";
import ConfirmDialog from "../components/ConfirmDialog";
import { ErrorBanner, CardSkeletons } from "../components/Loader";
import Share from "../components/Share";
import ListingTools from "../components/ListingTools";
import { Recommendations } from "../components/Personal";
export default function PropertyDetail() {
  const { id } = useParams(),
    { user, toast } = useSession(),
    go = useNavigate();
  const { data: p, error, reload, replace } = useData(id),
    [confirm, set] = useState(false);
  const { visit } = useCollections();
  useLayoutEffect(() => {
    if (user !== undefined && p?._id) visit(p._id);
  }, [p?._id, visit, user?._id, user === undefined]);
  async function share() {
    try {
      if (navigator.share)
        await navigator.share({ title: p.title, url: location.href });
      else {
        await navigator.clipboard.writeText(location.href);
        toast("Link copied");
      }
    } catch (e) {
      if (e.name !== "AbortError")
        window.prompt("Copy the listing link", location.href);
    }
  }
  if (error) return <ErrorBanner message={error} onRetry={reload} />;
  if (!p) return <CardSkeletons />;
  return (
    <>
      <Gallery p={p} />
      <div className="detail">
        <div>
          <div className="row between">
            <small className="kicker">
              {p.city} · {p.propertyType} for {p.listingType} · {p.availability}
            </small>
            <div className="row">
              <CompareButton id={id} />
              <button onClick={share}>Share</button>
              <Favorite p={p} />
            </div>
          </div>
          <h1>{p.title}</h1>
          <Specs p={p} />
          <p>
            {[
              p.furnishing,
              p.parking,
              p.floorNumber != null
                ? "Floor " +
                  p.floorNumber +
                  (p.totalFloors ? " of " + p.totalFloors : "")
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <Tour p={p} />
          {p.floorPlan && (
            <a
              className="btn"
              href={p.floorPlan}
              target="_blank"
              rel="noreferrer"
            >
              View floor plan ↗
            </a>
          )}
          {p.nearbyInfrastructure && <p>Nearby · {p.nearbyInfrastructure}</p>}
          <p className="prewrap">{p.description}</p>
          {p.amenities?.length > 0 && (
            <p>
              <b>Amenities</b> · {p.amenities.join(" · ")}
            </p>
          )}
          {p.propertyType === "Plot" && (
            <div className="panel">
              {[
                [
                  "Per square yard",
                  p.area &&
                    formatPrice(
                      Math.round((p.price * 9) / p.area),
                      p.listingType,
                    ),
                ],
                ["Dimensions", p.dimensions],
                ["Facing", p.facing],
                ["Road width", p.roadWidth && p.roadWidth + " ft"],
                ["Approval (unverified)", p.approval || "Not supplied"],
              ].map(
                ([k, v]) =>
                  v && (
                    <p key={k}>
                      {k} · {v}
                    </p>
                  ),
              )}
            </div>
          )}
        </div>
        <aside className="panel owner">
          {p.owner && user?._id !== p.owner && (
            <button
              className="btn primary"
              onClick={async () => {
                if (!user) return go("/login");
                try {
                  const t = await request("/conversations/start/" + p._id, {
                    method: "POST",
                  });
                  go("/messages?thread=" + t._id);
                } catch (e) {
                  toast(e.message);
                }
              }}
            >
              Message owner
            </button>
          )}
          <h2>{formatPrice(p.price, p.listingType)}</h2>
          <p>Listing contact · {p.contact.name}</p>
          {isDemo(p) ? (
            <p>Fictional contact · Demo only</p>
          ) : (
            <>
              {p.contact.phone &&
                ["Call", "Call and WhatsApp", "All"].includes(
                  p.contactMode,
                ) && (
                  <p>
                    <a href={"tel:" + p.contact.phone}>Call owner</a>
                  </p>
                )}
              {p.contact.email && ["Email", "All"].includes(p.contactMode) && (
                <p>
                  <a
                    href={
                      "mailto:" +
                      encodeURIComponent(p.contact.email) +
                      "?subject=" +
                      encodeURIComponent(p.title)
                    }
                  >
                    Email inquiry
                  </a>
                </p>
              )}
              {p.contact.phone &&
                ["Call and WhatsApp", "All"].includes(p.contactMode) && (
                  <p>
                    <a
                      href={
                        "https://wa.me/" +
                        p.contact.phone.replace(/\D/g, "") +
                        "?text=" +
                        encodeURIComponent("I am interested in " + p.title)
                      }
                      target="_blank"
                      rel="noreferrer"
                    >
                      WhatsApp inquiry ↗
                    </a>
                  </p>
                )}
            </>
          )}
          {user && (user.role === "admin" || user._id === p.owner) && (
            <div className="row">
              <Link className="btn primary" to={"/properties/" + id + "/edit"}>
                Edit listing
              </Link>
              <button className="btn danger" onClick={() => set(true)}>
                Delete
              </button>
            </div>
          )}
          <ContactOwner p={p} />
        </aside>
      </div>
      <Share ids={[p._id]} />
      <ListingTools p={p} />
      <Calculator p={p} />
      <Map p={p} />
      <ReviewSection propertyId={id} reviews={p.reviews} onAdded={replace} />
      <Recommendations p={p} />
      {confirm && (
        <ConfirmDialog
          title="Delete listing?"
          message={p.title}
          onCancel={() => set(false)}
          onConfirm={async () => {
            await api.deleteProperty(id);
            toast("Listing deleted");
            go("/dashboard");
          }}
        />
      )}
    </>
  );
}
