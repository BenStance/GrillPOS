# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.
## GrillQ frontend foundation

The Vite/React foundation is configured with Tailwind CSS, React Router,
TanStack Query, Zustand, i18next (English/Swahili), Axios and typed API
 wrappers. Runtime configuration is read from `.env`. During development, leave
 `VITE_API_BASE_URL` blank: requests use same-origin `/api` and Vite proxies
 them to the Nest API on `127.0.0.1:3000`.

Useful commands:

```bash
npm run dev
npm run typecheck
npm run build
npm run test
npm run api:generate   # backend must expose Swagger JSON first
```

### Test the app on a phone (same Wi-Fi)

Start the backend on the development computer, then run `npm run dev` here.
Vite listens on `0.0.0.0:5173` and prints a **Network** URL. Open that URL on
your phone, for example `http://192.168.1.20:5173` (use the address Vite prints
or find the computer's Wi-Fi/LAN IPv4 address with `hostname -I`). API calls
from the phone are proxied through Vite to the backend, so the phone does not
need to reach `127.0.0.1:3000` directly. Both devices must be on the same
network and the computer firewall must allow TCP port `5173`.

This is LAN access for local testing, not an internet-facing deployment. Do not
forward the development port through a public router. If the API port changes,
update the `/api` proxy target in `vite.config.ts`.

Access and refresh tokens are kept in `sessionStorage` temporarily because the
current backend returns tokens in JSON. Move refresh-token handling to secure
HttpOnly cookies when that backend capability is enabled.
