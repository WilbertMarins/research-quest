import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createTask } from "../lib/api";
import type { DocumentResponse, TaskResponse } from "../lib/api";
import ResearchTaskForm from "./research-task-form";

vi.mock("../lib/api", async (importOriginal) => {
  const original = await importOriginal<typeof import("../lib/api")>();
  return { ...original, createTask: vi.fn() };
});

const document: DocumentResponse = {
  id: "document-id",
  filename: "notes.md",
  mime_type: "text/markdown",
  size_bytes: 7,
  status: "completed",
  error_code: null,
  chunk_count: 2,
  created: true,
  created_at: "2026-12-01T12:00:00Z",
};

const task: TaskResponse = {
  id: "task-id",
  question: "What are the main points?",
  status: "queued",
  result: null,
  error_code: null,
  error_message: null,
  attempt_count: 0,
  max_attempts: 3,
  document_ids: [document.id],
  created_at: "2026-12-01T12:01:00Z",
  updated_at: "2026-12-01T12:01:00Z",
  started_at: null,
  finished_at: null,
};

afterEach(() => {
  vi.clearAllMocks();
});

describe("ResearchTaskForm", () => {
  it("cria tarefa com a pergunta e os documentos selecionados", async () => {
    vi.mocked(createTask).mockResolvedValue(task);
    const onCreated = vi.fn();
    render(<ResearchTaskForm documents={[document]} onCreated={onCreated} />);

    fireEvent.change(screen.getByLabelText("Pergunta"), {
      target: { value: "  What are the main points?  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Iniciar pesquisa" }));

    await waitFor(() =>
      expect(createTask).toHaveBeenCalledWith("What are the main points?", [
        document.id,
      ]),
    );
    expect(onCreated).toHaveBeenCalledWith(task);
  });

  it("permanece desabilitado enquanto não há documentos", () => {
    render(<ResearchTaskForm documents={[]} onCreated={vi.fn()} />);

    expect(screen.getByLabelText("Pergunta")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Iniciar pesquisa" })).toBeDisabled();
  });
});
