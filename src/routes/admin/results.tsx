import { createFileRoute } from "@tanstack/react-router";

import { useAdminContext } from "@/components/admin/AdminContext";
import { ReleaseTab } from "@/components/admin/AdminTabs";

export const Route = createFileRoute("/admin/results")({
  component: AdminResultsRoute,
});

function AdminResultsRoute() {
  const { pending, refetch, onNotice } = useAdminContext();
  return <ReleaseTab pending={pending} onDone={() => void refetch()} onNotice={onNotice} />;
}
