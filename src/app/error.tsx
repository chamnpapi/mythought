"use client";
import { en } from "@/lib/i18n";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="error-page">
      <h1>{en.brand}</h1>
      <p>{en.serverError}</p>
      <button onClick={reset}>{en.tryAgain}</button>
    </main>
  );
}
