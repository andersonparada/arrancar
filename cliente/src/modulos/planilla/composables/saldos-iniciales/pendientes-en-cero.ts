import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import type { ConfirmacionesDePendienteEnCero } from '../../servicios/saldos-iniciales.api';
import type { EdicionDeSaldo } from './edicion-de-saldo';

/** Las dos prestaciones cuyo pendiente del período anterior se confirma cuando queda en Q0. */
export type PrestacionConPendiente = 'aguinaldo' | 'bono14';

const CLAVE_DEL_MONTO = {
  aguinaldo: 'aguinaldoPendientePeriodoAnterior',
  bono14: 'bono14PendientePeriodoAnterior',
} as const;

const CLAVE_DE_LA_CONFIRMACION = {
  aguinaldo: 'aguinaldoPendienteEnCeroConfirmado',
  bono14: 'bono14PendienteEnCeroConfirmado',
} as const;

const NOMBRE = { aguinaldo: 'del aguinaldo', bono14: 'del Bono 14' } as const;

const PRESTACIONES: PrestacionConPendiente[] = ['aguinaldo', 'bono14'];

/** El pendiente está en Q0: vacío o cero (el servidor toma lo vacío como cero). */
export function pendienteEnCero(edicion: EdicionDeSaldo, prestacion: PrestacionConPendiente): boolean {
  const texto = sinMiles(edicion.montos[CLAVE_DEL_MONTO[prestacion]].trim());
  return texto === '' || Number(texto) === 0;
}

/** Las confirmaciones que se mandan al servidor: solo cuentan las de un pendiente que de verdad está en Q0. */
export function confirmacionesDe(edicion: EdicionDeSaldo): ConfirmacionesDePendienteEnCero {
  const resultado: ConfirmacionesDePendienteEnCero = {};
  for (const prestacion of PRESTACIONES) {
    resultado[CLAVE_DE_LA_CONFIRMACION[prestacion]] =
      pendienteEnCero(edicion, prestacion) && edicion.confirmaciones[prestacion];
  }
  return resultado;
}

/** Un pendiente en Q0 sin confirmar no se envía: el error sale en la confirmación de su prestación. */
export function erroresDeConfirmacion(edicion: EdicionDeSaldo): Record<string, string> {
  const errores: Record<string, string> = {};
  for (const prestacion of PRESTACIONES) {
    if (pendienteEnCero(edicion, prestacion) && !edicion.confirmaciones[prestacion]) {
      errores[CLAVE_DE_LA_CONFIRMACION[prestacion]] =
        `Confirme que el pendiente ${NOMBRE[prestacion]} del período anterior es Q0.00 y se pagó en su totalidad.`;
    }
  }
  return errores;
}

/** Los meses (1 a 12) del corte en que lo normal es que algo quede pendiente: el aguinaldo se paga hasta el 31 de enero. */
const MESES_CON_PENDIENTE = { aguinaldo: [12, 1], bono14: [7] } as const;

/**
 * Avisos que no bloquean: declarar Q0 con el corte en las fechas en que se está pagando la prestación (aguinaldo entre el 1
 * de diciembre y el 31 de enero; Bono 14 en julio) es raro, y conviene revisarlo.
 */
export function avisosDePendienteEnCero(edicion: EdicionDeSaldo): string[] {
  if (edicion.corte === null) return [];
  const mes = Number(edicion.corte.slice(5, 7));
  return PRESTACIONES.filter(
    (prestacion) =>
      pendienteEnCero(edicion, prestacion) && (MESES_CON_PENDIENTE[prestacion] as readonly number[]).includes(mes),
  ).map(
    (prestacion) =>
      `El corte cae en la época en que se paga el ${prestacion === 'aguinaldo' ? 'aguinaldo' : 'Bono 14'}: lo normal es que quede algo pendiente. Revise antes de dejarlo en Q0.`,
  );
}
