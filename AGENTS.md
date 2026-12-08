# Roster App: generador de roles de asignaciones

Aplicación web mínima sobre Cloudflare que guarda personas con permisos por rol, genera automáticamente un rol de asignaciones por periodo y lo expone como JSON mediante una API para que otra app lo consulte.

## Cómo trabajar (instrucciones para el agente)

- Trabaja **por fases** (ver "Plan de fases"). Al terminar cada fase, detente, resume lo hecho y espera confirmación antes de seguir.
- Antes de implementar algo marcado como **decisión abierta**, pregunta; no asumas.
- No agregues dependencias, funciones ni pantallas que no estén en este documento sin consultarlo.
- Si algo es ambiguo, pregunta. Responde y documenta en español.

## Stack

| Pieza | Elección |
|---|---|
| Runtime | Cloudflare Workers |
| Lenguaje | TypeScript (`strict: true`) |
| Framework HTTP | Hono |
| Base de datos | Cloudflare D1 (SQLite) con migraciones de Wrangler |
| Panel de admin | HTML renderizado en servidor (Hono JSX) + htmx, sin SPA |
| Estilos | Tailwind CSS v4 compilado a `public/styles.css`; iconos de la fuente local `jw-icons` (`public/jw-icons.woff`) |
| Autenticación del panel | Cloudflare Access sobre `/admin/*` (se configura en el dashboard, sin login propio) |
| Autenticación de la API | Pública: sin token, con CORS abierto a cualquier origen |
| Tarea programada | Cron Trigger → handler `scheduled()` |
| Pruebas | Vitest |

## Convenciones de código (obligatorias)

- Programación orientada a objetos con buenas prácticas (SOLID, inyección de dependencias por constructor).
- **Una clase por archivo.** Interfaces y tipos pueden agruparse en archivos de tipos.
- Todos los identificadores (variables, constantes, propiedades, métodos, clases, funciones, columnas SQL y claves JSON) en **inglés y camelCase** (clases en PascalCase).
- Código **completamente tipificado**: sin `any`, sin tipos implícitos, parámetros y retornos explícitos.
- Cada método lleva un **Docblock en español** que explica qué hace.
- Fuera de los Docblocks, solo comentarios cortos y sencillos en líneas donde la lógica no sea evidente. Nada de comentarios obvios.
- Los estilos se escriben con **utilidades de Tailwind** en el JSX; no se añaden hojas CSS nuevas. Tras cambiar clases o `src/styles/tailwind.css`, ejecutar `npm run css:build` (o dejar `npm run dev`, que vigila el CSS).

## Estructura del proyecto

```
src/
  index.ts                  arranque de Hono y export de scheduled()
  controllers/              PersonController, ImportantDateController, RosterController, AssignmentApiController, SettingsController
  services/                 RosterGenerator, RosterScheduler, MeetingCalendarBuilder, AssignmentEditor
  repositories/             PersonRepository, ImportantDateRepository, MeetingRepository, RosterRepository, SettingsRepository
  models/                   interfaces de dominio
  views/                    componentes JSX del panel
  styles/tailwind.css       hoja fuente de Tailwind (tokens y reglas de impresión)
  types/Env.ts              bindings (DB)
migrations/                 SQL numerado
test/                       pruebas Vitest
public/                     assets servidos por el Worker (styles.css compilado, htmx)
wrangler.toml
```

## Modelo de datos (D1)

Tablas (nombres de columnas en camelCase):

- `people(id, name UNIQUE, active)`
- `roles(id, code UNIQUE, label, shortLabel)`: catálogo de puestos. `shortLabel` es la etiqueta corta que se usa en las cabeceras de la tabla del rol (Entrada, Auditorio, Micrófonos, Lector EBC, Lector Atalaya, Presidente).
- `peopleRoles(personId, roleId)`: **permisos**: qué roles puede cubrir cada persona.
- `meetingTypes(id, code UNIQUE, label)` y `meetingTypeRoles(meetingTypeId, roleId)`: qué roles exige cada tipo de reunión.
- `meetingSchedules(meetingTypeId, weekday, effectiveFrom)`: día de la semana de cada tipo **con fecha de vigencia**. Así los periodos anteriores conservan su día y el cambio de 2027 no los altera.
- `importantDates(id, type, startDate, endDate, note)`: fechas importantes que modifican el calendario (ver "Fechas importantes y su efecto"). `type` en `regionalAssembly | circuitAssemblyWithBranch | circuitAssemblyWithOverseer | overseerVisit | memorial`. Las asambleas de circuito guardan `endDate = startDate`.
- `rosters(id, periodStart, periodEnd, status, createdAt, publishedAt)` con `status` en `draft | published`.
- `meetings(id, rosterId, date UNIQUE, meetingTypeId)`
- `meetingRoleExclusions(meetingId, roleId)`: roles que **no se necesitan** en una reunión concreta (por ejemplo, un día sin lectura). Esos puestos quedan sin asignar a propósito.
- `assignments(id, meetingId, roleId, personId, UNIQUE(meetingId, roleId))`
- `settings(key, value)`: entre otras, `periodMonths` (2, 3 o 4) y `generateLeadDays`. Se editan desde **Configuración** (`/admin/settings`), que hace upsert de cada clave.

Datos iniciales:

- Roles: `entranceUsher` (Acomodador de entrada), `hallUsher` (Acomodador de auditorio), `microphones`, `studyReader` (Lector del estudio bíblico), `articleReader` (Lector de la Atalaya), `chairman`. Las etiquetas en español deben ser editables.
- Tipo `midweek` (4 roles): `entranceUsher`, `hallUsher`, `microphones`, `studyReader`. Se celebra los **jueves**.
- Tipo `weekend` (5 roles): `entranceUsher`, `hallUsher`, `microphones`, `articleReader`, `chairman`. Se celebra los **sábados hasta el 2026-12-31** y los **domingos desde el 2027-01-01**.

## Reglas de negocio

1. Una persona **nunca** recibe dos asignaciones el mismo día.
2. Solo se asigna a personas **activas** y habilitadas para ese rol.
3. Los roles en `meetingRoleExclusions` no se asignan.
4. Las **fechas importantes** modifican el calendario *antes* de asignar; el generador recibe reuniones ya filtradas y con sus roles finales.
5. Balanceo: para cada rol se elige a quien lleve **menos asignaciones** en el periodo (considerando también el historial del periodo anterior) y, en empate, a quien lleve **más tiempo sin asignación**.
6. **Orden de los puestos rotativos**: `chairman` (presidente) y `articleReader` (lector de la Atalaya) se asignan **antes que el resto**, en ese orden, para que ningún otro rol les quite el turno. Siguen el turno que produce el balanceo y las excepciones manuales pueden alterarlo después.
7. Después de esos dos, los roles con menos candidatos se resuelven primero para evitar quedarse sin gente.
8. Si un rol queda sin candidatos, **no repetir persona**: dejar el hueco marcado como `unassigned` y reportarlo en el resultado del generador para que el administrador lo resuelva.
9. El turno del **presidente** se puede rotar una reunión con el botón «Rotar presidente», para no repetir con el cierre del periodo anterior. El desfase se guarda en `rosters.rotationOffset` y un recálculo posterior lo conserva; el resto de roles no se rota.

## Fechas importantes y su efecto

El administrador las registra en el panel con tipo, fecha de inicio, fecha de fin (igual a la de inicio si dura un día) y nota. Una **semana** va de lunes a domingo, y el efecto aplica a toda semana que toque el rango. **Las asambleas de circuito y la conmemoración duran siempre un solo día**: el formulario no muestra fecha de fin y la base de datos exige `endDate = startDate`. La asamblea regional y la visita del superintendente sí admiten rango.

| Tipo | Efecto |
|---|---|
| `regionalAssembly` | La semana completa **no tiene reuniones ni asignaciones**. |
| `circuitAssemblyWithBranch` (con el representante de la sucursal) y `circuitAssemblyWithOverseer` (con el superintendente de circuito) | Idéntico efecto: la semana completa **no tiene reuniones ni asignaciones**. Duran un solo día y solo se distinguen por su nombre. |
| `overseerVisit` | La reunión de entre semana **se mueve del jueves al martes**, siempre (regla fija, sin campo configurable). Además, las reuniones de la semana quedan **sin lectores**: se excluyen `studyReader` y `articleReader` (los "!" del PDF). El resto de roles se asigna normal. |
| `memorial` | Se suspende **una sola reunión** de esa semana: la de entre semana (jueves, o martes si es semana de visita) si la fecha cae de lunes a viernes; la de fin de semana (domingo) si cae en sábado o domingo. |

Composición: si una semana tiene asamblea, esta prevalece sobre todo lo demás. La visita y la conmemoración pueden coincidir y se combinan. Las reuniones suspendidas y las semanas sin reuniones **no cuentan** para el balanceo.

## Generación de periodos

- La duración del periodo es configurable (`periodMonths`: 2, 3 o 4; hoy 4).
- Los periodos se guardan con fecha de inicio y fin. `MeetingCalendarBuilder` construye el calendario con el día vigente de cada tipo según `meetingSchedules` y luego aplica las `importantDates`.
- Cron Trigger mensual (`0 6 1 * *`): el handler `scheduled()` revisa si el **siguiente periodo** no existe y ya entró en la ventana de `generateLeadDays`; solo entonces lo genera. Debe ser **idempotente**: ejecutarse dos veces no duplica nada.
- **Zona horaria**: las fechas de calendario no llevan zona; el «hoy» y los timestamps usan un desfase fijo de UTC-7 (`CalendarDates`). Si se cambia la zona, se ajusta esa constante y no hay horario de verano.

## API

Todas las rutas de `/api/*` son públicas: no piden autenticación y responden con CORS abierto a cualquier origen.

El panel `/admin/*` no tiene autenticación en el código: se protege con una aplicación de Cloudflare Access en el dashboard, limitada al hostname configurado. El Worker no valida `Cf-Access-Jwt-Assertion`; en local (`wrangler dev`) el panel queda abierto.

- `GET /api/assignments`: sin parámetros devuelve el rol **publicado** que cubre la fecha de hoy (UTC-7) o, si ninguno la cubre, el publicado más reciente. Formato:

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

- `next` es el siguiente rol publicado con su URL relativa, o `null` si no hay. `?id=7` sirve un rol concreto (solo publicado), `?startDate=2027-05-01` sirve el que empieza ese día y `?id` tiene prioridad; `?personId=4` filtra por persona y se combina con los anteriores. `400` si un parámetro no es válido, `404` si no hay rol publicado.
- `GET /api/people`: todas las personas registradas con solo `id` y `name`, ordenadas por nombre. Sirve para construir el filtro por persona.
- La especificación completa de la API para consumidores externos está en `API.md` (raíz del repo); mantenerla sincronizada con `AssignmentApiController`.
- Un rol excluido para esa reunión **no aparece** en `assignments`; un rol requerido sin candidato aparece con `person: null`.

## Panel de administración (`/admin`)

Todas las tablas del panel comparten una cabecera resaltada en azul `#2563eb` con texto blanco y etiquetas en mayúsculas.

- **Personas**: listar, crear, editar, desactivar y borrar (solo si no tiene asignaciones; si las tiene, ofrecer desactivar). Cada persona tiene casillas con los roles que puede cubrir.
- **Fechas importantes**: alta, edición y baja de asambleas, visita y conmemoración, mostrando el efecto de cada una (por ejemplo, "Semana del 23 al 29 de nov: sin reuniones").
- **Calendario**: ver las reuniones resultantes del periodo y hacer ajustes manuales puntuales (quitar una reunión o excluir un rol). Cambiar una fecha importante recalcula el borrador; sobre un rol publicado pide confirmación.
- **Rol del periodo**: ver el rol generado como tabla (columnas = roles, filas = fechas, igual que el PDF actual), con vista imprimible en una sola página Letter vertical: la impresión oculta navegación, botones y metadatos, muestra un encabezado centrado («Programa de acomodadores, lectores y presidentes», «Congregación …», y el periodo en palabras), añade una primera columna con el mes en vertical, recorta la fecha a «Jue 7» y conserva los colores de la cabecera y del día. En pantalla se mantienen el título con el periodo en palabras, la fecha completa («Jue 7 ene») y sin columna de mes. La primera columna muestra el icono del tipo de reunión sobre un fondo de color (libro sobre `#a43d3b` para entre semana, atalaya sobre `rgb(19, 141, 165)` para fin de semana) y la segunda la fecha corta. Las semanas sin reunión o suspendidas aparecen como filas vacías con el icono atenuado, para que no parezca que se saltaron; si la suspensión viene de una fecha importante, el icono cambia según la causa: `arena` para asamblea regional, `assembly-hall` para asamblea de circuito y `wine-bread--fill` para conmemoración. En la lista de roles, la acción de eliminar borra el rol en cascada (asignaciones, exclusiones, reuniones y el propio rol), sin dejar asignaciones huérfanas. Pulsando el nombre de una persona se cambia quién cubre el puesto (o se deja sin asignar); solo se ofrecen personas activas, habilitadas para el rol y sin otra asignación ese día.
- **Generar ahora**: botón para generar un periodo manualmente.
- **Configuración**: elegir la duración del periodo (2, 3 o 4 meses), los días de antelación del cron y el nombre de la congregación que encabeza el rol impreso. Solo afecta a los periodos futuros.

## Decisiones abiertas (preguntar antes de implementar)

1. **Borrador con aprobación**: la propuesta es que el cron genere en `draft` y el administrador revise, edite y publique; la API solo sirve `published`. Confirmar antes de la fase 4.
2. **Disponibilidad**: fechas en que una persona no puede (el generador las respetaría).
3. **Intercambios** entre personas después de publicado el rol: el cambio manual de quién cubre un puesto ya está implementado; falta el intercambio de dos personas en una sola operación.
4. **Avisos** (Telegram o WhatsApp) antes de cada asignación.

## Plan de fases

1. **Base**: proyecto, `wrangler.toml`, migraciones con datos iniciales, `Env`, Vitest configurado.
   - *Aceptación*: `wrangler dev` levanta y las migraciones se aplican en local sin errores.
2. **Personas y permisos**: `PersonRepository`, `PersonController` y vistas del panel.
   - *Aceptación*: crear, editar, desactivar y borrar personas con sus roles desde el navegador.
3. **Generador**: `RosterGenerator` como clase pura, sin acceso a base de datos, con pruebas.
   - *Aceptación*: pruebas que verifican que nadie repite el mismo día, que se respetan permisos y exclusiones, que el reparto queda equilibrado y que un rol sin candidatos devuelve hueco en vez de repetir.
4. **Fechas importantes, calendario y persistencia**: `ImportantDateRepository`, `MeetingCalendarBuilder`, repositorios de reuniones y rosters, pantallas de fechas importantes, calendario y rol, flujo de borrador/publicado según la decisión 1.
   - *Aceptación*: pruebas del `MeetingCalendarBuilder` que verifican que una semana de asamblea no genera reuniones, que la semana de visita mueve la reunión de entre semana al martes y excluye ambos lectores, que la conmemoración entre semana suspende el jueves y en fin de semana suspende el domingo, que antes de 2027 la reunión de fin de semana cae en sábado y desde 2027 en domingo. Generar un periodo desde el panel y verlo como tabla imprimible.
5. **API y cron**: `AssignmentApiController` público con CORS, `RosterScheduler` y `scheduled()`.
   - *Aceptación*: `GET /api/assignments` devuelve el JSON del ejemplo; ejecutar el cron dos veces no duplica periodos (probar con `wrangler dev --test-scheduled`).
6. **Despliegue**: instrucciones para crear la base D1, configurar Cloudflare Access y desplegar, en un `README.md`.

## Fuera de alcance por ahora

Notificaciones, intercambios dobles y disponibilidad, mientras sigan como decisiones abiertas.
