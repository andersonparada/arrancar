import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DocumentoPorCobrar } from '../../../dominio/documento-por-cobrar.js';
import type { VentaPorDevolver } from '../../puertos/puertos-de-devoluciones-de-venta.js';
import type { NotaRechazadaGuardada } from '../../puertos/puertos-de-notas-rechazadas.js';
import { autorizarAnulacion } from '../autorizaciones/autorizar-anulacion.js';
import type { DependenciasDeNotasRechazadas } from './dependencias.js';

export interface CobroPorDejarSinEfecto {
  venta: VentaPorDevolver;
  nota: NotaRechazadaGuardada;
  motivo: string;
  autorizacionId: string | null;
}

/** Quitar una deuda pide otra persona desde el mismo monto que una rebaja. @returns la autorización gastada. */
async function segundaPersona(
  dependencias: DependenciasDeNotasRechazadas,
  operador: Operador,
  { venta, nota, autorizacionId }: CobroPorDejarSinEfecto,
): Promise<string | null> {
  const { totalCentavos } = await dependencias.lecturas.enElLibro(nota.documentoDeLibroId);
  if (totalCentavos <= (await dependencias.ajustes.montoDeRebajaSinAutorizacionCentavos(operador))) return null;
  await autorizarAnulacion(dependencias, {
    ...{ operador, accion: 'rebajar_venta', referencia: venta.id, montoEnCentavos: totalCentavos },
    ...{ caja: { id: venta.cajaId, clase: venta.claseDeCaja }, autorizacionId, permisoDelPasado: null },
  });
  return autorizacionId;
}

/** Lo cobrado de ese cobro adicional queda a favor del cliente antes de quitar el cargo. */
async function soltarLoCobrado(
  { documentos, liberador }: DependenciasDeNotasRechazadas,
  operador: Operador,
  { nota, motivo }: CobroPorDejarSinEfecto,
): Promise<void> {
  await liberador.bloquearCobros(nota.documentoDeLibroId);
  const enCartera: DocumentoPorCobrar[] = await documentos.buscarTodosPorDocumentoDeLibro(nota.documentoDeLibroId);
  for (const cargo of enCartera) {
    if (cargo.clase === 'cargo' && cargo.estado === 'vigente') await liberador.liberar(operador, { cargo, motivo });
  }
}

/**
 * La nota de débito que no va a tener documento: se quitan el cargo, la base y el IVA. Nunca se quita el IVA y se deja
 * el cobro.
 * @returns la autorización gastada y lo que el Libro deja por revisar.
 */
export async function dejarSinEfectoElCobro(
  dependencias: DependenciasDeNotasRechazadas,
  operador: Operador,
  pedido: CobroPorDejarSinEfecto,
): Promise<{ autorizadorId: string | null; avisos: string[] }> {
  const autorizadorId = await segundaPersona(dependencias, operador, pedido);
  await soltarLoCobrado(dependencias, operador, pedido);
  const { nota, motivo } = pedido;
  const { avisos } = await dependencias.libro.anular(operador, {
    ...{ documentoId: nota.documentoDeLibroId, causa: 'rechazada_por_la_sat', motivo },
    ...{ fechaDeAnulacion: null, motivoDelMesDeclarado: motivo },
  });
  return { autorizadorId, avisos };
}
