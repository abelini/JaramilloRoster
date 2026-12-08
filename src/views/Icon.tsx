import type { HtmlEscapedString } from "hono/utils/html";

/** Familia de iconos de Font Awesome que se puede usar. */
export type IconStyle = "solid" | "regular" | "brands";

interface IconProps {
  /** Nombre del icono sin el prefijo de familia, por ejemplo `pen-to-square`. */
  name: string;
  /** Familia del icono; por defecto, sólida. */
  style?: IconStyle;
  /** Clases adicionales; por defecto deja un margen a la derecha del icono. */
  class?: string;
}

/**
 * Icono de Font Awesome envuelto en un contenedor alineado con el texto.
 * Se oculta a los lectores de pantalla porque siempre acompaña a un texto.
 */
export function Icon(props: IconProps): HtmlEscapedString | Promise<HtmlEscapedString> {
  return (
    <span class={`inline-flex shrink-0 items-center justify-center ${props.class ?? "mr-2"}`}>
      <i class={`fa-${props.style ?? "solid"} fa-${props.name}`} aria-hidden="true" />
    </span>
  );
}
