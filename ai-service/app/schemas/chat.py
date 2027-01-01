"""Bounded inputs and outputs for Mochi's internal generation API."""

from datetime import datetime
from enum import StrEnum
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

MessageText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=400)]
ProfileText = Annotated[str, StringConstraints(max_length=80)]


class Intent(StrEnum):
    GENERAL = "general"
    CHECKIN = "checkin"
    CAREER = "career"
    ROADMAP = "roadmap"
    TIMETABLE = "timetable"
    TUTOR = "tutor"
    FOCUS = "focus"
    BROWSING = "browsing"
    PROGRESS = "progress"
    BREAK = "break"


class Action(StrEnum):
    CAREER = "explore-careers"
    TIMETABLE = "draft-timetable"
    ROADMAP = "review-roadmap"
    FOCUS = "plan-focus"
    BREAK = "take-break"
    EXPLAIN = "explain-concept"


class ChatTurn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    role: Literal["user", "mochi"]
    text: MessageText


class BrowserActivitySummary(BaseModel):
    model_config = ConfigDict(extra="forbid")

    activeMinutes: int = Field(ge=0, le=10080)
    productiveMinutes: int = Field(ge=0, le=10080)
    recreationalMinutes: int = Field(ge=0, le=10080)
    educationalMinutes: int = Field(ge=0, le=10080)


class ProgressSummary(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    focusMinutes: int = Field(ge=0, le=10080)
    learningMinutes: int = Field(ge=0, le=10080)
    completedTasks: int = Field(ge=0, le=10000)
    plannedTasks: int = Field(ge=0, le=10000)
    roadmapCompleted: int = Field(ge=0, le=1000)
    roadmapTotal: int = Field(ge=0, le=1000)
    focusScore: int | None = Field(default=None, ge=0, le=100)
    recreationalMinutes: int | None = Field(default=None, ge=0, le=10080)
    recreationReductionPercent: int | None = Field(default=None, ge=-2147483648, le=100)


class ProfileContext(BaseModel):
    model_config = ConfigDict(extra="forbid")

    preferredName: ProfileText = ""
    experience: Literal["genZ", "millennial", "genX", "freely"]
    interests: list[ProfileText] = Field(default_factory=list, max_length=5)
    careerGoal: ProfileText = ""
    completedMilestones: int = Field(default=0, ge=0, le=1000)
    browserActivity: BrowserActivitySummary | None = None
    progress: ProgressSummary | None = None


class ChatRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    message: MessageText
    history: list[ChatTurn] = Field(default_factory=list, max_length=8)
    profile: ProfileContext | None = None


class ModelReply(BaseModel):
    model_config = ConfigDict(extra="forbid")

    text: MessageText
    intent: Intent
    actions: list[Action] = Field(max_length=4)
    pose: Literal["explaining", "encouraging", "happy", "resting"]


class TokenUsage(BaseModel):
    inputTokens: int = Field(ge=0)
    outputTokens: int = Field(ge=0)
    totalTokens: int = Field(ge=0)


class ChatReply(ModelReply):
    id: UUID
    at: datetime
    usage: TokenUsage | None = None
