# Jira Portal

Portal compuesto por un backend proxy en **NestJS** y un frontend en **React + Vite** para consultar proyectos e incidencias de Jira.

## Estructura del proyecto

- `backend/`: API Gateway / Proxy en NestJS (`jira-portal-backend`).
- `frontend/`: Aplicación web en React + TypeScript + Vite (`jira-portal-frontend`).

---

## 1. Backend (NestJS)

Ubicación: `jira-portal/backend`

### Variables de entorno

El backend carga las variables desde `backend/.env` (y usa `backend/.env.example` como respaldo). Ejemplo de configuración:

```env
PORT=3001

# Host options: https://galeno.atlassian.net (Cloud) or https://jira.galeno.com.ar (Server/Data Center)
JIRA_HOST=https://galeno.atlassian.net
JIRA_TYPE=cloud
JIRA_EMAIL=tu-email@galeno.com.ar
JIRA_API_TOKEN=tu_jira_api_token_aqui
JIRA_DEFAULT_PROJECT_KEY=GAL
```

> Nota: Las credenciales también pueden enviarse dinámicamente desde el frontend mediante headers (`x-jira-url`, `x-jira-type`, `x-jira-email`, `x-jira-token`).

### Instalación de dependencias

```powershell
cd C:\Users\HP\Documents\Epidata\Galenos\projects\jira-portal\backend
npm install
```

### Ejecución en modo desarrollo

Levanta el servidor con recarga automática (`ts-node-dev --respawn --transpile-only src/main.ts`):

```powershell
npm run start:dev
```

### Compilación y ejecución en modo producción

```powershell
npm run build
npm run start:prod
```

- `npm run build`: compila TypeScript (`tsc -p tsconfig.build.json`) en la carpeta `dist/`.
- `npm run start:prod` (o `npm start`): ejecuta `node dist/main`.

### Verificación y endpoints principales

Por defecto escucha en `http://localhost:3001` (o el valor configurado en `PORT`):

- `POST /api/jira/test-connection` — Prueba la conexión con Jira.
- `GET /api/jira/projects` — Lista los proyectos disponibles.
- `GET /api/jira/projects/:key` — Obtiene el detalle de un proyecto por su clave.
- `GET /api/jira/issues` — Busca incidencias (`jql`, `projectKey`, `maxResults`, `startAt`).
- `GET /api/jira/issues/:issueIdOrKey` — Obtiene el detalle de una incidencia.

---

## 2. Frontend (React + Vite)

Ubicación: `jira-portal/frontend`

### Variables de entorno (opcional)

Por defecto el cliente apunta a `http://localhost:3001/api/jira`. Si el backend corre en otra URL o puerto, configura `VITE_API_BASE_URL` en un archivo `.env` dentro de `frontend/`:

```env
VITE_API_BASE_URL=http://localhost:3001
```

### Instalación de dependencias

```powershell
cd C:\Users\HP\Documents\Epidata\Galenos\projects\jira-portal\frontend
npm install
```

### Ejecución en modo desarrollo

```powershell
npm run dev
```

Levanta el servidor de desarrollo de Vite en `http://localhost:5173` (con `host: true`).

### Build de producción y utilidades

```powershell
# Generar build estático en dist/
npm run build

# Previsualizar el build de producción en local
npm run preview

# Ejecutar linter
npm run lint
```

---

## 3. Levantar todo el proyecto en local

1. **Terminal 1 (Backend):**
   ```powershell
   cd C:\Users\HP\Documents\Epidata\Galenos\projects\jira-portal\backend
   npm run start:dev
   ```
2. **Terminal 2 (Frontend):**
   ```powershell
   cd C:\Users\HP\Documents\Epidata\Galenos\projects\jira-portal\frontend
   npm run dev
   ```
3. Abrir en el navegador `http://localhost:5173`.
