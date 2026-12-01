import { Ban, Camera, CloudUpload, Eye, ImagePlus, Info, Loader2, RefreshCw, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import { ACCEPTED_TYPES, fileFromTransfer, ImageFileError, prepareImage } from "../lib/imageFile";
import { dateTime, pct } from "../lib/format";
import type { PredictResponse } from "../lib/types";
import { btn, ErrorBox, StatusIcon } from "./ui";


function CameraModal({ onCapture, onClose }: { onCapture: (f: File) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } }, audio: false })
      .then((s) => {
        stream = s;
        const v = video.current;
        if (v) {
          v.srcObject = s;
          // Webcams send a few black frames while starting: enable Capture only once real frames arrive.
          const onPlaying = () => setTimeout(() => setReady(v.videoWidth > 0), 600);
          v.addEventListener("playing", onPlaying, { once: true });
          v.play().catch(() => undefined);
        }
      })
      .catch((e: Error) =>
        setError(
          e.name === "NotAllowedError"
            ? "Camera permission was denied. Allow camera access in your browser settings, or upload a photo instead."
            : "No camera could be opened on this device. Please upload a photo instead.",
        ),
      );
    return () => stream?.getTracks().forEach((t) => t.stop());
  }, []);

  const capture = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(v, 0, 0);
    // An all-black frame means the camera delivers no picture: do not send it for classification.
    const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let sum = 0, n = 0;
    for (let i = 0; i < px.length; i += 4 * 97) {
      sum += px[i] + px[i + 1] + px[i + 2];
      n++;
    }
    if (sum / (n * 3) < 12) {
      setDark(true);
      return;
    }
    setDark(false);
    canvas.toBlob((b) => b && onCapture(new File([b], `camera-${Date.now()}.jpg`, { type: "image/jpeg" })), "image/jpeg", 0.92);
  };

  // Portal: an animated ancestor must not trap this fixed-position dialog.
  return createPortal(
    <div className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-forest-950/70 p-4" role="dialog" aria-modal="true" aria-label="Take a photo">
      <div className="w-full max-w-xl rounded-2xl bg-surface p-4 shadow-card">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-semibold">Take a photo of the leaf</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-mint-100" aria-label="Close camera">
            <X size={18} />
          </button>
        </div>
        {error ? (
          <ErrorBox message={error} />
        ) : (
          <>
            <video ref={video} playsInline muted className="aspect-[4/3] w-full rounded-xl bg-forest-950 object-cover" />
            {dark ? (
              <p role="alert" className="mt-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
                The camera picture is completely dark, so nothing was captured. Check that the camera is not covered (privacy shutter or
                cover), that no other app is using it, and that there is enough light, then try again. You can also close this and upload
                a photo instead.
              </p>
            ) : (
              <p className="mt-2 text-xs text-slate-500">Place a single leaf in the centre on a plain background, in good light.</p>
            )}
            <button onClick={capture} disabled={!ready} className={`${btn.primary} mt-3 w-full`}>
              {ready ? <Camera size={17} /> : <Loader2 size={17} className="animate-spin" />} {ready ? "Capture photo" : "Starting camera…"}
            </button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** Scanner over the preview while the photo is really being analysed (rendered only during the request). */
function Scanner() {
  const corners = ["left-3 top-3 border-l-2 border-t-2 rounded-tl-lg", "right-3 top-3 border-r-2 border-t-2 rounded-tr-lg",
    "bottom-3 left-3 border-b-2 border-l-2 rounded-bl-lg", "bottom-3 right-3 border-b-2 border-r-2 rounded-br-lg"];
  return (
    <div className="pointer-events-none absolute inset-0" role="status" aria-live="polite" data-testid="leaf-scanner">
      <div className="absolute inset-0 bg-forest-950/10" />
      {corners.map((c) => (
        <span key={c} className={`absolute h-8 w-8 border-lime-300 ${c}`} />
      ))}
      <div className="absolute inset-x-0 animate-scan">
        <div className="h-16 -translate-y-1/2 bg-gradient-to-b from-transparent via-lime-300/25 to-transparent" />
        <div className="absolute inset-x-0 top-0 h-0.5 bg-lime-300 shadow-[0_0_12px_3px_rgba(190,220,75,0.75)]" />
      </div>
      <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-forest-950/75 px-3 py-1 text-xs font-semibold text-lime-300">
        Analyzing leaf...
      </span>
    </div>
  );
}

/** Shown when the backend's calamansi-leaf check rejects the image: no label, no confidence. */
function InvalidImageCard({ message, reason, onReset }: { message: string; reason?: string; onReset: () => void }) {
  const blurry = !!reason && reason.includes("blurry");
  return (
    <div role="alert" className="space-y-3">
      <div className="flex items-center gap-4 rounded-2xl bg-red-50 p-4 ring-1 ring-red-200">
        <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red-600 text-white">
          <Ban size={24} />
        </span>
        <div className="min-w-0">
          <p className="text-xl font-bold text-red-700">Invalid Image</p>
          <p className="text-sm text-slate-700">{message.replace(/^Invalid Image:\s*/, "")}</p>
          {reason && <p className="mt-1 text-xs text-red-700">Reason: {reason}.</p>}
        </div>
      </div>
      <p className="text-xs text-slate-500">
        Not classified or saved. Tip:{" "}
        {blurry ? "hold the camera steady and tap the leaf to focus." : "photograph calamansi leaves up close, sharp and in good light."}
      </p>
      <button onClick={onReset} className={btn.primary}>
        <RefreshCw size={16} /> Try Another Photo
      </button>
    </div>
  );
}

export function ResultCard({ result, onReset }: { result: PredictResponse; onReset?: () => void }) {
  const cls = result.predicted_class;
  const healthy = cls === "Healthy";
  const minHealthy = result.healthy_min_confidence ?? 0.85;
  const threshold = pct(minHealthy, 0);
  // The class is already decided by the server (Healthy only at or above the threshold).
  // A clearer photo helps when that decision rests on a weak score or on several leaf areas.
  const suggestClearer = !healthy && (result.low_confidence || result.analysis === "leaf_regions");

  return (
    <div className="flex h-full flex-col gap-4">
      {/* final classification — separate from the two prediction scores below */}
      <div className={`flex items-center gap-4 rounded-2xl p-4 ring-1 ${healthy ? "bg-leaf-50 ring-leaf-200" : "bg-amber-50 ring-amber-100"}`}>
        <StatusIcon value={cls} size={46} />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Classification</p>
          <p className={`text-xl font-bold ${healthy ? "text-leaf-700" : "text-amber-700"}`}>{healthy ? "Healthy Leaf" : "Damaged Leaf"}</p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold tabular-nums text-ink">{pct(result.prob_healthy)}</p>
          <p className="text-[11px] text-slate-500">Healthy score</p>
          <p className="text-[10px] text-slate-500">Needs {threshold}</p>
        </div>
      </div>

      {/* model scores, unchanged; the mark on the Healthy bar is the 85% rule */}
      <div className="space-y-2" aria-label="Prediction scores">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Prediction scores</p>
        {(["Healthy", "Damaged"] as const).map((c) => {
          const p = c === "Healthy" ? result.prob_healthy : result.prob_damaged;
          return (
            <div key={c} className="flex items-center gap-3 text-xs">
              <span className="w-[4.5rem] shrink-0 text-slate-600">{c}</span>
              <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-mint-100">
                <div className={`h-full rounded-full ${c === "Healthy" ? "bg-leaf-600" : "bg-amber-500"}`} style={{ width: `${(p ?? 0) * 100}%` }} />
                {c === "Healthy" && (
                  <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-ink" style={{ left: `${minHealthy * 100}%` }} title={`${threshold} Healthy threshold`} />
                )}
              </div>
              <span className="w-12 shrink-0 text-right font-medium tabular-nums">{pct(p)}</span>
            </div>
          );
        })}
      </div>

      <div className="space-y-2">
        <p className={`rounded-xl p-2.5 text-xs leading-relaxed ${healthy ? "bg-leaf-50 text-ink-2" : "bg-amber-50 text-amber-800"}`}>
          {healthy
            ? `The Healthy prediction reached the required ${threshold} threshold, so this leaf is classified as Healthy.`
            : `The Healthy prediction did not reach the required ${threshold} threshold. Based on the system's classification criteria, this leaf is classified as Damaged.`}
        </p>
        {!healthy && (
          <p className="text-xs leading-relaxed text-slate-600">
            Inspect this leaf for spots, yellowing, or other damage.
            {suggestClearer && " If the photo is dark, blurry, or the leaf does not fill the frame, upload a clearer image."}
          </p>
        )}
        {result.analysis === "leaf_regions" && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-mint-100 px-2.5 py-1 text-xs font-medium text-ink-3">
            <Info size={13} /> {result.regions_used} leaf areas combined
          </span>
        )}
        {result.warning && <p className="rounded-xl bg-amber-50 p-2.5 text-xs text-amber-800">{result.warning}</p>}
      </div>

      <div className="mt-auto space-y-2.5 border-t border-leaf-100 pt-3">
        <p className="text-xs text-slate-500">Saved {dateTime(result.created_at)}</p>
        <div className="flex gap-2">
          {onReset && (
            <button onClick={onReset} className={`${btn.primary} flex-1`}>
              <RefreshCw size={16} /> Detect another
            </button>
          )}
          <Link to={`/app/logs/${result.id}`} className={`${btn.secondary} flex-1`}>
            <Eye size={16} /> Details
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function Detector({ maxMb = 5, openCamera = false }: { maxMb?: number; openCamera?: boolean }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [invalid, setInvalid] = useState<{ message: string; reason?: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PredictResponse | null>(null);
  const [dragging, setDragging] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [camera, setCamera] = useState(openCamera);
  const input = useRef<HTMLInputElement>(null);
  const pick = useRef(0); // increases with every new selection; stale async work is ignored
  const running = useRef(false); // one classification request at a time
  const cameraSupported = typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const choose = useCallback(
    async (f: File | undefined | null) => {
      if (!f) return;
      const id = ++pick.current;
      setResult(null);
      setInvalid(null);
      setError(null);
      setPreparing(true);
      try {
        const ready = await prepareImage(f, maxMb);
        if (id !== pick.current) return; // a newer photo was chosen meanwhile
        setFile(ready.file);
        setNote(ready.note);
        setPreview(URL.createObjectURL(ready.file));
      } catch (e) {
        if (id !== pick.current) return;
        setError(e instanceof ImageFileError ? e.message : `"${f.name}" could not be read. Please try another photo.`);
      } finally {
        if (id === pick.current) setPreparing(false);
      }
    },
    [maxMb],
  );

  // Dropped or pasted images: a file, or a picture copied/dragged from a web page.
  const fromTransfer = useCallback(
    async (dt: DataTransfer | null, emptyMessage: string | null) => {
      try {
        const f = await fileFromTransfer(dt);
        if (f) await choose(f);
        else if (emptyMessage) setError(emptyMessage);
      } catch (e) {
        setError((e as Error).message);
      }
    },
    [choose],
  );

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target?.closest("input, textarea, [contenteditable=true]");
      const hasImage = [...(e.clipboardData?.items ?? [])].some((i) => i.kind === "file");
      if (typing && !hasImage) return; // normal text paste, e.g. into the search box
      if (!hasImage && !e.clipboardData?.getData("text/html").includes("<img")) return;
      e.preventDefault();
      void fromTransfer(e.clipboardData, null);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [fromTransfer]);

  const reset = () => {
    pick.current++;
    setPreparing(false);
    setFile(null);
    setPreview(null);
    setResult(null);
    setError(null);
    setInvalid(null);
    setNote(null);
    if (input.current) input.current.value = "";
  };

  const run = async () => {
    if (!file || running.current) return;
    running.current = true;
    const id = pick.current;
    setLoading(true);
    setError(null);
    setInvalid(null);
    try {
      const r = await api.predict(file, file.name);
      if (id === pick.current) setResult(r); // ignore a result for a photo that was replaced or removed
    } catch (e) {
      if (id !== pick.current) return;
      if (e instanceof ApiError && e.code === "not_calamansi_leaf") setInvalid({ message: e.message, reason: e.reason });
      else setError((e as Error).message);
    } finally {
      running.current = false;
      setLoading(false);
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    void fromTransfer(e.dataTransfer, "Nothing that can be uploaded was dropped. Drop an image file, or use Choose File.");
  };
  /*
   * Open the Windows/Android file picker - once. The picker closes on the Enter key or on the
   * second click of a double-click, and the rest of that key press or click then lands on this
   * page: on the upload area it used to open the picker again at once, so the dialog seemed stuck.
   * Requests are therefore ignored for 1 s after the picker returns, and a second request from the
   * same gesture (e.g. button + upload area) is ignored too. Time-based only, so it can never lock.
   */
  const picker = useRef({ openedAt: 0, returnedAt: 0 });
  const openPicker = () => {
    const p = picker.current, now = Date.now();
    if (now - p.openedAt < 600 || now - p.returnedAt < 1000) return;
    p.openedAt = now;
    input.current?.click();
  };
  useEffect(() => {
    const el = input.current;
    const returned = () => {
      const p = picker.current;
      if (p.openedAt > p.returnedAt) p.returnedAt = Date.now();
    };
    // "cancel" fires when the picker is closed without a file; focus returns to the window either way.
    el?.addEventListener("cancel", returned);
    window.addEventListener("focus", returned);
    return () => {
      el?.removeEventListener("cancel", returned);
      window.removeEventListener("focus", returned);
    };
  }, []);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] [&>*]:min-w-0">
      {/* ---------- input side ---------- */}
      <div>
        <input
          ref={input}
          type="file"
          accept={[...ACCEPTED_TYPES, "image/*"].join(",")}
          className="hidden"
          onChange={(e) => {
            picker.current.returnedAt = Date.now();
            const f = e.target.files?.[0];
            e.target.value = ""; // so choosing the same file again still triggers a change
            void choose(f);
          }}
          aria-label="Choose leaf image"
        />
        {!preview ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            onClick={(e) => {
              if (e.target === e.currentTarget || !(e.target as HTMLElement).closest("button")) openPicker();
            }}
            onKeyDown={(e) => {
              // only keys pressed on the upload area itself; its buttons handle their own keys
              if (e.target === e.currentTarget && !e.repeat && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                openPicker();
              }
            }}
            role="button"
            tabIndex={0}
            aria-label="Choose, drop or paste a leaf image"
            aria-busy={preparing}
            className={`flex min-h-[280px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition focus:outline-none focus-visible:ring-4 focus-visible:ring-leaf-100 ${
              dragging ? "border-leaf-500 bg-leaf-50" : "border-leaf-200 bg-mint-50/60 hover:border-leaf-500/60 hover:bg-mint-50"
            }`}
          >
            {preparing ? (
              <Loader2 size={40} className="animate-spin text-leaf-600" />
            ) : (
              <CloudUpload size={40} className="text-ink-3" strokeWidth={1.6} />
            )}
            <p className="mt-3 font-medium">{preparing ? "Preparing the image…" : "Drag & drop a leaf image here"}</p>
            <p className="my-2 text-xs text-slate-400">or</p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openPicker();
                }}
                disabled={preparing}
                className={btn.primary}
              >
                <ImagePlus size={16} /> Choose File
              </button>
              {cameraSupported && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCamera(true);
                  }}
                  disabled={preparing}
                  className={btn.secondary}
                >
                  <Camera size={16} /> Take Photo
                </button>
              )}
            </div>
            <p className="mt-3 text-xs text-slate-500">
              You can also paste a copied image with <kbd className="rounded border border-leaf-200 bg-surface px-1 font-sans">Ctrl</kbd>+
              <kbd className="rounded border border-leaf-200 bg-surface px-1 font-sans">V</kbd>
            </p>
            <p className="mt-1 text-xs text-slate-500">JPG, PNG or WEBP up to {maxMb} MB · other formats and larger photos are converted automatically</p>
          </div>
        ) : (
          <div className="rounded-2xl border border-leaf-100 bg-mint-50/60 p-3">
            {/* Fixed-size frame: any image size or aspect ratio fits inside, undistorted and uncropped. */}
            <div className="relative h-[260px] w-full overflow-hidden rounded-xl bg-surface/60 sm:h-[340px]">
              <img
                src={preview}
                alt="Selected leaf preview"
                className={`h-full w-full object-contain object-center transition-opacity ${preparing ? "opacity-40" : ""}`}
              />
              {loading && <Scanner />}
              {preparing && (
                <div className="absolute inset-0 flex items-center justify-center gap-2 text-sm font-medium text-ink-2" role="status">
                  <Loader2 size={20} className="animate-spin text-leaf-600" /> Preparing the new image…
                </div>
              )}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-slate-600" title={file?.name}>
                  {file?.name} · {((file?.size ?? 0) / 1024).toFixed(0)} KB
                </p>
                {note && <p className="text-xs text-leaf-700">{note}</p>}
              </div>
              <button onClick={openPicker} disabled={loading || preparing} className={btn.secondary}>
                <RefreshCw size={15} /> Replace
              </button>
              <button onClick={reset} disabled={loading} className={btn.secondary}>
                <Trash2 size={15} /> Remove
              </button>
            </div>
          </div>
        )}
        <p className="mt-3 text-xs text-slate-500">Tip: one leaf, flat, filling the frame, in even light.</p>
      </div>

      {/* ---------- result side ---------- */}
      <div className="flex flex-col rounded-2xl border border-leaf-100 bg-mint-50/40 p-4">
        {error && <ErrorBox message={error} />}
        {invalid ? (
          <InvalidImageCard message={invalid.message} reason={invalid.reason} onReset={() => { reset(); openPicker(); }} />
        ) : result ? (
          <ResultCard result={result} onReset={() => { reset(); openPicker(); }} />
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 py-6 text-center">
            {loading ? (
              <>
                <Loader2 size={36} className="animate-spin text-leaf-600" />
                <p className="text-sm text-slate-600">Analyzing leaf… checking that it is a calamansi leaf, then classifying it.</p>
              </>
            ) : (
              <>
                <p className="max-w-xs text-sm text-slate-500">
                  {file ? "Ready. Click Detect to classify this leaf as Healthy or Damaged." : "Select or capture a leaf photo to begin."}
                </p>
                <button onClick={run} disabled={!file || preparing} className={`${btn.primary} w-full max-w-xs`}>
                  Detect Leaf
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {camera && (
        <CameraModal
          onClose={() => setCamera(false)}
          onCapture={(f) => {
            setCamera(false);
            choose(f);
          }}
        />
      )}
    </div>
  );
}
