import { useEffect, useState, type ReactNode } from "react";
import { Link, Navigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { GrazuApiError, useGrazuSession } from "@/lib/grazu-api";
import { safeAuthReturn } from "@/lib/auth-return";
import { RouteSkeleton } from "./loading";

export function RequireGrazuPermission({
  permission,
  children,
}: {
  permission: string;
  children: ReactNode;
}) {
  const session = useGrazuSession();
  const client = useQueryClient();
  const path = useRouterState({ select: (state) => state.location.href });
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    const clear = () => {
      setExpired(true);
      client.clear();
    };
    window.addEventListener("grazu-session-expired", clear);
    return () => window.removeEventListener("grazu-session-expired", clear);
  }, [client]);
  const returnTo = safeAuthReturn(path);
  if (expired || (session.error instanceof GrazuApiError && session.error.status === 401))
    return (
      <div role="status">
        <Navigate to="/signin" search={{ returnTo }} replace />
        <p>Sesi login diperlukan.</p>
        <Link to="/signin" search={{ returnTo }} className="underline">
          Masuk ke GRAZU-AI
        </Link>
      </div>
    );
  if (session.isPending) return <RouteSkeleton />;
  if (session.isError) return <p role="alert">{session.error.message}</p>;
  if (!session.data.permissions.includes(permission))
    return (
      <div role="alert">
        <h1 className="text-xl font-semibold">Akses ditolak (403)</h1>
        <p className="mt-2 text-sm">
          Akun Anda tidak memiliki izin {permission}. Hubungi pengelola atau keluar untuk masuk
          dengan akun yang sesuai.
        </p>
      </div>
    );
  return children;
}
