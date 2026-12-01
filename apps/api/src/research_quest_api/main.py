from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from research_quest_api.documents.router import router as documents_router
from research_quest_api.settings import Settings, get_settings
from research_quest_api.tasks.router import router as tasks_router


async def health() -> dict[str, str]:
    return {"status": "ok"}


def create_app(settings: Settings | None = None) -> FastAPI:
    resolved_settings = settings or get_settings()
    application = FastAPI(
        title="Research Quest API",
        version="0.1.0",
    )
    application.state.settings = resolved_settings
    application.add_middleware(
        CORSMiddleware,
        allow_origins=list(resolved_settings.cors_origins),
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )
    application.include_router(documents_router)
    application.include_router(tasks_router)
    application.add_api_route("/health", health, methods=["GET"], tags=["health"])
    return application


app = create_app()
