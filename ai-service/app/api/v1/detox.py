"""Internal detox suggestion endpoint for Spring Boot."""

from fastapi import APIRouter, Request

from app.schemas.common import ApiResponse, ok_response
from app.schemas.detox import DetoxSuggestion, DetoxSuggestionRequest

router = APIRouter()


@router.post("/detox/suggest", response_model=ApiResponse[DetoxSuggestion])
async def suggest_detox(payload: DetoxSuggestionRequest, request: Request) -> ApiResponse[DetoxSuggestion]:
    result = await request.app.state.gemini.suggest_detox(payload)
    return ok_response("Detox suggestion generated", result)
