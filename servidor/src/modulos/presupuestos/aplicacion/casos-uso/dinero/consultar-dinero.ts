import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { armarDineroPorMes } from '../../../dominio/dinero/armar-dinero.js';
import type { DineroPorMesDto } from '../../../dominio/dinero/salida.js';
import type { Consulta, LectorDeDatosDelDinero } from './leer-datos.js';

export class ConsultarDinero {
  constructor(private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; lector: LectorDeDatosDelDinero }) {}

  /** «Dinero por mes». No guarda nada: se calcula al consultar, con los presupuestos principales. */
  ejecutar(operador: Operador, consulta: Consulta): Promise<DineroPorMesDto> {
    const { unidadDeTrabajo, lector } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => armarDineroPorMes(await lector.leer(operador, consulta)));
  }
}
