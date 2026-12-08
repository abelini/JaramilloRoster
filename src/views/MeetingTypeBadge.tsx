import type { HtmlEscapedString } from "hono/utils/html";
import { iconGlyphs } from "./Icon";

interface MeetingTypeBadgeProps {
  /** Código del tipo de reunión: `midweek` o `weekend`. */
  code: string;
  /** Etiqueta del tipo, usada como texto alternativo. */
  label: string;
  /** Verdadero cuando la reunión está suspendida y el icono debe verse atenuado. */
  muted?: boolean;
}

/**
 * Cuadrado de color con el icono de la reunión: libro para entre semana y atalaya para fin de semana.
 * Cuando la reunión está suspendida se muestra en gris.
 */
export function MeetingTypeBadge(props: MeetingTypeBadgeProps): HtmlEscapedString | Promise<HtmlEscapedString> {
  const isMidweek = props.code === "midweek";
  const glyph = isMidweek ? iconGlyphs["meeting-workbook-stack"] : iconGlyphs.watchtower;
  const color = props.muted === true ? "bg-slate-300 text-slate-600" : isMidweek ? "bg-brand-700 text-white" : "bg-indigo-700 text-white";

  return (
    <span
      class={`meeting-type-badge inline-flex size-8 items-center justify-center rounded-lg ${color} shadow-sm`}
      title={props.label}
      aria-label={props.label}
    >
      <span class="icon text-base" aria-hidden="true">
        {glyph}
      </span>
    </span>
  );
}
