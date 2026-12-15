import { createFileRoute } from "@tanstack/react-router";

import { useAdminContext } from "@/components/admin/AdminContext";
import { SessionsTab } from "@/components/admin/AdminTabs";

export const Route = createFileRoute("/admin/sessions")({
  component: AdminSessionsRoute,
});

function AdminSessionsRoute() {
  const { data, pending, upcoming, refetch, onNotice } = useAdminContext();
  return (
    <SessionsTab
      data={data}
      pending={pending}
      upcoming={upcoming}
      onDone={() => void refetch()}
      onNotice={onNotice}
    />
  );
}
