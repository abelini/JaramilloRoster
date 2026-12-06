/** Lee un campo de texto del formulario y lo devuelve recortado. */
export function readString(form: Record<string, unknown>, key: string): string {
  const value = form[key];
  if (Array.isArray(value)) {
    const first = value.find((item): item is string => typeof item === "string");
    return first === undefined ? "" : first.trim();
  }

  return typeof value === "string" ? value.trim() : "";
}

/** Lee un campo de texto opcional; devuelve nulo si está vacío. */
export function readNullableString(form: Record<string, unknown>, key: string): string | null {
  const value = readString(form, key);
  return value === "" ? null : value;
}

/** Lee una lista de identificadores numéricos enviados como campos repetidos. */
export function readIds(form: Record<string, unknown>, key: string): number[] {
  const value = form[key];
  const values = Array.isArray(value) ? value : value === undefined ? [] : [value];
  return values
    .filter((item): item is string => typeof item === "string")
    .map((item) => Number(item))
    .filter((item) => Number.isInteger(item) && item > 0);
}

/** Indica si una casilla de verificación está marcada. */
export function readChecked(form: Record<string, unknown>, key: string): boolean {
  return form[key] !== undefined && form[key] !== null;
}
