import type { ComputoDeFiniquitoDto } from '../dto/computo-de-finiquito.dto.js';

/**
 * La cuenta de los días suspendidos en palabras sencillas (versión 3 del texto): cuántos se sacaron del promedio. Vacío si
 * no hubo suspensión que corregir.
 */
export function cuentaDeLaSuspension({ diasSuspendidos, diasDelPromedio }: ComputoDeFiniquitoDto): string {
  if (!diasSuspendidos) return '';
  const cuantos = ` Días suspendidos: ${diasSuspendidos} de ${diasDelPromedio}.`;
  return diasSuspendidos === diasDelPromedio
    ? `${cuantos} Como no quedaron días para promediar, se usó el último salario ordinario.`
    : `${cuantos} El promedio se hizo sin esos días, así la suspensión no baja el pago.`;
}
