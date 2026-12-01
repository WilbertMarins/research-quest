import type { TaskStatus } from "../lib/api";

export const taskStatusLabels: Record<TaskStatus, string> = {
  queued: "Na fila",
  running: "Pesquisando",
  waiting_for_tool: "Consultando fontes",
  retrying: "Tentando novamente",
  completed: "Concluída",
  failed: "Falhou",
};
