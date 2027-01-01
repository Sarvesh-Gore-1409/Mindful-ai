"""Bounded internal career-personalization contract."""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

CareerId = Literal["software", "games", "design", "data", "projects", "marketing", "cyber", "animation"]
Subject = Literal["computing", "mathematics", "science", "arts", "social-studies", "languages", "business"]
Interest = Literal["technology", "analysis", "creative", "people", "business"]
Skill = Literal["Programming", "Web development", "Testing", "Spreadsheets", "Statistics", "Communication",
                "Design", "Planning", "Writing", "Networking", "Storyboarding", "Animation"]
Title = Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9][A-Za-z0-9 &'/-]{0,79}$")]


class Choice(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: CareerId
    title: Title
    skills: list[Skill] = Field(max_length=8)


class PersonalizationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    task: Literal["recommend", "roadmap"]
    experience: Literal["genZ", "millennial", "genX", "freely"]
    education: Literal["school", "secondary", "diploma", "undergraduate", "postgraduate", "unspecified"]
    subjects: list[Subject] = Field(max_length=7)
    interests: list[Interest] = Field(max_length=5)
    skills: list[Skill] = Field(max_length=20)
    aspiration: CareerId | Literal["explore"]
    weeklyMinutes: int = Field(ge=15, le=1200)
    method: Literal["video", "reading", "practice"]
    choices: list[Choice] = Field(min_length=1, max_length=4)
    concepts: list[Title] = Field(max_length=8)

    @model_validator(mode="after")
    def check_scope(self):
        ids = {choice.id for choice in self.choices}
        if len(ids) != len(self.choices):
            raise ValueError("Duplicate career options")
        if self.task == "recommend" and (len(ids) < 2 or self.concepts):
            raise ValueError("Provide a shortlist without roadmap concepts")
        if self.task == "roadmap" and (len(ids) != 1 or not self.concepts):
            raise ValueError("Provide one career and its roadmap concepts")
        return self


class Personalization(BaseModel):
    model_config = ConfigDict(extra="forbid")

    careerIds: list[CareerId] = Field(max_length=2)
    emphasis: Literal["balanced", "short-sessions", "project-sessions"]
