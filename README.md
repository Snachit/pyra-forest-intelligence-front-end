# PYRA — Forest Intelligence · dashboard

The web interface for PYRA, an academic machine-learning project that estimates **how large a wildfire could grow if one starts**, using only information known before ignition (place, time of year, climate zone, vegetation).

> PYRA does not predict whether a fire will start: the dataset contains only fires. The dataset is very likely synthetic (see the backend's `reports/dataset_provenance.md`), so results demonstrate a method, not real-world skill.

## What is real and what is pending

| On screen | Source |
|---|---|
| Counts, distributions, seasons, splits, region profiles | **Real**: computed from `wildfire_events.csv` by `scripts/build-dataset-stats.mjs` |
| Feature policy, provenance evidence | **Real**: copied from the backend audit reports into `src/data/audit.ts` |
| Estimates | **Baseline** (the region's historical median and interquartile range) until the API is connected, then **live model** |
| Model metrics, honesty experiment | **Pending** until `GET /model/info` answers |

Every value that depends on the model carries a status chip: *Real data*, *Baseline*, *Model pending* or *Live model*.

## Run

```bash
npm install
npm run dev            # http://localhost:3000
```

Everything works offline: fonts are self-hosted and the globe's land dots are precomputed.

## Credits for your portfolio

Fill in `src/config/site.ts` (your name, GitHub, LinkedIn, the backend repository and, once deployed, the public URL). The footer shows a "Designed and built by" line with links, and the page metadata picks up the author. Empty fields are not shown.

## Run with Docker

```bash
docker compose up --build -d      # http://localhost:3000
docker compose down               # stop and remove the container
```

Or without Compose:

```bash
docker build -t pyra-dashboard .
docker run --rm -p 3000:3000 pyra-dashboard
```

The image uses Next's `standalone` output (a minimal Node server, about 310 MB on `node:24-alpine`), runs as the unprivileged `node` user and has a health check. Rebuild it after changing the code. To point it at the backend, pass the URL at build time, because `NEXT_PUBLIC_*` values are inlined into the browser bundle: `PYRA_API_URL=http://localhost:8000 docker compose up --build -d`.

## Connect the backend

```bash
cp .env.example .env.local
# set NEXT_PUBLIC_PYRA_API_URL=http://localhost:8000, then restart `npm run dev`
```

The contract the dashboard expects is in `src/lib/api/contract.ts`:

- `GET /health` → `{ status: "ok", model_loaded: true }`
- `GET /model/info` → the model card (features, split, validation metrics, data SHA-256)
- `POST /predict` with `{ date, latitude, longitude, continent, climate_zone, vegetation_type }` → `{ estimated_median_ha, interval_ha?, disclaimer }`

If the API is missing or fails, the estimator falls back to the baseline and the sidebar shows the API status. The UI never computes ML itself; it only calls `src/lib/api/client.ts`. The API must allow this origin through CORS.

## Regenerate the data

```bash
npm run data:stats     # re-reads the CSV (override the path with PYRA_DATA_PATH)
npm run data:globe     # rebuilds the dotted landmass from Natural Earth 1:110m
```

`data:stats` defaults to `../PYRA — Forest Intelligence Backend/Data/wildfire_events.csv`, resolved from the script's location, and prints the CSV's SHA-256 so you can check it matches the model card.

## Structure

```
src/app/                  routes: / and /dashboard/{,seasons,audit,estimator,model}
src/components/globe/     3D globe (react-three-fiber), client-only
src/components/charts/    dependency-free charts
src/components/hud/       panels, status chips, icons
src/components/dashboard/ interactive dashboard pieces
src/lib/api/              API contract, client, baseline fallback
src/lib/stats.ts          typed access to the generated statistics
src/data/                 generated JSON + audit content
scripts/                  data generation (Node, no runtime dependencies)
```
