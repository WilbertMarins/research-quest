import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { uploadDocument } from "../lib/api";
import DocumentUpload from "./document-upload";

vi.mock("../lib/api", async (importOriginal) => {
  const original = await importOriginal<typeof import("../lib/api")>();
  return { ...original, uploadDocument: vi.fn() };
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("DocumentUpload", () => {
  it("envia arquivo aceito e apresenta o documento preparado", async () => {
    vi.mocked(uploadDocument).mockResolvedValue({
      id: "document-id",
      filename: "notes.md",
      mime_type: "text/markdown",
      size_bytes: 7,
      status: "completed",
      error_code: null,
      chunk_count: 2,
      created: true,
      created_at: "2026-12-01T12:00:00Z",
    });
    const onUploaded = vi.fn();
    render(<DocumentUpload documents={[]} onUploaded={onUploaded} />);
    const file = new File(["# Notes"], "notes.md", { type: "text/markdown" });

    fireEvent.change(screen.getByLabelText("Documento"), {
      target: { files: [file] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar documento" }));

    await waitFor(() => expect(uploadDocument).toHaveBeenCalledWith(file));
    expect(onUploaded).toHaveBeenCalledWith(
      expect.objectContaining({ id: "document-id", filename: "notes.md" }),
    );
  });

  it("rejeita extensão não suportada antes de chamar a API", () => {
    render(<DocumentUpload documents={[]} onUploaded={vi.fn()} />);
    const file = new File(["data"], "report.pdf", {
      type: "application/pdf",
    });

    fireEvent.change(screen.getByLabelText("Documento"), {
      target: { files: [file] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar documento" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Formato não aceito");
    expect(uploadDocument).not.toHaveBeenCalled();
  });
});
