import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NotificationCenter } from "@/components/grazu/notification-center";

afterEach(() => cleanup());

describe("navbar notification center", () => {
  it("opens and closes an honest empty state without an unread badge", async () => {
    render(<NotificationCenter />);
    const trigger = screen.getByRole("button", { name: "Buka notifikasi" });
    expect(trigger).toBeInTheDocument();
    expect(screen.queryByText("Belum ada notifikasi")).not.toBeInTheDocument();
    fireEvent.click(trigger);
    expect(screen.getByText("Belum ada notifikasi")).toBeInTheDocument();
    expect(
      screen.getByText("Informasi dan aktivitas terbaru akan muncul di sini."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Tandai Semua Dibaca" })).not.toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByText("Belum ada notifikasi")).not.toBeInTheDocument();
    fireEvent.click(trigger);
    expect(screen.getByText("Belum ada notifikasi")).toBeInTheDocument();
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 0));
      fireEvent.pointerDown(document.body, { pointerType: "mouse", button: 0 });
      fireEvent.click(document.body);
    });
    await waitFor(() => expect(screen.queryByText("Belum ada notifikasi")).not.toBeInTheDocument());
  });

  it("renders supplied notification states and enables read-all only with a mutation", () => {
    const markAll = vi.fn();
    render(
      <NotificationCenter
        notifications={[
          {
            id: "one",
            title: "Permintaan baru",
            description: "Ada permintaan keanggotaan.",
            createdAt: "2026-11-03T10:00:00Z",
            read: false,
          },
          {
            id: "two",
            title: "Permintaan ditinjau",
            description: "Peninjauan selesai.",
            createdAt: "2026-11-02T10:00:00Z",
            read: true,
          },
        ]}
        onMarkAllRead={markAll}
      />,
    );
    expect(screen.getByRole("button", { name: "Notifikasi, 1 belum dibaca" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Notifikasi, 1 belum dibaca" }));
    expect(screen.getByText("Permintaan baru")).toBeInTheDocument();
    expect(screen.getByText("Dibaca")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Tandai Semua Dibaca" }));
    expect(markAll).toHaveBeenCalledOnce();
  });
});
