import { useParams, useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { useSession, useData } from "../context/AuthContext";
import PropertyForm from "../components/PropertyForm";
function Form({ p }) {
  const go = useNavigate(),
    { toast } = useSession();
  async function submit(body) {
    const { data } = await (p
      ? api.updateProperty(p._id, body)
      : api.createProperty(body));
    toast("Listing saved");
    go("/properties/" + data._id);
  }
  return (
    <div className="panel">
      <h1>{p ? "Edit" : "Add"} property</h1>
      <PropertyForm
        initial={p}
        onSubmit={submit}
        onCancel={() => go(p ? "/properties/" + p._id : "/dashboard")}
      />
    </div>
  );
}
function Edit({ id }) {
  const { data, error } = useData(id),
    { user } = useSession();
  if (!data) return <p>{error || "Loading…"}</p>;
  return user.role === "admin" || data.owner === user._id ? (
    <Form p={data} />
  ) : (
    <p>You cannot edit this property.</p>
  );
}
export default function Editor() {
  const { id } = useParams();
  return id ? <Edit id={id} /> : <Form />;
}
