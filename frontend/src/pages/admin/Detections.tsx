import { ChevronLeft, ChevronRight, ChevronRight as Arrow, ScanLine, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { btn, Card, CardHeader, EmptyState, ErrorBox, ResultBadge, Spinner, Thumb } from "../../components/ui";
import { api, imageSrc } from "../../lib/api";
import { dateTime, pct } from "../../lib/format";
import { useAsync } from "../../lib/useAsync";

/** Detections of all users (administrators only). */
export default function AdminDetections() {
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [cls, setCls] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => {
    const t = setTimeout(() => { setSearch(text.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [text]);
  const data = useAsync(
    () => api.adminDetections({ search: search || undefined, predicted_class: cls || undefined, date_from: from || undefined, date_to: to || undefined, page, page_size: 20 }),
    [search, cls, from, to, page],
  );
  const d = data.data;
  const filtered = !!(text || cls || from || to);
  const ctl = "h-9 rounded-lg border border-leaf-100 bg-surface px-2.5 text-sm text-ink transition hover:border-leaf-200 focus:border-leaf-500 focus:outline-none focus:ring-2 focus:ring-leaf-100";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Detections</h1>
        <p className="mt-1 text-sm text-slate-600">Every leaf classified by every user, newest first.</p>
      </div>
      <Card>
        <CardHeader icon={<ScanLine size={19} />} title="All users' detections" action={d && <span className="text-sm text-slate-500">{d.total} records</span>} />
        <div className="mt-4 flex flex-wrap items-center gap-2 border-y border-leaf-100 bg-mint-50/60 px-5 py-3" role="search" aria-label="Filter detections">
          <div className="relative min-w-[200px] flex-1 basis-56">
            <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search file name, result, model…" aria-label="Search detections"
              className={`${ctl} w-full pl-8 placeholder:text-slate-400`} />
          </div>
          <select value={cls} onChange={(e) => { setCls(e.target.value); setPage(1); }} className={ctl} aria-label="Result">
            <option value="">All results</option>
            <option value="Healthy">Healthy</option>
            <option value="Damaged">Damaged</option>
          </select>
          <div className="flex items-center gap-1.5">
            <input type="date" value={from} max={to || undefined} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className={ctl} aria-label="From date" />
            <span className="text-xs text-slate-500">to</span>
            <input type="date" value={to} min={from || undefined} onChange={(e) => { setTo(e.target.value); setPage(1); }} className={ctl} aria-label="To date" />
          </div>
          {filtered && (
            <button type="button" onClick={() => { setText(""); setSearch(""); setCls(""); setFrom(""); setTo(""); setPage(1); }}
              className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-sm font-medium text-slate-600 transition hover:bg-mint-100 hover:text-ink">
              <X size={15} /> Clear
            </button>
          )}
        </div>
        {data.loading && !d ? (
          <Spinner />
        ) : data.error ? (
          <ErrorBox message={data.error} onRetry={data.reload} />
        ) : !d?.items.length ? (
          <EmptyState title={filtered ? "No detections match these filters" : "No detections yet"} />
        ) : (
          <>
            <div className={`overflow-x-auto transition-opacity ${data.loading ? "opacity-60" : ""}`}>
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr className="bg-mint-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-2.5">Date &amp; time</th>
                    <th className="px-4 py-2.5">Image</th>
                    <th className="px-4 py-2.5">User</th>
                    <th className="px-4 py-2.5">File name</th>
                    <th className="px-4 py-2.5">Result</th>
                    <th className="px-4 py-2.5">Confidence</th>
                    <th className="px-4 py-2.5"><span className="sr-only">Open</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-leaf-100">
                  {d.items.map((r) => (
                    <tr key={r.id} className="hover:bg-mint-50/60">
                      <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">{dateTime(r.created_at)}</td>
                      <td className="px-4 py-2"><Thumb src={imageSrc(r.image_url)} alt={`${r.predicted_class} leaf`} size={34} /></td>
                      <td className="px-4 py-2.5 font-medium">{r.user_name ?? <span className="text-slate-400">Deleted account</span>}</td>
                      <td className="max-w-[200px] truncate px-4 py-2.5 text-slate-600" title={r.original_filename ?? ""}>{r.original_filename ?? "—"}</td>
                      <td className="px-4 py-2.5"><ResultBadge value={r.predicted_class} /></td>
                      <td className="px-4 py-2.5 font-medium tabular-nums">{pct(r.confidence)}</td>
                      <td className="px-4 py-2.5 text-right">
                        <Link to={`/app/logs/${r.id}`} className="inline-flex items-center gap-0.5 text-sm font-semibold text-leaf-700 hover:underline">
                          View <Arrow size={15} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-leaf-100 px-5 py-3 text-sm">
              <span className="text-slate-500">Page {d.page} of {d.pages}</span>
              <div className="flex gap-2">
                <button className={btn.secondary} disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={16} /> Previous</button>
                <button className={btn.secondary} disabled={page >= d.pages} onClick={() => setPage(page + 1)}>Next <ChevronRight size={16} /></button>
              </div>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
