import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  Clock,
  History,
  LayoutDashboard,
  LogOut,
  Monitor,
  RefreshCw,
  Send,
  Youtube,
} from "lucide-react";

import { AdminContext } from "@/components/admin/AdminContext";
import { errorText } from "@/components/admin/AdminTabs";
import { checkAdminCredentials, isAdminSignedIn, setAdminSignedIn } from "@/lib/admin-auth";
import { getAdminDashboard } from "@/lib/broadcast.functions";
import type { AdminDashboardData } from "@/lib/broadcast-types";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Royal Zodiac — Admin Dashboard" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminPage,
});

const NAV_ITEMS = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/admin/results", label: "Release Result", icon: Send, exact: false },
  { to: "/admin/sessions", label: "Sessions", icon: Clock, exact: false },
  { to: "/admin/history", label: "History", icon: History, exact: false },
  { to: "/admin/media", label: "Media", icon: Youtube, exact: false },
  { to: "/admin/settings", label: "Display", icon: Monitor, exact: false },
] as const;

function AdminPage() {
  const [signedIn, setSignedIn] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setSignedIn(isAdminSignedIn());
  }, []);

  const signIn = (username: string, password: string) => {
    if (!checkAdminCredentials(username, password)) return false;
    setAdminSignedIn(true);
    setNotice(null);
    setSignedIn(true);
    return true;
  };

  const signOut = () => {
    setAdminSignedIn(false);
    setNotice(null);
    setSignedIn(false);
  };

  if (!signedIn) {
    return (
      <AdminShell>
        <AdminLogin onSignIn={signIn} />
      </AdminShell>
    );
  }

  return <AdminLayout notice={notice} onNotice={setNotice} onSignOut={signOut} />;
}

function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-[#fbf7ef] text-neutral-900">
      <header className="border-b border-[#e6d9bf] bg-[#3a0a0c] text-[#f7e6c4]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div>
            <div className="font-serif text-xl font-bold tracking-[0.18em]">ROYAL ZODIAC</div>
            <div className="text-[11px] tracking-[0.3em] text-[#d9b673]">ADMIN DASHBOARD</div>
          </div>
          <Link
            to="/display"
            className="rounded-lg border border-[#d9b673]/60 px-3 py-2 text-xs tracking-[0.15em] text-[#f7e6c4] transition hover:bg-[#d9b673]/15"
          >
            OPEN BROADCAST
          </Link>
        </div>
      </header>
      {children}
    </div>
  );
}

function AdminLogin({ onSignIn }: { onSignIn: (username: string, password: string) => boolean }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!onSignIn(username, password)) {
      setError("Wrong username or password.");
      return;
    }
    setError(null);
  };

  return (
    <main className="mx-auto grid max-w-4xl gap-8 px-5 py-12 md:grid-cols-[1.1fr_1fr] md:py-20">
      <div className="space-y-4">
        <h1 className="font-serif text-3xl font-bold text-[#3a0a0c]">Administrator sign in</h1>
        <p className="max-w-md text-sm leading-relaxed text-neutral-600">
          Only the administrator can publish the official Open Result. The broadcast never creates a result by itself.
        </p>
        <div className="rounded-xl border border-[#e6d9bf] bg-white p-4 text-xs leading-relaxed text-neutral-600">
          <div className="mb-1 font-semibold text-[#3a0a0c]">Session rules</div>
          One session each hour, in India time (Asia/Kolkata). The five-minute countdown starts on the hour boundary.
          The result stays pending until an administrator publishes it.
        </div>
      </div>
      <form onSubmit={submit} className="space-y-4 rounded-2xl border border-[#e6d9bf] bg-white p-6 shadow-sm">
        <label className="block text-sm font-medium">
          Username
          <input
            type="text"
            required
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            className="mt-1 w-full rounded-lg border border-[#d8c9a8] px-3 py-2 text-sm outline-none focus:border-[#c8952f]"
          />
        </label>
        <label className="block text-sm font-medium">
          Password
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-1 w-full rounded-lg border border-[#d8c9a8] px-3 py-2 text-sm outline-none focus:border-[#c8952f]"
          />
        </label>
        {error && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{error}</p>}
        <button
          type="submit"
          className="w-full rounded-lg bg-[#3a0a0c] px-4 py-2.5 text-sm font-semibold tracking-wide text-[#f7e6c4] transition hover:bg-[#571417]"
        >
          Sign in
        </button>
      </form>
    </main>
  );
}

function AdminLayout({
  notice,
  onNotice,
  onSignOut,
}: {
  notice: string | null;
  onNotice: (message: string | null) => void;
  onSignOut: () => void;
}) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const dashboard = useQuery<AdminDashboardData>({
    queryKey: ["admin-dashboard"],
    queryFn: () => getAdminDashboard(),
    refetchInterval: 30_000,
    retry: 1,
  });

  const data = dashboard.data;
  const pending = useMemo(
    () =>
      (data?.sessions ?? [])
        .filter((item) => item.status === "pending")
        .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()),
    [data?.sessions],
  );
  const published = useMemo(
    () =>
      (data?.sessions ?? [])
        .filter((item) => item.status === "published")
        .sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime()),
    [data?.sessions],
  );
  const upcoming = pending[0] ?? null;

  return (
    <AdminShell>
      <div className="mx-auto max-w-7xl px-5 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Admin sections" className="flex flex-wrap items-center gap-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = item.exact
                ? pathname === item.to || pathname === `${item.to}/`
                : pathname.startsWith(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold tracking-wide transition ${
                    active
                      ? "bg-[#3a0a0c] text-[#f7e6c4]"
                      : "border border-[#e0d2b6] bg-white text-neutral-700 hover:border-[#c8952f]"
                  }`}
                >
                  <Icon className="h-4 w-4" /> {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void dashboard.refetch()}
              className="inline-flex items-center gap-2 rounded-lg border border-[#e0d2b6] bg-white px-3 py-2 text-xs font-medium text-neutral-700 hover:border-[#c8952f]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${dashboard.isFetching ? "animate-spin" : ""}`} /> Refresh
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 rounded-lg border border-[#e0d2b6] bg-white px-3 py-2 text-xs font-medium text-neutral-700 hover:border-[#c8952f]"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </button>
          </div>
        </div>

        <div className="mt-3 text-xs text-neutral-500">Signed in as admin</div>

        {notice && (
          <div className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <span>{notice}</span>
            <button type="button" onClick={() => onNotice(null)} className="text-xs underline">
              Dismiss
            </button>
          </div>
        )}

        {dashboard.isError && (
          <div className="mt-4 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
            {errorText(dashboard.error)}
          </div>
        )}

        {dashboard.isLoading && !data ? (
          <div className="py-20 text-center text-sm text-neutral-500">Loading dashboard…</div>
        ) : data ? (
          <div className="mt-5">
            <AdminContext.Provider
              value={{
                data,
                pending,
                published,
                upcoming,
                refetch: () => dashboard.refetch(),
                onNotice,
              }}
            >
              <Outlet />
            </AdminContext.Provider>
          </div>
        ) : null}
      </div>
    </AdminShell>
  );
}
