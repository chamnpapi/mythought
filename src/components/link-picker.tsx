"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { en } from "@/lib/i18n";
import type { Post } from "@/lib/schema";
export function LinkPicker({
  value,
  onChange,
}: {
  value?: string;
  onChange: (id: string | undefined) => void;
}) {
  const [query, setQuery] = useState(""),
    [results, setResults] = useState<Post[]>([]),
    [selected, setSelected] = useState<Post | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    if (value)
      api<Post>(`/api/data?kind=post&id=${value}`)
        .then((p) => {
          if (active) setSelected(p);
        })
        .catch(() => {
          if (active) setError(en.notFound);
        });
    else setSelected(null);
    return () => {
      active = false;
    };
  }, [value]);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (query.trim())
        api<{ items: Post[] }>(
          `/api/data?kind=search&q=${encodeURIComponent(query)}`,
        )
          .then((data) => {
            if (active) setResults(data.items.slice(0, 5));
          })
          .catch(() => {
            if (active) setError(en.serverError);
          });
      else setResults([]);
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);
  const title = (p: Post) =>
    p.content_json.blocks.find((b) => b.text)?.text.slice(0, 100) ||
    en.untitled;
  return (
    <div className="link-picker">
      {selected ? (
        <div className="linked-post">
          <span>{title(selected)}</span>
          <button
            type="button"
            onClick={() => {
              onChange(undefined);
              setSelected(null);
            }}
          >
            {en.remove}
          </button>
        </div>
      ) : (
        <>
          <input
            aria-label={en.chooseThought}
            placeholder={en.searchPlaceholder}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setError("");
            }}
          />
          {results.map((p) => (
            <button
              className="link-result"
              key={p.id}
              type="button"
              onClick={() => {
                onChange(p.id);
                setSelected(p);
                setQuery("");
              }}
            >
              {title(p)}
            </button>
          ))}
        </>
      )}
      {error && <small className="error">{error}</small>}
    </div>
  );
}
