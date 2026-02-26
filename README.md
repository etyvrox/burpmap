# BurpMap

A self-hosted tool for turning Burp Suite HTTP proxy exports into an interactive API coverage map. Upload an XML file, get a structured view of every endpoint — organized by host and path, with request/response inspection, per-endpoint notes, and a pannable mind map.

<img width="1502" height="777" alt="Screenshot 2026-02-26 at 18 31 27" src="https://github.com/user-attachments/assets/c9f3905c-1be2-4e3c-866f-6c6a522d0af6" />
<img width="1501" height="791" alt="Screenshot 2026-02-26 at 18 31 04" src="https://github.com/user-attachments/assets/76d533f0-407c-4832-be12-4c5bce468810" />


---

## Features

- **Upload Burp Suite XML** — drop the file exported from Proxy → HTTP History → Save Items
- **Two views, one toggle**
  - `≡ List` — collapsible tree grouped by host → path segment → endpoint
  - `⬡ Map` — interactive horizontal mind map, drag to pan, zoom with `+`/`−` or `Ctrl+Wheel`
- **Filters** — method (GET/POST/PUT/PATCH/DELETE/HEAD), status class (2xx/3xx/4xx/5xx), keyword search, interesting-only, unreviewed-only
- **Per-endpoint detail panel** — full decoded request & response, extracted parameters, notes field
- **Mark endpoints** — flag as ★ Interesting or ✓ Reviewed while working through the map
- **Multi-project** — create separate projects to keep different engagements isolated
- **Deduplication** — re-uploading the same file or an overlapping export skips duplicates (keyed by method + URL)
- **Single container** — React frontend, FastAPI backend, SQLite, and nginx all in one Docker image

---

## Quick start

### Docker Compose (recommended)

```bash
git clone <repo>
cd burpmap
docker compose up -d
```

Open [http://localhost:8080](http://localhost:8080).

Data is stored in a named Docker volume (`burpmap_data`) and survives container restarts.

### Build manually

```bash
docker build -t burpmap .
docker run -d -p 8080:8080 -v burpmap_data:/data burpmap
```

---

## Usage

1. **Create a project** — click `+ New Project` in the header and give it a name.
2. **Export from Burp Suite** — in the Proxy tab, select all items in HTTP History, right-click → Save Items → save as XML.
3. **Upload** — click `Upload XML` in the header, choose your file, wait for the import summary.
4. **Explore**
   - Use `≡ List` to navigate the tree and click an endpoint to open the detail panel.
   - Switch to `⬡ Map` for the mind map. Drag the canvas to pan, use the zoom controls in the top-right corner, or hold `Ctrl` and scroll.
5. **Work through the map** — mark endpoints as Interesting or Reviewed in the detail panel, add notes, review the raw request and response.

### Re-uploading

Uploads are idempotent. If you capture more traffic and re-export, uploading the new file only adds the previously unseen endpoints. The import result shows `added` vs `skipped` counts.

---

## Architecture

```
burpmap/
├── backend/
│   ├── main.py          # FastAPI app, REST endpoints
│   ├── burp_parser.py   # Burp XML → endpoint list
│   ├── models.py        # SQLAlchemy models (Project, Endpoint)
│   ├── schemas.py       # Pydantic schemas
│   ├── database.py      # SQLite engine, session factory
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── App.jsx               # Root layout, filter/view state
│       ├── components/
│       │   ├── CoverageTree.jsx  # List view (collapsible tree)
│       │   ├── MindMapView.jsx   # Map view (pannable mind map)
│       │   ├── DetailPanel.jsx   # Request/response, notes, flags
│       │   ├── FilterPanel.jsx   # Method/status/search filters
│       │   ├── Header.jsx        # Project switcher, upload trigger
│       │   └── UploadModal.jsx   # File upload dialog
│       └── services/api.js       # Axios API client
├── Dockerfile           # Multi-stage: Vite build → Python 3.11 + nginx
├── docker-compose.yml
├── nginx.conf
└── start.sh
```

**Backend:** FastAPI + SQLAlchemy + SQLite. No external database required.
**Frontend:** React 18, vanilla CSS-in-JS — no UI framework dependencies.
**Container:** Single image, single port (8080). nginx serves the built React app and proxies `/api/*` to uvicorn.

---

## API

Interactive docs at `/api/docs` once the container is running.

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/projects` | List projects |
| `POST` | `/api/projects` | Create project |
| `DELETE` | `/api/projects/{id}` | Delete project and all its endpoints |
| `POST` | `/api/projects/{id}/upload` | Upload Burp XML file |
| `GET` | `/api/projects/{id}/endpoints` | List endpoints (filterable) |
| `GET` | `/api/projects/{id}/endpoints/{eid}` | Get single endpoint with full request/response |
| `PUT` | `/api/projects/{id}/endpoints/{eid}` | Update endpoint (notes, flags) |
| `GET` | `/api/projects/{id}/stats` | Coverage stats (total, reviewed, by method) |

Endpoint query parameters: `methods`, `statuses`, `search`, `interesting_only`, `unreviewed_only`.

---

## Data model

| Field | Type | Description |
|-------|------|-------------|
| `url` | string | Full URL |
| `host` | string | Hostname |
| `port` | integer | Port |
| `protocol` | string | `http` or `https` |
| `method` | string | HTTP method |
| `path` | string | Path (without query string) |
| `status_code` | integer | HTTP response status |
| `mime_type` | string | Response MIME type |
| `response_length` | integer | Response body length in bytes |
| `request` | text | Decoded raw HTTP request |
| `response` | text | Decoded raw HTTP response |
| `param_names` | JSON | Extracted query/body parameter names |
| `is_interesting` | boolean | Manually flagged |
| `is_reviewed` | boolean | Manually marked reviewed |
| `notes` | text | Free-form notes |

---

## Supported Burp export format

BurpMap expects the **Proxy → HTTP History → Save Items** XML export. This is the `<items>/<item>` format, not the Burp Scanner findings export (`<issues>/<issue>`).

The parser:
- Strips the inline `<!DOCTYPE>` block before parsing (required for Python's standard XML library)
- Skips `OPTIONS` requests automatically
- Decodes `base64="true"` request and response fields
- Extracts parameter names from query strings, JSON bodies, form-encoded bodies, and multipart form fields

---

## Configuration

| Environment variable | Default | Description |
|----------------------|---------|-------------|
| `DB_PATH` | `/data/burpmap.db` | Path to the SQLite database file |

---

## Development

### Backend

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev   # proxies /api/* to localhost:8000 via vite.config.js
```

### Running both together without Docker

Start the backend on port 8000, then `npm run dev` in the frontend directory. The Vite dev server handles the proxy.

---

## License

MIT
