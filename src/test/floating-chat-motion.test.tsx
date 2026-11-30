import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AssistantLauncher } from "@/components/grazu/floating-chat";

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  useRouterState: () => false,
}));
vi.mock("@/lib/grazu-api", () => ({
  useGrazuSession: () => ({ authState: "anonymous" }),
}));
vi.mock("@/components/grazu/regulatory-chat", () => ({
  RegulatoryChat: ({ onClose }: { onClose: () => void }) => (
    <button type="button" onClick={onClose}>
      Tutup percakapan
    </button>
  ),
}));

afterEach(cleanup);

describe("floating chat morph", () => {
  it("keeps one popup through rapid reversals and returns the launcher to its compact shape", async () => {
    render(<AssistantLauncher />);
    const launcher = screen.getByRole("button", { name: "Buka GRAZU AI Assistant" });
    fireEvent.click(launcher);
    expect(launcher).toHaveClass("rounded-t-none");
    expect(screen.getAllByRole("button", { name: "Tutup percakapan" })).toHaveLength(1);
    fireEvent.click(launcher);
    fireEvent.click(launcher);
    expect(screen.getAllByRole("button", { name: "Tutup percakapan" })).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Tutup percakapan" }));
    await waitFor(() => expect(launcher).toHaveClass("rounded-full"));
    expect(launcher).not.toHaveClass("rounded-t-none");
  });
});
