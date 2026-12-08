import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import worker from "../src/index";
import type { Env } from "../src/types/Env";

const env: Env = {
  DB: {} as D1Database,
};

const context: ExecutionContext = {
  waitUntil: (): void => {},
  passThroughOnException: (): void => {},
} as unknown as ExecutionContext;

interface FakeRoster {
  id: number;
  periodStart: string;
  periodEnd: string;
  status: "draft" | "published";
  createdAt: string;
  publishedAt: string | null;
  rotationOffset: number;
}

const rosters: FakeRoster[] = [
  {
    id: 5,
    periodStart: "2027-01-01",
    periodEnd: "2027-04-30",
    status: "published",
    createdAt: "2026-12-08T19:40:24.000Z",
    publishedAt: "2026-12-08T20:00:00.000Z",
    rotationOffset: 0,
  },
  {
    id: 9,
    periodStart: "2027-05-01",
    periodEnd: "2027-08-31",
    status: "published",
    createdAt: "2026-12-20T06:00:00.000Z",
    publishedAt: "2026-12-20T06:30:00.000Z",
    rotationOffset: 0,
  },
  {
    id: 11,
    periodStart: "2027-09-01",
    periodEnd: "2027-12-31",
    status: "published",
    createdAt: "2027-08-20T06:00:00.000Z",
    publishedAt: "2027-08-20T06:30:00.000Z",
    rotationOffset: 0,
  },
  {
    id: 13,
    periodStart: "2028-01-01",
    periodEnd: "2028-04-30",
    status: "draft",
    createdAt: "2027-12-20T06:00:00.000Z",
    publishedAt: null,
    rotationOffset: 0,
  },
];

/** Base D1 falsa que resuelve las consultas de roles publicados. */
const createRosterDatabase = (rows: FakeRoster[] = rosters): D1Database => {
  const selectRoster = (sql: string, values: unknown[]): FakeRoster | null => {
    const published = rows.filter((roster) => roster.status === "published");

    if (sql.includes("periodStart <= ?")) {
      const [date] = values as [string];
      const covering = published
        .filter((roster) => roster.periodStart <= date && roster.periodEnd >= date)
        .sort((first, second) => second.periodStart.localeCompare(first.periodStart));
      return covering[0] ?? null;
    }

    if (sql.includes("periodStart > ?")) {
      const [start] = values as [string];
      const following = published
        .filter((roster) => roster.periodStart > start)
        .sort((first, second) => first.periodStart.localeCompare(second.periodStart));
      return following[0] ?? null;
    }

    if (sql.includes("WHERE id = ?")) {
      const [id] = values as [number];
      return published.find((roster) => roster.id === id) ?? null;
    }

    if (sql.includes("periodStart = ?")) {
      const [start] = values as [string];
      return published.find((roster) => roster.periodStart === start) ?? null;
    }

    const latest = published.sort((first, second) => second.periodStart.localeCompare(first.periodStart));
    return latest[0] ?? null;
  };

  const createStatement = (sql: string, values: unknown[] = []) => ({
    bind: (...next: unknown[]) => createStatement(sql, next),
    first: async () => selectRoster(sql, values),
    all: async () => ({ results: [] as unknown[] }),
  });

  return {
    prepare: (sql: string) => createStatement(sql),
  } as unknown as D1Database;
};

describe("Worker", () => {
  it("responde el chequeo básico en la raíz", async () => {
    const response = await worker.fetch(new Request("http://localhost/"), env, context);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ name: "roster-app", status: "ok" });
  });

  it("redirige al panel con o sin barra final", async () => {
    for (const path of ["/admin", "/admin/"]) {
      const response = await worker.fetch(new Request(`http://localhost${path}`), env, context);

      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe("/admin/people");
    }
  });

  it("devuelve la lista de personas con id y nombre en /api/people", async () => {
    const peopleDb = {
      prepare: () => ({
        all: async () => ({ results: [{ id: 4, name: "Ana Pérez" }, { id: 7, name: "Luis Gómez" }] }),
      }),
    } as unknown as D1Database;

    const response = await worker.fetch(new Request("http://localhost/api/people"), { DB: peopleDb }, context);

    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    await expect(response.json()).resolves.toEqual([
      { id: 4, name: "Ana Pérez" },
      { id: 7, name: "Luis Gómez" },
    ]);
  });
});

describe("API de asignaciones", () => {
  const apiEnv: Env = { DB: createRosterDatabase() };

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("sirve el rol publicado que cubre la fecha de hoy e indica el siguiente", async () => {
    vi.setSystemTime(new Date("2027-02-10T18:00:00.000Z"));

    const response = await worker.fetch(new Request("http://localhost/api/assignments"), apiEnv, context);
    const body = (await response.json()) as {
      id: number;
      period: { startDate: string; endDate: string };
      next: { id: number; url: string } | null;
    };

    expect(response.status).toBe(200);
    expect(body.id).toBe(5);
    expect(body.period).toEqual({ startDate: "2027-01-01", endDate: "2027-04-30" });
    expect(body.next).toEqual({ id: 9, url: "/api/assignments?id=9" });
  });

  it("sirve un rol concreto por id y enlaza el siguiente", async () => {
    const response = await worker.fetch(new Request("http://localhost/api/assignments?id=9"), apiEnv, context);
    const body = (await response.json()) as { id: number; next: { id: number; url: string } | null };

    expect(response.status).toBe(200);
    expect(body.id).toBe(9);
    expect(body.next).toEqual({ id: 11, url: "/api/assignments?id=11" });
  });

  it("devuelve next nulo cuando no hay un rol publicado posterior", async () => {
    const response = await worker.fetch(new Request("http://localhost/api/assignments?id=11"), apiEnv, context);
    const body = (await response.json()) as { id: number; next: unknown };

    expect(response.status).toBe(200);
    expect(body.id).toBe(11);
    expect(body.next).toBeNull();
  });

  it("ignora los roles en borrador", async () => {
    const response = await worker.fetch(new Request("http://localhost/api/assignments?id=13"), apiEnv, context);

    expect(response.status).toBe(404);
  });

  it("rechaza un id no numérico sin consultar la base", async () => {
    const response = await worker.fetch(new Request("http://localhost/api/assignments?id=abc"), env, context);

    expect(response.status).toBe(400);
  });

  it("sirve un rol por la fecha de inicio de su periodo", async () => {
    const response = await worker.fetch(
      new Request("http://localhost/api/assignments?startDate=2027-05-01"),
      apiEnv,
      context,
    );
    const body = (await response.json()) as { id: number };

    expect(response.status).toBe(200);
    expect(body.id).toBe(9);
  });

  it("rechaza una fecha de inicio imposible sin consultar la base", async () => {
    const response = await worker.fetch(
      new Request("http://localhost/api/assignments?startDate=2028-02-30"),
      env,
      context,
    );

    expect(response.status).toBe(400);
  });

  it("responde 404 cuando no hay ningún rol publicado", async () => {
    const response = await worker.fetch(
      new Request("http://localhost/api/assignments"),
      { DB: createRosterDatabase([]) },
      context,
    );

    expect(response.status).toBe(404);
  });
});

interface FakeSetting {
  key: string;
  value: string;
}

interface FakeStatement {
  bind: (...values: unknown[]) => FakeStatement;
  all: () => Promise<{ results: FakeSetting[] }>;
  run: () => Promise<{ meta: Record<string, unknown> }>;
}

/** Base D1 falsa que guarda los ajustes en memoria. */
const createSettingsDatabase = (): { db: D1Database; saved: Map<string, string> } => {
  const saved = new Map<string, string>([
    ["periodMonths", "4"],
    ["generateLeadDays", "14"],
    ["congregationName", "Jaramillo"],
  ]);

  const createStatement = (sql: string, values: unknown[] = []): FakeStatement => ({
    bind: (...next: unknown[]) => createStatement(sql, next),
    all: async () => ({ results: [...saved].map(([key, value]) => ({ key, value })) }),
    run: async () => {
      if (sql.startsWith("INSERT INTO settings")) {
        saved.set(String(values[0]), String(values[1]));
      }
      return { meta: {} };
    },
  });

  return {
    db: {
      prepare: (sql: string) => createStatement(sql),
    } as unknown as D1Database,
    saved,
  };
};

const postSettings = async (body: string, db: D1Database): Promise<Response> =>
  worker.fetch(
    new Request("http://localhost/admin/settings", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
    }),
    { DB: db },
    context,
  );

describe("Configuración", () => {
  it("muestra la página con los ajustes actuales", async () => {
    const { db } = createSettingsDatabase();
    const response = await worker.fetch(new Request("http://localhost/admin/settings"), { DB: db }, context);
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain("Configuración");
    expect(html).toContain('name="periodMonths"');
    expect(html).toContain('value="14"');
  });

  it("guarda la duración, los días de antelación y la congregación", async () => {
    const { db, saved } = createSettingsDatabase();
    const response = await postSettings("periodMonths=2&generateLeadDays=21&congregationName=Jaramillo Norte", db);

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/admin/settings?message=Configuraci%C3%B3n%20guardada.");
    expect(saved.get("periodMonths")).toBe("2");
    expect(saved.get("generateLeadDays")).toBe("21");
    expect(saved.get("congregationName")).toBe("Jaramillo Norte");
  });

  it("guarda una duración de 3 meses", async () => {
    const { db, saved } = createSettingsDatabase();
    const response = await postSettings("periodMonths=3&generateLeadDays=14&congregationName=Jaramillo", db);

    expect(response.status).toBe(303);
    expect(saved.get("periodMonths")).toBe("3");
  });

  it("rechaza una duración que no sea 2, 3 o 4", async () => {
    const { db, saved } = createSettingsDatabase();
    const response = await postSettings("periodMonths=5&generateLeadDays=14&congregationName=Jaramillo", db);
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain("Elige una duración de 2, 3 o 4 meses.");
    expect(saved.get("periodMonths")).toBe("4");
  });

  it("rechaza unos días de antelación negativos", async () => {
    const { db, saved } = createSettingsDatabase();
    const response = await postSettings("periodMonths=2&generateLeadDays=-1&congregationName=Jaramillo", db);
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain("Los días de antelación deben ser un número entero igual o mayor que cero.");
    expect(saved.get("generateLeadDays")).toBe("14");
  });
});

/** Base D1 falsa que registra las sentencias ejecutadas al eliminar un rol. */
const createDeletingDatabase = (): { db: D1Database; queries: string[] } => {
  const queries: string[] = [];

  const createStatement = (sql: string, values: unknown[] = []) => ({
    bind: (...next: unknown[]) => createStatement(sql, next),
    first: async () =>
      sql.includes("FROM rosters") && values[0] === 5
        ? {
            id: 5,
            periodStart: "2027-01-01",
            periodEnd: "2027-04-30",
            status: "published",
            createdAt: "2026-12-08T19:40:24.000Z",
            publishedAt: "2026-12-08T20:00:00.000Z",
            rotationOffset: 0,
          }
        : null,
    run: async () => {
      queries.push(sql);
      return { meta: {} };
    },
  });

  return {
    db: {
      prepare: (sql: string) => createStatement(sql),
    } as unknown as D1Database,
    queries,
  };
};

describe("Eliminar rol", () => {
  it("borra asignaciones, exclusiones, reuniones y el rol en ese orden", async () => {
    const { db, queries } = createDeletingDatabase();
    const response = await worker.fetch(
      new Request("http://localhost/admin/rosters/5/delete", { method: "POST" }),
      { DB: db },
      context,
    );

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/admin/rosters?message=Rol%20eliminado.");
    expect(queries.map((sql) => sql.split(" ")[2])).toEqual([
      "assignments",
      "meetingRoleExclusions",
      "meetings",
      "rosters",
    ]);
  });

  it("responde 404 y no borra nada si el rol no existe", async () => {
    const { db, queries } = createDeletingDatabase();
    const response = await worker.fetch(
      new Request("http://localhost/admin/rosters/999/delete", { method: "POST" }),
      { DB: db },
      context,
    );

    expect(response.status).toBe(404);
    expect(queries).toEqual([]);
  });
});
