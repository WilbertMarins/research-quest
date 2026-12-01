"use client";

import { useEffect, useState } from "react";

import { ApiClientError, listTasks } from "../lib/api";
import type { TaskResponse } from "../lib/api";
import { taskStatusLabels } from "./task-status";

interface TaskHistoryProps {
  currentTask: TaskResponse | null;
  onSelect: (task: TaskResponse) => void;
}

export default function TaskHistory({
  currentTask,
  onSelect,
}: TaskHistoryProps) {
  const [tasks, setTasks] = useState<TaskResponse[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadHistory() {
      try {
        const response = await listTasks();
        if (!cancelled) {
          setTasks(response.items);
        }
      } catch (error) {
        if (!cancelled) {
          setLoadError(
            error instanceof ApiClientError
              ? error.message
              : "Não foi possível carregar o histórico.",
          );
        }
      }
    }

    void loadHistory();
    return () => {
      cancelled = true;
    };
  }, []);

  const visibleTasks = currentTask
    ? [currentTask, ...tasks.filter((task) => task.id !== currentTask.id)]
    : tasks;

  return (
    <section className="task-history" aria-labelledby="task-history-title">
      <div>
        <p className="eyebrow">Histórico</p>
        <h2 id="task-history-title">Pesquisas recentes</h2>
      </div>

      {loadError ? <p role="alert">{loadError}</p> : null}

      {visibleTasks.length === 0 && !loadError ? (
        <p className="empty-history">Nenhuma pesquisa iniciada.</p>
      ) : (
        <ol>
          {visibleTasks.map((task) => (
            <li key={task.id}>
              <button
                type="button"
                aria-current={task.id === currentTask?.id ? "true" : undefined}
                onClick={() => onSelect(task)}
              >
                <span className="history-question">{task.question}</span>
                <span className={`history-status history-status-${task.status}`}>
                  {taskStatusLabels[task.status]}
                </span>
                <time dateTime={task.created_at}>
                  {new Intl.DateTimeFormat("pt-BR", {
                    dateStyle: "short",
                    timeStyle: "short",
                  }).format(new Date(task.created_at))}
                </time>
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
