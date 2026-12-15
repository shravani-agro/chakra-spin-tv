import { createContext, useContext } from "react";

import type { AdminDashboardData, BroadcastSession } from "@/lib/broadcast-types";

export interface AdminContextValue {
  data: AdminDashboardData;
  pending: BroadcastSession[];
  published: BroadcastSession[];
  upcoming: BroadcastSession | null;
  refetch: () => Promise<unknown>;
  onNotice: (message: string | null) => void;
}

export const AdminContext = createContext<AdminContextValue | null>(null);

export function useAdminContext() {
  const ctx = useContext(AdminContext);
  if (!ctx) {
    throw new Error("useAdminContext must be used inside AdminLayout");
  }
  return ctx;
}
