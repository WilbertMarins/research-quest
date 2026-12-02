import json
from collections.abc import Iterator
from pathlib import Path
from uuid import UUID

from fastapi.testclient import TestClient
from sqlalchemy import Engine, create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from research_quest_api.agent import AgentTaskExecutor
from research_quest_api.agent.prompts import PromptMessage
from research_quest_api.database import Base, get_session
from research_quest_api.embeddings import DeterministicEmbeddingProvider
from research_quest_api.embeddings.dependencies import get_embedding_provider
from research_quest_api.main import app
from research_quest_api.models import DocumentChunk
from research_quest_api.retrieval import RetrievedChunk
from research_quest_api.settings import Settings, get_settings
from research_quest_api.tasks.dispatch import get_task_dispatcher

FIXTURE_PATH = Path(__file__).parent / "fixtures" / "research-note.md"


class RecordingDispatcher:
    def __init__(self) -> None:
        self.task_ids: list[UUID] = []

    def dispatch(self, task_id: UUID) -> None:
        self.task_ids.append(task_id)


class FixedRetriever:
    def __init__(self, chunk: RetrievedChunk) -> None:
        self.chunk = chunk

    def search(
        self,
        query: str,
        *,
        top_k: int,
        document_ids: tuple[UUID, ...] | None = None,
    ) -> tuple[RetrievedChunk, ...]:
        assert document_ids is not None
        assert self.chunk.document_id in document_ids
        return (self.chunk,)


class CitingGenerator:
    def __init__(self, chunk_id: UUID) -> None:
        self.chunk_id = chunk_id

    def generate(self, messages: tuple[PromptMessage, ...]) -> str:
        return json.dumps(
            {
                "answer": "O sistema fundamenta respostas nos trechos recuperados.",
                "source_chunk_ids": [str(self.chunk_id)],
                "insufficient_evidence": False,
            }
        )


def create_test_session() -> tuple[Session, Engine]:
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    return Session(engine, expire_on_commit=False), engine


def test_research_flow_returns_a_grounded_answer() -> None:
    session, engine = create_test_session()
    dispatcher = RecordingDispatcher()
    settings = Settings(
        _env_file=None,
        embedding_dimension=384,
        chunk_size=500,
        chunk_overlap=50,
    )

    def override_session() -> Iterator[Session]:
        yield session

    app.dependency_overrides[get_session] = override_session
    app.dependency_overrides[get_settings] = lambda: settings
    app.dependency_overrides[get_embedding_provider] = lambda: (
        DeterministicEmbeddingProvider(dimension=384)
    )
    app.dependency_overrides[get_task_dispatcher] = lambda: dispatcher

    try:
        client = TestClient(app)
        document_response = client.post(
            "/api/documents",
            files={
                "file": (
                    FIXTURE_PATH.name,
                    FIXTURE_PATH.read_bytes(),
                    "text/markdown",
                )
            },
        )
        document = document_response.json()

        task_response = client.post(
            "/api/tasks",
            json={
                "question": "Como as respostas são fundamentadas?",
                "document_ids": [document["id"]],
            },
        )
        queued_task = task_response.json()

        assert document_response.status_code == 201
        assert task_response.status_code == 201
        assert queued_task["status"] == "queued"
        assert dispatcher.task_ids == [UUID(queued_task["id"])]

        chunk = session.scalar(
            select(DocumentChunk).where(
                DocumentChunk.document_id == UUID(document["id"])
            )
        )
        assert chunk is not None

        retrieved_chunk = RetrievedChunk(
            chunk_id=chunk.id,
            document_id=chunk.document_id,
            filename=document["filename"],
            content=chunk.content,
            chunk_index=chunk.chunk_index,
            score=0.95,
        )
        AgentTaskExecutor(
            session=session,
            retriever=FixedRetriever(retrieved_chunk),
            generator=CitingGenerator(chunk.id),
        ).execute(dispatcher.task_ids[0], trace_id="e2e-test-trace")

        completed_response = client.get(f"/api/tasks/{queued_task['id']}")
        completed_task = completed_response.json()

        assert completed_response.status_code == 200
        assert completed_task["status"] == "completed"
        assert completed_task["result"]["insufficient_evidence"] is False
        assert completed_task["result"]["sources"] == [
            {
                "document_id": document["id"],
                "chunk_id": str(chunk.id),
                "filename": FIXTURE_PATH.name,
                "excerpt": chunk.content,
            }
        ]
    finally:
        app.dependency_overrides.clear()
        session.close()
        engine.dispose()
