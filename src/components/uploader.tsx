"use client";
import { useRef, useState } from "react";
import { ImagePlus, X, RotateCw } from "./icons";
import { en } from "@/lib/i18n";
import type { Media } from "@/lib/schema";
type Job = {
  id: string;
  file: File;
  progress: number;
  state: "uploading" | "error";
  error?: string;
};
async function videoPoster(file: File): Promise<Blob | null> {
  if (file.type !== "video/mp4") return null;
  return new Promise((resolve) => {
    const video = document.createElement("video"),
      url = URL.createObjectURL(file);
    let finished = false;
    const finish = (blob: Blob | null) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      URL.revokeObjectURL(url);
      video.removeAttribute("src");
      video.load();
      resolve(blob);
    };
    const timer = setTimeout(() => finish(null), 8000);
    video.muted = true;
    video.preload = "auto";
    video.playsInline = true;
    video.onloadeddata = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 640;
        canvas.height = Math.max(
          1,
          Math.round((video.videoHeight / video.videoWidth) * 640),
        );
        canvas
          .getContext("2d")!
          .drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(finish, "image/webp", 0.8);
      } catch {
        finish(null);
      }
    };
    video.onerror = () => finish(null);
    video.src = url;
  });
}
export function Uploader({
  onReady,
  onBusy,
  remaining,
  imagesOnly = false,
  label,
}: {
  onReady: (asset: Media) => void;
  onBusy?: (busy: boolean) => void;
  remaining: number;
  imagesOnly?: boolean;
  label?: string;
}) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const requests = useRef(new Map<string, XMLHttpRequest>());
  const input = useRef<HTMLInputElement>(null);
  async function send(file: File, id = crypto.randomUUID()) {
    const xhr = new XMLHttpRequest();
    requests.current.set(id, xhr);
    onBusy?.(true);
    setJobs((j) => [
      ...j.filter((x) => x.id !== id),
      { id, file, progress: 0, state: "uploading" },
    ]);
    xhr.open("POST", "/api/media");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable)
        setJobs((j) =>
          j.map((x) =>
            x.id === id
              ? { ...x, progress: Math.round((e.loaded / e.total) * 100) }
              : x,
          ),
        );
    };
    const finish = () => {
      requests.current.delete(id);
      onBusy?.(requests.current.size > 0);
    };
    xhr.onload = () => {
      finish();
      try {
        const data = JSON.parse(xhr.responseText);
        if (xhr.status !== 200) throw new Error(data.error);
        onReady(data);
        setJobs((j) => j.filter((x) => x.id !== id));
      } catch (e) {
        setJobs((j) =>
          j.map((x) =>
            x.id === id
              ? { ...x, state: "error", error: (e as Error).message }
              : x,
          ),
        );
      }
    };
    xhr.onerror = () => {
      finish();
      setJobs((j) =>
        j.map((x) =>
          x.id === id ? { ...x, state: "error", error: en.uploadError } : x,
        ),
      );
    };
    xhr.onabort = () => {
      finish();
      setJobs((j) => j.filter((x) => x.id !== id));
    };
    const data = new FormData();
    data.set("file", file);
    const poster = await videoPoster(file);
    if (!requests.current.has(id)) return;
    if (poster) data.set("poster", poster, "poster.webp");
    xhr.send(data);
  }
  return (
    <div className="uploader">
      <input
        hidden
        ref={input}
        type="file"
        multiple={remaining > 1}
        accept={
          imagesOnly
            ? "image/jpeg,image/png,image/webp"
            : "image/jpeg,image/png,image/webp,video/mp4"
        }
        onChange={(e) => {
          const files = Array.from(e.target.files || []).slice(
            0,
            Math.max(0, remaining - requests.current.size),
          );
          files.forEach((f) => send(f));
          e.target.value = "";
        }}
      />
      <button
        type="button"
        className="text-button"
        disabled={remaining <= 0}
        onClick={() => input.current?.click()}
        aria-label={label || en.addMedia}
      >
        <ImagePlus size={19} />
        {label && <span>{label}</span>}
      </button>
      {jobs.map((j) => (
        <div key={j.id} className="upload-job">
          <span>{j.file.name}</span>
          <small>
            {j.state === "uploading"
              ? `${en.uploading} ${j.progress}%`
              : j.error}
          </small>
          {j.state === "error" && (
            <button
              type="button"
              aria-label={en.retryUpload}
              onClick={() => send(j.file, j.id)}
            >
              <RotateCw size={14} />
            </button>
          )}
          <button
            type="button"
            aria-label={en.cancelUpload}
            onClick={() => {
              requests.current.get(j.id)?.abort();
              requests.current.delete(j.id);
              onBusy?.(requests.current.size > 0);
              setJobs((all) => all.filter((x) => x.id !== j.id));
            }}
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
