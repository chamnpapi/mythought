"use client";
import { useEffect, useRef, useState } from "react";
import { X, ChevronLeft, ChevronRight, Info, Download, ZoomIn } from "./icons";
import { en } from "@/lib/i18n";
import type { Media } from "@/lib/schema";
export function Viewer({
  media,
  start,
  onClose,
  date,
}: {
  media: Media[];
  start: number;
  onClose: () => void;
  date: string | null;
}) {
  const [index, setIndex] = useState(start),
    [info, setInfo] = useState(false),
    [zoom, setZoom] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null),
    touch = useRef(0);
  const asset = media[index];
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    const el = dialog.current!;
    el.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);
  const move = (delta: number) => {
    setIndex((i) => (i + delta + media.length) % media.length);
    setZoom(false);
  };
  return (
    <dialog
      ref={dialog}
      className="media-viewer"
      aria-label={`${en.media} ${index + 1} / ${media.length}`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") move(1);
        if (e.key === "ArrowLeft") move(-1);
      }}
    >
      <header>
        <span>
          {index + 1} / {media.length}
        </span>
        <div>
          <button aria-label={en.info} onClick={() => setInfo(!info)}>
            <Info />
          </button>
          {asset.mime_type.startsWith("image") && (
            <button aria-label={en.zoom} onClick={() => setZoom(!zoom)}>
              <ZoomIn />
            </button>
          )}
          <a aria-label={en.download} href={`/api/media/${asset.id}?download`}>
            <Download />
          </a>
          <button aria-label={en.close} onClick={onClose}>
            <X />
          </button>
        </div>
      </header>
      <div
        className="viewer-stage"
        onTouchStart={(e) => {
          touch.current = e.changedTouches[0].clientX;
        }}
        onTouchEnd={(e) => {
          const d = e.changedTouches[0].clientX - touch.current;
          if (Math.abs(d) > 60) move(d < 0 ? 1 : -1);
        }}
      >
        {asset.mime_type.startsWith("video") ? (
          <video
            key={asset.id}
            src={`/api/media/${asset.id}`}
            controls
            playsInline
            preload="metadata"
          />
        ) : (
          <img
            className={zoom ? "zoomed" : ""}
            onDoubleClick={() => setZoom(!zoom)}
            src={`/api/media/${asset.id}`}
            alt={`${en.media} ${index + 1}`}
          />
        )}
      </div>
      {media.length > 1 && (
        <>
          <button
            className="viewer-prev"
            aria-label={en.previous}
            onClick={() => move(-1)}
          >
            <ChevronLeft />
          </button>
          <button
            className="viewer-next"
            aria-label={en.next}
            onClick={() => move(1)}
          >
            <ChevronRight />
          </button>
        </>
      )}
      {info && (
        <footer>
          {date && new Date(date).toLocaleString()} · {asset.width} ×{" "}
          {asset.height}
        </footer>
      )}
    </dialog>
  );
}
