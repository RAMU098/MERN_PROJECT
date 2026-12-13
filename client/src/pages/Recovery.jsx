import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useParams } from "react-router-dom";
import { request } from "../api/client";
export default function Recovery() {
  const { token } = useParams(),
    {
      register,
      handleSubmit,
      formState: { isSubmitting },
    } = useForm();
  const [done, set] = useState(false),
    [error, fail] = useState("");
  async function submit(data) {
    try {
      await request(
        "/account/" + (token ? "reset-password" : "forgot-password"),
        { method: "POST", body: { ...data, token } },
      );
      set(true);
    } catch (e) {
      fail(e.message);
    }
  }
  return (
    <section className="panel recovery">
      <h1>{token ? "New password" : "Forgot password?"}</h1>
      {done ? (
        <p role="status">
          {token
            ? "Password changed. Log in again."
            : "If your address has a password account, look for a reset link in your inbox."}
        </p>
      ) : (
        <form className="stack" onSubmit={handleSubmit(submit)}>
          {token ? (
            <label>
              New password
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                {...register("password")}
              />
            </label>
          ) : (
            <label>
              Email
              <input type="email" required {...register("email")} />
            </label>
          )}
          {error && <p role="alert">{error}</p>}
          <button disabled={isSubmitting} className="btn primary">
            {token ? "Change password" : "Send reset link"}
          </button>
        </form>
      )}
      <Link to="/login">Back to login</Link>
    </section>
  );
}
