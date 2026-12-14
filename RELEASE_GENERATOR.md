# Propuesta: Generador de Documento de Release desde Jira (`jira-portal`)

Esta guía describe cómo automatizar la creación del **Jira de Release** y la generación del documento **Galeno - Sanatorial Release** utilizando la API REST v3 de Jira y la arquitectura actual de `jira-portal` (NestJS + React).

---

## 1. Flujos de trabajo propuestos

Dado que en Jira existen proyectos que **no utilizan `versions`** (por ejemplo `GSE`, donde `versions: []`), basar la release en un **ticket de Jira de Release** permite soportar cualquier proyecto de forma uniforme.

### Opción A — Lectura de un Jira de Release existente
1. Se crea manualmente en Jira un ticket de Release (por ejemplo `GAL-500`) con la información del despliegue.
2. Se vinculan los tickets incluidos en el cambio mediante **Issue Links** (*"relates to"* / *"includes"*), `fixVersion` o filtro JQL.
3. En `jira-portal` se ingresa la clave `GAL-500`.
4. El backend consulta el proyecto, el ticket de Release y todos sus Jiras vinculados, arma las tablas y descarga el documento.

### Opción B — Creación del Jira de Release + Documento desde `jira-portal` (Recomendada)
1. En una nueva pestaña **"Generar Release"** de `jira-portal`, el usuario selecciona:
   - Proyecto
   - Versión y Fecha de liberación
   - Tickets incluidos en el cambio (seleccionados desde la lista o mediante JQL)
2. Al confirmar, el backend:
   - Crea automáticamente el ticket de Release en Jira (`POST /rest/api/3/issue`).
   - Vincula cada ticket incluido al Release (`POST /rest/api/3/issueLink`).
   - Genera y descarga el documento con el `{release_jira}` recién creado.

*(Ambas opciones pueden coexistir en la misma pantalla: **"Desde Jira existente"** o **"Crear nuevo Release"**.)*

---

## 2. Mapeo del documento con Jira REST API v3

### Endpoints de Jira Cloud requeridos

| Uso | Endpoint Jira Cloud v3 | Notas |
|---|---|---|
| Datos de la aplicación | `GET /rest/api/3/project/{projectKey}` | Obtiene `name` para `{aplicacion}` y verifica si tiene `versions`. |
| Versiones del proyecto | `GET /rest/api/3/project/{projectKey}/versions` | Opcional; devuelve `[]` en proyectos sin versiones (ej. `GSE`). |
| Detalle de versión | `GET /rest/api/3/version/{id}` | Útil si se conoce el `id` de versión (`name`, `releaseDate`). |
| Ticket de Release | `GET /rest/api/3/issue/{issueKey}` | Obtiene resumen, fecha, descripción e `issuelinks` relacionados. |
| Búsqueda de issues | `POST /rest/api/3/search/jql` | Reemplaza al endpoint deprecado `GET /rest/api/3/search`. Solicitar `fields`: `summary`, `status`, `issuetype`, `assignee`, `labels`, `priority`, `created`, `components`, `issuelinks`, `fixVersions`. |
| Crear ticket de Release *(Opción B)* | `POST /rest/api/3/issue` | Crea el issue principal de Release. |
| Vincular Jiras *(Opción B)* | `POST /rest/api/3/issueLink` | Vincula cada ticket del cambio al ticket de Release. |

---

### Mapeo por sección del documento

#### Portada y Sección 1 — Información General de la Release
| Campo del documento | Origen / Valor | Observaciones |
|---|---|---|
| `{APLICACION}` / `{aplicacion}` | `project.name` | Desde `GET /rest/api/3/project/{key}`. |
| `{version}` | `version.name` o campo del ticket de Release / input | Si `versions` viene vacío, se toma del ticket o del formulario. |
| `{fecha_liberacion}` | `version.releaseDate` o `duedate` / input | Formato legible (`DD/MM/YYYY`). |
| `{fecha_generacion}` | Fecha actual generada por el sistema | Se calcula en el momento de exportar el documento. |
| `{release_jira}` | Clave del ticket de Release (ej. `GAL-500`) | Puede incluir enlace directo a Jira. |

#### Sección 2 — Resumen Ejecutivo
- Texto base: *"El release contiene un total `{total_issues}` incidencias cerradas, distribuidos de la siguiente forma."*
- Tabla agrupada por **Tipo** (`fields.issuetype.name`) y **Status** (`fields.status.name`) con su **Cantidad** calculada.

#### Secciones 3 y 4 — Registro de Cambios y Issues por Tipo
- Agrupado por `fields.issuetype.name`.
- Columnas por cada bloque:
  - **Ticket:** `{key}`
  - **Prioridad:** `{fields.priority.name}`
  - **Resumen:** `{fields.summary}` *(y opcionalmente `{fields.status.name}`)*
  - *(Nota: en la plantilla de ejemplo del PDF aparecen desplazados `{status.name}` y `{fields.priority.name}` en las columnas de Prioridad y Resumen; al implementar el generador debe mapearse `fields.priority.name` en Prioridad y `fields.summary` en Resumen).*

#### Sección 5 — Issues por Componente
- Agrupado por `fields.components[].name`.
- Cada bloque lista `Ticket` (`key`), `Prioridad` (`fields.priority.name`) y `Resumen` (`fields.summary`).
- **Caso borde:** un issue puede tener **0 o varios componentes**:
  - Si tiene varios, aparece en cada componente correspondiente.
  - Si no tiene ninguno (`components: []`), se agrupa bajo `"Sin componente"`.

#### Sección 6 — Participantes
- Tabla con:
  - **Nombre y Apellido:** `fields.assignee.displayName`
  - **Email:** `fields.assignee.emailAddress`
- Deduplicar participantes por `accountId` (o `emailAddress`).
- **Nota sobre privacidad:** en Jira Cloud, `emailAddress` puede llegar vacío si el usuario restringió la visibilidad de su correo en su perfil de Atlassian.

---

## 3. Cambios propuestos en `jira-portal`

### Backend (`jira-portal/backend`)
1. **Actualizar `JiraService` (`src/jira/jira.service.ts`):**
   - Actualizar `searchIssues` para soportar `POST /rest/api/3/search/jql` y paginación cuando un release supere los 50 tickets.
   - Incluir `issuelinks`, `labels` y `fixVersions` en los campos solicitados.
   - Agregar métodos para consultar versiones (`getProjectVersions`), crear issues (`createIssue`) y crear vínculos (`linkIssues`).
2. **Nuevo módulo / servicio de Release (`src/release/` o dentro de `src/jira/`):**
   - `POST /api/jira/release/preview`: recibe `releaseIssueKey` o `{ projectKey, version, releaseDate, issueKeys }` y devuelve la estructura consolidada (secciones 1 a 6) para previsualizar en pantalla.
   - `POST /api/jira/release/export`: genera el archivo descargable (`.docx` o `.pdf`).
   - `POST /api/jira/release`: *(para Opción B)* crea el ticket en Jira, vincula los issues relacionados y retorna la clave creada.

### Frontend (`jira-portal/frontend`)
1. Agregar una nueva pestaña **"Generar Release"** en `App.tsx` (junto a Dashboard, Proyectos y Tickets).
2. Formulario para:
   - Elegir proyecto y modo (*usar Jira de Release existente* o *crear uno nuevo*).
   - Seleccionar / buscar tickets por JQL o por clave y marcarlos para incluirlos en el cambio.
   - Previsualizar el Resumen Ejecutivo, Issues por Tipo, Issues por Componente y Participantes.
   - Botón para **Crear Jira de Release** y **Descargar Documento**.

---

## 4. Opciones técnicas para generar el archivo

### Alternativa 1 — Plantilla `.docx` con `docxtemplater` + `pizzip` (Recomendada)
- **Cómo funciona:** se toma el `.docx` oficial de Epidata (portada azul, logos, encabezado, pie de página y estilos de tablas) y se insertan marcadores (`{aplicacion}`, `{#issuesPorTipo}...{/issuesPorTipo}`).
- **Ventajas:**
  - Mantiene 100% intacta la estética corporativa sin rehacer estilos en código.
  - Genera un `.docx` editable por si hace falta ajustar un texto antes de enviar o exportar a PDF desde Word.

### Alternativa 2 — Generación directa en `.pdf`
- **HTML/CSS + Puppeteer:** se diseña una plantilla HTML con los mismos colores, portada y tablas del PDF y NestJS la renderiza a PDF usando Chromium headless.
- **LibreOffice headless:** generar el `.docx` con `docxtemplater` y convertirlo a `.pdf` mediante `soffice --headless --convert-to pdf` (requiere LibreOffice instalado en el entorno donde corre el backend).

---

## 5. Definiciones pendientes antes de implementar

1. **Flujo:** ¿Solo lectura de un Jira de Release existente (Opción A), creación desde `jira-portal` (Opción B), o ambos?
2. **Formato de salida:** ¿`.docx`, `.pdf`, o ambos?
3. **Criterio de relación en Jira:** ¿Los tickets del cambio se vinculan al Jira de Release por *Issue Links*, por *Subtareas*, por *Epic* o por *Fix Version*?
4. **Plantilla base:** Contar con el archivo `.docx` original de Epidata (si se elige la Alternativa 1) y definir el *Issue Type* exacto que usan en Jira para crear los Releases.
