import { createFileRoute } from "@tanstack/react-router";
import { PasswordForm } from "@/components/password-form";
export const Route = createFileRoute("/locatario-senha")({
  component: () => <PasswordForm returnTo="/locatario" />,
});
