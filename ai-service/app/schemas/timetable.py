"""Bounded internal timetable-scheduling advisory contract."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

Period = Literal["morning", "afternoon", "evening"]


class TimetableSuggestionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    experience: Literal["genZ", "millennial", "genX", "freely"]
    goal: str | None = Field(default=None, max_length=80)
    careerTitle: str | None = Field(default=None, max_length=80)
    conceptTitle: str | None = Field(default=None, max_length=90)
    requestedLearningMinutes: int = Field(ge=0, le=240)
    requestedRecreationMinutes: int = Field(ge=0, le=240)
    availableWeekdayMinutes: int = Field(ge=0, le=1440)
    availableWeekendMinutes: int = Field(ge=0, le=1440)
    currentPreferred: Period
    candidatePeriods: list[Period] = Field(min_length=1, max_length=3)
    hasExam: bool = False

    @model_validator(mode="after")
    def validate_candidates(self):
        if len(set(self.candidatePeriods)) != len(self.candidatePeriods):
            raise ValueError("Duplicate candidate study periods")
        return self


class TimetableSuggestion(BaseModel):
    model_config = ConfigDict(extra="forbid")

    preferred: Period
    explanation: str = Field(min_length=1, max_length=240)
    focusNote: str = Field(min_length=1, max_length=160)
