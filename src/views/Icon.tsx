import type { HtmlEscapedString } from "hono/utils/html";

/** Glifos de la fuente local jw-icons que usa el panel. */
export const iconGlyphs = {
  checklist: "\u{e695}",
  rocket: "\u{e7d8}",
  "check-circle": "\u{e693}",
  "pause-circle": "\u{e7a6}",
  "list-bulleted": "\u{e760}",
  "calendar-month": "\u{e67f}",
  "calendar-check": "\u{e67d}",
  "calendar-x": "\u{e683}",
  calendar: "\u{e67b}",
  printer: "\u{e7c6}",
  megaphone: "\u{e782}",
  "arrows-circular": "\u{e62a}",
  "arrows-loop": "\u{e62e}",
  "arrow-curved-left": "\u{e61e}",
  "information-circle": "\u{e744}",
  "person-plus": "\u{e7ae}",
  pencil: "\u{e7a8}",
  "floppy-disk": "\u{e714}",
  "x-circle": "\u{e8a2}",
  persons: "\u{e7b8}",
  trash: "\u{e86e}",
  clock: "\u{e6ae}",
  "exclamation-circle": "\u{e704}",
  lock: "\u{e76c}",
  arena: "\u{e60a}",
  "assembly-hall": "\u{e63e}",
  "brother-sister": "\u{e679}",
  speaker: "\u{e810}",
  "person-speech-balloon": "\u{e7b2}",
  "wine-bread": "\u{e89a}",
  "wine-bread--fill": "\u{e89b}",
  "meeting-workbook-stack": "\u{e780}",
  watchtower: "\u{e890}",
} as const;

/** Nombre de un icono disponible en la fuente jw-icons. */
export type IconName = keyof typeof iconGlyphs;

interface IconProps {
  /** Nombre del glifo, por ejemplo `check-circle`. */
  name: IconName;
  /** Clases adicionales; por defecto deja un margen a la derecha del icono. */
  class?: string;
}

/**
 * Icono de la fuente local jw-icons envuelto en un contenedor alineado con el texto.
 * Se oculta a los lectores de pantalla porque siempre acompaña a un texto o a un botón etiquetado.
 */
export function Icon(props: IconProps): HtmlEscapedString | Promise<HtmlEscapedString> {
  return (
    <span
      class={`icon inline-flex shrink-0 items-center justify-center ${props.class ?? "mr-2"}`}
      aria-hidden="true"
    >
      {iconGlyphs[props.name]}
    </span>
  );
}
