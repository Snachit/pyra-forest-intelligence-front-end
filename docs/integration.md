# PYRA: how the dashboard and the backend work together

This guide explains the two services that make up PYRA, how they talk to each other, where every number on the
dashboard comes from, and how to run, update and troubleshoot the whole system.

---

## 1. The system in one picture

```mermaid
flowchart LR
    user([Browser])

    subgraph dashboard ["dashboard · Next.js · port 3000"]
        pages["Pages<br/>landing, overview, seasons,<br/>audit, estimator, model"]
        client["API client<br/>src/lib/api/client.ts"]
        static[("Static data<br/>dataset-stats.json<br/>backend-results.json")]
    end

    subgraph api ["api · FastAPI · port 8000"]
        routes["Endpoints<br/>/health · /model/info · /predict"]
        predictor["Predictor<br/>loaded once at start-up"]
    end

    model[("models/<br/>pyra_v1.joblib<br/>model card")]
    data[("Data/<br/>wildfire_events.csv")]

    user -- "1. loads the pages" --> pages
    pages --> static
    pages --> client
    client -- "2. fetch() from the browser" --> routes
    routes --> predictor
    predictor --> model
    data -. "read by scripts at build time" .-> static
```

The important idea: **the browser talks to both services directly.** It downloads the pages from the dashboard
(port 3000), then the JavaScript in those pages calls the API (port 8000) with `fetch()`. The dashboard server
never calls the API itself. That is why:

- the API address is the address *the browser* uses (`http://localhost:8000`), not a Docker-internal name;
- the API must allow the dashboard's origin with CORS (`http://localhost:3000`).

---

## 2. The two services

| | **api** | **dashboard** |
|---|---|---|
| What it is | The machine-learning backend | The user interface |
| Technology | Python, FastAPI, Uvicorn, scikit-learn | Next.js 16, React 19, three.js |
| Folder / repository | `PYRA — Forest Intelligence Backend` | `PYRA — Forest Intelligence` (this one) |
| Port | 8000 (interactive docs at `/docs`) | 3000 |
| Container | `pyra-api` | `pyra-dashboard` |
| Image | `pyra-backend:latest` | `pyra-dashboard` |
| Built from | the backend's `Dockerfile` | this folder's `Dockerfile` |
| Its job | Load the trained pipeline once, validate requests, return estimates and the model card | Show the data, the audit and the model; collect inputs; display estimates |
| It never | draws anything | computes a prediction itself |

**Separation of responsibilities.** All machine learning lives in the backend. The dashboard only sends the six
inputs and displays the answer. If the model changes, the dashboard does not need to change.

### What the containers receive

- **api** gets the dataset (`Data/`) and the trained model (`models/`) **mounted read-only** from the backend
  folder. They are not copied into the image: the CSV has an unknown licence, and a retrained model is picked up
  by restarting the container, without rebuilding the image. Read-only means serving can never change them.
- **dashboard** gets the API address at **build time** (see section 7). It contains everything else: the pages,
  the dataset statistics and the experiment results, pre-computed into JSON files.

### Start-up order

`compose.yaml` makes the dashboard wait until the API is **healthy**: the backend image has a health check that
calls `GET /health` every 30 seconds. `docker compose ps` shows `(healthy)` when it passes.

---

## 3. The endpoints

| Endpoint | Used by the dashboard? | Where | What it returns |
|---|---|---|---|
| `GET /health` | Yes | Sidebar status card, landing footer | `{"status": "ok", "model_loaded": true}` |
| `GET /model/info` | Yes | Model page, estimator (allowed values) | The model card: model, inputs, exclusions, training data, selection, validation comparison, test result, uncertainty range, limitations |
| `POST /predict` | Yes | Estimator | An estimate in hectares, an 80 % range, warnings, model quality, limitations |
| `GET /` | No | n/a | API name and version |
| `GET /regions` | No | n/a | The 42 regions. The dashboard already has them from its own dataset statistics. |
| `POST /predict/region` | No | n/a | An estimate from a region id and a date. The estimator sends all six inputs instead, so latitude and longitude can be edited and the request panel shows exactly what was sent. |

Try any endpoint by hand at <http://localhost:8000/docs>.

---

## 4. Following one estimate from click to screen

1. **You choose a place and a date** in the estimator (`src/components/dashboard/estimator.tsx`). The place
   can be anywhere, not only one of the 42 regions:
   - **a known region** from the list or a marker on the globe fills in everything: latitude, longitude,
     continent, climate zone and vegetation;
   - **any other point**, clicked on the globe or typed as latitude and longitude, becomes a "Custom location".
     The continent, climate zone and vegetation are prefilled from the **nearest known region** (great-circle
     distance, `src/lib/geo.ts`) and can be changed to any value the model accepts. Those lists come from
     `GET /model/info` → `input_schema`; without the API, from the values in the 42 regions.

   The result says how far the point is from the nearest known region. It gets an **Extrapolation** chip when
   the point is more than 500 km from every region, or when the backend returns a warning (a number outside the
   training range, or a continent / climate / vegetation combination that never occurs in the data). The
   comparison scale and the offline fallback then use the nearest known region, and say so.
2. **The dashboard builds the request** with only the six inputs known before a fire starts:

   ```json
   { "date": "2027-11-15", "latitude": 37.06, "longitude": -119.12,
     "continent": "North America", "climate_zone": "Mediterranean", "vegetation_type": "Chaparral/Forest" }
   ```

3. **The client sends it**: `estimate()` in `src/lib/api/client.ts` calls `POST /predict`, with a 4-second timeout.
4. **The backend validates** it with Pydantic (types, ranges, then the categories against the model card). A bad
   value gets a `422` error naming the field.
5. **The backend predicts**: it turns the date into a cyclical day of the year, runs the saved scikit-learn
   pipeline (preprocessing and model together), and converts the log prediction back to hectares.
6. **The backend answers**:

   ```json
   { "estimate_hectares": 9015.3,
     "range": { "low_hectares": 788.5, "high_hectares": 166675.0, "coverage": 0.8, "meaning": "..." },
     "warnings": [], "model_version": "pyra_v1", "model_quality": "On unseen years ...", "limitations": ["..."] }
   ```

7. **The client translates** it into the shape the page displays (`fromModel()` in `client.ts`), and the page
   shows the figure, the range, any warnings, the model quality line, the limitations and a "Live model" chip.

---

## 5. The contract: one file keeps both sides in step

`src/lib/api/contract.ts` holds TypeScript types that mirror the backend's Pydantic schemas
(`pyra/api/schemas.py`) and model card. If the backend changes a field, update this file first: the TypeScript
compiler then points at every place in the dashboard that must follow.

| Backend field (`POST /predict`) | Shown on screen as |
|---|---|
| `estimate_hectares` | The large figure, "its typical size is about 9,015 ha" (rounded for display) |
| `range.low_hectares`, `range.high_hectares` | "80 % range: 789 to 166,700 ha" and the band on the size scale |
| `range.coverage` | "In the validation years, 80 % of fires ended up within this range of their estimate." |
| `warnings` | One alert line each |
| `model_quality` | The info line under the scale |
| `limitations` | The disclaimer at the bottom |
| `model_version` | "Request sent to the model (pyra_v1)" |

---

## 6. Where every number comes from

Three kinds of data appear on the dashboard. Each one is labelled on screen with a status chip.

| Kind | Chip | Source | Updated by |
|---|---|---|---|
| **Live** | Live model | The API, at the moment you open the page | Restarting the API with a new model |
| **Copied from backend runs** | Real data / From the final evaluation | `src/data/backend-results.json`, generated from the backend's `runs/` folder | `npm run data:backend`, then rebuild |
| **Computed from the CSV** | Real data | `src/data/dataset-stats.json`, generated from `Data/wildfire_events.csv` | `npm run data:stats`, then rebuild |

Page by page:

| Page | What is shown | Source |
|---|---|---|
| Landing | Fire counts, skew chart, column grid | CSV statistics; column roles from the backend's feature policy (`src/data/columns.ts`) |
| Landing footer | Model status | Live (`/health`) |
| Overview, Seasons | Regions, fires per year and month, burned-area distribution | CSV statistics |
| Data audit | Feature policy, provenance evidence | Backend audit reports (`src/data/audit.ts`) |
| Data audit | Honesty experiment (leakage ladder), add-on experiment | Backend runs (`backend-results.json`) |
| Estimator | The estimate | Live (`/predict`), or the regional baseline if the API is down |
| Model | Setup, test result, validation table, inputs, uncertainty | Live (`/model/info`) |
| Model | Size-class matrix | Backend runs (`backend-results.json`) |

Why some results are copied rather than served: the experiments (leakage ladder, add-on columns) and the
size-class matrix are one-off runs written to files. They are not part of the served model, so the API does not
expose them. `scripts/build-backend-results.mjs` reads the newest run of each kind and records its run id in the
JSON, so every copied number can be traced back to the run that produced it.

---

## 7. When the API is not there

The dashboard never breaks because of the API. The client handles three cases:

| Situation | Status shown | Estimator answers with |
|---|---|---|
| API address not set at build time | Not connected | The region's historical median and middle half of past fires, labelled **Baseline**: "The model API is not connected…" |
| API set but not answering (down, wrong port, timeout after 4 s) | API offline | The same baseline: "The model API did not answer…" |
| API answering with a model loaded | Live model | The model's estimate |

The Model page shows its measured values as *pending* until `/model/info` answers. It never fills a gap with an
invented number. The sidebar re-checks `/health` every 30 seconds, so it turns green by itself once the API comes up.

---

## 8. Configuration

| Variable | Where it is read | Default | What it does |
|---|---|---|---|
| `PYRA_API_URL` | `compose.yaml` (dashboard build) | `http://localhost:8000` | The API address baked into the dashboard. Set it empty (`PYRA_API_URL=`) to build without an API. |
| `NEXT_PUBLIC_PYRA_API_URL` | The dashboard code, **at build time** | not set | What `PYRA_API_URL` becomes inside the build. For `npm run dev`, put it in `.env.local`. |
| `PYRA_BACKEND_DIR` | `compose.yaml`, `scripts/build-backend-results.mjs` | `../PYRA — Forest Intelligence Backend` | Where the backend folder is. |
| `PYRA_CORS_ORIGINS` | The API | `http://localhost:3000,http://127.0.0.1:3000` | Which pages may call the API from a browser. |
| `PYRA_DATA_PATH` | The API | `/app/Data/wildfire_events.csv` in Docker | Where the API finds the dataset. |

> **Build time, not run time.** Next.js writes `NEXT_PUBLIC_…` values into the JavaScript sent to the browser
> when the image is built. Changing the API address therefore needs a rebuild:
> `PYRA_API_URL=http://new-host:8000 docker compose up --build -d dashboard`.
> If you host the API elsewhere, also add the dashboard's address to `PYRA_CORS_ORIGINS`.

---

## 9. Running it

### Everything in Docker (recommended for the demo)

From this folder, with Docker Desktop running:

```bash
docker compose up --build -d      # build and start both; dashboard waits for a healthy API
docker compose ps                 # both should say (healthy)
open http://localhost:3000
docker compose logs -f api        # follow the API's log
docker compose down               # stop both
```

Use this compose file **or** the backend's own `compose.yaml`, not both at once: they use the same project name
(`pyra`) and the same port 8000. The backend's file is for working on the API alone.

### For development (live reload)

Two terminals:

```bash
# 1. the API, from the backend folder
.venv/bin/uvicorn pyra.api.main:app --reload --app-dir src     # http://localhost:8000

# 2. the dashboard, from this folder
echo "NEXT_PUBLIC_PYRA_API_URL=http://localhost:8000" > .env.local
npm run dev                                                     # http://localhost:3000
```

Stop the Docker containers first (`docker compose down`), or the ports will clash.

---

## 10. Updating the data after the backend changes

| You changed… | Run | Then |
|---|---|---|
| The model (retrained, new model card) | nothing in the dashboard | `docker compose restart api` |
| The experiments or the final evaluation (new run in `runs/`) | `npm run data:backend` | rebuild the dashboard |
| The dataset CSV | `npm run data:stats` (and retrain the backend) | rebuild the dashboard |
| An API field name | update `src/lib/api/contract.ts`, fix what the compiler flags | rebuild the dashboard |

Rebuild the dashboard with `docker compose up --build -d dashboard`.

---

## 11. Checking that it works

```bash
curl http://localhost:8000/health
# {"status":"ok","model_loaded":true}

curl -X POST http://localhost:8000/predict -H 'Content-Type: application/json' \
  -d '{"date":"2027-08-15","latitude":38.0,"longitude":23.7,"continent":"Europe","climate_zone":"Mediterranean","vegetation_type":"Maquis/Pine"}'
```

In the dashboard:

- the sidebar card says **Live model**, and so does the landing footer;
- the estimator's result has a **Live model** chip and an "80 % range" line;
- the Model page shows no *pending* values.

Backend tests: `.venv/bin/python -m pytest -q` in the backend folder.

---

## 12. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Sidebar says **API offline** | The API is not running, or still starting | `docker compose ps`; wait for `(healthy)`; `docker compose logs api` |
| Sidebar says **Not connected** | The dashboard was built without an API address | Rebuild: `docker compose up --build -d dashboard` (or set `.env.local` for `npm run dev`, then restart it) |
| Browser console shows a **CORS** error | The page's address is not in `PYRA_CORS_ORIGINS` | Open the dashboard at `http://localhost:3000`, or add its address to `PYRA_CORS_ORIGINS` and restart the API |
| `port is already allocated` | Something else uses 3000 or 8000 (a dev server, the backend's own compose) | Stop it, then `docker compose up -d` |
| `/health` says `"model_loaded": false` | `models/pyra_v1.joblib` is missing in the backend folder | Train the model in the backend, then `docker compose restart api` |
| Build fails: backend context not found | The backend folder is not next to this one | Set `PYRA_BACKEND_DIR=/path/to/backend` |
| Cannot connect to the Docker daemon | Docker Desktop is not running | Open Docker Desktop and wait until it is ready |

---

## 13. Where things are

**Dashboard (this folder)**

| Path | What it does |
|---|---|
| `compose.yaml` | Runs both services |
| `Dockerfile` | Builds the dashboard image (Node 24, standalone Next.js server, non-root) |
| `src/lib/api/contract.ts` | Types mirroring the API |
| `src/lib/api/client.ts` | All calls to the API, the 4 s timeout, the fallback |
| `src/lib/api/baseline.ts` | The regional baseline used when the API is unavailable |
| `src/lib/api/use-api-status.ts` | Checks `/health` on load and every 30 s |
| `src/components/dashboard/estimator.tsx` | The estimator form and result |
| `src/components/dashboard/model-card.tsx` | The Model page |
| `src/app/dashboard/audit/page.tsx` | The Data audit page |
| `src/data/audit.ts` | Audit text and the experiment results it shows |
| `scripts/build-backend-results.mjs` | Copies backend run results into `src/data/backend-results.json` |
| `scripts/build-dataset-stats.mjs` | Computes dataset statistics into `src/data/dataset-stats.json` |

**Backend (`PYRA — Forest Intelligence Backend`)**

| Path | What it does |
|---|---|
| `Dockerfile` | Builds the API image (Python, CPU-only XGBoost, non-root, health check) |
| `src/pyra/api/main.py` | The endpoints; loads the model once at start-up |
| `src/pyra/api/schemas.py` | Request and response shapes, validated by Pydantic |
| `src/pyra/inference/predictor.py` | Turns six inputs into an estimate and a range |
| `models/` | The saved pipeline, its model card and serving metadata |
| `runs/` | One folder per experiment or evaluation run |
