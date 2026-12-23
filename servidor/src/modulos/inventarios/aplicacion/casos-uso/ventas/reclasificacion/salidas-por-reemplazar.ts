import { RecursoNoEncontrado } from '../../../../../core/compartido/aplicacion/errores.js';
import type { DatosDeReclasificacion, DependenciasDeReclasificacion, SalidaPorReemplazar } from './dependencias.js';

/** El renglón, ya en la unidad base, con lo que queda por devolver de un movimiento de la salida. */
export const renglonDeLaSalida = ({ articuloId, loteId, porDevolver }: SalidaPorReemplazar['renglones'][number]) => ({
  articuloId,
  loteId,
  cantidad: porDevolver,
  cantidadEscrita: null,
  unidadEscritaId: null,
  costoTotal: 0n,
});

async function salidaDe(
  dependencias: DependenciasDeReclasificacion,
  origen: { modulo: string; documentoId: string },
): Promise<SalidaPorReemplazar> {
  const { documentos, almacen, ventas } = dependencias;
  const documento = await documentos.buscarPorOrigen({ clase: 'salida_por_venta', ...origen });
  if (!documento) throw new RecursoNoEncontrado('La salida de la venta');
  const movimientos = [...(await almacen.movimientosDelDocumento(documento.id))].sort(
    (a, b) => a.secuencia - b.secuencia,
  );
  const devolvibles = await ventas.salidasDevolvibles(movimientos.map((m) => m.id));
  const porId = new Map(devolvibles.map((salida) => [salida.movimientoId, salida]));
  const renglones = movimientos.flatMap((movimiento) => {
    const salida = porId.get(movimiento.id);
    const porDevolver = salida ? salida.cantidad - salida.devuelta : 0n;
    return salida && porDevolver > 0n ? [{ ...salida, porDevolver }] : [];
  });
  return { origenId: origen.documentoId, documento, renglones, movimientos };
}

/**
 * Las salidas vigentes de los orígenes pedidos. Con `bloquear`, toma **de una vez** los artículos de todas y vuelve a
 * leer: así dos anulaciones no se esperan en círculo.
 * @throws RecursoNoEncontrado si un origen no tiene salida vigente o no se ve su bodega.
 */
export async function salidasPorReemplazar(
  dependencias: DependenciasDeReclasificacion,
  { modulo, origenes }: Pick<DatosDeReclasificacion, 'modulo' | 'origenes'>,
): Promise<SalidaPorReemplazar[]> {
  const leer = async () => {
    const salidas: SalidaPorReemplazar[] = [];
    for (const documentoId of origenes) salidas.push(await salidaDe(dependencias, { modulo, documentoId }));
    return salidas;
  };
  const articulos = (await leer()).flatMap((salida) => salida.movimientos.map((m) => m.articuloId));
  await dependencias.almacen.bloquear(articulos);
  return leer();
}
