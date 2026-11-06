import { createFileRoute } from "@tanstack/react-router";
import { ClientPortal } from "@/components/client-portal";
export const Route = createFileRoute("/locatario")({
  component: () => <ClientPortal role="tenant" />,
});
