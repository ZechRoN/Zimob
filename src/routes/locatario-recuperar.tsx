import { createFileRoute } from "@tanstack/react-router";
import { PasswordForm } from "@/components/password-form";
export const Route = createFileRoute("/locatario-recuperar")({
  component: () => <PasswordForm recovery returnTo="/locatario" resetPath="/locatario-senha" />,
});
