"use client";
import { useState, useSyncExternalStore } from "react";
import { api } from "@/lib/client";
const subscribe = () => () => {};
export function Login() {
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <main className="login-page">
      <form
        className="login-form"
        method="post"
        action="/api/auth"
        aria-busy={busy}
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          const password = new FormData(event.currentTarget).get("password");
          setError("");
          setBusy(true);
          try {
            await api("/api/auth", { action: "login", password });
            location.href = "/";
          } catch (error) {
            setError((error as Error).message);
            setBusy(false);
          }
        }}
      >
        <h1>mythought.</h1>
        <input
          name="password"
          type="password"
          aria-label="Password"
          placeholder="password"
          required
          disabled={!ready}
          autoComplete="current-password"
          enterKeyHint="go"
          readOnly={busy}
          aria-invalid={!!error}
          aria-describedby={error ? "login-error" : undefined}
        />
        <button type="submit" className="sr-only" disabled={busy || !ready}>
          Sign in
        </button>
        {error && (
          <p id="login-error" className="error" role="alert">
            {error}
          </p>
        )}
      </form>
    </main>
  );
}
