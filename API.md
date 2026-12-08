# API pública de roles y asignaciones

Especificación para consumir desde otro proyecto (por ejemplo, un agente MCP) el
**rol del periodo** publicado: qué personas cubren cada puesto en cada reunión.

> **Terminología.** En esta API un **rol** es el rol de asignaciones de un periodo
> completo (enero–abril, mayo–agosto, etc.). Cada rol contiene **reuniones** y cada
> reunión contiene **asignaciones** de **puestos** a personas. El campo `role` de una
> asignación es el código del puesto (por ejemplo, `microphones`).

## URL base

- Producción: `https://jaramillo.galaxyweb.dev`. Todas las rutas de este documento
  son relativas a esa base, salvo que se indique lo contrario.
- Desarrollo local: `http://localhost:8787`

En los ejemplos se usa la forma abreviada `GET /api/assignments`; la llamada real es
`GET https://jaramillo.galaxyweb.dev/api/assignments`.

## Convenciones

| Aspecto | Valor |
|---|---|
| Método | `GET` (solo lectura; no hay endpoints de escritura) |
| Autenticación | Ninguna. No enviar tokens ni credenciales. |
| CORS | Abierto a cualquier origen (`Access-Control-Allow-Origin: *`) |
| Formato | JSON (`Content-Type: application/json`) |
| Barra final | Se tolera: `/api/assignments/` equivale a `/api/assignments` |
| Parámetros desconocidos | Se ignoran |
| Paginación | No hay: `/api/assignments` devuelve el periodo completo |
| Caché | Sin garantías: hace falta volver a llamar para detectar un rol nuevo o republicado |

- Solo se sirven roles **publicados**. Un rol en borrador nunca aparece en la API.
- Las fechas de calendario (`date`, `startDate`, `endDate`) son solo fecha
  (`YYYY-MM-DD`) sin zona horaria. «Hoy», a efectos de elegir el rol por defecto, es
  la fecha actual en **UTC-7**.
- `generatedAt` es la marca de creación del rol en UTC, por ejemplo
  `"2026-12-08T22:41:34Z"`. Sirve para detectar si el rol se regeneró.
- Cambia de rol cuando cambia `id` o `generatedAt`: no reutilices sin comprobarlo
  una respuesta anterior de otro periodo.

## Endpoints

| Ruta | Descripción |
|---|---|
| `GET /api/assignments` | El rol del periodo (asignaciones por reunión) |
| `GET /api/people` | Lista de personas (`id` y `name`) para resolver nombres a `personId` |
| `GET /` | Comprobación de salud: `{"name":"roster-app","status":"ok"}` |

No existe un endpoint de catálogo de puestos ni de tipos de reunión: los códigos
que devuelve `/api/assignments` se describen en [Códigos](#códigos-de-puesto-y-de-tipo-de-reunión).

---

## `GET /api/assignments`

Devuelve **un** rol publicado completo.

### Qué rol devuelve (en este orden)

1. Si viene `personId` inválido → `400` (se valida antes que nada).
2. Si viene `id` → ese rol publicado concreto. `404` si no existe o está en borrador.
3. Si viene `startDate` → el rol publicado que **empieza exactamente** ese día.
   `404` si ninguno empieza ese día.
4. Sin parámetros → el rol publicado que cubre la fecha de hoy (UTC-7); si ninguno
   la cubre, el publicado con el `periodStart` más reciente.

`id` tiene prioridad sobre `startDate`: si llegan los dos, `startDate` se ignora
(incluso si su valor no fuera válido).

### Parámetros

| Parámetro | Tipo | Regla | Qué filtra |
|---|---|---|---|
| `id` | Entero > 0 | `400` si no es un entero positivo | Elige el rol por su identificador |
| `startDate` | Fecha `YYYY-MM-DD` real | `400` si el formato no es ese o la fecha no existe (p. ej. `2027-02-30`) | Elige el rol que empieza ese día |
| `personId` | Entero > 0 | `400` si no es un entero positivo | Deja solo las asignaciones de esa persona |

`personId` se combina con cualquiera de los anteriores. Un `personId` válido pero
inexistente **no** es un error: responde `200` con `"meetings": []`.

### Respuesta `200`

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | number | Identificador del rol (periodo) servido |
| `period.startDate` | string | Primer día del periodo (`YYYY-MM-DD`) |
| `period.endDate` | string | Último día del periodo (`YYYY-MM-DD`) |
| `generatedAt` | string | Cuándo se creó ese rol (timestamp UTC) |
| `next` | object \| null | Siguiente rol publicado tras este, o `null` si no hay |
| `next.id` | number | Identificador del siguiente rol |
| `next.url` | string | Ruta **relativa** del siguiente rol, p. ej. `/api/assignments?id=9`. Anteponer la URL base para llamarla |
| `meetings` | array | Reuniones del periodo, ordenadas por `date` ascendente |
| `meetings[].date` | string | Día de la reunión (`YYYY-MM-DD`) |
| `meetings[].type` | string | Código del tipo de reunión: `midweek` o `weekend` |
| `meetings[].assignments` | array | Puestos cubiertos en esa reunión |
| `meetings[].assignments[].role` | string | Código del puesto (ver tabla de códigos) |
| `meetings[].assignments[].person` | object \| null | Persona asignada: `{"id": number, "name": string}` |
| `meetings[].assignments[].person` | null | El puesto se requiere pero quedó **sin asignar** (vacante) |

Cambios respecto a lo que un cliente podría esperar de un calendario completo:

- **Faltan días enteros, no es un error.** Las semanas suspendidas por una fecha
  importante (asambleas, conmemoración) no generan reunión: esas fechas simplemente
  no aparecen en `meetings`. No deduzcas un hueco semanal como «sin datos».
- **Un puesto ausente en una reunión no es una vacante.** Si un rol no viene en
  `assignments`, es que esa reunión no lo requiere o fue excluido expresamente
  (por ejemplo, sin lectores en semana de visita del superintendente). La vacante
  se expresa siempre con `"person": null`, nunca por ausencia.
- Con `personId`, las reuniones sin asignaciones de esa persona se omiten, y cada
  reunión conserva solo las asignaciones suyas.

### Ejemplo de respuesta

```json
{
  "id": 7,
  "period": { "startDate": "2027-01-01", "endDate": "2027-04-30" },
  "generatedAt": "2026-12-20T06:00:00Z",
  "next": { "id": 9, "url": "/api/assignments?id=9" },
  "meetings": [
    {
      "date": "2027-01-03",
      "type": "weekend",
      "assignments": [
        { "role": "entranceUsher", "person": { "id": 4, "name": "Nombre Apellido" } },
        { "role": "hallUsher", "person": { "id": 5, "name": "Otro Nombre" } },
        { "role": "microphones", "person": { "id": 6, "name": "Nombre Apellido" } },
        { "role": "articleReader", "person": { "id": 7, "name": "Nombre Apellido" } },
        { "role": "chairman", "person": null }
      ]
    },
    {
      "date": "2027-01-07",
      "type": "midweek",
      "assignments": [
        { "role": "entranceUsher", "person": { "id": 8, "name": "Nombre Apellido" } }
      ]
    }
  ]
}
```

> El ejemplo está recortado (un periodo real trae todas sus reuniones). En el
> ejemplo, `chairman` del 2027-01-03 es una vacante (`person: null`), y a la
> persona `4` le toca el puesto de entrada.

---

## `GET /api/people`

Devuelve la lista de personas registradas para poder traducir un nombre a su `id`
y usarlo en `?personId=`. Es un array JSON «pelado» (sin objeto envolvente),
ordenado por nombre.

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | number | Identificador estable de la persona |
| `name` | string | Nombre visible |

Notas para el consumidor:

- Incluye a las personas **activas e inactivas** (la API no expone el estado ni los
  puestos que cada persona puede cubrir). No asumas que estar en la lista implica
  que pueda recibir asignaciones: para eso, consulta sus asignaciones reales en
  `/api/assignments?personId=<id>`.
- No acepta parámetros.

### Ejemplo de respuesta

```json
[
  { "id": 4, "name": "Nombre Apellido" },
  { "id": 5, "name": "Otro Nombre" }
]
```

---

## Códigos de puesto y de tipo de reunión

Los códigos son la parte estable del contrato. Las etiquetas en español son
configurables en el panel de administración y pueden variar: úsalas solo para
mostrar, nunca como clave.

### Puestos (`assignments[].role`)

| Código | Etiqueta habitual | Etiqueta corta |
|---|---|---|
| `entranceUsher` | Acomodador de entrada | Entrada |
| `hallUsher` | Acomodador de auditorio | Auditorio |
| `microphones` | Micrófonos | Micrófonos |
| `studyReader` | Lector del estudio | Lector EBC |
| `articleReader` | Lector del artículo | Lector Atalaya |
| `chairman` | Presidente | Presidente |

Puestos que requiere cada tipo de reunión (salvo exclusiones puntuales, que se
reflejan por ausencia del puesto en esa reunión):

| Tipo | Puestos |
|---|---|
| `midweek` | `entranceUsher`, `hallUsher`, `microphones`, `studyReader` |
| `weekend` | `entranceUsher`, `hallUsher`, `microphones`, `articleReader`, `chairman` |

### Tipos de reunión (`meetings[].type`)

| Código | Reunión | Día habitual |
|---|---|---|
| `midweek` | Entre semana | Jueves (el martes en semana de visita del superintendente) |
| `weekend` | Fin de semana | Sábado hasta el 2026-12-31; domingo desde el 2027-01-01 |

El día siempre viene en `meetings[].date`: calcula el día de la semana desde la
fecha, no desde el tipo, porque hay excepciones.

---

## Errores

Las respuestas de error de `/api/*` son JSON con la forma `{"error": "<mensaje>"}`,
salvo rutas desconocidas (ver la última fila).

| Estado | `error` | Causa |
|---|---|---|
| `400` | `El parámetro id no es válido.` | `id` no es un entero positivo |
| `400` | `El parámetro startDate no es válido.` | `startDate` no tiene formato `YYYY-MM-DD` o la fecha no existe |
| `400` | `El parámetro personId no es válido.` | `personId` no es un entero positivo |
| `404` | `No existe un rol publicado con ese identificador.` | `id` inexistente o en borrador |
| `404` | `No hay ningún rol publicado que empiece en esa fecha.` | Ningún publicado empieza en `startDate` |
| `404` | `No hay ningún rol publicado.` | Todavía no hay ningún rol publicado |
| `404` | `No encontrado.` (texto plano) | La ruta no es `GET /api/assignments` ni `GET /api/people` |
| `500` | `Error interno del servidor.` | Fallo interno; reintentar más tarde |

---

## Cómo hacer las llamadas

### Con `curl`

```bash
# Rol vigente (el que cubre hoy en UTC-7, o el publicado más reciente)
curl -sS "https://jaramillo.galaxyweb.dev/api/assignments"

# Un rol concreto y el siguiente se pide con su URL relativa
curl -sS "https://jaramillo.galaxyweb.dev/api/assignments?id=9"

# El rol que empieza un día concreto
curl -sS "https://jaramillo.galaxyweb.dev/api/assignments?startDate=2027-05-01"

# Personas (para resolver un nombre a su personId)
curl -sS "https://jaramillo.galaxyweb.dev/api/people"

# Solo las asignaciones de una persona dentro del rol vigente
curl -sS "https://jaramillo.galaxyweb.dev/api/assignments?personId=4"
```

### Con `fetch` (JavaScript/TypeScript)

```ts
const baseUrl = "https://jaramillo.galaxyweb.dev"; // sin barra final

// 1. Rol vigente
const vigenteRes = await fetch(`${baseUrl}/api/assignments`);
if (!vigenteRes.ok) throw new Error(`HTTP ${vigenteRes.status}`);
const vigente = await vigenteRes.json();

// 2. Siguiente rol publicado, siguiendo la URL relativa que trae la respuesta
if (vigente.next !== null) {
  const siguiente = await (await fetch(`${baseUrl}${vigente.next.url}`)).json();
}

// 3. Asignaciones de una persona: primero se resuelve su nombre a id
const people = await (await fetch(`${baseUrl}/api/people`)).json();
const persona = people.find((p) => p.name === "Nombre Apellido");
if (persona !== undefined) {
  const suyas = await (
    await fetch(`${baseUrl}/api/assignments?personId=${persona.id}`)
  ).json();
}
```

## Flujo recomendado para un agente MCP

1. Llama a `GET /api/people` y guarda el mapa `name → id` (para filtros y para
   reconocer nombres que solo traiga una respuesta cacheada).
2. Llama a `GET /api/assignments` sin parámetros para obtener el rol vigente.
   Guarda `id`, `period` y `generatedAt` como versión de esa lectura.
3. Para saber si ya existe el periodo siguiente, mira `next`: si no es `null`,
   síguelo con `next.url` (anteponiendo la URL base).
4. Para las asignaciones de una persona, usa `?personId=<id>` combinado con el
   rol que necesites (`id`, `startDate` o el vigente). Recuerda que un `200` con
   `"meetings": []` significa «sin asignaciones en ese rol», no un error.
5. Trata `"person": null` como vacante real y la ausencia de un puesto en una
   reunión como «no requerido ese día». La ausencia de una fecha en `meetings`
   significa que esa semana no hubo reunión.
6. Ante un `404` con `"No hay ningún rol publicado."`, no hay nada que leer todavía.

## Fuera de alcance

- **Escritura**: la API es de solo lectura. Las altas y ediciones se hacen en el
  panel web (`/admin/*`, protegido por Cloudflare Access); un agente MCP no debe
  llamar al panel.
- **Borradores**: un rol no publicado no es accesible por la API de ninguna forma.
- **Permisos por persona**: qué puestos puede cubrir cada persona no se expone;
  solo se conocen por las asignaciones ya publicadas.
