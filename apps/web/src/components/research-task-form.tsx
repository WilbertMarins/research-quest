"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import { ApiClientError, createTask } from "../lib/api";
import type { DocumentResponse, TaskResponse } from "../lib/api";

interface ResearchTaskFormProps {
  documents: DocumentResponse[];
  onCreated: (task: TaskResponse) => void;
}

export default function ResearchTaskForm({
  documents,
  onCreated,
}: ResearchTaskFormProps) {
  const [question, setQuestion] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const availableIds = new Set(documents.map((document) => document.id));
    setSelectedIds((current) => [
      ...current.filter((id) => availableIds.has(id)),
      ...documents
        .map((document) => document.id)
        .filter((id) => !current.includes(id)),
    ]);
  }, [documents]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedQuestion = question.trim();
    if (!normalizedQuestion) {
      setErrorMessage("Escreva uma pergunta sobre os documentos.");
      return;
    }
    if (selectedIds.length === 0) {
      setErrorMessage("Selecione pelo menos um documento.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const task = await createTask(normalizedQuestion, selectedIds);
      onCreated(task);
      setQuestion("");
    } catch (error) {
      setErrorMessage(
        error instanceof ApiClientError
          ? error.message
          : "Não foi possível iniciar a pesquisa.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="task-panel" aria-labelledby="question-title">
      <div>
        <p className="eyebrow">Segunda etapa</p>
        <h2 id="question-title">Faça sua pergunta</h2>
        <p className="panel-description">
          Escolha as fontes que devem limitar o contexto da resposta.
        </p>
      </div>

      <form className="task-form" onSubmit={handleSubmit}>
        <label htmlFor="research-question">Pergunta</label>
        <textarea
          id="research-question"
          rows={4}
          value={question}
          disabled={isSubmitting || documents.length === 0}
          placeholder="Quais são os principais pontos dos documentos?"
          onChange={(event) => {
            setQuestion(event.target.value);
            setErrorMessage(null);
          }}
        />

        <fieldset disabled={isSubmitting || documents.length === 0}>
          <legend>Documentos selecionados</legend>
          {documents.length === 0 ? (
            <p>Envie um documento para habilitar a pesquisa.</p>
          ) : (
            documents.map((document) => (
              <label key={document.id}>
                <input
                  type="checkbox"
                  checked={selectedIds.includes(document.id)}
                  onChange={(event) =>
                    setSelectedIds((current) =>
                      event.target.checked
                        ? [...current, document.id]
                        : current.filter((id) => id !== document.id),
                    )
                  }
                />
                {document.filename}
              </label>
            ))
          )}
        </fieldset>

        <button
          type="submit"
          disabled={isSubmitting || documents.length === 0}
        >
          {isSubmitting ? "Iniciando…" : "Iniciar pesquisa"}
        </button>
        {errorMessage ? <p role="alert">{errorMessage}</p> : null}
      </form>
    </section>
  );
}
