import { numeroDeDevolucionDeVenta } from '../../../dominio/venta-por-devolver.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { TIPO_DE_REBAJA_INTERNA } from '../../../dominio/clase-del-cargo.js';
import type { DevolucionDeVentaNueva } from '../../puertos/puertos-de-devoluciones-de-venta.js';
import type { DependenciasDeDevolverVenta } from './dependencias.js';
import type { PlanDeDevolucion } from './preparador.js';

export interface RebajaPorHacer {
  operador: Operador;
  plan: PlanDeDevolucion;
  devolucion: DevolucionDeVentaNueva;
}

/**
 * La rebaja interna de una venta sin factura: un abono de la cartera que se aplica solo a la deuda de esa venta y deja
 * libre el resto. No es un documento de la SAT. @returns el abono.
 */
export async function rebajarLaVenta(
  dependencias: DependenciasDeDevolverVenta,
  { operador, plan, devolucion }: RebajaPorHacer,
): Promise<string> {
  const abono = await dependencias.documentos.agregar({
    documentoId: null,
    tipo: TIPO_DE_REBAJA_INTERNA,
    clase: 'abono',
    clienteId: plan.venta.clienteId!,
    serie: null,
    numero: numeroDeDevolucionDeVenta(devolucion),
    // El saldo de una ficha genérica pasa a otra persona: su abono no toca la cuenta de la genérica, que ya no debe.
    documentoAfectadoId: plan.cargo?.clienteId === plan.venta.clienteId ? plan.cargo.id : null,
    fechaEmision: devolucion.fecha,
    vencimiento: null,
    totalCentavos: plan.totalCentavos,
    origen: 'devolucion_de_venta',
    devolucionDeVentaId: devolucion.id,
  });
  await dependencias.aplicador.ejecutar(operador, abono);
  return abono.id;
}
