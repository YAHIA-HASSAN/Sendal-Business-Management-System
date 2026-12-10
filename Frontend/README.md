# Sendal Frontend

React, TypeScript, Vite, Tailwind CSS, and Electron UI. Run the Express/SQLite backend using [Backend/README.md](../Backend/README.md).

## Organization

```text
src/
  app/             Route composition and application shell
  pages/           Page-level presentation
  components/      Reusable UI
  hooks/           Page state, lifecycle, and user workflows
  services/        API operations and domain data mapping
  api/             HTTP transport and API contracts
  auth/, data/, utils/
```

Pages delegate state and operations to hooks; hooks call domain services; services use the shared HTTP transport. `api/client.ts` remains a compatibility barrel for older imports.

## Development and checks

```powershell
npm install
npm run dev
npm run lint
npx tsc -b
npm test
```

Start the backend separately from `../Backend`; it creates and seeds its local SQLite database automatically on first startup.

## Windows desktop app

```powershell
npm run desktop:dev
npm run dist:windows
```

The desktop package contains the frontend, Express API, and SQLite runtime; PostgreSQL is not installed or used. The NSIS installer opens Sendal after installation. On first launch, the setup wizard checks `%APPDATA%\Sendal\sendal.sqlite`. If it finds a compatible Sendal database, choose **Import existing data** or **Start fresh**. If the file is missing or incompatible, the wizard explains the result and offers fresh setup or a retry.

Import opens the source read-only and copies its data to a staging SQLite database. The staging file becomes active only after integrity, relationships, and row counts pass validation. A failed import leaves the source unchanged and removes the incomplete target. Fresh setup creates a new database and inserts demo data once.

The active database is `%APPDATA%\Sendal Business Management\sendal.sqlite`. It remains outside the installation directory, so it survives application upgrades. For a manual backup, close Sendal and copy that file elsewhere. The desktop bundle includes the Windows x64 `better-sqlite3` Node-API binary and verifies that it loads inside Electron before packaging.