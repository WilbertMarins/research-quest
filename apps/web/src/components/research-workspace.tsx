"use client";

import { useEffect, useState } from "react";

import { ApiClientError, listDocuments } from "../lib/api";
import type { DocumentResponse, TaskResponse } from "../lib/api";
import DocumentUpload from "./document-upload";
import ResearchTaskForm from "./research-task-form";
import TaskHistory from "./task-history";
import TaskProgress from "./task-progress";

export default function ResearchWorkspace() {
  const [documents, setDocuments] = useState<DocumentResponse[]>([]);
  const [task, setTask] = useState<TaskResponse | null>(null);
  const [documentLoadError, setDocumentLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadDocuments() {
      try {
        const response = await listDocuments();
        if (!cancelled) {
          setDocuments(response.items);
        }
      } catch (error) {
        if (!cancelled) {
          setDocumentLoadError(
            error instanceof ApiClientError
              ? error.message
              : "Não foi possível carregar os documentos disponíveis.",
          );
        }
      }
    }

    void loadDocuments();
    return () => {
      cancelled = true;
    };
  }, []);

  function handleUploaded(uploaded: DocumentResponse) {
    setDocuments((current) => [
      uploaded,
      ...current.filter((document) => document.id !== uploaded.id),
    ]);
  }

  return (
    <div className="research-workspace">
      {documentLoadError ? (
        <p className="workspace-error" role="alert">
          {documentLoadError}
        </p>
      ) : null}
      <DocumentUpload documents={documents} onUploaded={handleUploaded} />
      <ResearchTaskForm documents={documents} onCreated={setTask} />
      <TaskHistory currentTask={task} onSelect={setTask} />
      {task ? <TaskProgress task={task} onUpdated={setTask} /> : null}
    </div>
  );
}
