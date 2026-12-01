import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { listTasks } from "../lib/api";
import type { TaskResponse } from "../lib/api";
import TaskHistory from "./task-history";

vi.mock("../lib/api", async (importOriginal) => {
  const original = await importOriginal<typeof import("../lib/api")>();
  return { ...original, listTasks: vi.fn() };
});

const completedTask: TaskResponse = {
  id: "completed-task-id",
  question: "O que o documento conclui?",
  status: "completed",
  result: {
    answer: "Uma conclusão fundamentada.",
    sources: [],
    insufficient_evidence: false,
  },
  error_code: null,
  error_message: null,
  attempt_count: 1,
  max_attempts: 3,
  document_ids: ["document-id"],
  created_at: "2026-12-01T12:00:00Z",
  updated_at: "2026-12-01T12:01:00Z",
  started_at: "2026-12-01T12:00:10Z",
  finished_at: "2026-12-01T12:01:00Z",
};

afterEach(() => {
  vi.clearAllMocks();
});

describe("TaskHistory", () => {
  it("lista pesquisas recentes e abre a tarefa selecionada", async () => {
    vi.mocked(listTasks).mockResolvedValue({
      items: [completedTask],
      limit: 20,
      offset: 0,
      has_more: false,
    });
    const onSelect = vi.fn();

    render(<TaskHistory currentTask={null} onSelect={onSelect} />);

    fireEvent.click(
      await screen.findByRole("button", {
        name: /O que o documento conclui\?/,
      }),
    );

    expect(onSelect).toHaveBeenCalledWith(completedTask);
    expect(screen.getByText("Concluída")).toBeVisible();
  });
});
