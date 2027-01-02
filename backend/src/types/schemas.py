from typing import Literal

from pydantic import BaseModel


class DatabaseHealthCheck(BaseModel):
    status: Literal["ok", "error"]
    latency_ms: float | None = None
    error: str | None = None


class LLMHealthCheck(BaseModel):
    status: Literal["ok", "not_configured"]
    configured: bool
    model: str


class HealthChecks(BaseModel):
    database: DatabaseHealthCheck
    llm: LLMHealthCheck


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded", "unhealthy"]
    environment: str
    timestamp: str
    uptime_seconds: float
    checks: HealthChecks


class Message(BaseModel):
    id: str
    role: str
    text: str
    timestamp: str


class Material(BaseModel):
    name: str
    type: str
    tags: list[str] | None = []


class Instruction(BaseModel):
    title: str
    type: str
    content: str


class StudentGrade(BaseModel):
    assessmentName: str
    score: float
    maxScore: float


class StudentCustomField(BaseModel):
    label: str
    value: str


class Student(BaseModel):
    name: str
    rollNumber: str
    email: str
    performanceIndicator: str
    attendance: float
    grades: list[StudentGrade] = []
    customFields: list[StudentCustomField] = []
    parentName: str | None = ""
    parentContact: str | None = ""
    parentNotes: str | None = ""


class AnalysisConfig(BaseModel):
    type: str
    scopeType: str
    selectedIds: list[str] = []
    customInstructions: str | None = ""


class ChatPayload(BaseModel):
    messages: list[Message]
    workspaceName: str = ""
    classItemName: str | None = None
    class_id: str | None = None
    confirmed_soft_warning: bool = False
    subject: str = ""
    academicYear: str = ""
    semester: str = ""
    teacherName: str = ""
    teachingStyle: str = ""
    specialNotes: str | None = ""
    assessmentPreferences: str | None = ""
    materials: list[Material] = []
    instructions: list[Instruction] = []
    students: list[Student] = []
    newAnalysisConfig: AnalysisConfig | None = None
