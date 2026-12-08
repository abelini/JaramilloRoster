import type { HtmlEscapedString } from "hono/utils/html";
import type { MeetingSuspension } from "../models/Calendar";
import { iconGlyphs, type IconName } from "./Icon";

interface MeetingTypeCellProps {
  /** Código del tipo de reunión: `midweek` o `weekend`. */
  code: string;
  /** Etiqueta del tipo, usada como texto alternativo. */
  label: string;
  /** Verdadero cuando la reunión está suspendida y la celda debe verse atenuada. */
  muted?: boolean;
  /** Motivo de la suspensión; cambia el icono de la celda. */
  suspension?: MeetingSuspension;
}

const suspensionGlyphs: Record<MeetingSuspension, IconName> = {
  regionalAssembly: "arena",
  circuitAssembly: "assembly-hall",
  memorial: "wine-bread--fill",
};

const suspensionLabels: Record<MeetingSuspension, string> = {
  regionalAssembly: "Asamblea regional",
  circuitAssembly: "Asamblea de circuito",
  memorial: "Conmemoración",
};

/**
 * Primera celda de la tabla del rol: fondo de color completo con el icono de la reunión.
 * Libro para entre semana, atalaya para fin de semana y un icono propio cuando la reunión
 * se suspende por asamblea regional, asamblea de circuito o conmemoración.
 */
export function MeetingTypeCell(props: MeetingTypeCellProps): HtmlEscapedString | Promise<HtmlEscapedString> {
  const isMidweek = props.code === "midweek";
  const glyph =
    props.suspension === undefined
      ? isMidweek
        ? iconGlyphs["meeting-workbook-stack"]
        : iconGlyphs.watchtower
      : iconGlyphs[suspensionGlyphs[props.suspension]];
  const color =
    props.muted === true
      ? "bg-slate-200 text-slate-500"
      : isMidweek
        ? "bg-midweek text-white"
        : "bg-weekend text-white";
  const label =
    props.suspension === undefined ? props.label : `${props.label} · ${suspensionLabels[props.suspension]}`;

  return (
    <td class={`meeting-type-cell sticky left-0 z-10 border-transparent px-3 py-2 text-center ${color}`} title={label}>
      <span class="icon text-lg" aria-hidden="true">
        {glyph}
      </span>
      <span class="sr-only">{label}</span>
    </td>
  );
}
