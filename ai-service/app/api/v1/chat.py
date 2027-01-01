"""Internal endpoint for generating a single Mochi reply."""

from fastapi import APIRouter, Request

from app.schemas.chat import ChatReply, ChatRequest
from app.schemas.common import ApiResponse, ok_response

router = APIRouter()


@router.post("/chat/generate", response_model=ApiResponse[ChatReply], response_model_exclude_none=True)
async def generate(payload: ChatRequest, request: Request) -> ApiResponse[ChatReply]:
    reply = await request.app.state.gemini.generate(payload)
    return ok_response("Mochi generated a reply", reply)
