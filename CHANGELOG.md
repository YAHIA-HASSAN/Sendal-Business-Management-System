# Changelog

## 1.0.0 — 2026-12-10

First stable desktop release of Sendal.

- Package the React frontend and Express API as a Windows desktop application.
- Use SQLite for local application data, with migrations and one-time demo seeding.
- Add first-run setup to import a compatible database from `%APPDATA%\Sendal\sendal.sqlite` or start with a fresh database.
- Keep invoice, payment, stock, cash-drawer, inventory, customer, expense, and user workflows on the shared API.
- Include temporary-file SQLite integration tests and an Electron smoke check for the native SQLite module.
