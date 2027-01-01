/**
 * Desde qué día cuenta cada cosa: manda la fecha de su partida (con el mes cerrado pasa al primer día abierto) y, si no
 * tiene, la del documento.
 */
import type { VentasSinFacturaEnContabilidad } from '../../../../core/contratos/contabilidad-ventas-sin-factura.contratos.js';
import { agruparPor } from '../../../../core/compartido/dominio/agrupar.js';

export interface LibroDeContabilidad {
  movimientos: ReadonlyMap<string, readonly { fecha: string; montoCentavos: number }[]>;
  conError: ReadonlySet<string>;
  sinRegla: ReadonlySet<string>;
}

export interface Vigencia {
  alta: string;
  baja: string | null;
}

/** Con Contabilidad apagada no hay partidas: todo cuenta con la fecha de su documento. */
export function libroDe(datos: VentasSinFacturaEnContabilidad | null): LibroDeContabilidad {
  const deDocumentos = (datos?.movimientos ?? []).filter(({ documentoId }) => documentoId !== null);
  return {
    movimientos: agruparPor(deDocumentos, ({ documentoId }) => documentoId!),
    conError: new Set(datos?.conError.map(({ documentoId }) => documentoId)),
    sinRegla: new Set(datos?.conError.filter(({ sinRegla }) => sinRegla).map(({ documentoId }) => documentoId)),
  };
}

/** `signo` es el del movimiento con que nace: la venta acredita (1); la devolución y la factura debitan (-1). */
export function vigencia(
  libro: LibroDeContabilidad,
  { id, signo }: { id: string; signo: 1 | -1 },
  delDocumento: Vigencia,
): Vigencia {
  const movimientos = libro.movimientos.get(id) ?? [];
  const alta = movimientos.find(({ montoCentavos }) => Math.sign(montoCentavos) === signo);
  if (!alta) return delDocumento;
  const baja = movimientos.find(({ montoCentavos }) => Math.sign(montoCentavos) === -signo);
  return { alta: alta.fecha, baja: baja?.fecha ?? delDocumento.baja };
}

export const vigenteAl = ({ alta, baja }: Vigencia, corte: string): boolean =>
  alta <= corte && (baja === null || baja > corte);

/** Lo que no se pudo contabilizar y no dejó partida. */
export const quedoEnError = (libro: LibroDeContabilidad, id: string): boolean =>
  libro.conError.has(id) && !libro.movimientos.has(id);
