import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  BadgeCheck,
  Edit3,
  Play,
  Plus,
  Search,
  Send,
  Settings2,
  ShieldAlert,
  Tv,
  Upload,
} from "lucide-react";

import { ResultReveal } from "@/components/broadcast/ResultReveal";
import {
  correctPublishedResult,
  createHourlySession,
  publishOpenResult,
  saveDisplaySettings,
  setDemoCountdown,
  updatePendingSession,
} from "@/lib/broadcast.functions";
import type { AdminDashboardData, BroadcastSession, DisplaySettings } from "@/lib/broadcast-types";
import { formatIndiaDate, formatIndiaTime } from "@/lib/india-time";
import { PATTI_LIST, calculateAnk, getYouTubeEmbedUrl, getYouTubeVideoId } from "@/lib/patti";

export function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Try again.";
}

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Unable to read that image"));
    reader.readAsDataURL(file);
  });
}

function toLocalInput(value: string | Date) {
  const date = typeof value === "string" ? new Date(value) : value;
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function nextHourLocal() {
  const next = new Date();
  next.setMinutes(0, 0, 0);
  next.setHours(next.getHours() + 1);
  return toLocalInput(next);
}

export function shortSession(session: BroadcastSession | null) {
  return session ? `#${session.id.slice(0, 4).toUpperCase()}` : "—";
}

function Card({
  title,
  subtitle,
  children,
  className = "",
}: {
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border border-[#e6d9bf] bg-white p-5 shadow-[0_1px_2px_rgba(58,10,12,.06)] ${className}`}
    >
      {title && (
        <header className="mb-4">
          <h2 className="font-serif text-lg font-bold text-[#3a0a0c]">{title}</h2>
          {subtitle && <p className="mt-1 text-xs text-neutral-500">{subtitle}</p>}
        </header>
      )}
      {children}
    </section>
  );
}

function StatTile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-[#ece0c8] bg-[#fdfaf3] p-4">
      <div className="text-[11px] uppercase tracking-[0.18em] text-neutral-500">{label}</div>
      <div className="mt-1 font-serif text-2xl font-bold text-[#3a0a0c]">{value}</div>
      {hint && <div className="mt-1 text-[11px] text-neutral-500">{hint}</div>}
    </div>
  );
}

function fieldClass() {
  return "mt-1 w-full rounded-lg border border-[#d8c9a8] bg-white px-3 py-2 text-sm outline-none focus:border-[#c8952f]";
}

function Label({ children }: { children: React.ReactNode }) {
  return <span className="text-xs font-semibold uppercase tracking-[0.12em] text-neutral-600">{children}</span>;
}

export function DashboardTab({
  data,
  upcoming,
  pendingCount,
  publishedCount,
}: {
  data: AdminDashboardData;
  upcoming: BroadcastSession | null;
  pendingCount: number;
  publishedCount: number;
}) {
  const latest = data.activity[0] ?? null;
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Current session"
          value={upcoming ? shortSession(upcoming) : "None"}
          hint={
            upcoming
              ? `${formatIndiaDate(upcoming.startsAt)} · ${formatIndiaTime(upcoming.startsAt)} IST`
              : "Create a session"
          }
        />
        <StatTile
          label="Next countdown"
          value={upcoming ? formatIndiaTime(upcoming.startsAt) : "—"}
          hint="Five-minute countdown before the hour"
        />
        <StatTile
          label="Latest open result"
          value={latest ? `${latest.patti}-${latest.ank}` : "Pending"}
          hint={latest ? formatIndiaTime(latest.publishedAt) : "No result published yet"}
        />
        <StatTile label="Published sessions" value={String(data.totalPublished)} hint={`${pendingCount} pending`} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <Card title="Recent result activity" subtitle="Every publication and correction is recorded with audit logs.">
          {data.activity.length === 0 ? (
            <p className="text-sm text-neutral-500">No activity yet. Publish a result to see it here.</p>
          ) : (
            <ul className="divide-y divide-[#f0e6d2]">
              {data.activity.slice(0, 8).map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex items-center gap-3">
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-[#3a0a0c] text-[11px] font-semibold text-[#f7e6c4]">
                      {item.ank}
                    </span>
                    <div>
                      <div className="font-serif text-base font-bold text-[#3a0a0c]">{item.patti}</div>
                      <div className="text-[11px] text-neutral-500">{formatIndiaDate(item.publishedAt)}</div>
                    </div>
                  </div>
                  <div className="text-right text-[11px] text-neutral-500">{formatIndiaTime(item.publishedAt, true)}</div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Session status" subtitle="Sessions run once per hour in India time.">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between border-b border-[#f0e6d2] pb-2">
              <dt className="text-neutral-500">Upcoming session</dt>
              <dd className="font-medium">
                {upcoming ? `${shortSession(upcoming)} · ${formatIndiaTime(upcoming.startsAt)}` : "None"}
              </dd>
            </div>
            <div className="flex justify-between border-b border-[#f0e6d2] pb-2">
              <dt className="text-neutral-500">Pending results</dt>
              <dd className="font-medium">{pendingCount}</dd>
            </div>
            <div className="flex justify-between border-b border-[#f0e6d2] pb-2">
              <dt className="text-neutral-500">Published results</dt>
              <dd className="font-medium">{publishedCount}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-neutral-500">Demo countdown</dt>
              <dd className="font-medium">
                {data.settings.demoEnabled ? (data.settings.demoRunning ? "Running" : "Paused") : "Off"}
              </dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
}

export function ReleaseTab({
  pending,
  onDone,
  onNotice,
}: {
  pending: BroadcastSession[];
  onDone: () => void;
  onNotice: (message: string | null) => void;
}) {
  const [sessionId, setSessionId] = useState(pending[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const [ankFilter, setAnkFilter] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [previewKey, setPreviewKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const target = pending.find((item) => item.id === sessionId) ?? pending[0] ?? null;
  const options = useMemo(() => {
    const search = query.trim();
    return PATTI_LIST.filter((patti) => {
      if (search && !patti.includes(search)) return false;
      if (ankFilter !== null && calculateAnk(patti) !== ankFilter) return false;
      return true;
    });
  }, [ankFilter, query]);

  const handleQueryChange = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 3);
    setQuery(digits);
    setConfirming(false);
    setError(null);
    if (digits.length === 3 && PATTI_LIST.includes(digits)) {
      setSelected(digits);
    } else if (digits.length < 3 && selected && !selected.includes(digits)) {
      setSelected(null);
    }
  };

  const ank = selected ? calculateAnk(selected) : null;

  const publish = async () => {
    if (!target || !selected) return;
    setBusy(true);
    setError(null);
    try {
      await publishOpenResult({ data: { sessionId: target.id, patti: selected } });
      onNotice(
        `Published ${selected}-${calculateAnk(selected)} for ${formatIndiaTime(target.startsAt)} IST.`,
      );
      setSelected(null);
      setQuery("");
      setConfirming(false);
      onDone();
    } catch (publishError) {
      setError(errorText(publishError));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Card
        title="Upload Open Result"
        subtitle="Type 3-digit Patti or tap from the list. Ank calculates automatically."
      >
        <div className="space-y-4">
          <label className="block">
            <Label>1. Session Time</Label>
            <select
              value={target?.id ?? ""}
              onChange={(event) => setSessionId(event.target.value)}
              className={`${fieldClass()} py-3 text-base font-medium`}
            >
              {pending.length === 0 && <option value="">No pending session</option>}
              {pending.map((item) => (
                <option key={item.id} value={item.id}>
                  {formatIndiaTime(item.startsAt)} IST · {formatIndiaDate(item.startsAt, false)} ({shortSession(item)})
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <Label>2. Enter or Search Patti</Label>
            <div className="relative mt-1">
              <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-neutral-400" />
              <input
                type="text"
                inputMode="numeric"
                maxLength={3}
                value={query}
                onChange={(event) => handleQueryChange(event.target.value)}
                placeholder="Type 3 digits (e.g. 123)"
                className="w-full rounded-xl border-2 border-[#d8c9a8] bg-white py-3 pl-11 pr-4 font-serif text-lg font-bold tracking-[0.2em] outline-none focus:border-[#3a0a0c]"
              />
            </div>
            {query.length === 3 && !PATTI_LIST.includes(query) && (
              <p className="mt-1.5 text-xs font-medium text-amber-700">
                {query} is not in the official 220 Patti list. Pick a valid Patti below.
              </p>
            )}
          </label>

          {selected && ank && (
            <div className="rounded-2xl border-2 border-[#c8952f] bg-[#fdfaf3] p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-neutral-500">
                    Ready to Publish
                  </div>
                  <div className="mt-1 flex items-center gap-3 font-serif">
                    <span className="text-4xl font-black tracking-wider text-[#3a0a0c]">{selected}</span>
                    <span className="text-2xl text-neutral-400">—</span>
                    <span className="grid h-11 w-11 place-items-center rounded-full bg-[#3a0a0c] text-2xl font-black text-[#f7dc8e]">
                      {ank}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowPreview((v) => !v);
                    setPreviewKey((v) => v + 1);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#c8952f] bg-white px-3 py-2 text-xs font-semibold text-[#8a5a14]"
                >
                  <Play className="h-3.5 w-3.5" /> {showPreview ? "Hide" : "Preview"}
                </button>
              </div>

              {!confirming ? (
                <button
                  type="button"
                  disabled={!target}
                  onClick={() => setConfirming(true)}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#3a0a0c] px-4 py-3.5 text-sm font-bold tracking-wide text-[#f7e6c4] shadow-sm transition hover:bg-[#571417] disabled:opacity-50"
                >
                  <Send className="h-4 w-4" /> PUBLISH RESULT ({selected}-{ank})
                </button>
              ) : (
                <div className="mt-4 rounded-xl border border-[#8a1a1f]/30 bg-white p-3.5">
                  <p className="text-sm font-medium text-neutral-800">
                    Send <strong>{selected}-{ank}</strong> to TV for{" "}
                    <strong>{target ? formatIndiaTime(target.startsAt) : ""} IST</strong>?
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void publish()}
                      className="rounded-xl bg-[#8a1a1f] px-4 py-3 text-sm font-bold text-white disabled:opacity-60"
                    >
                      {busy ? "Publishing…" : "Confirm & Send"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirming(false)}
                      className="rounded-xl border border-[#d8c9a8] bg-white px-4 py-3 text-sm font-semibold text-neutral-700"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {!target && (
                <p className="mt-2 text-xs text-red-700">No pending session available. Create one in Sessions.</p>
              )}
              {error && <p className="mt-2 text-xs text-red-700">{error}</p>}

              {showPreview && (
                <div className="mt-4 overflow-hidden rounded-xl bg-[#3a0a0c]">
                  <ResultReveal key={`${selected}-${ank}-${previewKey}`} patti={selected} ank={ank} active />
                </div>
              )}
            </div>
          )}

          <div>
            <Label>Filter by Ank (0–9)</Label>
            <div className="mt-2 grid grid-cols-6 gap-1.5 sm:grid-cols-11">
              <button
                type="button"
                onClick={() => setAnkFilter(null)}
                className={`h-10 rounded-lg text-xs font-bold ${
                  ankFilter === null ? "bg-[#3a0a0c] text-[#f7e6c4]" : "border border-[#e0d2b6] bg-white"
                }`}
              >
                All
              </button>
              {Array.from({ length: 10 }, (_, index) => String(index)).map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => setAnkFilter(ankFilter === digit ? null : digit)}
                  className={`h-10 rounded-lg text-sm font-bold ${
                    ankFilter === digit ? "bg-[#3a0a0c] text-[#f7e6c4]" : "border border-[#e0d2b6] bg-white"
                  }`}
                >
                  {digit}
                </button>
              ))}
            </div>
          </div>

          <div className="grid max-h-[260px] grid-cols-4 gap-2 overflow-y-auto rounded-xl border border-[#f0e6d2] p-2.5 sm:grid-cols-6">
            {options.map((patti) => (
              <button
                key={patti}
                type="button"
                onClick={() => {
                  setSelected(patti);
                  setQuery(patti);
                  setConfirming(false);
                }}
                className={`rounded-lg py-2.5 font-serif text-base font-bold transition ${
                  selected === patti ? "bg-[#3a0a0c] text-[#f7e6c4]" : "bg-[#fdfaf3] text-[#3a0a0c] hover:bg-[#f3e6cc]"
                }`}
              >
                {patti}
              </button>
            ))}
            {options.length === 0 && (
              <div className="col-span-full py-6 text-center text-xs text-neutral-500">No Patti match.</div>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}

export function SessionsTab({
  data,
  pending,
  upcoming,
  onDone,
  onNotice,
}: {
  data: AdminDashboardData;
  pending: BroadcastSession[];
  upcoming: BroadcastSession | null;
  onDone: () => void;
  onNotice: (message: string | null) => void;
}) {
  const [newStart, setNewStart] = useState(nextHourLocal);
  const [editing, setEditing] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const run = async (action: () => unknown, success: string) => {
    setBusy(true);
    try {
      await action();
      onNotice(success);
      onDone();
    } catch (error) {
      onNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Card
        title="Create hourly session"
        subtitle="One session per hour. Times use your local clock and are stored in UTC."
      >
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-[220px] flex-1">
            <Label>Start time</Label>
            <input
              type="datetime-local"
              value={newStart}
              onChange={(event) => setNewStart(event.target.value)}
              className={fieldClass()}
            />
          </label>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void run(
                () => createHourlySession({ data: { startsAt: new Date(newStart).toISOString() } }),
                "Session created.",
              )
            }
            className="inline-flex items-center gap-2 rounded-lg bg-[#3a0a0c] px-4 py-2 text-xs font-semibold text-[#f7e6c4] disabled:opacity-60"
          >
            <Plus className="h-3.5 w-3.5" /> Create session
          </button>
        </div>
        <div className="mt-4 rounded-lg bg-[#fdfaf3] p-3 text-[11px] leading-relaxed text-neutral-600">
          Upcoming:{" "}
          <strong>
            {upcoming
              ? `${shortSession(upcoming)} · ${formatIndiaDate(upcoming.startsAt)} ${formatIndiaTime(upcoming.startsAt)} IST`
              : "none"}
          </strong>
        </div>
      </Card>

      <Card
        title="Demo countdown"
        subtitle="Use this to test the five-minute broadcast without waiting for the hour."
      >
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void run(
                () => setDemoCountdown({ data: { action: "start", remaining: data.settings.countdownSeconds } }),
                "Demo countdown started.",
              )
            }
            className="rounded-lg bg-[#3a0a0c] px-4 py-2 text-xs font-semibold text-[#f7e6c4] disabled:opacity-60"
          >
            Start
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(() => setDemoCountdown({ data: { action: "pause" } }), "Demo countdown paused.")}
            className="rounded-lg border border-[#d8c9a8] px-4 py-2 text-xs font-semibold disabled:opacity-60"
          >
            Pause
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(() => setDemoCountdown({ data: { action: "reset" } }), "Demo countdown reset.")}
            className="rounded-lg border border-[#d8c9a8] px-4 py-2 text-xs font-semibold disabled:opacity-60"
          >
            Reset
          </button>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-lg bg-[#fdfaf3] p-3">
            <dt className="text-[11px] uppercase tracking-wider text-neutral-500">State</dt>
            <dd className="font-medium">
              {data.settings.demoEnabled ? (data.settings.demoRunning ? "Running" : "Paused") : "Off"}
            </dd>
          </div>
          <div className="rounded-lg bg-[#fdfaf3] p-3">
            <dt className="text-[11px] uppercase tracking-wider text-neutral-500">Set countdown</dt>
            <dd className="font-medium">{Math.round(data.settings.countdownSeconds / 60)} min</dd>
          </div>
        </dl>
      </Card>

      <Card
        title="Pending sessions"
        subtitle="Published sessions are locked and cannot be changed here."
        className="xl:col-span-2"
      >
        {pending.length === 0 ? (
          <p className="text-sm text-neutral-500">No pending sessions.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-[11px] uppercase tracking-wider text-neutral-500">
                <tr>
                  <th className="py-2">Session</th>
                  <th className="py-2">Session date</th>
                  <th className="py-2">Start time</th>
                  <th className="py-2 text-right">Change time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0e6d2]">
                {pending.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 font-medium">{shortSession(item)}</td>
                    <td className="py-2.5">{formatIndiaDate(item.startsAt, false)}</td>
                    <td className="py-2.5">{formatIndiaTime(item.startsAt)} IST</td>
                    <td className="py-2.5">
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <input
                          type="datetime-local"
                          value={editing[item.id] ?? toLocalInput(item.startsAt)}
                          onChange={(event) =>
                            setEditing((current) => ({ ...current, [item.id]: event.target.value }))
                          }
                          className="rounded-lg border border-[#d8c9a8] px-2 py-1.5 text-xs outline-none focus:border-[#c8952f]"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void run(
                              () =>
                                updatePendingSession({
                                  data: {
                                    sessionId: item.id,
                                    startsAt: new Date(editing[item.id] ?? item.startsAt).toISOString(),
                                  },
                                }),
                              "Session time updated.",
                            )
                          }
                          className="rounded-lg border border-[#c8952f] px-2.5 py-1.5 text-xs font-semibold text-[#8a5a14] disabled:opacity-60"
                        >
                          Save
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

export function HistoryTab({
  data,
  published,
  onDone,
  onNotice,
}: {
  data: AdminDashboardData;
  published: BroadcastSession[];
  onDone: () => void;
  onNotice: (message: string | null) => void;
}) {
  const [search, setSearch] = useState("");
  const [ankFilter, setAnkFilter] = useState<string>("all");
  const [correcting, setCorrecting] = useState<BroadcastSession | null>(null);
  const [newPatti, setNewPatti] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const rows = published.filter((item) => {
    if (ankFilter !== "all" && item.officialAnk !== ankFilter) return false;
    const haystack = `${item.sessionDate} ${formatIndiaDate(item.startsAt)} ${formatIndiaTime(item.startsAt)} ${item.officialPatti} ${item.officialAnk}`.toLowerCase();
    return haystack.includes(search.trim().toLowerCase());
  });

  const submitCorrection = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!correcting) return;
    setBusy(true);
    try {
      await correctPublishedResult({
        data: { sessionId: correcting.id, patti: newPatti.trim(), reason },
      });
      onNotice(
        `Result corrected for ${shortSession(correcting)} to ${newPatti.trim()}-${calculateAnk(newPatti.trim())}. Audit log recorded.`,
      );
      setCorrecting(null);
      setNewPatti("");
      setReason("");
      onDone();
    } catch (error) {
      onNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <Card
        title="Open Result history"
        subtitle="The latest 12 published results appear on the TV. Corrections require an audit reason."
      >
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by date, session, or Patti"
              className="w-full rounded-lg border border-[#d8c9a8] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#c8952f]"
            />
          </div>
          <select
            value={ankFilter}
            onChange={(event) => setAnkFilter(event.target.value)}
            aria-label="Filter by Ank"
            className="rounded-lg border border-[#d8c9a8] bg-white px-3 py-2 text-sm outline-none focus:border-[#c8952f]"
          >
            <option value="all">All Ank (0–9)</option>
            {Array.from({ length: 10 }, (_, index) => String(index)).map((digit) => (
              <option key={digit} value={digit}>
                Ank {digit}
              </option>
            ))}
          </select>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#fdfaf3] px-3 py-1.5 text-[11px] text-neutral-600">
            <Tv className="h-3.5 w-3.5" /> {Math.min(12, published.length)} on TV
          </div>
        </div>

        {correcting && (
          <form onSubmit={(e) => void submitCorrection(e)} className="mb-5 rounded-xl border border-[#c8952f] bg-[#fdfaf3] p-4">
            <div className="flex items-center gap-2 font-serif text-sm font-bold text-[#3a0a0c]">
              <ShieldAlert className="h-4 w-4 text-[#8a1a1f]" />
              Controlled Correction · Session {shortSession(correcting)} (Current: {correcting.officialPatti}-
              {correcting.officialAnk})
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-[160px_1fr]">
              <label>
                <Label>Official Patti</Label>
                <input
                  value={newPatti}
                  onChange={(event) => setNewPatti(event.target.value)}
                  maxLength={3}
                  placeholder="e.g. 245"
                  required
                  className={fieldClass()}
                />
                {newPatti.length === 3 && calculateAnk(newPatti) && (
                  <div className="mt-1 text-[11px] text-[#8a5a14]">
                    Calculated Ank: <strong>{calculateAnk(newPatti)}</strong>
                  </div>
                )}
              </label>
              <label>
                <Label>Audit reason</Label>
                <input
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Explain why this official result is being corrected"
                  required
                  minLength={3}
                  className={fieldClass()}
                />
              </label>
            </div>
            <div className="mt-3 flex gap-2">
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[#8a1a1f] px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"
              >
                {busy ? "Saving…" : "Confirm correction"}
              </button>
              <button
                type="button"
                onClick={() => setCorrecting(null)}
                className="rounded-lg border border-[#d8c9a8] bg-white px-3 py-2 text-xs"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {rows.length === 0 ? (
          <p className="text-sm text-neutral-500">No published results match.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-[11px] uppercase tracking-wider text-neutral-500">
                <tr>
                  <th className="py-2">Session</th>
                  <th className="py-2">Date</th>
                  <th className="py-2">Draw time</th>
                  <th className="py-2">Result</th>
                  <th className="py-2">Published</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0e6d2]">
                {rows.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 font-medium">{shortSession(item)}</td>
                    <td className="py-2.5">{formatIndiaDate(item.startsAt, false)}</td>
                    <td className="py-2.5">{formatIndiaTime(item.startsAt)}</td>
                    <td className="py-2.5 font-serif font-bold text-[#3a0a0c]">
                      {item.officialPatti}-{item.officialAnk}
                    </td>
                    <td className="py-2.5 text-neutral-600">
                      {item.publishedAt ? formatIndiaTime(item.publishedAt) : "—"}
                    </td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700">
                          <BadgeCheck className="h-3 w-3" /> Published
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setCorrecting(item);
                            setNewPatti(item.officialPatti ?? "");
                            setReason("");
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#e0d2b6] px-2 py-1 text-[11px] font-medium text-neutral-700 hover:border-[#c8952f]"
                        >
                          <Edit3 className="h-3 w-3" /> Correct
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Audit log" subtitle="Immutable trail of all official publications and controlled corrections.">
        {data.auditLogs.length === 0 ? (
          <p className="text-sm text-neutral-500">No audit entries recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[11px] uppercase tracking-wider text-neutral-500">
                <tr>
                  <th className="py-2">Time (IST)</th>
                  <th className="py-2">Action</th>
                  <th className="py-2">Change</th>
                  <th className="py-2">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0e6d2]">
                {data.auditLogs.map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-2 text-neutral-600">
                      {formatIndiaDate(entry.createdAt, false)} {formatIndiaTime(entry.createdAt, true)}
                    </td>
                    <td className="py-2 font-semibold uppercase">
                      {entry.action === "correct" ? (
                        <span className="text-[#8a1a1f]">Correction</span>
                      ) : (
                        <span className="text-emerald-700">Publish</span>
                      )}
                    </td>
                    <td className="py-2 font-serif font-bold text-[#3a0a0c]">
                      {entry.previousPatti ? `${entry.previousPatti}-${entry.previousAnk} → ` : ""}
                      {entry.newPatti}-{entry.newAnk}
                    </td>
                    <td className="py-2 text-neutral-700">{entry.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function useSettingsForm(settings: DisplaySettings, onDone: () => void, onNotice: (message: string | null) => void) {
  const [form, setForm] = useState(settings);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const save = async (next: DisplaySettings) => {
    setBusy(true);
    try {
      await saveDisplaySettings({
        data: {
          brandName: next.brandName,
          logoUrl: next.logoUrl,
          chakraUrl: next.chakraUrl,
          animationSpeed: next.animationSpeed,
          soundEnabled: next.soundEnabled,
          theme: next.theme,
          countdownSeconds: next.countdownSeconds,
          youtubeUrl: next.youtubeUrl,
          videoEnabled: next.videoEnabled,
          videoDurationSeconds: next.videoDurationSeconds,
        },
      });
      onNotice("Display settings saved.");
      onDone();
    } catch (error) {
      onNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  return { form, setForm, save, busy };
}

export function DisplayTab({
  settings,
  onDone,
  onNotice,
}: {
  settings: DisplaySettings;
  onDone: () => void;
  onNotice: (message: string | null) => void;
}) {
  const { form, setForm, save, busy } = useSettingsForm(settings, onDone, onNotice);
  const [preview, setPreview] = useState<string | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const uploadImage = async (file: File, target: "chakra" | "logo") => {
    setUploading(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      if (dataUrl.length > 2_400_000) throw new Error("Image is too large. Use an image under 1.5 MB.");
      if (target === "chakra") {
        setForm((current) => ({ ...current, chakraUrl: dataUrl }));
        setPreview(dataUrl);
        onNotice("Chakra artwork loaded. Save settings to apply it to the TV broadcast.");
      } else {
        setForm((current) => ({ ...current, logoUrl: dataUrl }));
        setLogoPreview(dataUrl);
        onNotice("Brand logo loaded. Save settings to apply it to the TV broadcast.");
      }
    } catch (error) {
      onNotice(errorText(error));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
      <Card title="Display settings" subtitle="These settings change the TV presentation.">
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            <Label>Brand name</Label>
            <input
              value={form.brandName}
              maxLength={40}
              onChange={(event) => setForm({ ...form, brandName: event.target.value })}
              className={fieldClass()}
            />
          </label>
          <label>
            <Label>Theme</Label>
            <select
              value={form.theme}
              onChange={(event) => setForm({ ...form, theme: event.target.value as DisplaySettings["theme"] })}
              className={fieldClass()}
            >
              <option value="royal-crimson">Royal crimson</option>
              <option value="deep-burgundy">Deep burgundy</option>
              <option value="champagne-ivory">Champagne ivory</option>
            </select>
          </label>
          <label>
            <Label>Animation speed (1 slow – 5 fast)</Label>
            <input
              type="range"
              min={1}
              max={5}
              step={1}
              value={form.animationSpeed}
              onChange={(event) => setForm({ ...form, animationSpeed: Number(event.target.value) })}
              className="mt-3 w-full"
            />
            <div className="text-xs text-neutral-500">Speed {form.animationSpeed}</div>
          </label>
          <label>
            <Label>Countdown length</Label>
            <select
              value={form.countdownSeconds}
              onChange={(event) => setForm({ ...form, countdownSeconds: Number(event.target.value) })}
              className={fieldClass()}
            >
              <option value={180}>3 minutes</option>
              <option value={300}>5 minutes</option>
              <option value={600}>10 minutes</option>
              <option value={900}>15 minutes</option>
            </select>
          </label>
        </div>
        <label className="mt-4 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.soundEnabled}
            onChange={(event) => setForm({ ...form, soundEnabled: event.target.checked })}
            className="h-4 w-4 accent-[#8a1a1f]"
          />
          Broadcast sound enabled by default
        </label>

        <div className="mt-5 border-t border-[#f0e6d2] pt-4">
          <Label>Brand logo</Label>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#c8952f] px-3 py-2 text-xs font-semibold text-[#8a5a14]">
              <Upload className="h-3.5 w-3.5" /> {uploading ? "Reading…" : "Upload logo"}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void uploadImage(file, "logo");
                }}
              />
            </label>
            <input
              value={form.logoUrl ?? ""}
              onChange={(event) => setForm({ ...form, logoUrl: event.target.value || null })}
              placeholder="https://… or an uploaded logo"
              className="min-w-[220px] flex-1 rounded-lg border border-[#d8c9a8] px-3 py-2 text-xs outline-none focus:border-[#c8952f]"
            />
            {(logoPreview || form.logoUrl) && (
              <button
                type="button"
                onClick={() => {
                  setForm({ ...form, logoUrl: null });
                  setLogoPreview(null);
                }}
                className="text-xs text-neutral-500 underline"
              >
                Use chakra emblem
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 border-t border-[#f0e6d2] pt-4">
          <Label>Zodiac Chakra artwork</Label>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#c8952f] px-3 py-2 text-xs font-semibold text-[#8a5a14]">
              <Upload className="h-3.5 w-3.5" /> {uploading ? "Reading…" : "Choose image"}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void uploadImage(file, "chakra");
                }}
              />
            </label>
            <input
              value={form.chakraUrl ?? ""}
              onChange={(event) => setForm({ ...form, chakraUrl: event.target.value || null })}
              placeholder="https://… or an uploaded image"
              className="min-w-[220px] flex-1 rounded-lg border border-[#d8c9a8] px-3 py-2 text-xs outline-none focus:border-[#c8952f]"
            />
            {(preview || form.chakraUrl) && (
              <button
                type="button"
                onClick={() => {
                  setForm({ ...form, chakraUrl: null });
                  setPreview(null);
                }}
                className="text-xs text-neutral-500 underline"
              >
                Use default artwork
              </button>
            )}
          </div>
          <div className="mt-2 text-[11px] text-neutral-500">Leave empty to keep the built-in chakra artwork.</div>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => void save(form)}
            className="rounded-lg bg-[#3a0a0c] px-4 py-2 text-xs font-semibold text-[#f7e6c4] disabled:opacity-60"
          >
            {busy ? "Saving…" : "Save display settings"}
          </button>
          <Link
            to="/display"
            target="_blank"
            className="inline-flex items-center gap-2 rounded-lg border border-[#c8952f] px-4 py-2 text-xs font-semibold text-[#8a5a14]"
          >
            <Tv className="h-3.5 w-3.5" /> Preview TV screen
          </Link>
        </div>
      </Card>

      <Card title="Preview" subtitle="Saved settings sync to connected TVs immediately.">
        <div className="grid place-items-center gap-4 rounded-xl bg-[#3a0a0c] p-8">
          <img
            src={preview ?? form.chakraUrl ?? "/chakra-spin.png"}
            alt="Chakra artwork preview"
            className="h-40 w-40 rounded-full object-cover ring-4 ring-[#c8952f]"
          />
          {(logoPreview || form.logoUrl) && (
            <div className="flex items-center gap-2 rounded-full border border-[#c8952f]/60 bg-black/30 px-3 py-1.5 text-xs text-[#f7e6c4]">
              <img
                src={logoPreview ?? form.logoUrl ?? ""}
                alt="Logo preview"
                className="h-6 w-6 rounded-full object-cover"
              />
              <span>Header Logo</span>
            </div>
          )}
        </div>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between border-b border-[#f0e6d2] pb-2">
            <dt className="text-neutral-500">Brand</dt>
            <dd className="font-medium">{form.brandName}</dd>
          </div>
          <div className="flex justify-between border-b border-[#f0e6d2] pb-2">
            <dt className="text-neutral-500">Countdown</dt>
            <dd className="font-medium">{Math.round(form.countdownSeconds / 60)} min</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-neutral-500">Sound</dt>
            <dd className="font-medium">{form.soundEnabled ? "On" : "Off"}</dd>
          </div>
        </dl>
      </Card>
    </div>
  );
}

export function MediaTab({
  settings,
  onDone,
  onNotice,
}: {
  settings: DisplaySettings;
  onDone: () => void;
  onNotice: (message: string | null) => void;
}) {
  const { form, setForm, save, busy } = useSettingsForm(settings, onDone, onNotice);
  const videoId = form.youtubeUrl ? getYouTubeVideoId(form.youtubeUrl) : null;
  const embedUrl = form.youtubeUrl ? getYouTubeEmbedUrl(form.youtubeUrl, { muted: true }) : null;

  return (
    <div className="grid gap-5 xl:grid-cols-[1.15fr_1fr]">
      <Card title="YouTube video mode" subtitle="Play a branded video between results. The TV never autoplays with sound.">
        <label>
          <Label>YouTube URL</Label>
          <input
            value={form.youtubeUrl ?? ""}
            onChange={(event) => setForm({ ...form, youtubeUrl: event.target.value || null })}
            placeholder="https://www.youtube.com/watch?v=…"
            className={fieldClass()}
          />
        </label>
        {form.youtubeUrl && !videoId && <p className="mt-1 text-[11px] text-red-700">This is not a valid YouTube URL.</p>}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label>
            <Label>Video display duration</Label>
            <select
              value={form.videoDurationSeconds}
              onChange={(event) => setForm({ ...form, videoDurationSeconds: Number(event.target.value) })}
              className={fieldClass()}
            >
              <option value={30}>30 seconds</option>
              <option value={60}>1 minute</option>
              <option value={120}>2 minutes</option>
              <option value={300}>5 minutes</option>
            </select>
          </label>
          <label className="flex items-end gap-2 pb-2 text-sm">
            <input
              type="checkbox"
              checked={form.videoEnabled}
              onChange={(event) => setForm({ ...form, videoEnabled: event.target.checked })}
              className="h-4 w-4 accent-[#8a1a1f]"
            />
            Enable video mode on the TV
          </label>
        </div>
        <button
          type="button"
          disabled={busy || (!!form.youtubeUrl && !videoId)}
          onClick={() => void save(form)}
          className="mt-5 rounded-lg bg-[#3a0a0c] px-4 py-2 text-xs font-semibold text-[#f7e6c4] disabled:opacity-60"
        >
          {busy ? "Saving…" : "Save media settings"}
        </button>
        <div className="mt-4 rounded-lg bg-[#fdfaf3] p-3 text-[11px] leading-relaxed text-neutral-600">
          Browsers block autoplay with sound. The embedded video starts muted, and the TV has a mute/unmute button.
          During the five-minute countdown, the TV automatically switches to the Zodiac Chakra presentation.
        </div>
      </Card>

      <Card title="Video preview" subtitle="This is the same embed the TV uses.">
        {embedUrl ? (
          <div className="overflow-hidden rounded-xl border border-[#e0d2b6] bg-black">
            <div className="aspect-video">
              <iframe
                key={embedUrl}
                src={embedUrl}
                title="YouTube video preview"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                className="h-full w-full"
              />
            </div>
          </div>
        ) : (
          <div className="grid aspect-video place-items-center rounded-xl border border-dashed border-[#e0d2b6] text-xs text-neutral-500">
            Enter a valid YouTube URL to preview the video.
          </div>
        )}
        <div className="mt-3 flex items-center gap-2 text-[11px] text-neutral-500">
          <Settings2 className="h-3.5 w-3.5" /> Video mode {form.videoEnabled ? "is on" : "is off"} ·{" "}
          {form.videoDurationSeconds}s per run
        </div>
      </Card>
    </div>
  );
}
