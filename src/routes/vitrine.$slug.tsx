import { createFileRoute, redirect } from "@tanstack/react-router";

// Keep previously shared showcase links working with the current public collection.
export const Route = createFileRoute("/vitrine/$slug")({
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/imoveis/$slug", params: { slug: params.slug }, replace: true });
  },
});
