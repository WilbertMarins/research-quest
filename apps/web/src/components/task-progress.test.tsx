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

  it("distingue uma nova tentativa enquanto mantém o polling ativo", () => {
    vi.useFakeTimers();
    const retryingTask: TaskResponse = {
      ...queuedTask,
      status: "retrying",
      attempt_count: 2,
      updated_at: "2026-12-01T12:01:30Z",
    };

    render(<TaskProgress task={retryingTask} onUpdated={vi.fn()} />);

    expect(screen.getByRole("status")).toHaveTextContent("Tentando novamente");
    expect(screen.getByText(/continua em segundo plano/)).toBeVisible();
  });

  it("apresenta a etapa visual do processamento", () => {
    render(<TaskProgress task={queuedTask} onUpdated={vi.fn()} />);

    expect(screen.getByLabelText("Etapa: Na fila")).toBeVisible();
    expect(screen.getByText("Na fila")).toBeVisible();
  });

  it.each([
    ["running", "Pesquisando"],
    ["waiting_for_tool", "Consultando fontes"],
  ] as const)("apresenta o estado ativo %s", (status, label) => {
    vi.useFakeTimers();

    render(
      <TaskProgress
        task={{ ...queuedTask, status }}
        onUpdated={vi.fn()}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent(label);
  });

  it("apresenta a mensagem pública de uma falha terminal", () => {
    const failedTask: TaskResponse = {
      ...queuedTask,
      status: "failed",
      error_code: "model_unavailable",
      error_message: "O provedor de respostas está temporariamente indisponível.",
      attempt_count: 3,
      finished_at: "2026-12-01T12:03:00Z",
    };

    render(<TaskProgress task={failedTask} onUpdated={vi.fn()} />);

    expect(screen.getByRole("status")).toHaveTextContent("Falhou");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "O provedor de respostas está temporariamente indisponível.",
    );
    expect(getTask).not.toHaveBeenCalled();
  });

  it("informa quando as fontes não sustentam uma resposta conclusiva", () => {
    const insufficientTask: TaskResponse = {
      ...completedTask,
      result: {
        answer:
          "Não há evidências suficientes nos documentos enviados para responder.",
        sources: [],
        insufficient_evidence: true,
      },
    };

    render(<TaskProgress task={insufficientTask} onUpdated={vi.fn()} />);

    expect(
      screen.getByText(/não contêm evidências suficientes/i),
    ).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Fontes" })).toBeNull();
  });
});
