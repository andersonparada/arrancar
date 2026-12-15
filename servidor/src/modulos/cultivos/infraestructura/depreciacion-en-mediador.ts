import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/activos-fijos-origen.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { DepreciacionDeActivos, DepreciacionDelActivo } from '../aplicacion/puertos/cargos-de-depreciacion.js';

/**
 * Le pide a Activos fijos, por el mediador, la depreciación contable del mes de cada activo; corre en la transacción de
 * quien pregunta. Un mes que Activos fijos todavía no cierra viene con `cerrada: false` y monto cero.
 */
export class DepreciacionEnMediador implements DepreciacionDeActivos {
  async delMes(
    operador: Operador,
    entrada: { activoIds?: string[]; localidadId?: string; mes: string },
  ): Promise<DepreciacionDelActivo[]> {
    const filas = await mediador.enviar(operador, 'activos-fijos.depreciacion_del_mes', entrada);
    return filas.map(({ activoId, localidadId, montoCentavos, cerrada }) => ({
      activoId,
      localidadId,
      montoCentavos,
      cerrada,
    }));
  }
}
