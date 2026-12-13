import { useState } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";

import { useSession } from "../context/AuthContext";
import { request } from "../api/client";
import Security from "../components/Security";
import GoogleAccess from "../components/GoogleAccess";
export default function Account({ page }) {
  const { user, account, toast } = useSession(),
    go = useNavigate(),
    loc = useLocation();
  const [error, set] = useState(""),
    [busy, wait] = useState(false);
  const [password, confirmPassword] = useState("");
  const [visible, show] = useState(false);
  const profile = page === "profile",
    contact = page === "contact",
    login = page === "login",
    auth = login || page === "register";
  async function submit(e, credential) {
    e?.preventDefault();
    const form = e?.currentTarget,
      body = form && Object.fromEntries(new FormData(form));
    set("");
    wait(true);
    try {
      if (contact) {
        await request("/account/contact", { method: "POST", body });
        form.reset();
        toast("Your message was saved for the team.");
      } else if (profile) {
        await account("me", body, "PATCH");
        toast("Profile updated");
      } else {
        await account(
          credential ? "google" : page,
          credential ? { credential } : body,
        );
        go(loc.state?.from || "/dashboard", { replace: true });
      }
    } catch (err) {
      set(err.message);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="split">
      <img src="/images/5.jpg" alt="Representative home interior" />
      <div>
        <small className="kicker">NestLedger</small>
        <h1>
          {
            {
              about: "About us",
              contact: "Get in touch",
              login: "Welcome back",
              register: "Create an account",
              profile: "Your profile",
            }[page]
          }
        </h1>
        {page === "about" ? (
          <>
            <p>
              NestLedger brings homes, commercial spaces and plots into one
              searchable catalogue. Compare prices in rupees, save a shortlist
              and reach listing contacts directly.
            </p>
            <p>
              Owners can publish listings and update availability. Sample
              properties are fictional. Always check the site and documents
              independently.
            </p>
            <Link className="btn primary" to="/properties">
              Browse properties
            </Link>
          </>
        ) : (
          <>
            <form className="stack" onSubmit={submit}>
              {(profile || page === "register") && (
                <label>
                  Name
                  <input
                    name="name"
                    required
                    maxLength={80}
                    defaultValue={user?.name}
                  />
                </label>
              )}
              <label>
                Email
                <input
                  type="email"
                  name="email"
                  defaultValue={user?.email}
                  disabled={profile}
                  required
                />
              </label>
              {profile && (
                <label>
                  Profile photo URL
                  <input
                    name="avatar"
                    type="url"
                    placeholder="https://"
                    defaultValue={user?.avatar}
                  />
                </label>
              )}
              {contact && (
                <label>
                  Message
                  <textarea name="message" rows={5} required maxLength={2000} />
                </label>
              )}
              {auth && (
                <label>
                  Password
                  <input
                    type={visible ? "text" : "password"}
                    name="password"
                    autoComplete={login ? "current-password" : "new-password"}
                    minLength={8}
                    required
                  />
                </label>
              )}
              {auth && (
                <div className="row between">
                  <button
                    className="toggle-password"
                    type="button"
                    aria-pressed={visible}
                    onClick={() => show(!visible)}
                  >
                    {visible ? "Hide" : "Show"} password
                  </button>
                  {login && <Link to="/forgot-password">Forgot password?</Link>}
                </div>
              )}
              {error && (
                <p role="alert" className="field-error">
                  {error}
                </p>
              )}
              <button className="btn primary" disabled={busy}>
                {busy
                  ? "Please wait…"
                  : profile
                    ? "Save profile"
                    : contact
                      ? "Send message"
                      : login
                        ? "Login"
                        : "Sign Up"}
              </button>
            </form>
            {auth && (
              <>
                <GoogleAccess
                  login={login}
                  onToken={(token) => submit(null, token)}
                  onError={set}
                />
                <Link state={loc.state} to={login ? "/register" : "/login"}>
                  {login ? "Create an account" : "Already registered? Log in"}
                </Link>
              </>
            )}
            {profile && (
              <section className="stack">
                <Security />
                {user.avatar && (
                  <img
                    className="profile-image"
                    src={user.avatar}
                    alt={user.name}
                  />
                )}
                {user.googleLinked ? (
                  <p>Google connected · {user.email}</p>
                ) : (
                  <details>
                    <summary>Link my Google account</summary>
                    <p>
                      Confirm your current password and choose Google’s matching
                      email.
                    </p>
                    <label>
                      Current password
                      <input
                        type="password"
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => confirmPassword(e.target.value)}
                      />
                    </label>
                    {password && (
                      <GoogleAccess
                        login
                        onError={set}
                        onToken={async (credential) => {
                          try {
                            await account("link-google", {
                              password,
                              credential,
                            });
                            confirmPassword("");
                            toast("Google connected");
                          } catch (e) {
                            set(e.message);
                          }
                        }}
                      />
                    )}
                  </details>
                )}
                <button
                  className="btn"
                  onClick={async () => {
                    try {
                      await account("logout");
                      go("/login", { replace: true });
                    } catch (e) {
                      toast(e.message);
                    }
                  }}
                >
                  Switch account
                </button>
                <Link to="/saved">View saved properties</Link>
              </section>
            )}
          </>
        )}
      </div>
    </section>
  );
}
