# React + TypeScript + Vite

## Temporary JSON API

The frontend includes a small Node.js JSON API for development while the Java backend is being built. It has no additional package dependencies and stores data in `mock-api/db.json`.

Run these commands in separate terminals from the `Frontend` directory:

```sh
npm run api
npm run dev
```

Vite proxies `/api` requests to `http://localhost:3001`, so frontend requests can use relative paths such as `/api/products`.

Available resources support `GET`, `POST`, `PUT`, `PATCH`, and `DELETE`:

`/api/users`, `/api/customers`, `/api/categories`, `/api/products`, `/api/sellingPriceHistory`, `/api/buyingPriceHistory`, `/api/bills`, `/api/soldItems`, `/api/paymentHistory`, `/api/cashMovements`, `/api/stockMovements`, and `/api/cashDrawers`.

Examples:

```sh
curl http://localhost:3001/api/products
curl "http://localhost:3001/api/bills?status=paid"
curl -X POST http://localhost:3001/api/auth/login -H "Content-Type: application/json" -d "{\"username\":\"admin\",\"password\":\"demo123\"}"
```

The demo login accepts `admin / demo123` and `noah / demo123`. Demo user passwords are stored as SHA-256 hashes in the seed file. The schema-shaped seed includes linked bills, sold items, payment history, cash movements, stock movements, current stock, and both price histories. This mock API is for local development only: it stores data in a JSON file and its login token does not secure the other routes. Reset `mock-api/db.json` from version control to restore the seed data.

The UI also uses workflow endpoints: `POST /api/bills/issue` atomically records a sale and its movements, `POST /api/bills/:id/payments` records later payments, `POST /api/auth/approve-discount` approves a discount with an admin account, and `/api/inventory/products` records price and stock history. The demo session is stored according to “Remember me”; role checks are UI-only until the real backend adds authorization.

## Windows demo installer

Build a Windows x64 installer from Windows with:

```sh
npm install
npm run dist:windows
```

The installer is written to `release/Sendal Business Setup 0.1.2.exe`. It starts the frontend and mock JSON API together. Demo data is copied on first launch to the current Windows user's application data folder and is retained between launches. Each installed computer has its own separate data. Demo sign-ins are `admin / demo123` and `noah / demo123`. This package is for demonstration only; the mock API does not provide production authentication or shared/cloud storage. The installer is unsigned and Windows may show a publisher warning.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is enabled on this template. See [this documentation](https://react.dev/learn/react-compiler) for more information.

Note: This will impact Vite dev & build performances.
You can also try [the experimental native React Compiler support in plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react/README.md#rust-react-compiler) by using `compiler: true` in the plugin options instead of using the Babel plugin.

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

You can also install [eslint-plugin-react-x](https://npmx.dev/package/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://npmx.dev/package/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```
