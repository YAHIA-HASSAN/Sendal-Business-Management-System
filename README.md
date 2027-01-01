# Sendal Business Management System

Sendal is a single-computer store management application. It combines a React and TypeScript frontend, an Express API, and a local SQLite database. The Windows desktop app packages the frontend and API together, so it does not require a separately installed database server.

Current application version: **1.0.0**. See the [changelog](CHANGELOG.md) for this release’s highlights.

## Project structure

```text
Backend/    Express API, SQLite schema, migrations, seed data, and tests
Frontend/   React UI, API client, Electron desktop app, and installer scripts
Docs/       Project documentation and diagrams
```

## Run in development

Install and start the API in one terminal:

```powershell
cd Backend
npm install
npm run db:setup
npm run dev
```

The API listens at `http://localhost:3001/api`. Its development database defaults to `Backend/data/sendal.sqlite`. On a new database, setup applies migrations and inserts demo data. The demo accounts are `admin / demo123` and `noah / demo123`. Each bill has a user-facing sequential invoice number separate from its internal database ID.

In a second terminal, start the browser frontend:

```powershell
cd Frontend
npm install
npm run dev
```

Open the Vite URL shown in the terminal (usually `http://localhost:5173`). The frontend proxies `/api` requests to the local API. For a new database location, set `DATABASE_PATH` before starting the API; see [Backend/README.md](Backend/README.md).

## Windows desktop app

To run the desktop app during development:

```powershell
cd Frontend
npm install
npm run desktop:dev
```

To create the Windows installer:

```powershell
npm run dist:windows
```

The installer is written to `Frontend/release/`. The desktop app starts its bundled API automatically.

### First launch and database files

On first launch, Sendal checks for a previous database at:

```text
%APPDATA%\Sendal\sendal.sqlite
```

If the file has a compatible Sendal schema, the setup screen offers **Import existing data** or **Start fresh**. Import reads the source without modifying it, copies the data to a temporary database, and activates that copy only after validation succeeds. Starting fresh leaves the old file untouched and creates a database with demo data. If the old file is missing or incompatible, the setup screen explains why and allows a retry or fresh setup.

The active desktop database is stored separately from the installation:

```text
%APPDATA%\Sendal Business Management\sendal.sqlite
```

It remains available after application upgrades. To make a manual backup, close Sendal first and copy this file to another location. Keep the old import source until you have verified the imported data.

## Tests and checks

Backend tests use temporary SQLite files and do not need a database server:

```powershell
cd Backend
npm test
npm run test:integration
```

Frontend checks:

```powershell
cd Frontend
npm run lint
npx tsc -b
npm test
npm run build
```

The Windows packaging command also checks the bundled SQLite native module in Electron before building the installer.

## More documentation

- [Backend setup, API structure, tests, and backups](Backend/README.md)
- [Frontend architecture and desktop packaging](Frontend/README.md)
