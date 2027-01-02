import '../../core/contratos/contabilidad.contratos.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { CuentasDeIngresoDeLaVenta } from '../aplicacion/puertos/puertos-de-conceptos-de-la-factura.js';

/** Lo dice Contabilidad; apagada, no hay respuesta ni aviso. */
export class CuentasDeIngresoEnMediador implements CuentasDeIngresoDeLaVenta {
  async conOtraCuenta(operador: Operador, ventaId: string, conceptoIds: readonly string[]): Promise<Set<string>> {
    const datos = { ventaId, conceptoIds: [...conceptoIds] };
    const [respuesta] = await mediador.preguntarATodos(operador, 'contabilidad.conceptos_con_otra_cuenta', datos);
    return new Set(respuesta?.respuesta?.conceptoIds ?? []);
  }
}
