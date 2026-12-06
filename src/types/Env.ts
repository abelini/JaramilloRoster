/** Bindings y secrets disponibles en el Worker. */
export interface Env {
  /** Base de datos D1 del proyecto. */
  DB: D1Database;
  /** Token Bearer exigido por la API. */
  API_TOKEN: string;
}
