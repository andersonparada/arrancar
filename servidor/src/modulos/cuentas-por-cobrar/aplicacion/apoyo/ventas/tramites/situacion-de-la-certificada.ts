import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import { ErrorEsperado } from '../../../../../core/compartido/dominio/errores.js';
import { DevolucionYaPedida } from '../../../../dominio/camino-de-devolucion.js';
import type { VentaParaAnular } from '../../../puertos/puertos-de-ventas.js';
import { bloquearVentaPorAnular } from '../anulacion/ejecucion-de-la-anulacion.js';
import type { DependenciasDeTramites } from './dependencias-de-tramites.js';
import { revisarElPlazo } from './revisar-el-plazo.js';

export interface SituacionDeLaCertificada {
  /** Por qué ya no se puede pedir la anulación; nulo si se puede. */
  razonParaNo: string | null;
  /** Lo que conviene saber antes de pedirla (mes declarado, retenciones). */
  avisos: string[];
}

/**
 * Lo que se sabe de anular una venta certificada antes de escribir el motivo y las credenciales. La que la SAT ya anuló
 * (por completar) no tiene plazo que revisar.
 */
export async function situacionDeLaCertificada(
  dependencias: DependenciasDeTramites,
  operador: Operador,
  venta: VentaParaAnular,
): Promise<SituacionDeLaCertificada> {
  const tramite = await dependencias.tramites.vivoDeLaVenta(venta.id);
  if (tramite && tramite.clase !== 'anular_venta') {
    return { razonParaNo: new DevolucionYaPedida().message, avisos: [] };
  }
  if (tramite?.estado === 'por_completar') return { razonParaNo: null, avisos: [] };
  try {
    const rechazada = await dependencias.ventas.estaRechazadaPorLaSat(venta.id);
    await bloquearVentaPorAnular(dependencias, venta.id, { revisar: () => undefined, admiteLaRechazada: rechazada });
    // La rechazada no se anula ante la SAT: no hay plazo que revisar.
    if (rechazada) return { razonParaNo: null, avisos: [] };
    const hoy = await dependencias.reloj.hoy(operador);
    return { razonParaNo: null, avisos: await revisarElPlazo(dependencias, { operador, venta, hoy }) };
  } catch (error) {
    if (!(error instanceof ErrorEsperado)) throw error;
    return { razonParaNo: error.message, avisos: [] };
  }
}
