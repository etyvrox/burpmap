from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class ProjectCreate(BaseModel):
    name: str


class ProjectRead(BaseModel):
    id: str
    name: str
    created_at: datetime
    endpoint_count: Optional[int] = 0

    class Config:
        from_attributes = True


class EndpointRead(BaseModel):
    id: str
    project_id: str
    url: Optional[str] = None
    host: Optional[str] = None
    port: Optional[int] = None
    protocol: Optional[str] = None
    method: Optional[str] = None
    path: Optional[str] = None
    extension: Optional[str] = None
    status_code: Optional[int] = None
    mime_type: Optional[str] = None
    response_length: Optional[int] = None
    comment: Optional[str] = None
    param_names: Optional[str] = None
    is_interesting: bool = False
    is_reviewed: bool = False
    notes: Optional[str] = ''
    created_at: datetime

    class Config:
        from_attributes = True


class EndpointDetail(EndpointRead):
    request: Optional[str] = None
    response: Optional[str] = None


class EndpointUpdate(BaseModel):
    is_interesting: Optional[bool] = None
    is_reviewed: Optional[bool] = None
    notes: Optional[str] = None
