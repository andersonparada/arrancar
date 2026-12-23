import type { DocumentoGuardado } from '../aplicacion/puertos/repositorio-de-documentos.js';
import type { DestinoDeMovimiento } from '../dominio/costeo/destino-de-movimiento.js';
import {
  claveDelReparto,
  type CambiosPorSalida,
  type RepartoPorSalida,
} from '../dominio/costeo/repartos-por-salida.js';
import type { MovimientoDelKardex } from '../dominio/costeo/movimientos-del-kardex.js';

/** Lo que la función `inventarios.destinos_de_movimientos` da de un movimiento. */
export function destinoEnMemoria(
  movimiento: MovimientoDelKardex,
  documentos: ReadonlyMap<string, DocumentoGuardado>,
): DestinoDeMovimiento {
  const documento = documentos.get(movimiento.documentoId)!;
  return {
    movimientoId: movimiento.id,
    documentoId: documento.id,
    clase: documento.clase,
    fecha: movimiento.fecha,
    tipoDeInventario: movimiento.tipoDeInventario ?? 'mercaderia',
    destino: documento.destino,
    causa: documento.causa,
    conSoporte: null,
    conceptoDeGastoId: documento.conceptoDeGastoId,
    localidadId: documento.localidadId,
    departamentoId: documento.departamentoId,
    activoFijoId: documento.activoFijoId,
    moduloDeOrigen: documento.moduloDeOrigen ?? null,
    vigente: movimiento.vigente ?? true,
    usoDeLaObra: documento.usoDeLaObra ?? null,
  };
}

/** El desglose por salida en memoria: quita y escribe lo que cambió. */
export function guardarPorSalidaEnMemoria(guardados: RepartoPorSalida[], { escribir, quitar }: CambiosPorSalida): void {
  const misma = (a: RepartoPorSalida) => (b: RepartoPorSalida) =>
    claveDelReparto(a) === claveDelReparto(b) && a.movimientoDeSalidaId === b.movimientoDeSalidaId;
  for (const reparto of [...quitar, ...escribir]) {
    const indice = guardados.findIndex(misma(reparto));
    if (indice >= 0) guardados.splice(indice, 1);
  }
  guardados.push(...escribir);
}
