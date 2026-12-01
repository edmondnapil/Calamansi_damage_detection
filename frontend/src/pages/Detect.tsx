import { AlertTriangle, Leaf, ScanLine } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import Detector from "../components/Detector";
import { Card, CardHeader, ErrorBox } from "../components/ui";
import { api } from "../lib/api";
import { useAsync } from "../lib/useAsync";

export default function Detect() {
  const [params] = useSearchParams();
  const health = useAsync(() => api.health(), []);
  const h = health.data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Detect Calamansi Leaf</h1>
        <p className="mt-1 text-sm text-slate-600">Upload or take a photo of one calamansi leaf.</p>
      </div>

      {health.error && <ErrorBox message={health.error} onRetry={health.reload} />}
      {h && !h.model.loaded && (
        <ErrorBox message={`The classification model is not loaded, so predictions are unavailable. ${h.model.error ?? ""}`} onRetry={health.reload} />
      )}
      {h && !h.database.connected && <ErrorBox message={`Database unavailable: ${h.database.error ?? "unknown error"}. Results cannot be saved.`} />}

      <Card>
        <CardHeader icon={<ScanLine size={19} />} title="Classify a leaf" />
        <div className="p-5">
          <Detector maxMb={h?.max_upload_mb ?? 5} openCamera={params.get("camera") === "1"} />
        </div>
      </Card>

      <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5"><Leaf size={13} className="text-leaf-600" /> Only calamansi leaves are classified</span>
        <span className="inline-flex items-center gap-1.5"><ScanLine size={13} className="text-leaf-600" /> Healthy needs a score of at least 85%</span>
        <span className="inline-flex items-center gap-1.5"><AlertTriangle size={13} className="text-amber-500" /> An aid, not a diagnosis</span>
      </p>
    </div>
  );
}
