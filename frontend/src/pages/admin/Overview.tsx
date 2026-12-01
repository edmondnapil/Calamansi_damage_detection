import { Activity, ArrowRight, BarChart3, CalendarDays, MailWarning, PieChart, ShieldCheck, UserCheck, UserPlus, Users, UserX, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Link } from "react-router-dom";
import TrendChart, { Legend } from "../../components/TrendChart";
import { Card, EmptyState, ErrorBox, Spinner } from "../../components/ui";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { dateTime, shortDate } from "../../lib/format";
import { useChartColors } from "../../lib/theme";
import type { AdminOverview as OverviewData } from "../../lib/types";
import { useAsync } from "../../lib/useAsync";
import { eventLabel, StatusPill } from "./Activity";

/** Compact figure: icon, label, number, one line of context. */
function Kpi({ icon: Icon, tone, label, value, sub }: { icon: LucideIcon; tone: string; label: string; value: number | string; sub?: string }) {
  return (
    <Card className="flex items-center gap-3.5 p-4">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ring-1 ${tone}`}>
        <Icon size={18} />
      </span>
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-slate-500">{label}</p>
        <p className="text-xl font-bold leading-tight tabular-nums text-ink">{value}</p>
        {sub && <p className="truncate text-[11px] text-slate-500">{sub}</p>}
      </div>
    </Card>
  );
}

/** Card with a small title row; all analytics/activity cards share it so they line up. */
function Panel({ icon: Icon, title, action, children, className = "" }: { icon: LucideIcon; title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={`flex min-w-0 flex-col ${className}`}>
      <div className="flex items-center justify-between gap-3 border-b border-leaf-100 px-5 py-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Icon size={16} className="text-leaf-600" /> {title}
        </h2>
        {action}
      </div>
      <div className="flex-1 p-4">{children}</div>
    </Card>
  );
}

const MoreLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link to={to} className="inline-flex items-center gap-1 text-xs font-semibold text-leaf-700 hover:underline">
    {children} <ArrowRight size={13} />
  </Link>
);

/** Proportion rows (label, value, share bar) used for the breakdown panels. */
function Breakdown({ rows, total }: { rows: { label: string; value: number; color: string }[]; total: number }) {
  return (
    <ul className="space-y-3">
      {rows.map((r) => {
        const share = total ? r.value / total : 0;
        return (
          <li key={r.label}>
            <div className="flex items-baseline justify-between text-sm">
              <span className="flex items-center gap-2 text-slate-600">
                <span className={`h-2.5 w-2.5 rounded-full ${r.color}`} /> {r.label}
              </span>
              <span className="tabular-nums">
                <span className="font-semibold text-ink">{r.value}</span>
                <span className="ml-1.5 text-xs text-slate-500">{Math.round(share * 100)}%</span>
              </span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-mint-100">
              <div className={`h-full rounded-full ${r.color} transition-all duration-500 ease-smooth`} style={{ width: `${share * 100}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function RegistrationsChart({ data }: { data: { date: string; count: number }[] }) {
  const c = useChartColors();
  return (
    <div style={{ height: 220 }} role="img" aria-label="New registrations per day">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: -22, bottom: 0 }}>
          <CartesianGrid stroke={c.grid} vertical={false} />
          <XAxis dataKey="date" tickFormatter={shortDate} tick={{ fontSize: 11, fill: c.tick }} axisLine={{ stroke: c.axis }} tickLine={false} minTickGap={14} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: c.tick }} axisLine={false} tickLine={false} />
          <Tooltip
            cursor={{ fill: c.cursor }}
            labelFormatter={(l) => shortDate(String(l))}
            formatter={(v) => [v as number, "New accounts"]}
            contentStyle={{ borderRadius: 12, border: `1px solid ${c.tooltipBorder}`, background: c.tooltipBg, fontSize: 12 }}
          />
          <Bar dataKey="count" fill="#1f8a4c" radius={[4, 4, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function Content({ d }: { d: OverviewData }) {
  const det = d.detections;
  const u = d.users;
  return (
    <>
      {/* 1. key figures */}
      <section aria-label="Key figures" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        <Kpi icon={Users} tone="bg-mint-100 text-ink-3 ring-leaf-100" label="Registered users" value={u.total} sub={`${u.new_last_7_days} new in the last 7 days`} />
        <Kpi icon={UserCheck} tone="bg-leaf-50 text-leaf-700 ring-leaf-100" label="Active accounts" value={u.active} sub={`${u.signed_in_last_7_days} signed in in the last 7 days`} />
        <Kpi icon={MailWarning} tone="bg-amber-50 text-amber-700 ring-amber-100" label="Unverified emails" value={u.unverified} sub="Registered, code not entered" />
        <Kpi icon={UserX} tone="bg-red-50 text-red-700 ring-red-100" label="Suspended accounts" value={u.suspended} sub={u.suspended ? "Cannot sign in" : "None"} />
        <Kpi icon={BarChart3} tone="bg-mint-100 text-ink-3 ring-leaf-100" label="Total detections" value={det.total} sub="All users, all time" />
        <Kpi icon={CalendarDays} tone="bg-slate-100 text-slate-700 ring-slate-200" label={`Detections, last ${d.days} days`} value={det.in_period} sub="In the selected period" />
      </section>

      {/* 2. analytics */}
      <section aria-label="Analytics" className="grid gap-4 lg:grid-cols-3">
        <Panel icon={BarChart3} title="Detections per day (all users)" action={<Legend />} className="lg:col-span-2">
          {det.in_period ? <TrendChart data={d.detections_daily} height={220} /> : <EmptyState title={`No detections in the last ${d.days} days`} />}
        </Panel>
        <Panel icon={PieChart} title="Results (all time)" action={<MoreLink to="/admin/detections">All detections</MoreLink>}>
          {det.total ? (
            <Breakdown
              total={det.total}
              rows={[
                { label: "Healthy", value: det.healthy, color: "bg-leaf-600" },
                { label: "Damaged", value: det.damaged, color: "bg-amber-500" },
              ]}
            />
          ) : (
            <EmptyState title="No detections yet" />
          )}
          <p className="mt-4 text-xs text-slate-500">A leaf is Healthy only at 85% model confidence or more; otherwise Damaged.</p>
        </Panel>
        <Panel icon={UserPlus} title="New registrations per day" className="lg:col-span-2">
          {d.registrations_daily.some((x) => x.count) ? <RegistrationsChart data={d.registrations_daily} /> : <EmptyState title={`No registrations in the last ${d.days} days`} />}
        </Panel>
        <Panel icon={ShieldCheck} title="Accounts" action={<MoreLink to="/admin/users">Manage users</MoreLink>}>
          <Breakdown
            total={u.total}
            rows={[
              { label: "Email verified", value: u.verified, color: "bg-leaf-600" },
              { label: "Administrators", value: u.admins, color: "bg-forest-700" },
              { label: "Signed in, last 7 days", value: u.signed_in_last_7_days, color: "bg-matcha-500" },
            ]}
          />
        </Panel>
      </section>

      {/* 3. recent activity */}
      <section aria-label="Recent activity" className="grid gap-4 xl:grid-cols-2">
        <Panel icon={Activity} title="Recent security activity" action={<MoreLink to="/admin/activity">Full log</MoreLink>}>
          {d.recent_activity.length ? (
            <ul className="-my-1 divide-y divide-leaf-100">
              {d.recent_activity.slice(0, 8).map((a, i) => (
                <li key={i} className="flex items-center gap-3 py-2 text-sm">
                  <StatusPill status={a.event_status} />
                  <span className="min-w-0 flex-1 truncate">
                    {eventLabel(a.event_type)}
                    {a.user_name ? <span className="text-slate-500"> · {a.user_name}</span> : null}
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-slate-500">{dateTime(a.created_at)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No activity yet" />
          )}
        </Panel>
        <Panel icon={UserPlus} title="Newest accounts" action={<MoreLink to="/admin/users">All users</MoreLink>}>
          {d.recent_registrations.length ? (
            <ul className="-my-1 divide-y divide-leaf-100">
              {d.recent_registrations.slice(0, 8).map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2 text-sm">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-mint-100 text-xs font-semibold text-ink-3">
                    {p.full_name.charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1 truncate font-medium text-ink">
                      {p.full_name} {p.role === "admin" && <ShieldCheck size={13} className="shrink-0 text-leaf-700" aria-label="Administrator" />}
                    </span>
                    <span className="block truncate text-xs text-slate-500">{p.email}</span>
                  </span>
                  <span className="shrink-0 text-right text-xs">
                    <span className="block tabular-nums text-slate-500">{dateTime(p.created_at)}</span>
                    <span className={p.email_verified_at ? "text-leaf-700" : "text-amber-700"}>{p.email_verified_at ? "Verified" : "Not verified"}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No accounts yet" />
          )}
        </Panel>
      </section>
    </>
  );
}

export default function AdminOverview() {
  const { user } = useAuth();
  const [days, setDays] = useState(14);
  const ov = useAsync(() => api.adminOverview(days), [days]);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">Admin Overview</h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Welcome, {user?.full_name?.split(" ")[0] ?? "Administrator"}. Live figures from the database: accounts, detections and security activity.
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          Period
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="rounded-xl border border-leaf-100 bg-surface px-3 py-2 text-sm text-ink transition focus:border-leaf-500 focus:outline-none focus:ring-4 focus:ring-leaf-100"
          >
            {[7, 14, 30, 90].map((n) => (
              <option key={n} value={n}>
                Last {n} days
              </option>
            ))}
          </select>
        </label>
      </header>

      {ov.error ? (
        <Card>
          <ErrorBox message={ov.error} onRetry={ov.reload} />
        </Card>
      ) : !ov.data ? (
        <Spinner label="Loading dashboard…" />
      ) : (
        <div className={`space-y-5 transition-opacity ${ov.loading ? "opacity-60" : ""}`}>
          <Content d={ov.data} />
        </div>
      )}
    </div>
  );
}
