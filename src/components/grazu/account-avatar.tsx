import { useEffect, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { grazuResponse, useGrazuSession } from "@/lib/grazu-api";
import { initialsFromName } from "@/lib/user-settings";

export function AccountAvatar({ large = false }: { large?: boolean }) {
  const session = useGrazuSession();
  const user = session.authState === "authenticated" ? session.data?.user : undefined;
  const [photo, setPhoto] = useState<{ version: string; url: string } | null>(null);
  useEffect(() => {
    if (!user?.avatarVersion) return;
    const controller = new AbortController();
    let url: string | undefined;
    void grazuResponse("/me/avatar", { signal: controller.signal })
      .then((response) => response.blob())
      .then((blob) => {
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(blob);
        setPhoto({ version: user.avatarVersion!, url });
      })
      .catch(() => undefined);
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [user?.id, user?.avatarVersion]);
  return (
    <Avatar className={large ? "size-20" : "size-9"}>
      <AvatarImage
        src={photo?.version === user?.avatarVersion ? photo?.url : undefined}
        alt="Foto profil"
        className="object-cover"
      />
      <AvatarFallback className="bg-accent text-xs font-semibold text-accent-foreground">
        {initialsFromName(user?.displayName || "Pengguna")}
      </AvatarFallback>
    </Avatar>
  );
}
