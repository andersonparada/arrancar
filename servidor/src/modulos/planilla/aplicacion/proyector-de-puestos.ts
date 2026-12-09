import { MontosSinPermiso } from '../dominio/errores-de-puesto.js';
import type { PuestoDto, SolicitudDePuesto, VistaDelPuesto } from './dto/puesto.dto.js';

/**
 * El único lugar donde se decide qué montos ve cada quien (S6): sin `planilla.montos.ver`, el salario, su unidad y el
 * valor y la cantidad de cada concepto salen en `null`. Lo usan las listas, la ficha, la exportación y las respuestas.
 */
export function proyectarMontosDelPuesto<T extends PuestoDto>(puesto: T, vista: VistaDelPuesto): T {
  if (vista.verMontos) return puesto;
  return {
    ...puesto,
    salarioBase: null,
    unidadDelSalario: null,
    conceptos: puesto.conceptos.map((concepto) => ({ ...concepto, valor: null, cantidad: null })),
  };
}

/**
 * Quien no ve montos tampoco los escribe: si llegan, se rechazan en vez de ignorarlos.
 * @throws MontosSinPermiso si hay salario, unidad, valores o cantidades.
 */
export function exigirSinMontos(solicitud: SolicitudDePuesto, vista: VistaDelPuesto): void {
  if (vista.verMontos) return;
  const traeMontos =
    solicitud.salarioBase !== null ||
    solicitud.unidadDelSalario !== null ||
    (solicitud.conceptos ?? []).some(({ valor, cantidad }) => valor !== null || cantidad !== null);
  if (traeMontos) throw new MontosSinPermiso();
}

/**
 * Quien edita sin ver montos conserva los que ya tiene el puesto: el salario, su unidad y los valores de los conceptos
 * que siguen (los nuevos quedan sin valor).
 */
export function conservarMontosDelPuesto(solicitud: SolicitudDePuesto, actual: PuestoDto): SolicitudDePuesto {
  const porConcepto = new Map(actual.conceptos.map((concepto) => [concepto.conceptoId, concepto]));
  return {
    ...solicitud,
    salarioBase: actual.salarioBase,
    unidadDelSalario: actual.unidadDelSalario,
    conceptos: solicitud.conceptos?.map(({ conceptoId }) => ({
      conceptoId,
      valor: porConcepto.get(conceptoId)?.valor ?? null,
      cantidad: porConcepto.get(conceptoId)?.cantidad ?? null,
    })),
  };
}
