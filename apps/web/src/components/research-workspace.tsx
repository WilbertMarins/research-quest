"use client";

import { useState } from "react";

import type { DocumentResponse, TaskResponse } from "../lib/api";
import DocumentUpload from "./document-upload";
import ResearchTaskForm from "./research-task-form";
import TaskProgress from "./task-progress";

export default function ResearchWorkspace() {
  const [documents, setDocuments] = useState<DocumentResponse[]>([]);
  const [task, setTask] = useState<TaskResponse | null>(null);

  function handleUploaded(uploaded: DocumentResponse) {
    setDocuments((current) => [
      uploaded,
      ...current.filter((document) => document.id !== uploaded.id),
    ]);
  }

  return (
    <div className="research-workspace">
      <DocumentUpload documents={documents} onUploaded={handleUploaded} />
      <ResearchTaskForm documents={documents} onCreated={setTask} />
      {task ? <TaskProgress task={task} onUpdated={setTask} /> : null}
    </div>
  );
}
