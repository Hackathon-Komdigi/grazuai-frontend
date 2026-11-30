import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PolicyFilePicker } from "@/components/grazu/policy-file-picker";
import { PolicyTaxonomyMenu } from "@/components/grazu/policy-taxonomy-menu";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("regulatory form controls", () => {
  it("keeps taxonomy options left aligned, searchable, and shows one custom action", () => {
    Element.prototype.scrollIntoView = vi.fn();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const onSelect = vi.fn();
    const onCreate = vi.fn();
    render(
      <PolicyTaxonomyMenu
        items={[
          { value: "pedoman", label: "Pedoman" },
          { value: "sop", label: "SOP" },
        ]}
        selected={["pedoman"]}
        onSelect={onSelect}
        onCreate={onCreate}
        searchPlaceholder="Cari jenis dokumen…"
        emptyMessage="Tidak ditemukan."
      />,
    );
    const option = screen.getByRole("option", { name: "Pedoman" });
    expect(option).toHaveClass("justify-start", "text-left");
    expect(screen.getAllByRole("option", { name: "+ Lainya" })).toHaveLength(1);
    fireEvent.change(screen.getByPlaceholderText("Cari jenis dokumen…"), {
      target: { value: "SOP" },
    });
    expect(screen.getByRole("option", { name: "SOP" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Pedoman" })).not.toBeInTheDocument();
  });

  it("shows localized file controls and selected file details", () => {
    const onChange = vi.fn();
    const file = new File([new Uint8Array(Math.round(2.4 * 1024 * 1024))], "Pedoman AI.pdf", {
      type: "application/pdf",
    });
    const view = render(<PolicyFilePicker id="policy-file-test" file={null} onChange={onChange} />);
    expect(screen.getByRole("button", { name: "Pilih file" })).toBeInTheDocument();
    fireEvent.change(document.getElementById("policy-file-test")!, { target: { files: [file] } });
    expect(onChange).toHaveBeenCalledWith(file);
    view.rerender(<PolicyFilePicker id="policy-file-test" file={file} onChange={onChange} />);
    expect(screen.getByText("Pedoman AI.pdf")).toHaveAttribute("title", "Pedoman AI.pdf");
    expect(screen.getByText(/PDF · 2.4 MB/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Hapus file Pedoman AI.pdf" }));
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(screen.queryByText("Choose File")).not.toBeInTheDocument();
  });
});
