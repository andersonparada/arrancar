import type { RetiroDePlanilla } from './datos-de-pago.js';
import type { AvisoDePago } from './avisos-de-pago.js';
import {
  CustodioNoAnulaRetiro,
  CustodioNoLiquidaFaltante,
  FaltanteSinPermiso,
  QuienAbrioNoAnulaRetiro,
  QuienAbrioNoLiquidaFaltante,
} from './errores-de-pago.js';

/** `bloquear`: no se permite; `avisar`: se permite con aviso, motivo y rastro (`planilla.retiros.separacion_de_funciones`). */
export type SeparacionDeFunciones = 'bloquear' | 'avisar';

/** Por qué quien actúa no debería cerrar el retiro: es su custodio, o lo abrió con nota de débito y pudo cobrarla. */
export type ConflictoDeFunciones = 'custodio' | 'abrio_con_nota';

/**
 * El conflicto de quien actúa con el retiro. Quien abrió un retiro con cheque no pudo cobrarlo (sale a nombre del
 * custodio), así que solo cuenta si fue con nota de débito (S1, S16, CWE-654).
 */
export function conflictoDeFunciones(
  retiro: Pick<RetiroDePlanilla, 'custodioUsuarioId' | 'creadoPor' | 'forma'>,
  usuarioId: string,
): ConflictoDeFunciones | null {
  if (retiro.custodioUsuarioId === usuarioId) return 'custodio';
  if (retiro.forma === 'nota_de_debito' && retiro.creadoPor === usuarioId) return 'abrio_con_nota';
  return null;
}

/** El aviso cuando se permite actuar pese al conflicto. */
export function avisoDeSeparacion(conflicto: ConflictoDeFunciones): AvisoDePago {
  const detalle = conflicto === 'custodio' ? 'Usted es el custodio de este retiro' : 'Usted abrió este retiro';
  return { codigo: 'retiro_sin_separacion_de_funciones', detalle };
}

/**
 * Quien deja un faltante tiene el permiso de anular pagos y, con `bloquear`, no es el custodio ni quien abrió el retiro
 * con nota de débito: una sola persona no puede sacar efectivo y darlo por perdido. Sin faltante no se exige nada.
 * Devuelve el conflicto que se permite (con `avisar`) para avisarlo y dejar rastro.
 * @throws FaltanteSinPermiso, CustodioNoLiquidaFaltante, QuienAbrioNoLiquidaFaltante
 */
export function exigirQuienPuedeDejarFaltante(datos: {
  faltanteCentavos: number;
  puedeAnular: boolean;
  conflicto: ConflictoDeFunciones | null;
  separacion: SeparacionDeFunciones;
}): ConflictoDeFunciones | null {
  if (datos.faltanteCentavos === 0) return null;
  if (!datos.puedeAnular) throw new FaltanteSinPermiso();
  if (datos.conflicto !== null && datos.separacion === 'bloquear') {
    throw datos.conflicto === 'custodio' ? new CustodioNoLiquidaFaltante() : new QuienAbrioNoLiquidaFaltante();
  }
  return datos.conflicto;
}

/**
 * Anular un retiro devuelve el efectivo al libro de bancos sin dejar faltante: con `bloquear` lo excluye a las mismas
 * personas que el faltante. Devuelve el conflicto que se permite (con `avisar`).
 * @throws CustodioNoAnulaRetiro, QuienAbrioNoAnulaRetiro
 */
export function exigirQuienPuedeAnularRetiro(datos: {
  conflicto: ConflictoDeFunciones | null;
  separacion: SeparacionDeFunciones;
}): ConflictoDeFunciones | null {
  if (datos.conflicto !== null && datos.separacion === 'bloquear') {
    throw datos.conflicto === 'custodio' ? new CustodioNoAnulaRetiro() : new QuienAbrioNoAnulaRetiro();
  }
  return datos.conflicto;
}
