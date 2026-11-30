import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { sharedText } from "@/lib/shared-i18n";
import type { LanguageSetting } from "@/lib/user-settings";

export interface AppNotification {
  id: string;
  title: string;
  description: string;
  createdAt: string;
  read: boolean;
}

function notificationTime(value: string, language: LanguageSetting) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleString(language === "en" ? "en-US" : "id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
      });
}

export function NotificationCenter({
  notifications = [],
  onMarkAllRead,
  language = "id",
}: {
  notifications?: readonly AppNotification[];
  onMarkAllRead?: () => void;
  language?: LanguageSetting;
}) {
  const unreadCount = notifications.filter((item) => !item.read).length;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="relative size-10 rounded-full"
          aria-label={
            unreadCount > 0
              ? `${sharedText(language, "Notifikasi")}, ${unreadCount} ${sharedText(language, "belum dibaca")}`
              : sharedText(language, "Buka notifikasi")
          }
        >
          <Bell className="size-5" aria-hidden="true" />
          {unreadCount > 0 && (
            <span
              aria-hidden="true"
              className="absolute -right-0.5 -top-0.5 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-primary-foreground"
            >
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} className="w-[min(360px,calc(100vw-1rem))] p-0">
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <h2 className="text-sm font-semibold">{sharedText(language, "Notifikasi")}</h2>
          {onMarkAllRead && unreadCount > 0 && (
            <Button type="button" variant="ghost" size="sm" onClick={onMarkAllRead}>
              {sharedText(language, "Tandai Semua Dibaca")}
            </Button>
          )}
        </div>
        {notifications.length === 0 ? (
          <div className="flex flex-col items-center px-5 py-9 text-center">
            <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Bell className="size-5" aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm font-medium">
              {sharedText(language, "Belum ada notifikasi")}
            </p>
            <p className="mt-1 max-w-56 text-xs leading-5 text-muted-foreground">
              {sharedText(language, "Informasi dan aktivitas terbaru akan muncul di sini.")}
            </p>
          </div>
        ) : (
          <ul className="max-h-[min(360px,60vh)] divide-y overflow-y-auto overscroll-contain">
            {notifications.map((item) => (
              <li key={item.id} className={`px-4 py-3 ${item.read ? "" : "bg-accent/40"}`}>
                <div className="flex items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 size-1.5 shrink-0 rounded-full ${item.read ? "bg-transparent" : "bg-primary"}`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-medium">{item.title}</p>
                    <p className="mt-0.5 break-words text-xs leading-5 text-muted-foreground">
                      {item.description}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
                      <time dateTime={item.createdAt}>
                        {notificationTime(item.createdAt, language)}
                      </time>
                      <span>{sharedText(language, item.read ? "Dibaca" : "Belum dibaca")}</span>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
