"use client";
import { Play } from "./icons";
import type { Media } from "@/lib/schema";
import { overflowCount } from "@/lib/schema";
import { en } from "@/lib/i18n";
export function MediaGrid({
  media,
  onOpen,
}: {
  media: Media[];
  onOpen: (id: string) => void;
}) {
  if (!media.length) return null;
  return (
    <div className={`media-grid count-${Math.min(media.length, 4)}`}>
      {media.slice(0, 4).map((m, index) => (
        <button
          key={m.id}
          className="media-cell"
          aria-label={`${en.media} ${index + 1} / ${media.length}`}
          onClick={() => onOpen(m.id)}
        >
          {m.mime_type.startsWith("image") || m.has_thumbnail ? (
            <img
              src={`/api/media/${m.id}?thumb`}
              alt={`${en.media} ${index + 1}`}
              loading="lazy"
            />
          ) : (
            <video
              src={`/api/media/${m.id}`}
              muted
              playsInline
              preload="none"
            />
          )}
          {m.mime_type.startsWith("video") && (
            <span
              className={
                m.has_thumbnail
                  ? "video-placeholder with-poster"
                  : "video-placeholder"
              }
            >
              <Play size={25} />
              <small>
                {m.duration_ms
                  ? `${Math.round(m.duration_ms / 1000)}s`
                  : en.media}
              </small>
            </span>
          )}
          {index === 3 && overflowCount(media.length) > 0 && (
            <span className="overflow-count">
              +{overflowCount(media.length)}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
