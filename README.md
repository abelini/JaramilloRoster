# Rol de asignaciones

Aplicación web sobre Cloudflare Workers que guarda personas con permisos por rol, genera el rol de asignaciones de cada periodo, permite revisarlo y publicarlo, y lo expone como JSON para que otra aplicación lo consulte.

- Runtime: Cloudflare Workers
- HTTP: Hono + JSX renderizado en servidor + htmx
- Base de datos: Cloudflare D1 (SQLite) con migraciones de Wrangler
- Pruebas: Vitest

## Requisitos

- Node.js 20 o superior.
- Una cuenta de Cloudflare para desplegar (no hace falta para trabajar en local).

## Puesta en marcha en local

```powershell
npm install
npm run db:migrate:local
npm run dev
```

- Panel: <http://localhost:8787/admin>
- Comprobación: <http://localhost:8787/>
- Cloudflare Access: no actúa en local, así que el panel queda abierto en `wrangler dev`. La configuración para producción está en [Despliegue en Cloudflare](#despliegue-en-cloudflare).

No hay variables de entorno locales: la API es pública y D1 se configura en `wrangler.toml`.

### Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Compila Tailwind en modo vigilancia y levanta el Worker en local con D1 local. |
| `npm run css:build` | Compila `src/styles/tailwind.css` en `public/styles.css` (minificado). |
| `npm run css:watch` | Recompila el CSS al guardar, sin levantar el Worker. |
| `npm run db:migrate:local` | Aplica las migraciones pendientes en la base local. |
| `npm test` | Ejecuta las pruebas de Vitest. |
| `npm run typecheck` | Comprueba TypeScript sin emitir. |
| `npm run deploy` | Compila el CSS y publica el Worker en Cloudflare. |
| `npm run db:migrate:remote` | Aplica las migraciones en la base D1 remota. |

## Flujo de trabajo del panel

1. **Personas**: alta, edición, activación/desactivación y borrado. Solo se puede borrar a quien no tenga asignaciones; si las tiene, se ofrece desactivarla. Cada persona marca los roles que puede cubrir.
2. **Fechas importantes**: asambleas (regional y las dos de circuito), visita del superintendente y conmemoración. La tabla muestra el efecto de cada una sobre su semana. Las asambleas de circuito y la conmemoración duran un solo día y el formulario oculta la fecha de fin.
3. **Generar ahora** (en «Rol del periodo») crea el siguiente periodo en **borrador**. El cron también lo hace solo dentro de la ventana configurada. Desde la lista de roles se puede **eliminar** un rol: el borrado es en cascada (asignaciones, exclusiones de roles, reuniones y el propio rol), así que no quedan asignaciones huérfanas.
4. **Calendario**: revisa las reuniones del borrador y permite quitar una reunión o excluir un rol de una reunión concreta.
5. **Publicar**: el rol pasa a publicado y la API empieza a servirlo. La API solo devuelve el rol **publicado** más reciente.
6. **Recalcular**: reconstruye el calendario y las asignaciones de un rol. En un rol publicado pide confirmación y reemplaza sus asignaciones y ajustes manuales.
7. **Rotar presidente**: avanza una reunión el turno del presidente y reconstruye el rol. Sirve para que el primer presidente del periodo no repita el del cierre del periodo anterior. El desfase queda guardado en el rol, así que un recálculo posterior conserva el orden elegido.
8. **Configuración**: elige la duración del periodo (2, 3 o 4 meses) y los días de antelación del cron. Solo afecta a los periodos que se generen a partir de entonces; los roles ya creados conservan sus fechas.

Los periodos se alinean con el inicio de año según `periodMonths`:

- 4 meses: enero–abril, mayo–agosto, septiembre–diciembre.
- 3 meses: enero–marzo, abril–junio, julio–septiembre, octubre–diciembre.
- 2 meses: enero–febrero, marzo–abril, etc.

El siguiente periodo se calcula a partir del último rol guardado (o de la fecha actual si todavía no hay ninguno).

## Base de datos

Las migraciones viven en `migrations/`:

- `0001_initial_schema.sql`: tablas, claves foráneas, índices y restricciones.
- `0002_seed_data.sql`: roles, tipos de reunión, horarios y configuración inicial.

Tablas principales: `people`, `roles`, `peopleRoles`, `meetingTypes`, `meetingTypeRoles`, `meetingSchedules`, `importantDates`, `rosters`, `meetings`, `meetingRoleExclusions`, `assignments`, `settings`.

Convenciones:

- Fechas en ISO `AAAA-MM-DD` y en UTC.
- Día de la semana `1` = lunes … `7` = domingo.
- `assignments.personId` nulo representa un rol requerido **sin candidato** (hueco «Sin asignar»).
- `rosters.periodStart` es único; así el cron no duplica periodos.
- `rosters.rotationOffset` guarda cuántas reuniones se ha rotado el turno del presidente.

Configuración inicial en `settings`:

| Clave | Valor inicial | Significado |
|---|---|---|
| `periodMonths` | `4` | Duración del periodo en meses (2, 3 o 4). |
| `generateLeadDays` | `14` | Días de antelación con los que el cron genera el siguiente periodo. |

Para cambiarlos se usa la pantalla **Configuración** del panel (`/admin/settings`), que hace un upsert de la clave. También se pueden modificar en remoto con SQL:

```powershell
npx wrangler d1 execute roster-app --remote --command "UPDATE settings SET value = '2' WHERE key = 'periodMonths';"
npx wrangler d1 execute roster-app --remote --command "UPDATE settings SET value = '30' WHERE key = 'generateLeadDays';"
```

## Reglas del calendario y del generador

- Las reuniones de entre semana son los **jueves**.
- Las de fin de semana son los **sábados hasta el 2026-12-31** y los **domingos desde el 2027-01-01**.
- **Asamblea regional**: la semana completa no tiene reuniones.
- **Asamblea de circuito** (con el representante de la sucursal o con el superintendente de circuito): dura un solo día y la semana completa no tiene reuniones. Ambos tipos se comportan igual; solo cambia el nombre.
- **Visita del superintendente**: la reunión de entre semana pasa al **martes** y se excluyen los lectores (`studyReader` y `articleReader`) en las reuniones de esa semana.
- **Conmemoración**: se suspende una sola reunión de la semana: la de entre semana si la fecha cae de lunes a viernes; la de fin de semana si cae en sábado o domingo.
- Una asamblea prevalece sobre la visita y la conmemoración; la visita y la conmemoración se combinan.
- Nadie recibe dos asignaciones el mismo día; solo se asignan personas activas y habilitadas.
- Se resuelven primero los roles con menos candidatos y se elige a quien lleve menos asignaciones de ese rol (contando el periodo anterior); en empate, a quien lleve más tiempo sin asignación.
- Si un rol se queda sin candidatos ese día, se deja el hueco con `person: null`; nunca se repite a una persona.

## API

La API es pública: no exige autenticación y responde con CORS abierto a cualquier origen. La especificación completa para consumidores externos (otros proyectos o un agente MCP) está en [`API.md`](API.md).

### `GET /api/assignments`

Sin parámetros devuelve el rol publicado que **cubre la fecha de hoy** en la zona de los usuarios (UTC-7); si ninguno la cubre, el publicado más reciente:

```json
{
  "id": 7,
  "period": { "startDate": "2027-01-01", "endDate": "2027-04-30" },
  "generatedAt": "2026-12-20T06:00:00Z",
  "next": { "id": 9, "url": "/api/assignments?id=9" },
  "meetings": [
    {
      "date": "2027-01-07",
      "type": "midweek",
      "assignments": [
        { "role": "entranceUsher", "person": { "id": 4, "name": "Nombre Apellido" } },
        { "role": "studyReader", "person": null }
      ]
    }
  ]
}
```

- `id`: identificador del rol servido.
- `next`: siguiente rol publicado (el `periodStart` inmediatamente posterior) con su URL relativa, o `null` si no hay. Permite saber, por ejemplo la última semana de abril, que el periodo de mayo ya está disponible.
- `?id=7`: ese rol concreto. `404` si no existe o está en borrador.
- `?startDate=2027-05-01`: rol publicado que empieza exactamente ese día. `?id` tiene prioridad sobre `startDate`.
- `?personId=4`: solo las asignaciones de esa persona; se combina con los parámetros anteriores.
- Los roles excluidos en una reunión no aparecen.
- Un rol requerido sin candidato aparece con `person: null`.
- Respuestas de error: `400` si `id`, `startDate` o `personId` no son válidos; `404` si no hay rol publicado.

Ejemplo local:

```powershell
curl.exe http://localhost:8787/api/assignments
```

### `GET /api/people`

Devuelve todas las personas registradas (activas e inactivas) con solo su `id` y `name`, ordenadas por nombre. Sirve para construir el filtro por persona:

```json
[
  { "id": 4, "name": "Nombre Apellido" }
]
```

## Cron

`wrangler.toml` define el trigger mensual `0 6 1 * *`. El handler `scheduled()`:

1. Calcula el siguiente periodo.
2. Comprueba que no exista ya (idempotente).
3. Comprueba que falten `generateLeadDays` días o menos para su inicio.
4. Lo genera en **borrador**.

Para probarlo en local:

```powershell
npm run dev
# en otra terminal
curl.exe http://localhost:8787/cdn-cgi/local/scheduled
```

Ejecutarlo dos veces no duplica el periodo. En producción, el cron se despliega junto con el Worker.

## Zona horaria

Las fechas de calendario (`YYYY-MM-DD`) y los periodos no llevan zona horaria: se guardan y se devuelven tal cual.

El «hoy» del sistema y los timestamps de generación y publicación se calculan con un desfase fijo de **UTC-7** (`-420` minutos, constante en `CalendarDates`). Así, el cron y la API usan el mismo día que ven los usuarios, y en el panel las fechas de generación y publicación aparecen en hora local sin sufijo. Si algún día cambia la zona, basta con ajustar esa constante: no hay horario de verano.

El trigger del cron sigue en `0 6 1 * *` (06:00 UTC), que en UTC-7 son las 23:00 del día anterior.

## Pruebas

```powershell
npm test
npm run typecheck
```

Incluyen, entre otras:

- El generador no repite persona el mismo día, respeta permisos, equilibra el reparto, usa el historial y deja huecos en vez de repetir.
- El calendario aplica asambleas, visitas (martes y sin lectores), conmemoraciones, y el cambio de sábado a domingo en 2027.

## Despliegue en Cloudflare

1. Inicia sesión:

   ```powershell
   npx wrangler login
   ```

2. Crea la base D1:

   ```powershell
   npx wrangler d1 create roster-app
   ```

3. Copia el `database_id` que devuelve el comando en `wrangler.toml`, sustituyendo el UUID de relleno.

4. Aplica las migraciones:

   ```powershell
   npm run db:migrate:remote
   ```

5. Despliega:

   ```powershell
   npm run deploy
   ```

   Si despliegas con **Workers Builds** desde GitHub, configura el comando de compilación como `npm run css:build` para que Tailwind regenere la hoja antes de publicar. El CSS compilado también está versionado, así que un despliegue sin ese paso usa la última versión subida.

7. Protege el panel con Cloudflare Access. Es la única autenticación del panel: el Worker no tiene login propio ni valida ningún token de sesión, así que esta configuración es obligatoria antes de dar la URL a nadie.

   En el dashboard de Cloudflare:
   - Entra en **Zero Trust → Access → Applications** y pulsa **Add an application**.
   - Elige **Self-hosted**.
   - **Application name**: por ejemplo `Roster App`.
   - **Session duration**: el tiempo que quieras que dure la sesión (por ejemplo 24 horas).
   - **Application domain**: el hostname real del Worker y la ruta `admin`. Por ejemplo, dominio `roster-app.tu-subdominio.workers.dev` y path `admin`. Eso protege `/admin` y todo lo que cuelga de él.
   - En **Policies**, añade una con acción **Allow** e incluye en **Include** los correos de las personas administradoras o el dominio del email (por ejemplo `@tudominio.com`). Sin política que permita, nadie entra.
   - En **Authentication**, deja al menos **One-time PIN** activo o conecta Google/otro proveedor. Con One-time PIN, cada administrador recibe un código en su correo y no hay contraseñas que gestionar.

   Dos avisos importantes:

   - **Dominio exacto**: Access solo protege el hostname que configures. Si el Worker responde además por otro dominio (por ejemplo el de un dominio personalizado que añadas después), hay que crear otra aplicación de Access para ese hostname o dejar de exponerlo. El código del Worker no comprueba nada por sí solo.
   - **La API queda fuera**: `/api/*` es pública, sin token y con CORS abierto, porque la consume otra aplicación. No la protejas con Access; si lo hicieras, el cliente necesitaría credenciales de servicio.

8. El Cron Trigger se despliega con el Worker; no hay que configurar nada más en el dashboard.

## Estructura

```
src/
  index.ts                      entrada del Worker (fetch y scheduled)
  Application.ts                composición de dependencias y rutas
  controllers/                  PersonController, ImportantDateController,
                                RosterController, AssignmentApiController,
                                SettingsController
  services/                     RosterGenerator, RosterScheduler,
                                MeetingCalendarBuilder, RosterService,
                                CalendarDates
  repositories/                 PersonRepository, ImportantDateRepository,
                                MeetingRepository, RosterRepository,
                                SettingsRepository
  models/                       interfaces de dominio
  views/                        componentes JSX del panel
  types/                        Env y DTO de la API
migrations/                     SQL numerado
test/                           pruebas Vitest
public/                         hojas de estilo y htmx
wrangler.toml
```

## Interfaz

El panel usa **Tailwind CSS v4**: los estilos se escriben como utilidades en el JSX y Tailwind compila un único `public/styles.css` que el Worker sirve como asset. La hoja fuente es `src/styles/tailwind.css`, con los tokens de color y tipografía en `@theme`, la tipografía Inter y JetBrains Mono para fechas, y las reglas de impresión.

Los iconos vienen de la fuente local **jw-icons** (`public/jw-icons.woff`, copiada de `assets/jw-icons.woff`), servida por el Worker sin CDN. Los códigos Unicode usados están en `src/views/Icon.tsx`; si necesitas un glifo nuevo, inspecciona la fuente y añádelo a ese mapa. El tema sigue el preview claro de `DESIGN.md`: fondo `#f8fafc`, tarjetas blancas y acento azul `#2563eb`. Todas las tablas del panel comparten la cabecera resaltada en azul con texto blanco. En el rol, la primera columna es una celda con fondo completo de color: `#a43d3b` con `meeting-workbook-stack` para la reunión de entre semana y `rgb(19, 141, 165)` con `watchtower` para la de fin de semana. Las reuniones suspendidas se muestran en gris y cambian de icono según la causa: `arena` para asamblea regional, `assembly-hall` para asamblea de circuito y `wine-bread--fill` para conmemoración.

La vista del rol tiene una hoja de impresión propia pensada para una sola página Letter vertical: oculta la navegación, los formularios, los botones y los metadatos, y sustituye el título por un encabezado centrado con el programa, la congregación (`congregationName`) y el periodo en palabras («enero a abril de 2027»). La tabla pasa a 7.5 pt con celdas holgadas y una primera columna con el mes en vertical (solo en papel); las fechas se recortan a «Jue 7» al mismo tamaño que el resto de la tabla, y las tres primeras columnas se agrupan bajo un encabezado centrado «Reunión» (`colspan=3`). Los bordes de la tabla son finos (0.25 pt) en un azul suave (`#7c93bd`, más ligero que el fondo de la cabecera `#1e40af`) para que la cuadrícula no pese en el PDF; los iconos de reunión se imprimen a 12 pt para que se distingan, y el color del día se conserva con `print-color-adjust: exact`. El `@page` usa 10 mm de margen y, como respaldo, `main` lleva relleno propio: en el diálogo de impresión hay que dejar los márgenes en «Predeterminado», porque «Ninguno» anula el CSS.

`public/styles.css` se versiona para que el despliegue no dependa de compilar en el servidor. Si editas clases o `tailwind.css`, vuelve a ejecutar `npm run css:build` antes de desplegar (o deja `npm run dev`, que ya lo hace solo).

## Notas de implementación

- **Borrador y publicación manual**: el cron y «Generar ahora» crean borradores; la API solo sirve el publicado más reciente. El administrador publica desde la vista del rol.
- **Cambios en fechas importantes**: al guardar o borrar una fecha se recalculan los borradores afectados. Si la fecha afecta a un rol publicado, se avisa en la lista y se ofrece una casilla para recalcular también los publicados (equivale a la confirmación). Los ajustes manuales se pierden al recalcular.
- **Ajustes manuales**: quitar una reunión o excluir un rol se guarda en la base y no reasigna el resto de roles de esa reunión. Desde la vista del rol, pulsar el nombre de una persona abre la pantalla para cambiarla o dejar el hueco sin asignar; solo se admiten personas activas, habilitadas para el rol y sin otra asignación ese día.
- **Historial de balanceo**: se usan las asignaciones del periodo inmediatamente anterior y la última fecha asignada de cada persona.
- **Orden de presidentes y lectores**: `chairman` y después `articleReader` se asignan antes que el resto de roles, para que ningún otro puesto les quite el turno; dentro de cada puesto se mantiene el turno por balanceo y las excepciones manuales pueden alterarlo.
- **Etiquetas de roles**: se guardan en la tabla `roles` y se pueden editar con SQL; el panel no incluye una pantalla de catálogo porque no estaba en el alcance.
- **Seguridad del panel**: Cloudflare Access en `/admin/*`; el Worker no implementa login propio ni valida la cabecera `Cf-Access-Jwt-Assertion`. La protección depende de la aplicación de Access del dashboard, que cubre solo el hostname configurado. No se añadieron tokens CSRF porque Access queda por delante del panel.
