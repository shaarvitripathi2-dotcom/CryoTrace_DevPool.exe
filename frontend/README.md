# CryoTrace Frontend

React + Vite + Tailwind + Recharts + Leaflet.

## Install & Run

```bash
cd frontend
npm install
npm run dev
```

Visit http://localhost:5173.

## Configure backend URL

Default: `http://localhost:8000/api/v1`. Override with:

```bash
echo "VITE_API_BASE=http://localhost:8000/api/v1" > .env.local
```

## Pages

- `/dashboard` — batch overview with metric cards, filter tabs, shipment cards.
- `/shipment/:code` — temperature reconstruction chart + Leaflet route map + integrity gauge + explainer + raw data table.

If the backend is not reachable, the UI automatically falls back to built-in demo data so you can preview the design.
