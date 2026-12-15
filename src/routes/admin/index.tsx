import { createFileRoute } from "@tanstack/react-router";

import { useAdminContext } from "@/components/admin/AdminContext";
import { DashboardTab } from "@/components/admin/AdminTabs";

export const Route = createFileRoute("/admin/")({
  component: AdminIndexRoute,
});

function AdminIndexRoute() {
  const { data, upcoming, pending, published } = useAdminContext();
  return (
    <DashboardTab
      data={data}
      upcoming={upcoming}
      pendingCount={pending.length}
      publishedCount={published.length}
    />
  );
}
