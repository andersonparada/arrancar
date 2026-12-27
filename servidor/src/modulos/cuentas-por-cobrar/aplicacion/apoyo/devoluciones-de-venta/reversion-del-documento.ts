import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AnulacionDeFactura } from '../../../dominio/anulacion-de-venta-con-factura.js';
import type { DevolucionPorAnular } from '../../puertos/puertos-de-anulacion-de-devolucion.js';
import { AnulacionDeLaFacturaDeVenta } from '../ventas/con-factura/anulacion-de-la-factura.js';
import type { DependenciasDeAnularDevolucion } from './dependencias-de-anulacion.js';

export interface DocumentoPorDeshacer {
  operador: Operador;
  devolucion: DevolucionPorAnular;
  motivo: string;
  factura: AnulacionDeFactura | null;
  /** El abono de la cartera: el de la nota o la rebaja interna. */
  abonoId: string | null;
}

/** La rebaja interna se suelta de la deuda y se anula. */
async function anularLaRebaja(
  { documentos, movimientosDeDocumentos, auditoria }: DependenciasDeAnularDevolucion,
  { operador, motivo }: DocumentoPorDeshacer,
  abonoId: string,
): Promise<void> {
  const abono = (await documentos.buscarPorId(abonoId, true))!;
  await movimientosDeDocumentos.soltarAplicacionesDelAbono(abonoId);
  await auditoria.registrar({
    ...{ recurso: 'cuentas-por-cobrar.documentos', registroId: abonoId, accion: 'anular' },
    ...{ anterior: { numero: abono.numero, tipo: abono.tipo, fechaEmision: abono.fechaEmision }, motivo },
  });
  await documentos.anular(abonoId, { anuladoPor: operador.usuarioId, motivo });
}

/**
 * Con factura, la nota se anula en el Libro de ventas (que da de baja su abono) y su certificación se descarta o queda
 * anulada en la SAT; sin factura se anula la rebaja. @returns los avisos del Libro.
 */
export async function deshacerElDocumento(
  dependencias: DependenciasDeAnularDevolucion,
  pedido: DocumentoPorDeshacer,
): Promise<string[]> {
  const { operador, devolucion, motivo, factura, abonoId } = pedido;
  if (factura) {
    const venta = { certificacionId: devolucion.certificacionId };
    return new AnulacionDeLaFacturaDeVenta(dependencias).anular({ operador, venta, motivo, factura });
  }
  if (abonoId) await anularLaRebaja(dependencias, pedido, abonoId);
  return [];
}
