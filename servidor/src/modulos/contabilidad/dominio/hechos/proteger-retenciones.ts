import { PERMISOS_DE_LECTURA_RESERVADA } from '../../../core/contratos/contabilidad.contratos.js';
import type { LineaSinNumerar } from '../partida-automatica.js';
import type { PartidaPlanificada } from './plan-de-hecho.js';

/** Hoy la única lectura reservada: la del beneficiario de un embargo. */
const PERMISO = PERMISOS_DE_LECTURA_RESERVADA[0]!;

/**
 * Lo que un movimiento de Bancos manda a la cuenta de retenciones a terceros puede ser el pago de un embargo: su tercero
 * sale siempre reservado (P-14) y la glosa no lleva el beneficiario ni el concepto. Si ninguna línea cae en esa cuenta,
 * quedan como estaban.
 */
export function protegerRetenciones(
  partida: { lineas: readonly LineaSinNumerar[]; glosa: string },
  cuentaDeRetenciones: string | null,
  proteccion: NonNullable<PartidaPlanificada['retenciones']>,
): { lineas: LineaSinNumerar[]; glosa: string } {
  const toca = partida.lineas.some(({ cuentaId }) => cuentaId === cuentaDeRetenciones);
  if (!toca) return { lineas: [...partida.lineas], glosa: partida.glosa };
  const reservada = (linea: LineaSinNumerar) =>
    linea.cuentaId === cuentaDeRetenciones && linea.terceroId
      ? { ...linea, permisoDeLectura: PERMISO, referenciaReservada: proteccion.referencia }
      : linea;
  return { lineas: partida.lineas.map(reservada), glosa: proteccion.glosa };
}
