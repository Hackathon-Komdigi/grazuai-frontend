import { useState } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { UseCaseMultiSelect } from "@/components/grazu/use-case-multi-select";

afterEach(cleanup);
beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

function Form() {
  const [value, setValue] = useState<string[]>([]);
  return (
    <UseCaseMultiSelect
      id="target-users"
      label="Target pengguna"
      value={value}
      options={["Masyarakat Umum", "Peneliti"]}
      onChange={setValue}
      onCreateCustom={vi.fn(async (name) => name)}
    />
  );
}

describe("pilihan kategori use case", () => {
  it("memilih beberapa nilai, menghapus chip, dan menambah kategori lainnya", async () => {
    render(<Form />);
    fireEvent.click(screen.getByRole("combobox", { name: "Target pengguna" }));
    fireEvent.click(screen.getByRole("option", { name: "Masyarakat Umum" }));
    fireEvent.click(screen.getByRole("option", { name: "Peneliti" }));
    expect(screen.getByRole("button", { name: "Hapus Masyarakat Umum" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hapus Peneliti" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "+ Lainnya" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Nama kategori lainnya" }), {
      target: { value: "Komunitas Lokal" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Hapus Komunitas Lokal" })).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Hapus Peneliti" }));
    expect(screen.queryByRole("button", { name: "Hapus Peneliti" })).not.toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Target pengguna" }), {
      key: "ArrowDown",
    });
    fireEvent.click(screen.getByRole("button", { name: "+ Lainnya" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Nama kategori lainnya" }), {
      target: { value: "komunitas lokal" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect(screen.getByText("Kategori ini sudah tersedia.")).toBeInTheDocument();
  });
});
