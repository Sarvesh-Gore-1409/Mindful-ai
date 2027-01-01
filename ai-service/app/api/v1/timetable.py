"""Internal timetable scheduling suggestion endpoint used by the Spring Boot backend."""

from fastapi import APIRouter, Request

from app.schemas.common import ApiResponse, ok_response
from app.schemas.timetable import TimetableSuggestion, TimetableSuggestionRequest

router = APIRouter()


@router.post("/timetable/suggest", response_model=ApiResponse[TimetableSuggestion])
async def suggest_timetable(
    payload: TimetableSuggestionRequest,
    request: Request,
) -> ApiResponse[TimetableSuggestion]:
    result = await request.app.state.gemini.suggest_timetable(payload)
    return ok_response("Timetable suggestion generated", result)
