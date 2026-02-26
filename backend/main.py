"""BurpMap - Burp Suite XML coverage map tool."""
import os
import logging
from typing import List, Optional

from fastapi import FastAPI, Depends, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import func, and_, or_
from sqlalchemy.orm import Session

from database import engine, get_db
from models import Base, Project, Endpoint
from schemas import ProjectCreate, ProjectRead, EndpointRead, EndpointDetail, EndpointUpdate
from burp_parser import parse_burp_xml

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Create tables
Base.metadata.create_all(bind=engine)

app = FastAPI(title="BurpMap", version="1.0.0", docs_url="/api/docs", redoc_url=None)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── Projects ────────────────────────────────────────────────────────────────

@app.get("/api/projects", response_model=List[ProjectRead])
def list_projects(db: Session = Depends(get_db)):
    projects = db.query(Project).order_by(Project.created_at.desc()).all()
    result = []
    for p in projects:
        count = (
            db.query(func.count(Endpoint.id))
            .filter(Endpoint.project_id == p.id)
            .scalar()
        )
        result.append(ProjectRead(
            id=p.id,
            name=p.name,
            created_at=p.created_at,
            endpoint_count=count
        ))
    return result


@app.post("/api/projects", response_model=ProjectRead)
def create_project(data: ProjectCreate, db: Session = Depends(get_db)):
    project = Project(name=data.name)
    db.add(project)
    db.commit()
    db.refresh(project)
    return ProjectRead(id=project.id, name=project.name, created_at=project.created_at, endpoint_count=0)


@app.delete("/api/projects/{project_id}")
def delete_project(project_id: str, db: Session = Depends(get_db)):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    db.delete(project)
    db.commit()
    return {"ok": True}


# ─── Upload ───────────────────────────────────────────────────────────────────

@app.post("/api/projects/{project_id}/upload")
async def upload_burp_xml(
    project_id: str,
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    content = await file.read()
    try:
        endpoints_data = parse_burp_xml(content)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    added = 0
    skipped = 0
    for ep_data in endpoints_data:
        # Deduplicate by method + url
        exists = (
            db.query(Endpoint)
            .filter(
                Endpoint.project_id == project_id,
                Endpoint.method == ep_data['method'],
                Endpoint.url == ep_data['url'],
            )
            .first()
        )
        if exists:
            skipped += 1
            continue

        endpoint = Endpoint(project_id=project_id, **ep_data)
        db.add(endpoint)
        added += 1

    db.commit()
    return {"added": added, "skipped": skipped, "total": len(endpoints_data)}


# ─── Endpoints ────────────────────────────────────────────────────────────────

@app.get("/api/projects/{project_id}/endpoints", response_model=List[EndpointRead])
def get_endpoints(
    project_id: str,
    methods: Optional[str] = None,       # comma-separated: GET,POST
    statuses: Optional[str] = None,      # comma-separated: 2xx,3xx,4xx,5xx or exact codes
    search: Optional[str] = None,
    interesting_only: bool = False,
    unreviewed_only: bool = False,
    db: Session = Depends(get_db),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    query = (
        db.query(Endpoint)
        .filter(Endpoint.project_id == project_id)
        .filter(Endpoint.method != 'OPTIONS')
    )

    if methods:
        method_list = [m.strip().upper() for m in methods.split(',') if m.strip()]
        if method_list:
            query = query.filter(Endpoint.method.in_(method_list))

    if statuses:
        conditions = []
        for sc in statuses.split(','):
            sc = sc.strip()
            if sc.endswith('xx') and sc[0].isdigit():
                prefix = int(sc[0]) * 100
                conditions.append(
                    and_(Endpoint.status_code >= prefix, Endpoint.status_code < prefix + 100)
                )
            elif sc.isdigit():
                conditions.append(Endpoint.status_code == int(sc))
        if conditions:
            query = query.filter(or_(*conditions))

    if search:
        query = query.filter(
            or_(
                Endpoint.path.ilike(f'%{search}%'),
                Endpoint.host.ilike(f'%{search}%'),
                Endpoint.url.ilike(f'%{search}%'),
            )
        )

    if interesting_only:
        query = query.filter(Endpoint.is_interesting == True)

    if unreviewed_only:
        query = query.filter(Endpoint.is_reviewed == False)

    return (
        query
        .order_by(Endpoint.host, Endpoint.path, Endpoint.method)
        .all()
    )


@app.get("/api/projects/{project_id}/endpoints/{endpoint_id}", response_model=EndpointDetail)
def get_endpoint(project_id: str, endpoint_id: str, db: Session = Depends(get_db)):
    ep = (
        db.query(Endpoint)
        .filter(Endpoint.id == endpoint_id, Endpoint.project_id == project_id)
        .first()
    )
    if not ep:
        raise HTTPException(status_code=404, detail="Endpoint not found")
    return ep


@app.put("/api/projects/{project_id}/endpoints/{endpoint_id}", response_model=EndpointRead)
def update_endpoint(
    project_id: str,
    endpoint_id: str,
    data: EndpointUpdate,
    db: Session = Depends(get_db),
):
    ep = (
        db.query(Endpoint)
        .filter(Endpoint.id == endpoint_id, Endpoint.project_id == project_id)
        .first()
    )
    if not ep:
        raise HTTPException(status_code=404, detail="Endpoint not found")

    if data.is_interesting is not None:
        ep.is_interesting = data.is_interesting
    if data.is_reviewed is not None:
        ep.is_reviewed = data.is_reviewed
    if data.notes is not None:
        ep.notes = data.notes

    db.commit()
    db.refresh(ep)
    return ep


# ─── Stats ────────────────────────────────────────────────────────────────────

@app.get("/api/projects/{project_id}/stats")
def get_stats(project_id: str, db: Session = Depends(get_db)):
    base = db.query(Endpoint).filter(
        Endpoint.project_id == project_id,
        Endpoint.method != 'OPTIONS'
    )
    total = base.count()
    reviewed = base.filter(Endpoint.is_reviewed == True).count()
    interesting = base.filter(Endpoint.is_interesting == True).count()

    by_method = {}
    for row in base.with_entities(Endpoint.method, func.count(Endpoint.id)).group_by(Endpoint.method).all():
        by_method[row[0]] = row[1]

    return {
        "total": total,
        "reviewed": reviewed,
        "interesting": interesting,
        "coverage": round(reviewed / total * 100, 1) if total > 0 else 0,
        "by_method": by_method,
    }


# ─── Static files (served last so API routes take priority) ──────────────────

STATIC_DIR = os.path.join(os.path.dirname(__file__), '..', 'static')

if os.path.isdir(STATIC_DIR):
    # StaticFiles(html=True) automatically serves index.html for unknown paths (SPA routing)
    app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="static")
