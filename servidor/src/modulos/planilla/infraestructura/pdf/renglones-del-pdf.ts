import type { Caja, Estilo, PincelDelPdf } from '../../../core/impresion/pdf/pincel-del-pdf.js';

/** Dónde y con qué letra van unos renglones ya partidos con `parrafo`. */
export interface LugarDeRenglones extends Caja {
  estilo: Estilo;
  /** Cuánto baja cada renglón. */
  paso: number;
}

export function escribirRenglones(pincel: PincelDelPdf, renglones: readonly string[], lugar: LugarDeRenglones): void {
  const { x, y, ancho, estilo, paso } = lugar;
  renglones.forEach((renglon, i) => {
    pincel.texto(renglon, { x, y: y + paso * i, ancho }, { ...estilo, maximo: renglon.length });
  });
}
