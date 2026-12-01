import { Activity as ActivityIcon, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useState } from "react";
import { btn, Card, CardHeader, EmptyState, ErrorBox, Spinner } from "../components/ui";
import { api } from "../lib/api";
import { dateTime } from "../lib/format";
import { useAsync } from "../lib/useAsync";
import { eventLabel, EVENT_LABELS, StatusPill } from "./admin/Activity";

/** The signed-in user's own security activity (sign-ins, verification, password changes, ...). */
export default function MyActivity() {
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const log = useAsync(
    () => api.myActivity({ event_type: type || undefined, status: status || undefined, date_from: from || undefined, date_to: to || undefined, page, page_size: 20 }),
    [type, status, from, to, page],
  );
  const d = log.data;
  const filtered = !!(type || status || from || to);
  const ctl = "h-9 rounded-lg border border-leaf-100 bg-surface px-2.5 text-sm text-ink transition hover:border-leaf-200 focus:border-leaf-500 focus:outline-none focus:ring-2 focus:ring-leaf-100";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">My activity</h1>
        <p className="mt-1 text-sm text-slate-600">Sign-ins and account changes on your account, newest first.</p>
      </div>
      <Card>
        <CardHeader icon={<ActivityIcon size={19} />} title="Account activity" action={d && <span className="text-sm text-slate-500">{d.total} events</span>} />
        <div className="mt-4 flex flex-wrap items-center gap-2 border-y border-leaf-100 bg-mint-50/60 px-5 py-3" role="search" aria-label="Filter activity">
          <select value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} className={ctl} aria-label="Event type">
            <option value="">All events</option>
            {Object.entries(EVENT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className={ctl} aria-label="Result">
            <option value="">All results</option>
            <option value="success">Success</option>
            <option value="failure">Failure</option>
            <option value="blocked">Blocked</option>
          </select>
          <div className="flex items-center gap-1.5">
            <input type="date" value={from} max={to || undefined} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className={ctl} aria-label="From date" />
            <span className="text-xs text-slate-500">to</span>
            <input type="date" value={to} min={from || undefined} onChange={(e) => { setTo(e.target.value); setPage(1); }} className={ctl} aria-label="To date" />
          </div>
          {filtered && (
            <button type="button" onClick={() => { setType(""); setStatus(""); setFrom(""); setTo(""); setPage(1); }}
              className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-sm font-medium text-slate-600 transition hover:bg-mint-100 hover:text-ink">
              <X size={15} /> Clear
            </button>
          )}
        </div>
        {log.loading && !d ? (
          <Spinner />
        ) : log.error ? (
          <ErrorBox message={log.error} onRetry={log.reload} />
        ) : !d?.items.length ? (
          <EmptyState title={filtered ? "No matching events" : "No activity yet"} />
        ) : (
          <>
            <div className={`overflow-x-auto transition-opacity ${log.loading ? "opacity-60" : ""}`}>
              <table className="w-full min-w-[480px] text-left text-sm">
                <thead>
                  <tr className="bg-mint-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-2.5">Time</th>
                    <th className="px-4 py-2.5">Event</th>
                    <th className="px-4 py-2.5">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-leaf-100">
                  {d.items.map((e) => (
                    <tr key={e.id} className="hover:bg-mint-50/60">
                      <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">{dateTime(e.created_at)}</td>
                      <td className="px-4 py-2.5 font-medium">{eventLabel(e.event_type)}</td>
                      <td className="px-4 py-2.5"><StatusPill status={e.event_status} /></td>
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
