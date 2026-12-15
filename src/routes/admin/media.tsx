import { createFileRoute } from "@tanstack/react-router";

import { useAdminContext } from "@/components/admin/AdminContext";
import { MediaTab } from "@/components/admin/AdminTabs";

export const Route = createFileRoute("/admin/media")({
  component: AdminMediaRoute,
});

function AdminMediaRoute() {
  const { data, refetch, onNotice } = useAdminContext();
  return <MediaTab settings={data.settings} onDone={() => void refetch()} onNotice={onNotice} />;
}
