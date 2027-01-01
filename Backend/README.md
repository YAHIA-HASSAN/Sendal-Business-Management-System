# Sendal API

Express API backed by SQLite. Existing `/api` routes and payloads remain in place for the frontend.

## Run locally

```powershell
npm install
npm run db:setup
npm run dev
```

The API listens at `http://localhost:3001/api`. If `DATABASE_PATH` is not set, the database is `Backend/data/sendal.sqlite`. A new database is migrated and seeded with `admin / demo123` and `noah / demo123`. The server also applies pending migrations on startup and seeds demo data only when the database has no application tables.

Use another database file by setting the path before starting the API:

```powershell
$env:DATABASE_PATH = "D:\SendalData\sendal.sqlite"
npm run dev
```

## Structure

```text
src/
  app.js, server.js        Express setup and process lifecycle
  container.js             Composition root that injects repository dependencies
  domain/                   Resource contracts and access policy
  routes/                  Domain route registration
  controllers/             HTTP input and response handling
  services/                Business rules and workflows
  repositories/            SQLite queries and transactions
  middleware/              Authentication, roles, and errors
  db/                      SQLite connection, migrations, seed, and import tool
test/
  unit/                    Business-service tests with test doubles
  integration/             API and import tests against temporary SQLite files
```

Repository SQL stays behind the shared database adapter. Transactions use SQLite write locking, foreign keys, WAL mode, and a busy timeout so invoice changes either complete together or roll back.

Bills have a unique, sequential `invoice_number` for display and user actions. Their internal `id` remains the relational key for sold items, payments, and stock/cash movements. Existing bills receive numbers during migration; future numbers are allocated transactionally and are not reused after deletions.

## Tests

```powershell
npm test
npm run test:integration
```

Integration tests create isolated SQLite files under the operating system temp directory and remove them afterward. They do not require a database server or modify development data.

## Database backup

Stop Sendal before copying its database file so SQLite can checkpoint its WAL. In Electron, the active file is `%APPDATA%\Sendal Business Management\sendal.sqlite`. Keep the backup outside that folder. The old import source, when present, is `%APPDATA%\Sendal\sendal.sqlite` and is opened read-only.

The Windows Electron package includes the API and a separately rebuilt `better-sqlite3` runtime. Build it from `Frontend` with `npm run dist:windows`.
