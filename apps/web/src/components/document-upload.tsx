"use client";

import { useState } from "react";
import type { FormEvent } from "react";

import { ApiClientError, uploadDocument } from "../lib/api";
import type { DocumentResponse } from "../lib/api";

const supportedExtensions = [".txt", ".md"];

function isSupportedFile(file: File): boolean {
  const filename = file.name.toLowerCase();
  return supportedExtensions.some((extension) => filename.endsWith(extension));
}

interface DocumentUploadProps {
  documents: DocumentResponse[];
  onUploaded: (document: DocumentResponse) => void;
}

export default function DocumentUpload({
  documents,
  onUploaded,
}: DocumentUploadProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedFile) {
      setErrorMessage("Selecione um arquivo TXT ou Markdown.");
      return;
    }
    if (!isSupportedFile(selectedFile)) {
      setErrorMessage("Formato não aceito. Envie um arquivo .txt ou .md.");
      return;
    }

    const form = event.currentTarget;
    setIsUploading(true);
    setErrorMessage(null);
    try {
      const uploaded = await uploadDocument(selectedFile);
      onUploaded(uploaded);
      setSelectedFile(null);
      form.reset();
    } catch (error) {
      setErrorMessage(
        error instanceof ApiClientError
          ? error.message
          : "Não foi possível enviar o documento.",
      );
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <section className="upload-panel" aria-labelledby="upload-title">
      <div>
        <p className="eyebrow">Primeira etapa</p>
        <h2 id="upload-title">Adicione suas fontes</h2>
        <p className="panel-description">
          Envie documentos TXT ou Markdown em UTF-8 para preparar a pesquisa.
        </p>
      </div>

      <form className="upload-form" onSubmit={handleSubmit}>
        <label htmlFor="document-file">Documento</label>
        <input
          id="document-file"
          name="file"
          type="file"
          accept=".txt,.md,text/plain,text/markdown"
          disabled={isUploading}
          onChange={(event) => {
            setSelectedFile(event.target.files?.[0] ?? null);
            setErrorMessage(null);
          }}
        />
        <button type="submit" disabled={isUploading || !selectedFile}>
          {isUploading ? "Enviando…" : "Enviar documento"}
        </button>
        {errorMessage ? <p role="alert">{errorMessage}</p> : null}
      </form>

      {documents.length > 0 ? (
        <div className="uploaded-documents" aria-live="polite">
          <h3>Documentos preparados</h3>
          <ul>
            {documents.map((document) => (
              <li key={document.id}>
                <strong>{document.filename}</strong>
                <span>
                  {document.chunk_count} chunks ·{" "}
                  {document.created ? "indexado agora" : "disponível"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
