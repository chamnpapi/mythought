import { en } from "@/lib/i18n";
export default function Loading() {
  return (
    <div className="loading" role="status">
      {en.loading}
    </div>
  );
}
