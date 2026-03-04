# Time Keeper (Week Scheduler)

A local web app to track consulting hours by project using a weekly 30-minute grid.

## Run (with persistent storage)

```bash
cd ~/projects/time-keeper
node server.js
```

Open `http://localhost:8000` in your browser.

## Run with Docker

```bash
cd ~/projects/time-keeper
docker build -t time-keeper:latest .
docker run --rm -p 8000:8000 -v "$(pwd)/data:/app/data" time-keeper:latest
```

## Features

- Week-at-a-time scheduler view
- 30-minute time slots, default view 8:00 AM to 6:00 PM
- Toggle to expand/collapse full 24-hour day
- Drag on a day column to select a time range
- Book selected range to a project
- Billable vs Non-billable tagging per entry
- Edit existing entries (project, billable type, notes, and time range)
- Delete entries
- Data persistence on disk via backend API (`data/entries.json`)
- Local storage fallback if backend is unavailable

## Data File

Persistent bookings are stored in:

`data/entries.json`

## Next Iterations

- Resize/move entries directly on the grid
- Overlap prevention and conflict warnings
- Week totals and per-project report panel
- CSV export for billing/timesheet submission
