# TYNOR — Defect Monitor

Quality defect monitoring system for Tynor stitching factory.

## Quick Start

```bash
node server.js
# Open http://localhost:3000
```

No npm install required. Node.js 14+ only.

## Structure

```
tynor-defect-app/
├── server.js          # Backend (Node built-ins only)
├── frontend/
│   └── index.html     # Full React SPA (CDN-loaded)
└── data/              # JSON file storage (auto-created)
    ├── floors.json
    ├── cells.json
    ├── operators.json
    ├── products.json
    ├── processes.json
    ├── process_operators.json
    ├── defect_types.json
    ├── job_cards.json
    └── defect_entries.json
```

## Screens

| Path        | Screen              | Device      |
|-------------|---------------------|-------------|
| `/#/`       | Home / Nav          | Any         |
| `/#/qi`     | QI Tablet App       | 7" tablet   |
| `/#/exec`   | Executive Dashboard | Desktop     |
| `/#/admin`  | Admin Panel         | Desktop     |
| `/#/reports`| Reports             | Desktop     |

## API Routes

All prefixed `/api`:

```
GET/POST/DELETE         /floors
GET/POST/PUT/DELETE     /cells            ?floor_id
GET/POST/PUT/DELETE     /operators        ?cell_id &shift &is_qi &process_id
GET/POST/DELETE         /process-operators ?process_id
GET/POST/PUT/DELETE     /products         ?cell_id
POST                    /products/:id/duplicate
GET/POST/PUT/DELETE     /processes        ?cell_id &product_id
GET/POST/DELETE         /defect-types     ?category
GET/POST                /job-cards        ?cell_id &shift &status
GET/:id/PATCH/:id       /job-cards/:id
POST                    /defects
GET                     /defects/recent/:jobCardId  ?limit
DELETE                  /defects/:id
GET                     /reports/summary  ?report_date &cell_id &shift
GET                     /reports/export   (CSV download)
GET                     /executive/stats  ?floor_id
POST                    /import/data
GET                     /health
```

## Setup Workflow

1. **Admin → Setup**: Add Floors → Add Cells
2. **Admin → Operators**: Add workers and QIs per cell/shift
3. **Admin → Products**: Add products, upload images, draw zones
4. **Admin → Processes**: Add processes, assign operators
5. **Admin → Import**: Bulk import via Excel template
6. **QI App**: Login → Select Product → Log Defects
7. **Executive**: Monitor real-time cell status
8. **Reports**: Date-range analysis, CSV export

## Excel Import Format

Download the template from Admin → Import tab.

**Sheet: `processes`** — Floor | Cell | Process Code | Process Name

**Sheet: `Sheet3`** — Operators with SHIFT A / SHIFT B row markers.
"Qi " prefix = QI role. Last column = employee code.

**Sheet: `list of cause of defects`** — Raw Material | In-Process (2 columns)

## Port

Default: `3000`. Override with `PORT=8080 node server.js`

## Data Backup

Copy the `data/` folder to back up all factory data.
