import { createFileRoute } from "@tanstack/react-router";

import { useAdminContext } from "@/components/admin/AdminContext";
import { DisplayTab } from "@/components/admin/AdminTabs";

export const Route = createFileRoute("/admin/settings")({
  component: AdminSettingsRoute,
});

function AdminSettingsRoute() {
  const { data, refetch, onNotice } = useAdminContext();
  return <DisplayTab settings={data.settings} onDone={() => void refetch()} onNotice={onNotice} />;
}
