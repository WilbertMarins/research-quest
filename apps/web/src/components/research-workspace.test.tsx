import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { listDocuments, listTasks } from "../lib/api";
import type { DocumentResponse } from "../lib/api";
import ResearchWorkspace from "./research-workspace";

vi.mock("../lib/api", async (importOriginal) => {
  const original = await importOriginal<typeof import("../lib/api")>();
  return { ...original, listDocuments: vi.fn(), listTasks: vi.fn() };
});

const document: DocumentResponse = {
  id: "document-id",
  filename: "saved-notes.md",
  mime_type: "text/markdown",
  size_bytes: 24,
  status: "completed",
  error_code: null,
  chunk_count: 2,
  created: false,
  created_at: "2026-12-01T12:00:00Z",
};

afterEach(() => {
  vi.clearAllMocks();
});

describe("ResearchWorkspace", () => {
  it("carrega documentos persistidos ao abrir a interface", async () => {
    vi.mocked(listDocuments).mockResolvedValue({
      items: [document],
      limit: 100,
      offset: 0,
      has_more: false,
    });
    vi.mocked(listTasks).mockResolvedValue({
      items: [],
      limit: 20,
      offset: 0,
      has_more: false,
    });

    render(<ResearchWorkspace />);

    expect(await screen.findAllByText("saved-notes.md")).toHaveLength(2);
    expect(listDocuments).toHaveBeenCalledOnce();
  });
});
