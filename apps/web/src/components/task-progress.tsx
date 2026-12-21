"use client";

import { useEffect, useState } from "react";

import { ApiClientError, getTask } from "../lib/api";
import type { TaskResponse, TaskStatus } from "../lib/api";
import ProcessingSticker from "./processing-sticker";
import { taskStatusLabels } from "./task-status";

const POLL_INTERVAL_MS = 1_500;
const activeStatuses = new Set<TaskStatus>([
  "queued",
  "running",
  "waiting_for_tool",
  "retrying",
]);

interface TaskProgressProps {
  task: TaskResponse;
  onUpdated: (task: TaskResponse) => void;
}

export default function TaskProgress({ task, onUpdated }: TaskProgressProps) {
  const [pollError, setPollError] = useState<string | null>(null);

  useEffect(() => {
    if (!activeStatuses.has(task.status)) {
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    async function poll() {
      try {
        const updated = await getTask(task.id);
        if (!cancelled) {
          setPollError(null);
          onUpdated(updated);
        }
      } catch (error) {
        if (!cancelled) {
          setPollError(
            error instanceof ApiClientError
              ? error.message
              : "Não foi possível atualizar o estado da pesquisa.",
          );
          timer = setTimeout(poll, POLL_INTERVAL_MS);
        }
      }
    }

    timer = setTimeout(poll, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [task, onUpdated]);

  return (
    <section className="task-progress" aria-labelledby="task-progress-title">
      <div className="task-progress-heading">
        <div>
          <p className="eyebrow">Resultado</p>
          <h2 id="task-progress-title">Sua pesquisa</h2>
        </div>
        <p className={`task-status task-status-${task.status}`} role="status">
          {taskStatusLabels[task.status]}
        </p>
      </div>

      <p className="task-question">{task.question}</p>

      <div className="processing-stage" aria-label={`Etapa: ${taskStatusLabels[task.status]}`}>
        <ProcessingSticker status={task.status} />
        <p>
          {task.status === "completed"
            ? "Pesquisa concluída"
            : task.status === "failed"
              ? "A pesquisa não pôde ser concluída"
              : taskStatusLabels[task.status]}
        </p>
      </div>

      {pollError ? <p role="alert">{pollError}</p> : null}

      {activeStatuses.has(task.status) ? (
        <p className="task-waiting">
          A pesquisa continua em segundo plano. Esta página será atualizada
          automaticamente.
        </p>
      ) : null}

      {task.status === "failed" ? (
        <p className="task-failure" role="alert">
          {task.error_message ?? "A pesquisa não pôde ser concluída."}
        </p>
      ) : null}

      {task.status === "completed" && task.result ? (
        <div className="task-result">
          {task.result.insufficient_evidence ? (
            <p className="evidence-warning">
              Os documentos não contêm evidências suficientes para uma resposta
              conclusiva.
            </p>
          ) : null}
          <p className="task-answer">{task.result.answer}</p>

          {task.result.sources.length > 0 ? (
            <div className="task-sources">
              <h3>Fontes</h3>
              <ol>
                {task.result.sources.map((source) => (
                  <li key={source.chunk_id}>
                    <strong>{source.filename}</strong>
                    <p>{source.excerpt}</p>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
