import { useState } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { safeAuthReturn } from "@/lib/auth-return";
import { useQueryClient } from "@tanstack/react-query";
import { signOutGrazu, useGrazuSession } from "@/lib/grazu-api";
import { Button } from "@/components/ui/button";

export function PolicySessionControls() {
  const session = useGrazuSession();
  const client = useQueryClient();
  const navigate = useNavigate();
  const returnTo = safeAuthReturn(useRouterState({ select: (state) => state.location.href }));
  const [error, setError] = useState("");
  const [leaving, setLeaving] = useState(false);
  if (!session.isSuccess)
    return (
      <Button asChild variant="outline">
        <Link to="/signin" search={{ returnTo }}>
          Masuk
        </Link>
      </Button>
    );
  async function signOut() {
    if (leaving) return;
    setLeaving(true);
    try {
      await signOutGrazu();
      client.clear();
      await navigate({ to: "/" });
    } catch {
      setError("Sesi belum dapat dicabut. Coba keluar kembali.");
    } finally {
      setLeaving(false);
    }
  }
  return (
    <div className="flex items-center gap-3">
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      <span className="hidden text-xs text-muted-foreground sm:inline">Sesi GRAZU-AI</span>
      <Button variant="outline" disabled={leaving} onClick={() => void signOut()}>
        {leaving ? "Keluar…" : "Keluar"}
      </Button>
    </div>
  );
}
