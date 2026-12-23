import { motivoValido } from '../motivos-de-planilla.js';
import { MotivoDelPrimerDiaRequerido, PrimerDiaInvalido } from './errores-de-jornada.js';

export interface PrimerDiaPedido {
  /** Sin él, el de la jornada. */
  primerDia: string | undefined;
  motivo: string | null | undefined;
  fechaDeLaJornada: string;
  cuadrillaVigenteDesde: string;
  /** Posición de la persona en la lista, para señalar su campo. */
  posicion: number;
}

/**
 * Desde cuándo trabaja quien se da de alta al repartir: de esa fecha salen el inicio de la relación, la antigüedad y la
 * mayoría de edad. Nunca después de la jornada; antes, con motivo y no antes de que existiera la cuadrilla.
 * @throws PrimerDiaInvalido o MotivoDelPrimerDiaRequerido
 */
export function revisarPrimerDia(pedido: PrimerDiaPedido): { fecha: string; motivo: string | null } {
  const fecha = pedido.primerDia ?? pedido.fechaDeLaJornada;
  if (fecha === pedido.fechaDeLaJornada) return { fecha, motivo: null };
  const campo = `asistentes.${pedido.posicion}.primerDia`;
  if (fecha > pedido.fechaDeLaJornada) {
    throw new PrimerDiaInvalido('El primer día que trabajó no puede ser posterior a la jornada.', campo);
  }
  if (fecha < pedido.cuadrillaVigenteDesde) {
    throw new PrimerDiaInvalido(
      'Es anterior a la cuadrilla: dé el alta normal en Trabajadores y después póngala en el reparto.',
      campo,
    );
  }
  const motivo = motivoValido(pedido.motivo);
  if (motivo === null) throw new MotivoDelPrimerDiaRequerido(`asistentes.${pedido.posicion}.motivoDelPrimerDia`);
  return { fecha, motivo };
}
