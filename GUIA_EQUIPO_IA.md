# Guía Maestra del Equipo para Agentes de IA — WAR-BOTS: Módulo 4 (Arena de Combate 1v1 y RNG)

> **Propósito:** Este documento es el contexto compartido para todo el equipo del **Módulo 4 (Arena de Combate 1v1 y Motor Estocástico)**. Cualquier agente de IA (Antigravity, Cursor, Copilot, Claude, etc.) que trabaje en este repositorio debe leerlo completo antes de hacer cambios.

---

## 0. Protocolo Obligatorio de Inicio para el Agente de IA

**ANTES** de escribir código, editar archivos, crear ramas o ejecutar comandos de Git, el agente **DEBE seguir este protocolo de identidad persistente**:

1. **Comprobar si existe `.ia-perfil-local.md` en la raíz del proyecto:**
   - **Si existe:** leerlo para identificar automáticamente al desarrollador y su rol. Saludar brevemente confirmando quién es y preguntar únicamente en qué tarea, rama o API trabajará hoy (salvo que el usuario pida cambiar de perfil).
   - **Si NO existe:** preguntar al usuario quién es:
     - `1` — **Jesús Sifontes** (Integraciones externas M2/M3, Factory/Mock, APIs 35, 36, 37, 38 y 40, webhooks)
     - `2` — **Darwin Marcano** (Frontend Web en `frontend/` y QA End-to-End)
     - `3` — **Juan Mendoza** (Backend Core, BD `arena_combate_db`, Motor RNG, APIs 31–34 y 39, Fase 3 / Release)
     Una vez respondido, **guardar inmediatamente** esa identidad en `.ia-perfil-local.md` en la raíz del proyecto (por ejemplo: nombre, rol y fecha de creación) para recordarla en futuras sesiones, y luego preguntar en qué tarea, rama o API trabajará hoy.
2. **Privacidad de `.ia-perfil-local.md`:**
   - Este archivo ya está excluido en `.gitignore` y **no debe subirse jamás al repositorio**.
   - **Nunca** ejecutar `git add -f .ia-perfil-local.md` ni incluirlo en ningún Pull Request.

Una vez confirmada la identidad, el agente debe:
- Operar **únicamente** dentro del rol, alcance y archivos asignados a esa persona (sin pisar ni refactorizar trabajo de otros integrantes salvo acuerdo explícito).
- Respetar las **reglas de negocio no negociables** (Sección 2) y **reglas de Gitflow** (Sección 5).
- Nunca inventar endpoints, campos o valores mágicos: reutilizar los `enums`, tipos, modelos, repositorios y contratos ya implementados.

---

## 1. Contexto del Proyecto y Estado Actual (`develop`)

- **Módulo:** M4 — Arena de Combate 1v1 y Motor Estocástico dentro del sistema distribuido **WAR-BOTS**.
- **Stack tecnológico:** Node.js, TypeScript (`strict: true`), Express 4, MongoDB Atlas (`arena_combate_db`) con Mongoose 8, `dotenv`, Vitest + Supertest.
- **Estado actual de `develop`:** **`d6fa4c0`** — Fases 1 y 2 del backend core **completadas, testeadas y desplegadas en el VPS**:
  - **Tests:** 10 archivos, **57/57 pruebas en verde** (`npm test`).
  - **Typecheck / Build:** `npm run typecheck` y `npm run build` limpios.
  - **APIs implementadas:** **31, 32, 33, 34 y 39** (`rutas_pendientes: []` en `GET /api/v1/arena`).
  - **CI/CD automático:** `.github/workflows/deploy.yml` testea y compila en GitHub Actions y despliega artefactos al VPS al hacer merge en `develop` o `main`.
- **Estado de `main`:** `544808e` (aún sin release v1.0.0; conserva un commit de *revert* de un PR accidental — ver Sección 5.4).

### Estructura actual del repositorio

```text
.
├── .env.example
├── .github/workflows/deploy.yml         # CI/CD automático (backend + frontend si existe)
├── deploy/
│   ├── nginx.conf                       # Proxy /api/ y /health -> :3004, / -> frontend/dist
│   └── VPS_SETUP.md                     # Guía de configuración inicial del VPS
├── ecosystem.config.cjs                 # Configuración PM2 (arena-war-bots-m4)
├── package.json / tsconfig.json / vitest.config.ts
├── README.md
├── src/
│   ├── index.ts                         # Bootstrap del servidor y graceful shutdown
│   ├── config/
│   │   ├── ConfiguracionApp.ts          # Singleton de variables de entorno
│   │   └── ConexionMongoDB.ts           # Singleton de conexión a MongoDB Atlas
│   ├── domain/
│   │   ├── enums.ts                     # Enums de dominio (sin magic strings)
│   │   ├── types.ts                     # Interfaces de dominio y snapshots (IDs string)
│   │   └── engine/                      # Motor estocástico puro (sin BD)
│   │       ├── clausuras.ts             # Closures RNG y desgaste
│   │       ├── reglasCombate.ts         # Daño mínimo, umbral < 25%, relevo, desempate
│   │       ├── generadores.ts           # pasosCombateGen y simuladorCombatesGen
│   │       ├── types.ts                 # Tipos del motor
│   │       ├── index.ts                 # Barrel export
│   │       └── estrategias/             # Patrón Strategy
│   │           ├── IEstrategiaCombate.ts
│   │           ├── EstrategiaCombateEstandar.ts
│   │           ├── EstrategiaSimulacionRapida.ts
│   │           └── ContextoCombate.ts
│   ├── application/services/
│   │   ├── CombateService.ts            # Lógica APIs 31, 32, 33 y 34
│   │   └── SimulacionService.ts         # Lógica API 39 (en memoria, cero BD)
│   ├── infrastructure/
│   │   ├── clients/
│   │   │   └── M3Client.ts              # Interfaz IM3Client + M3HttpClient
│   │   └── database/
│   │       ├── models/                  # Combate, EventoCombate, Liquidacion, Suscripcion
│   │       └── repositories/            # RepositorioBase<T> + 4 repositorios concretos
│   └── interfaces/http/
│       ├── app.ts                       # crearApp({ combateService?, simulacionService? })
│       ├── controllers/
│       │   ├── CombateController.ts
│       │   └── SimulacionController.ts
│       ├── middlewares/errorHandler.ts  # AppError, JSON inválido (400), 404, 500
│       └── routes/arena.routes.ts       # crearArenaRoutes(...) montado en /api/v1/arena
└── tests/
    ├── core/                            # Singletons, enums, modelos, repositorios, app (21 tests)
    ├── engine/                          # Clausuras, reglas/estrategias, generadores (19 tests)
    └── apis/                            # CombateService, HTTP 31–34 y API 39 (17 tests)
```

---

## 2. Reglas de Negocio No Negociables (Todo el Equipo)

Cualquier cambio en backend, integraciones o frontend debe cumplir estrictamente:

1. **Formato Best of 3 (1v1):**
   - El combate termina cuando un jugador alcanza **2 victorias de asalto** (`motivo: "PUNTOS"`) o por **KO técnico** si el rival se queda sin robots operativos (`motivo: "KO"`).
   - Si hay empate tras 3 asaltos, gana el robot activo con **mayor porcentaje de HP restante** en el chasis.
2. **RNG exclusivo en servidor:**
   - **Nunca** aceptar factores RNG ni resultados enviados desde el cliente (`rng_golpe`, `rng_defensa`, `dano_p1`, `dano_p2`, `ganador_id`, `resultado`, `winrate_a`, `winrate_b`, `promedio_asaltos` → responden `400 RNG_CLIENTE_NO_PERMITIDO`).
   - `RNG_Golpe ∈ [0.5, 1.2]`
   - `RNG_Defensa ∈ [0.3, 1.0]`
3. **Fórmulas de daño y desgaste:**
   - **Daño neto al chasis:** `max(5, round(daño_bruto - mitigación))` (piso mínimo obligatorio de `5`).
   - **Desgaste al escudo equipado:** `round(daño_neto * 0.5)`.
   - **Desgaste a cada arma equipada:** `round(daño_bruto * 0.2)`.
4. **Umbral estricto de KO técnico y embargo (`HP < 25%`):**
   - **Exactamente `25%` NO activa KO ni embargo.** La comparación usa `hp_actual * 4 < hp_max` para evitar errores de punto flotante.
   - Si un **accesorio** (arma o escudo) cae por debajo de `25%`, se desequipa (`equipada: false`), deja de aportar ataque/defensa en los siguientes asaltos y queda marcado para embargo (`marcada_embargo: true`).
   - Si el **chasis** cae por debajo de `25%`, el robot queda `fuera_de_combate: true` (KO) y su chasis se marca para embargo.
   - Los artículos sobrevivientes (`HP >= 25%`) no acumulan daño permanente entre combates.
5. **Desacoplamiento y modelo de datos:**
   - Todos los IDs externos (`jugador_p1_id`, `jugador_p2_id`, `robot_id`, `pieza_id`, `combate_id`, `suscripcion_id`) se almacenan como **`String`**, nunca como `ObjectId` referenciales a otras bases de datos.
   - `liquidaciones` tiene índice único obligatorio en `combate_id` (evita dobles liquidaciones) y premios por defecto `300` (ganador) / `100` (participante).
   - `API 39` (simulación rápida) **no** escribe en MongoDB ni importa repositorios/Mongoose.
6. **Validación estricta en API 34:**
   - `POST /api/v1/arena/combates/:id/finalizar` devuelve **`400 COMBATE_ID_NO_COINCIDE`** si `body.combate_id` no coincide exactamente con `:id` de la ruta.

---

## 3. Guía por Integrante

### 3.1 Jesús Sifontes — Integraciones M2/M3, Factory/Mock, APIs 35–38 y 40, Webhooks

**Qué ya tienes listo para reutilizar (no duplicar):**
- **Modelos y repositorios listos en `src/infrastructure/database/`:**
  - `LiquidacionModel` / `LiquidacionRepository` (`combate_id` único, `premio_ganador: 300`, `premio_participante: 100`, `estado: EstadoLiquidacion`).
  - `SuscripcionModel` / `SuscripcionRepository` (`suscripcion_id` único, `buscarActivasPorEvento(EventoWebhook)` ya implementado).
  - `CombateRepository` y `EventoCombateRepository`.
- **Enums de dominio (`src/domain/enums.ts`):** `EstadoLiquidacion`, `EventoWebhook` (`FIN_DE_PELEA`, `EMBARGO`), `EstadoSuscripcion` (`ACTIVA`).
- **Interfaz desacoplada para M3 (`src/infrastructure/clients/M3Client.ts`):**
  - `IM3Client { obtenerAlineacion(jugadorId: string): Promise<ISnapshotRobot[]> }`.
  - Puedes entregar un Factory que devuelva un cliente real o Mock implementando `IM3Client` e inyectarlo en `CombateService` sin modificar la lógica del motor.
  - Actualmente `M3HttpClient` hace `GET ${M3_BASE_URL}/robots/alineacion?jugador_id=...` y acepta respuesta como array directo, `{ robots: [...] }` o `{ alineacion: [...] }`.
- **Resumen de embargos en API 34:** `finalizarCombate` ya retorna `embargos: { p1: { robots_embargados, piezas_embargadas }, p2: { ... } }` listo para disparar webhooks de `EMBARGO` y `FIN_DE_PELEA`.

**Qué te toca construir:**
- Factory de clientes externos (M2/M3) y Servidor Mock para pruebas locales / E2E sin depender de servicios externos.
- **APIs 35, 36, 37, 38 y 40** (liquidaciones, suscripciones webhook, despacho de eventos `FIN_DE_PELEA` y `EMBARGO`, etc., según el catálogo oficial del curso).
- Pruebas unitarias y de integración (idealmente en `tests/integrations/` o `tests/apis/`).

**Archivos que NO debes romper:**
- `src/domain/engine/**` (motor RNG, clausuras, generadores y `Strategy`).
- Contratos HTTP y validaciones de APIs 31, 32, 33, 34 y 39 (`CombateService`, `SimulacionService`, `CombateController`, `SimulacionController`).
- `tests/core/**` (especialmente `GET /api/v1/arena` debe seguir devolviendo `200`, `estado: 'core_inicializado'` y `rutas_pendientes` como arreglo).

**Ramas sugeridas (desde `develop`):**
- `feature/mock-factory-m2-m3`
- `feature/apis-liquidacion-webhooks`
- `feature/integracion-m2-m3`

---

### 3.2 Darwin Marcano — Frontend Web y QA End-to-End

**Convenciones obligatorias para que el CI/CD despliegue tu frontend automáticamente (sin tocar el VPS ni Nginx):**
1. **Ubicación:** crear el proyecto dentro de la carpeta **`frontend/`** con su propio `frontend/package.json` y `frontend/package-lock.json` (el workflow usa `npm ci`, así que **commitea `frontend/package-lock.json`**).
2. **Carpeta de salida:** `npm run build` dentro de `frontend/` debe generar los archivos estáticos en **`frontend/dist/`** (estándar por defecto en Vite).
3. **Rutas relativas hacia el backend:** consumir siempre `/api/v1/arena/...` (sin hardcodear `localhost:3004` ni la IP del VPS). Nginx enruta `/api/` y `/health` al backend en el mismo origen, evitando errores de CORS.
4. **Proxy local en desarrollo:** en `frontend/vite.config.*`, configurar proxy de `/api` y `/health` hacia `http://localhost:3004` (o al VPS si pruebas contra el entorno desplegado).

**Qué ya tienes listo para consumir (APIs en vivo en `develop`):**
- `GET /health` → estado del servicio y de MongoDB Atlas (`database.connected`, `readyState`).
- `GET /api/v1/arena` → `rutas_activas` (APIs 31, 32, 33, 34 y 39) y `rutas_pendientes`.
- Ver los **contratos exactos de request/response** en la Sección 4.

**Qué NO debes hacer en el frontend:**
- Nunca enviar campos RNG ni resultados calculados desde el cliente en API 32 o API 39 (el backend responde `400 RNG_CLIENTE_NO_PERMITIDO`).
- No asumir que `HP === 25%` es KO: en la UI solo marcar KO/embargo cuando `hp_actual * 4 < hp_max` o cuando el backend reporte `fuera_de_combate: true` / `marcada_embargo: true`.

**Casos clave para QA End-to-End:**
- Flujo completo 1v1: crear (API 31) → consultar estado (API 33) → ejecutar asaltos 1..3 (API 32) → finalizar (API 34).
- Intentar finalizar con `body.combate_id !== :id` → debe devolver `400 COMBATE_ID_NO_COINCIDE`.
- Intentar enviar `rng_golpe`, `rng_defensa` o `dano_p1` en API 32 → debe devolver `400 RNG_CLIENTE_NO_PERMITIDO`.
- Verificar que un accesorio desequipado en el asalto 1 (`< 25%`) deja de aportar en el asalto 2, mientras que uno en `25%` exacto permanece equipado.
- Ejecutar simulación rápida (API 39) y verificar que responde rápido (`~13 ms` medidos en VPS), con `persistido_en_bd: false` y `winrate_a + winrate_b ≈ 100`.
- Reintentar asalto o cierre en un combate ya `FINALIZADO` → debe devolver `409`.

**Ramas sugeridas (desde `develop`):**
- `feature/frontend-setup`
- `feature/frontend-arena-ui`
- `feature/frontend-simulacion-rapida`
- `test/qa-e2e`

---

### 3.3 Juan Mendoza — Estado Completado y Fase 3

- **Completado y mergeado en `develop` (`d6fa4c0`):**
  - `feature/setup-bd-enums` (PR #1) — backend core, Singletons, enums, 4 modelos/índices y repositorios.
  - `chore/ci-cd-vps` (PR #2) — GitHub Actions CI/CD, PM2 y Nginx.
  - `docs/frontend-deploy-guide` (PR #3) — guía de integración frontend/CI-CD en `README.md`.
  - `feature/motor-rng-strategy` (PR #6) — clausuras, reglas puras, generadores y patrón `Strategy`.
  - `feature/apis-combate` (PR #7) — `M3HttpClient`, APIs 31, 32, 33 y 34.
  - `feature/simulacion-rapida` (PR #8) — API 39 en memoria y actualización de `README.md`.
- **Pendiente (Fase 3, cuando integren Jesús y Darwin):**
  - `feature/validaciones-qa` — ajustes de contratos/payloads con Mock/M3 y Frontend, conexión de webhooks `FIN_DE_PELEA`/`EMBARGO` y soporte QA.
  - `release/v1.0.0` → `main` (ver advertencia del revert `544808e` en la Sección 5.4).

---

## 4. Contratos HTTP Actuales (APIs Implementadas)

Base path: `/api/v1/arena` (en local `http://localhost:3004/api/v1/arena`, en VPS vía ruta relativa desde el frontend).

| API | Método y Ruta | Request Body / Params | Respuesta OK | Errores principales |
| :--- | :--- | :--- | :--- | :--- |
| **31** | `POST /combates/crear` | `{ jugador_p1_id, jugador_p2_id, combate_id? }` | `201` documento `ICombate` (`estado: "EN_PROGRESO"`, `asalto_actual: 0`, `marcador: { p1: 0, p2: 0 }`) | `400 JUGADORES_INVALIDOS`, `400 ALINEACION_INVALIDA`, `409 COMBATE_DUPLICADO`, `502 M3_UNAVAILABLE` / `M3_INVALID_RESPONSE` |
| **32** | `POST /combates/ejecutar-asalto` | `{ combate_id, tipo_accion? }` *(prohibido enviar RNG/daños/resultado)* | `200` `{ combate_id, asalto_num, dano_p1, dano_p2, hp_restante_p1, hp_restante_p2, rng_golpe, rng_defensa, marcador, ganador_asalto, ko_p1, ko_p2, piezas_embargadas_p1, piezas_embargadas_p2, combate_concluido, motivo_sugerido, log }` | `400 RNG_CLIENTE_NO_PERMITIDO`, `400 COMBATE_ID_REQUERIDO`, `404 COMBATE_NO_ENCONTRADO`, `409 COMBATE_YA_FINALIZADO` / `COMBATE_CONCLUIDO_PENDIENTE_CIERRE` / `SIN_ROBOTS_OPERATIVOS` |
| **33** | `GET /combates/:id/estado` | Param `:id` | `200` `{ combate_id, estado, asalto_actual, marcador, jugador_p1_id, jugador_p2_id, robots_p1, robots_p2, snapshots_hp: { p1, p2 }, ganador_id, perdedor_id, motivo, iniciado_en, finalizado_en, eventos }` | `400 COMBATE_ID_REQUERIDO`, `404 COMBATE_NO_ENCONTRADO` |
| **34** | `POST /combates/:id/finalizar` | Param `:id` + `{ combate_id }` *(deben coincidir)* | `200` `{ combate_id, estado: "FINALIZADO", ganador_id, perdedor_id, motivo, marcador, asalto_actual, iniciado_en, finalizado_en, embargos: { p1, p2 } }` | `400 COMBATE_ID_NO_COINCIDE`, `400 COMBATE_ID_REQUERIDO`, `404 COMBATE_NO_ENCONTRADO`, `409 COMBATE_YA_FINALIZADO` / `COMBATE_SIN_ASALTOS` |
| **39** | `POST /simulacion/rapida` | `{ stats_robot_a, stats_robot_b, cantidad? }` *(stats simples `{ hp, dano, defensa, escudo_hp?, escudo_defensa?, arma_hp? }` o `ISnapshotRobot`; `cantidad` default `100`, rango `1..1000`)* | `200` `{ winrate_a, winrate_b, promedio_asaltos, total_combates, victorias_a, victorias_b, persistido_en_bd: false, duracion_ms }` | `400 STATS_ROBOT_INVALIDOS`, `400 CANTIDAD_INVALIDA`, `400 RNG_CLIENTE_NO_PERMITIDO` |

> **Convención de daños en API 32:** `dano_p1` es el daño neto infligido **por P1 al chasis de P2**; `dano_p2` es el daño neto infligido **por P2 al chasis de P1**.

---

## 5. Gitflow, CI/CD y Lecciones Aprendidas (Obligatorio)

### 5.1 Flujo de trabajo Gitflow
- **Prohibido** hacer `commit` o `push` directo a `main` o `develop`. Todo entra por Pull Request con al menos 1 revisor.
- **Nombres de ramas sin prefijos personales:** usar `feature/<descripcion>`, `fix/<descripcion>`, `docs/<descripcion>`, `chore/<descripcion>`, `test/<descripcion>` (no usar `feature/juan-...`, `feature/jesus-...`, etc.).
- **Commits:** formato **Conventional Commits** (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`).
- Antes de crear una nueva rama:
  ```bash
  git checkout develop
  git pull origin develop
  git checkout -b feature/<nombre-descriptivo>
  ```

### 5.2 Cómo abrir Pull Requests correctamente (Error Ya Ocurrido)
- **NUNCA** usar enlaces `/pull/new/<rama>` de GitHub: preseleccionan `main` como rama base por defecto y ya provocaron un merge accidental a `main` (corregido vía PR de *revert* `544808e`).
- **SIEMPRE** usar el enlace explícito con `base: develop`:
  ```text
  https://github.com/juan46di/arena-war-bots/compare/develop...<nombre-de-la-rama>
  ```
- Al abrir el PR, verificar visualmente en GitHub que diga **`base: develop <- compare: <tu-rama>`**.

### 5.3 CI/CD, VPS y Seguridad
- Cada PR hacia `develop` ejecuta `Build y Tests` (`npm ci`, `typecheck`, `test`, `build` del backend y `npm ci` + `npm run build` de `frontend/` si existe `frontend/package.json`).
- Al hacer **merge** a `develop`, se despliega automáticamente al VPS (`dist/`, `package*.json`, `ecosystem.config.cjs` y `frontend/dist/`).
- **Falso `502` transitorio:** justo tras un merge a `develop`, Nginx puede responder `502 Bad Gateway` durante 1–2 segundos mientras PM2 recarga la nueva versión. Esperar brevemente y reintentar `GET /health` antes de asumir que falló el deploy.
- **Seguridad:** jamás commitear `.env`, URIs de MongoDB Atlas, claves privadas SSH ni contraseñas. Todo secreto vive en `.env` local (ignorado por Git) o en GitHub Secrets / `.env` del VPS.

### 5.4 Advertencia para `release/v1.0.0` → `main`
- La rama `main` contiene el commit de *revert* **`544808e`** (creado para deshacer un merge accidental de `feature/motor-rng-strategy` sin reescribir historial).
- Cuando el equipo cree `release/v1.0.0` hacia `main`, **verificar explícitamente** que Git no omita los commits de `src/domain/engine/` ni otros archivos de `develop` al fusionar en `main`.

### 5.5 Notas Técnicas
- En **Mongoose 8**, definir índices únicamente con `schema.index(...)` (no duplicar `unique: true` en la definición del campo). En tests, usar `expect.objectContaining({ unique: true })` porque Mongoose agrega `background: true`.
- En **Vitest**, `globals: false` está activo en `vitest.config.ts`: importar siempre `{ describe, expect, it, vi }` explícitamente desde `'vitest'`.
- En **Express 4**, los handlers `async` deben envolver en `try/catch` y delegar errores a `next(error)`.

### 5.6 Checklist antes de abrir cualquier Pull Request
- [ ] Trabajé en una rama nacida de `develop` actualizada (sin prefijo personal).
- [ ] `npm run typecheck` pasa con 0 errores.
- [ ] `npm run build` compila limpio.
- [ ] `npm test` pasa completo (sin romper los 57 tests existentes).
- [ ] Si hay cambios en `frontend/`, `cd frontend && npm run build` genera `frontend/dist/` sin errores.
- [ ] No se incluyeron secretos, `.env`, `.ia-perfil-local.md` ni credenciales en el diff.
- [ ] El PR apunta a **`base: develop`** (enlace `/compare/develop...<rama>`).
