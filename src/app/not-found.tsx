import Link from "next/link";
import { en } from "@/lib/i18n";
export default function NotFound() {
  return (
    <main className="error-page">
      <h1>{en.notFound}</h1>
      <Link href="/">{en.returnHome}</Link>
    </main>
  );
}
