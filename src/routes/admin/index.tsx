import { createFileRoute } from "@tanstack/react-router";

import { useAdminContext } from "@/components/admin/AdminContext";
import { ReleaseTab } from "@/components/admin/AdminTabs";
import { formatIndiaTime } from "@/lib/india-time";

export const Route = createFileRoute("/admin/")({
  component: AdminIndexRoute,
});

function AdminIndexRoute() {
  const { data, pending, refetch, onNotice } = useAdminContext();
  const latest = data.activity[0] ?? null;

  return (
    <div className="space-y-4">
      <ReleaseTab pending={pending} onDone={() => void refetch()} onNotice={onNotice} />
      {latest && (
        <div className="mx-auto flex max-w-2xl items-center justify-between rounded-2xl border border-[#e6d9bf] bg-white px-4 py-3 text-sm shadow-xs">
          <span className="text-neutral-600">Last Published</span>
          <span className="font-serif text-lg font-black text-[#3a0a0c]">
            {latest.patti}-{latest.ank}
          </span>
          <span className="text-xs text-neutral-500">{formatIndiaTime(latest.publishedAt)} IST</span>
        </div>
      )}
    </div>
  );
}
