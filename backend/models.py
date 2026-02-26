from sqlalchemy import Column, String, Integer, Boolean, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship, declarative_base
import uuid
from datetime import datetime

Base = declarative_base()


class Project(Base):
    __tablename__ = "projects"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String(255), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    endpoints = relationship("Endpoint", back_populates="project", cascade="all, delete-orphan")


class Endpoint(Base):
    __tablename__ = "endpoints"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    project_id = Column(String(36), ForeignKey("projects.id"), nullable=False)
    url = Column(String(4096))
    host = Column(String(512))
    port = Column(Integer)
    protocol = Column(String(10))
    method = Column(String(20))
    path = Column(String(4096))
    extension = Column(String(50))
    status_code = Column(Integer)
    mime_type = Column(String(100))
    response_length = Column(Integer)
    request = Column(Text)   # decoded raw HTTP request
    response = Column(Text)  # decoded raw HTTP response
    comment = Column(Text)
    param_names = Column(Text)   # JSON-encoded list of parameter names
    is_interesting = Column(Boolean, default=False)
    is_reviewed = Column(Boolean, default=False)
    notes = Column(Text, default='')
    created_at = Column(DateTime, default=datetime.utcnow)

    project = relationship("Project", back_populates="endpoints")
