import { useEffect, useRef, useState } from "react";
import { GoogleLogin, GoogleOAuthProvider } from "@react-oauth/google";
import { request } from "../api/client";

export default function GoogleAccess({ login, onToken, onError }) {
  const container = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    let timer;
    const observer = new ResizeObserver(([entry]) => {
      const next = Math.floor(entry.contentRect.width);
      clearTimeout(timer);
      timer = setTimeout(() => setWidth(next), 100);
    });
    observer.observe(container.current);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, []);
  const [id, setId] = useState();
  const [failed, setFailed] = useState(false);
  const [mismatch, setMismatch] = useState(false);
  const [placeholder, setPlaceholder] = useState(false);
  const [attempted, attempt] = useState(false);
  useEffect(() => {
    let current = true;
    request("/account/google-config")
      .then((config) => {
        const client = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
        if (current)
          setPlaceholder(config.placeholder || /^YOUR_CLIENT_ID\./i.test(client || ""));
        if (current)
          setMismatch(
            Boolean(client && config.clientId && client !== config.clientId),
          );
        if (current)
          setId(
            config.clientId && (!client || client === config.clientId)
              ? config.clientId
              : null,
          );
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, []);
  return (
    <div className="google-access" ref={container}>
      <div className="or-line">or</div>
      {id && width > 0 && !failed ? (
        <>
          <GoogleOAuthProvider
            clientId={id}
            onScriptLoadError={() => setFailed(true)}
          >
            <GoogleLogin
              containerProps={{ className: "google-button-frame" }}
              logo_alignment="center"
              width={String(width)}
              text="continue_with"
              click_listener={() => {
                attempt(true);
                onError("");
              }}
              context={login ? "signin" : "signup"}
              ux_mode="popup"
              use_fedcm_for_button={true}
              auto_select={false}
              button_auto_select={false}
              size="large"
              onSuccess={({ credential }) =>
                credential
                  ? onToken(credential)
                  : onError("No Google credential received")
              }
              onError={() =>
                onError(
                  "Google sign-in was cancelled or failed. Please try again or use email.",
                )
              }
            />
          </GoogleOAuthProvider>
          <small>
            {attempted
              ? "Closed the chooser? Click Continue with Google to try again."
              : "Choose an account in this browser or select Use another account."}
          </small>
        </>
      ) : (
        <>
          <button
            type="button"
            disabled
            title="Google sign-in needs a configured web client ID"
            aria-describedby="google-state"
          >
            <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.09-1.92 3.27-4.75 3.27-8.09Z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.99.66-2.25 1.05-3.71 1.05-2.86 0-5.29-1.93-6.16-4.53H2.15v2.84A11 11 0 0 0 12 23Z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.15a11 11 0 0 0 0 9.88Z"
              />
              <path
                fill="#EA4335"
                d="M12 5.37c1.62 0 3.06.56 4.2 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1a11 11 0 0 0-9.85 6.06L5.84 9.9C6.71 7.3 9.14 5.37 12 5.37Z"
              />
            </svg>
            Continue with Google
          </button>
          <small id="google-state" role="status">
            {placeholder
              ? "Google sign-in is not configured. Replace the example client ID with a Google-issued Web client ID."
              : mismatch
              ? "Google client IDs do not match. Please use email."
              : failed
                ? "Google is unavailable. Please use email."
                : id === null
                  ? "Google sign-in is not configured yet."
                  : "Checking availability…"}
          </small>
        </>
      )}
    </div>
  );
}
