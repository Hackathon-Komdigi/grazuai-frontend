import { createFileRoute, Outlet } from "@tanstack/react-router";
export const Route = createFileRoute("/app/use-cases/$id")({ component: () => <Outlet /> });
