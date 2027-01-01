"""Internal Gemini-assisted catalog ranking and pacing."""

from fastapi import APIRouter, Request

from app.schemas.career import Personalization, PersonalizationRequest
from app.schemas.common import ApiResponse, ok_response

router = APIRouter()


@router.post("/career/personalize", response_model=ApiResponse[Personalization])
async def personalize(payload: PersonalizationRequest, request: Request) -> ApiResponse[Personalization]:
    result = await request.app.state.gemini.personalize_career(payload)
    return ok_response("Career guidance personalized", result)
