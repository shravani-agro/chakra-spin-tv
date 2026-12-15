import { createFileRoute } from "@tanstack/react-router";

import { BroadcastScreen, broadcastHead, broadcastLoader } from "@/components/broadcast/BroadcastScreen";

export const Route = createFileRoute("/display")({
  loader: broadcastLoader,
  head: broadcastHead,
  component: BroadcastScreen,
});
