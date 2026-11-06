import { createFileRoute } from "@tanstack/react-router";
import { ClientPortal } from "@/components/client-portal";
export const Route = createFileRoute("/proprietario")({
  component: () => <ClientPortal role="landlord" />,
});
