import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { esDeObra } from '../../../dominio/costeo/destino-de-movimiento.js';
import type { DependenciasDelKardex } from '../../kardex/dependencias-del-kardex.js';
import type { DocumentoGuardado } from '../../puertos/repositorio-de-documentos.js';

/** El activo que recibió el costo del documento: el de la salida a obra o, en una devolución de obra, el de su salida (U-7). */
async function activoDeLaObra(dependencias: DependenciasDelKardex, documento: DocumentoGuardado) {
  if (documento.destino === 'obra_de_activo_fijo') return documento.activoFijoId;
  if (documento.clase !== 'devolucion_de_obra' || !documento.documentoRelacionadoId) return null;
  return (await dependencias.documentos.buscar(documento.documentoRelacionadoId))?.activoFijoId ?? null;
}

/** Los activos que recibieron parte de un costo adicional o rebaja. */
async function activosDelReparto(dependencias: DependenciasDelKardex, documento: DocumentoGuardado) {
  if (documento.clase !== 'costo_adicional' && documento.clase !== 'rebaja_de_costo') return [];
  const filas = await dependencias.almacen.repartosPorSalidaDelDocumento(documento.id);
  const destinos = await dependencias.almacen.destinosDeMovimientos(filas.map((f) => f.movimientoDeSalidaId));
  return destinos.filter(esDeObra).map((d) => d.activoFijoId!);
}

/**
 * La salida a obra o uso propio (y su devolución), y la parte de un reparto, ya le dieron su costo a un activo en
 * construcción (§4.3): Activos fijos lo anula con ellas o lanza su error (el activo ya se puso en uso o se dio de baja)
 * y la anulación entera se deshace.
 */
export async function avisarALaObra(
  dependencias: DependenciasDelKardex,
  operador: Operador,
  documento: DocumentoGuardado,
): Promise<void> {
  const propio = await activoDeLaObra(dependencias, documento);
  const activos = propio ? [propio] : await activosDelReparto(dependencias, documento);
  for (const activoId of new Set(activos)) {
    await dependencias.activosFijos.avisarSalidaPorAnular(operador, { documentoId: documento.id, activoId });
  }
}
