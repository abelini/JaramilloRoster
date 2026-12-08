import type { HtmlEscapedString } from "hono/utils/html";
import { iconGlyphs } from "./Icon";

interface MeetingTypeCellProps {
  /** Código del tipo de reunión: `midweek` o `weekend`. */
  code: string;
  /** Etiqueta del tipo, usada como texto alternativo. */
  label: string;
  /** Verdadero cuando la reunión está suspendida y la celda debe verse atenuada. */
  muted?: boolean;
}

/**
 * Primera celda de la tabla del rol: fondo de color completo con el icono de la reunión.
 * Libro para entre semana, atalaya para fin de semana y gris para reuniones suspendidas.
 */
export function MeetingTypeCell(props: MeetingTypeCellProps): HtmlEscapedString | Promise<HtmlEscapedString> {
  const isMidweek = props.code === "midweek";
  const glyph = isMidweek ? iconGlyphs["meeting-workbook-stack"] : iconGlyphs.watchtower;
  const color =
    props.muted === true
      ? "bg-slate-200 text-slate-500"
      : isMidweek
        ? "bg-brand-700 text-white"
        : "bg-indigo-700 text-white";

  return (
    <td class={`meeting-type-cell sticky left-0 z-10 border-transparent px-3 py-2 text-center ${color}`} title={props.label}>
      <span class="icon text-lg" aria-hidden="true">
        {glyph}
      </span>
      <span class="sr-only">{props.label}</span>
    </td>
  );
}
