import { PASO_FINO_MM, PASO_GRANDE_MM } from './movimiento-de-campos';

/** Lo que el editor hace con una tecla (la vista decide cómo; esto solo traduce). */
export type AccionDeTecla =
  | { tipo: 'mover'; dxMm: number; dyMm: number }
  | { tipo: 'ancho'; dMm: number }
  | { tipo: 'deshacer' }
  | { tipo: 'rehacer' }
  /** `Esc` durante un arrastre: el campo vuelve adonde estaba. */
  | { tipo: 'cancelarArrastre' }
  /** `Esc` fuera de un arrastre: el foco vuelve al marco del campo. */
  | { tipo: 'volverAlMarco' }
  /** `Enter`: el foco pasa al panel de medidas. */
  | { tipo: 'irAlPanel' };

export interface TeclaPulsada {
  key: string;
  shiftKey: boolean;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
}

export interface ContextoDeTecla {
  /** Hay un arrastre en curso (`Esc` lo cancela). */
  arrastrando: boolean;
}

const FLECHAS: Record<string, { x: number; y: number }> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

function deHistorial(tecla: TeclaPulsada): AccionDeTecla | null {
  const letra = tecla.key.toLowerCase();
  if (letra === 'y') return { tipo: 'rehacer' };
  if (letra !== 'z') return null;
  return { tipo: tecla.shiftKey ? 'rehacer' : 'deshacer' };
}

function deFlecha(tecla: TeclaPulsada): AccionDeTecla | null {
  const direccion = FLECHAS[tecla.key];
  if (!direccion) return null;
  const paso = tecla.shiftKey ? PASO_GRANDE_MM : PASO_FINO_MM;
  if (!tecla.altKey) return { tipo: 'mover', dxMm: direccion.x * paso, dyMm: direccion.y * paso };
  return direccion.x === 0 ? null : { tipo: 'ancho', dMm: direccion.x * paso };
}

/**
 * Qué hacer con la tecla, o `null` si no es del editor (así no se le roba nada al navegador). Flechas: 0,5 mm, con
 * `Mayús` 5 mm; `Alt`+←/→ cambia el ancho (también con `Mayús`: 5 mm); `Ctrl`/`⌘`+`Z` deshace, con `Mayús` o con `Y`
 * rehace; `Esc` cancela el arrastre o vuelve al marco; `Enter` va al panel.
 */
export function accionDeTecla(tecla: TeclaPulsada, contexto: ContextoDeTecla): AccionDeTecla | null {
  if (tecla.ctrlKey || tecla.metaKey) return tecla.altKey ? null : deHistorial(tecla);
  if (tecla.key === 'Escape') return { tipo: contexto.arrastrando ? 'cancelarArrastre' : 'volverAlMarco' };
  if (tecla.key === 'Enter') return { tipo: 'irAlPanel' };
  return deFlecha(tecla);
}

const ETIQUETAS_DE_ENTRADA = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

/** Las teclas del editor no actúan con el foco en un campo de texto, lista o elemento editable: ahí son del campo. */
export function esDestinoDeEscritura(destino: { tagName?: string; isContentEditable?: boolean } | null): boolean {
  if (!destino) return false;
  return destino.isContentEditable === true || ETIQUETAS_DE_ENTRADA.has((destino.tagName ?? '').toUpperCase());
}

/** El paso de la cruz de flechas del celular, según el interruptor «Pasos de 5 mm». */
export const pasoDeLaCruz = (pasosGrandes: boolean): number => (pasosGrandes ? PASO_GRANDE_MM : PASO_FINO_MM);
