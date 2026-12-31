# WAR-BOTS — Módulo 4: Arena de Combate 1v1 y Motor Estocástico

Backend core del **Módulo 4 (Arena de Combate 1v1 y RNG)** del sistema distribuido **WAR-BOTS**. Gestiona la persistencia en MongoDB Atlas (`arena_combate_db`), el ciclo de vida de los combates, la resolución estocástica en servidor y las APIs de combate y simulación rápida.

## Stack Tecnológico

- **Runtime:** Node.js
- **Lenguaje:** TypeScript (modo estricto)
- **Framework HTTP:** Express
- **Base de datos / ODM:** MongoDB Atlas (`arena_combate_db`) con Mongoose
- **Configuración:** `dotenv`
- **Testing:** Vitest + Supertest

## Arquitectura y Estructura de Carpetas

```text
.
├── .env.example
├── .github/
│   └── workflows/
│       └── deploy.yml                 # CI/CD automático hacia el VPS (develop y main)
├── deploy/
│   ├── nginx.conf                     # Plantilla Nginx (frontend/dist + proxy /api -> :3004)
│   └── VPS_SETUP.md                   # Guía de configuración inicial del VPS
├── ecosystem.config.cjs               # Configuración de PM2 para el backend
├── frontend/                          # Frontend web (por agregar; ver sección CI/CD)
├── package.json
├── tsconfig.json
├── vitest.config.ts
├── src/
│   ├── config/
│   │   ├── ConfiguracionApp.ts        # Singleton de variables de entorno
│   │   └── ConexionMongoDB.ts         # Singleton de conexión a MongoDB Atlas
│   ├── domain/
│   │   ├── enums.ts                   # Enums de dominio (evita magic strings)
│   │   └── types.ts                   # Interfaces y DTOs del dominio
│   ├── infrastructure/
│   │   └── database/
│   │       ├── models/                # Esquemas e índices Mongoose
│   │       │   ├── CombateModel.ts
│   │       │   ├── EventoCombateModel.ts
│   │       │   ├── LiquidacionModel.ts
│   │       │   ├── SuscripcionModel.ts
│   │       │   └── index.ts
│   │       └── repositories/          # Patrón Repository genérico y concretos
│   │           ├── RepositorioBase.ts
│   │           ├── CombateRepository.ts
│   │           ├── EventoCombateRepository.ts
│   │           ├── LiquidacionRepository.ts
│   │           ├── SuscripcionRepository.ts
│   │           └── index.ts
│   ├── interfaces/
│   │   └── http/
│   │       ├── app.ts                 # App Express, middlewares y /health
│   │       ├── middlewares/
│   │       │   └── errorHandler.ts    # Manejo centralizado de errores HTTP
│   │       └── routes/
│   │           └── arena.routes.ts    # Router base /api/v1/arena
│   └── index.ts                       # Bootstrap del servidor y graceful shutdown
└── tests/
    └── core/                          # Pruebas unitarias de Singletons, modelos, repositorios y HTTP
```

## Reglas de Negocio del Módulo

1. **Formato Best of 3 (1v1):** el combate termina cuando un jugador alcanza **2 victorias de asalto** o por **KO técnico** si el rival se queda sin robots operativos. Si hay empate tras 3 asaltos, gana el robot activo con **mayor porcentaje de HP restante**.
2. **RNG exclusivo en servidor:** nunca se aceptan factores RNG ni resultados enviados desde el cliente:
   - `RNG_Golpe ∈ [0.5, 1.2]`
   - `RNG_Defensa ∈ [0.3, 1.0]`
3. **Fórmulas de daño y desgaste:**
   - **Daño neto al chasis:** `max(5, daño_bruto - mitigación)`
   - **Desgaste al escudo equipado:** `round(daño_neto * 0.5)`
   - **Desgaste a cada arma equipada:** `round(daño_bruto * 0.2)`
4. **Umbral estricto de KO técnico y embargo (`HP < 25%`):** exactamente `25%` **NO** activa KO ni embargo.
   - Si un accesorio (arma/escudo) cae por debajo de `25%`, se desequipa para los asaltos restantes y queda marcado para embargo.
   - Si el chasis cae por debajo de `25%`, el robot queda fuera de combate (KO) y se embarga completo.
   - Los artículos sobrevivientes (`HP >= 25%`) no acumulan daño permanente entre combates.
5. **Desacoplamiento:** todos los IDs externos (`jugador_p1_id`, `jugador_p2_id`, `robot_id`, `combate_id`, etc.) se almacenan como `String`, nunca como `ObjectId` referenciales a otras bases de datos.

## Modelo de Datos (`arena_combate_db`)

| Colección | Propósito | Índices |
| :--- | :--- | :--- |
| `combates` | Sala 1v1, snapshots de alineación (M3), marcador y resultado final. | `combate_id` (único), `(jugador_p1_id, iniciado_en)`, `(jugador_p2_id, iniciado_en)` |
| `eventos_combate` | Historial por asalto con daños, HP restante y factores RNG del servidor. | `(combate_id, asalto_num, creado_en)` |
| `liquidaciones` | Registro de premios (`300` ganador / `100` participante) y estado de liquidación. | `combate_id` (único obligatorio) |
| `suscripciones` | Suscripciones webhook para eventos `FIN_DE_PELEA` y `EMBARGO`. | `suscripcion_id` (único), `(modulo_suscriptor, callback_url)` |

## Catálogo de APIs del Módulo

| API | Método y Ruta | Estado | Descripción |
| :--- | :--- | :--- | :--- |
| — | `GET /health` | Implementada | Estado del servicio y de la conexión a MongoDB. |
| — | `GET /api/v1/arena` | Implementada | Información base del módulo y estado operativo. |
| **31** | `POST /api/v1/arena/combates/crear` | Próxima rama | Crea la sala 1v1 y guarda snapshots de alineación desde M3. |
| **32** | `POST /api/v1/arena/combates/ejecutar-asalto` | Próxima rama | Ejecuta un asalto con RNG en servidor y registra el evento. |
| **33** | `GET /api/v1/arena/combates/:id/estado` | Próxima rama | Devuelve estado actual, marcador, asalto y snapshots de HP. |
| **34** | `POST /api/v1/arena/combates/:id/finalizar` | Próxima rama | Cierra el combate validando coincidencia de `:id` y `combate_id`. |
| **39** | `POST /api/v1/arena/simulacion/rapida` | Próxima rama | Ejecuta 100 combates sintéticos en memoria sin escribir en BD. |

## Conceptos de Programación y Patrones Aplicados

- **Enums de dominio (`src/domain/enums.ts`):** `EstadoCombate`, `MotivoCierre`, `EstadoLiquidacion`, `TipoPieza`, `EventoWebhook`, `EstadoSuscripcion`.
- **Singleton (`src/config/`):** `ConfiguracionApp` (variables de entorno tipadas) y `ConexionMongoDB` (conexión única a MongoDB Atlas).
- **Repository (`src/infrastructure/database/repositories/`):** `RepositorioBase<T>` genérico y repositorios concretos por colección para desacoplar la lógica de negocio de Mongoose.
- **Clausuras (`Closures`), Generadores (`Generators`) y `Strategy`:** previstos en la rama del motor RNG (`feature/juan-motor-rng-strategy`) para el cálculo estocástico, desgaste y simulación perezosa de combates.

## Instalación y Uso

1. Instalar dependencias:
   ```bash
   npm install
   ```
2. Crear el archivo de entorno local a partir de la plantilla:
   ```bash
   cp .env.example .env
   ```
3. Configurar las variables en `.env`:
   - `PORT`: puerto HTTP del servicio (por defecto `3004`).
   - `NODE_ENV`: entorno de ejecución (`development`, `test`, `production`).
   - `MONGODB_URI`: cadena de conexión a MongoDB Atlas (nunca subir credenciales al repositorio).
   - `MONGODB_DB_NAME`: nombre de la base de datos (por defecto `arena_combate_db`).
   - `M3_BASE_URL`: URL base del servicio de Módulo 3.
   - `CORS_ORIGIN`: origen permitido para CORS (por defecto `*`).

## Scripts Disponibles

```bash
npm run dev        # Inicia el servidor en modo desarrollo con recarga automática
npm run typecheck  # Verifica tipos con TypeScript sin emitir archivos (tsc --noEmit)
npm run build      # Compila TypeScript hacia dist/
npm start          # Ejecuta la compilación de producción (dist/index.js)
npm test           # Ejecuta la suite de pruebas unitarias con Vitest
npm run test:watch # Ejecuta Vitest en modo observador
```

## Frontend y Despliegue Automático (CI/CD)

Cada `push` o merge de Pull Request hacia `develop` o `main` ejecuta el pipeline [.github/workflows/deploy.yml](.github/workflows/deploy.yml):

1. En **GitHub Actions** se ejecutan `npm ci`, `npm run typecheck`, `npm test` y `npm run build` del backend (y el build del frontend si existe `frontend/package.json`).
2. Si todo pasa, se sincronizan **únicamente los artefactos compilados** al VPS mediante SSH/`rsync`, se recarga PM2 (`ecosystem.config.cjs`) y se valida `GET /health`.

Para que el **frontend se integre y despliegue automáticamente** sin tocar el VPS ni Nginx, debe seguir estas convenciones:

1. **Ubicación:** crear el proyecto dentro de `frontend/` con su propio `frontend/package.json` y `frontend/package-lock.json`.
2. **Carpeta de salida:** el script `npm run build` dentro de `frontend/` debe generar los estáticos en `frontend/dist/` (estándar por defecto en Vite).
3. **Consumo del backend con rutas relativas:** usar `/api/v1/arena/...` (sin hardcodear `localhost:3004` ni la IP del servidor), ya que Nginx enruta `/api/` y `/health` hacia el backend en el mismo servidor evitando problemas de CORS.
4. **Proxy en desarrollo local:** si usas Vite, configura un proxy de `/api` hacia `http://localhost:3004` en `vite.config.*`.

Para los detalles de infraestructura y configuración del servidor, consulta [deploy/VPS_SETUP.md](deploy/VPS_SETUP.md).

## Flujo de Trabajo Gitflow

- **Ramas base:** `main` (producción) y `develop` (integración). No se realizan commits ni pushes directos a ninguna de las dos.
- **Ramas feature:** nacen de `develop` y se integran vía Pull Request con revisión:
  1. `feature/juan-setup-bd-enums` — base del backend, Singletons, enums, modelos/índices y `RepositorioBase<T>`.
  2. `feature/juan-motor-rng-strategy` — clausuras RNG/desgaste, generador, patrón `Strategy` y pruebas del motor.
  3. `feature/juan-apis-combate` — APIs 31, 32, 33 y 34.
  4. `feature/juan-simulacion-rapida` — API 39 en memoria.
  5. `feature/juan-validaciones-qa` — validaciones adicionales y soporte QA.
- **Commits:** formato **Conventional Commits** (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`).
