import { and, eq, inArray } from 'drizzle-orm';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import '../../core/contratos/libro-de-ventas.contratos.js';
import { ModuloNoDisponible } from '../../core/mediador/aplicacion/errores.js';
import { mediador } from '../../core/mediador/contexto.js';
import { datosFiscalesDeCliente } from '../../libro-de-ventas/infraestructura/persistencia/datos-fiscales-de-cliente.tablas.js';
import type { RetencionesPorCobrar } from '../aplicacion/puertos/puertos-de-compensaciones.js';
import { retencionesAplicadas } from './persistencia/retenciones-aplicadas.tablas.js';

/** Las retenciones del cliente: las que informó (Libro de ventas), si suele retener y lo ya descontado. */
export class RetencionesPorCobrarEnElSistema implements RetencionesPorCobrar {
  async sinDescontar(operador: Operador, clienteId: string) {
    const porDocumento = new Map<string, number>();
    let deSaldosIniciales = 0;
    for (const { documentoId, montoCentavos } of await delLibro(operador, clienteId)) {
      if (!documentoId) deSaldosIniciales += montoCentavos;
      else porDocumento.set(documentoId, (porDocumento.get(documentoId) ?? 0) + montoCentavos);
    }
    return { porDocumento, deSaldosIniciales };
  }

  async clienteRetiene(clienteId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ iva: datosFiscalesDeCliente.agenteDeRetencionIva, isr: datosFiscalesDeCliente.retieneIsr })
      .from(datosFiscalesDeCliente)
      .where(eq(datosFiscalesDeCliente.clienteId, clienteId));
    return fila !== undefined && (fila.iva !== 'ninguno' || fila.isr);
  }

  async cargosConRetencion(cargoIds: readonly string[]): Promise<Set<string>> {
    if (cargoIds.length === 0) return new Set();
    const filas = await transaccionEnCurso()
      .select({ cargoId: retencionesAplicadas.cargoId })
      .from(retencionesAplicadas)
      .where(and(inArray(retencionesAplicadas.cargoId, [...cargoIds]), eq(retencionesAplicadas.vigente, true)));
    return new Set(filas.map(({ cargoId }) => cargoId));
  }
}

/** Sin Libro de ventas no hay retenciones informadas. */
async function delLibro(operador: Operador, clienteId: string) {
  try {
    // Con la lista vacía la orden devuelve todas las del cliente, también las de saldos iniciales.
    const pedido = { clienteId, documentoIds: [] };
    return await mediador.enviar(operador, 'libro-de-ventas.retenciones_del_cliente', pedido);
  } catch (error) {
    if (error instanceof ModuloNoDisponible) return [];
    throw error;
  }
}
