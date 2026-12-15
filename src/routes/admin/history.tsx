import { createFileRoute } from "@tanstack/react-router";

import { useAdminContext } from "@/components/admin/AdminContext";
import { HistoryTab } from "@/components/admin/AdminTabs";

export const Route = createFileRoute("/admin/history")({
  component: AdminHistoryRoute,
});

function AdminHistoryRoute() {
  const { data, published, refetch, onNotice } = useAdminContext();
  return <HistoryTab data={data} published={published} onDone={() => void refetch()} onNotice={onNotice} />;
}
