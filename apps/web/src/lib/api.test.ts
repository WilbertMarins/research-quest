import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ApiClientError,
  createTask,
  listDocuments,
  uploadDocument,
} from "./api";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("API client", () => {
  it("envia documento como multipart sem definir Content-Type manualmente", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          id: "document-id",
          filename: "notes.md",
          status: "completed",
          created: true,
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const file = new File(["# Notes"], "notes.md", { type: "text/markdown" });

    await uploadDocument(file);

    const [, request] = fetchMock.mock.calls[0];
    expect(request.method).toBe("POST");
    expect(request.body).toBeInstanceOf(FormData);
    expect(request.headers).toBeUndefined();
  });

  it("converte erro público da API em ApiClientError", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            detail: {
              code: "invalid_document_selection",
              message: "Selected documents are unavailable.",
            },
          }),
          { status: 422, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    await expect(createTask("Question?", ["missing-id"])).rejects.toEqual(
      new ApiClientError(
        "Selected documents are unavailable.",
        "invalid_document_selection",
        422,
      ),
    );
  });

  it("lista documentos com paginação explícita", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ items: [], limit: 100, offset: 0, has_more: false }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await listDocuments();

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8000/api/documents?limit=100&offset=0",
      undefined,
    );
  });
});
