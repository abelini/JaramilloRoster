import { describe, expect, it } from "vitest";
import worker from "../src/index";
import type { Env } from "../src/types/Env";

const env: Env = {
  DB: {} as D1Database,
};

const context: ExecutionContext = {
  waitUntil: (): void => {},
  passThroughOnException: (): void => {},
} as unknown as ExecutionContext;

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
