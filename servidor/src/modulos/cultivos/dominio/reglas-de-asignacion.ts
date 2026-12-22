import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import {
  AsignacionDeOtraLocalidad,
  AsignacionMayorQueLaLinea,
  ConceptoNoAsignable,
  MovimientoDeJornalesNoAsignable,
} from './errores-de-asignaciones.js';

/** Lo que Cultivos sabe de la línea del libro o del movimiento de Bancos que se quiere asignar. */
export interface OrigenAsignable {
  /** Lo que queda por asignar: lo que costó menos las asignaciones vigentes, en centavos. */
  disponibleCentavos: number;
  /** La localidad del documento si la tiene; un movimiento de Bancos no la tiene. */
  localidadId: string | null;
  /** El concepto de gasto o bancario está marcado como no asignable a producción. */
  conceptoNoAsignable: boolean;
  /** El concepto bancario está ligado a `jornales_por_pagar`, `prestaciones_por_pagar` o `cuotas_patronales_por_pagar`. */
  pagaJornales: boolean;
}

export interface DestinoDeAsignacion {
  localidadId: string;
  montoCentavos: number;
}

/**
 * Las reglas de §3.4 sobre lo que se asigna, en el orden en que se le explican al usuario: el concepto marcado, el
 * pago de jornales (doble conteo), la localidad del documento y, al final, que no pase de lo que queda por asignar.
 * @throws ConceptoNoAsignable, MovimientoDeJornalesNoAsignable, AsignacionDeOtraLocalidad o AsignacionMayorQueLaLinea.
 */
export function exigirOrigenAsignable(origen: OrigenAsignable, destino: DestinoDeAsignacion): void {
  if (origen.conceptoNoAsignable) throw new ConceptoNoAsignable();
  if (origen.pagaJornales) throw new MovimientoDeJornalesNoAsignable();
  if (origen.localidadId !== null && origen.localidadId !== destino.localidadId) throw new AsignacionDeOtraLocalidad();
  if (destino.montoCentavos > origen.disponibleCentavos)
    throw new AsignacionMayorQueLaLinea({ disponible: deCentavos(Math.max(origen.disponibleCentavos, 0)) });
}
