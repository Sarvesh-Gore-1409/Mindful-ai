"""Aggregate-only inputs for a single optional digital wellness suggestion."""

from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

DistractionHour = Annotated[str, StringConstraints(pattern=r"^(?:[01][0-9]|2[0-3]):00$")]


class DetoxSuggestionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    baselineMinutes: int = Field(ge=0, le=1440)
    observedDays: int = Field(ge=0, le=31)
    week: int = Field(ge=1, le=3)
    targetMinutes: int = Field(ge=0, le=1440)
    learningCompletions: int = Field(ge=0, le=10_000)
    distractionHours: list[DistractionHour] = Field(max_length=6)

    @field_validator("distractionHours")
    @classmethod
    def unique_hours(cls, hours: list[str]) -> list[str]:
        if len(hours) != len(set(hours)):
            raise ValueError("Duplicate distraction hours")
        return hours


class DetoxSuggestion(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, str_strip_whitespace=True)

    suggestion: str = Field(min_length=1, max_length=240)
