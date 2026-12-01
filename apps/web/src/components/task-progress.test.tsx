import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getTask } from "../lib/api";
import type { TaskResponse } from "../lib/api";
import TaskProgress from "./task-progress";

vi.mock("../lib/api", async (importOriginal) => {
  const original = await importOriginal<typeof import("../lib/api")>();
  return { ...original, getTask: vi.fn() };
});

const queuedTask: TaskResponse = {
  id: "task-id",
  question: "Quais são os principais pontos?",
  status: "queued",
  result: null,
  error_code: null,
  error_message: null,
  attempt_count: 0,
  max_attempts: 3,
  document_ids: ["document-id"],
  created_at: "2026-12-01T12:01:00Z",
  updated_at: "2026-12-01T12:01:00Z",
  started_at: null,
  finished_at: null,
};

const completedTask: TaskResponse = {
  ...queuedTask,
  status: "completed",
  result: {
    answer: "O documento descreve o fluxo principal.",
    insufficient_evidence: false,
    sources: [
      {
        document_id: "document-id",
        chunk_id: "chunk-id",
        filename: "notes.md",
        excerpt: "O fluxo começa pelo envio do documento.",
      },
    ],
  },
  attempt_count: 1,
  finished_at: "2026-12-01T12:02:00Z",
};

afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe("TaskProgress", () => {
  it("consulta uma tarefa ativa e entrega a atualização", async () => {
    vi.useFakeTimers();
    vi.mocked(getTask).mockResolvedValue(completedTask);
    const onUpdated = vi.fn();

    render(<TaskProgress task={queuedTask} onUpdated={onUpdated} />);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_500);
    });

    expect(getTask).toHaveBeenCalledWith(queuedTask.id);
    expect(onUpdated).toHaveBeenCalledWith(completedTask);
  });

  it("apresenta a resposta concluída e suas fontes", () => {
    render(<TaskProgress task={completedTask} onUpdated={vi.fn()} />);

    expect(screen.getByText(completedTask.result!.answer)).toBeVisible();
    expect(screen.getByText("notes.md")).toBeVisible();
    expect(
      screen.getByText("O fluxo começa pelo envio do documento."),
    ).toBeVisible();
    expect(getTask).not.toHaveBeenCalled();
  });
});
