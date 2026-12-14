import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { formatearCantidadDeInventario, formatearFecha } from '@/modulos/core/utilidades/formato';
import type { Documento } from '../../servicios/documentos.api';
import { ETIQUETAS_DE_CLASE } from '../compartido/etiquetas';

/** Las clases de salida que un error de registro puede corregir desde aquí. */
const CLASES_CORREGIBLES: readonly Documento['clase'][] = ['salida_por_consumo', 'salida_especial'];

/**
 * Las salidas vigentes del artículo (y del lote, si lo maneja) que un error de registro puede corregir, la más
 * reciente primero. Una salida a obra o uso propio no se ofrece: su costo ya está en un activo fijo y se corrige
 * allá o anulando la salida. Si el mes de la salida sigue abierto o la cantidad pasa de lo que salió, el servidor lo
 * dice al guardar.
 */
export function opcionesDeSalidasCorregibles(
  documentos: Documento[],
  articuloId: string | null,
  loteId: string | null,
): OpcionDeRegistro[] {
  if (!articuloId) return [];
  const encontradas = documentos
    .filter((documento) => documento.estado === 'vigente' && CLASES_CORREGIBLES.includes(documento.clase))
    .filter((documento) => !['obra_de_activo_fijo', 'otro_modulo'].includes(documento.destino ?? ''))
    .flatMap((documento) =>
      documento.renglones
        .filter((renglon) => renglon.articuloId === articuloId && renglon.loteId === loteId)
        .map((renglon) => ({ documento, renglon })),
    )
    .sort((a, b) => b.documento.fecha.localeCompare(a.documento.fecha) || b.documento.numero - a.documento.numero);
  return encontradas.map(({ documento, renglon }) => ({
    valor: renglon.movimientoId as string | null,
    texto: `${ETIQUETAS_DE_CLASE[documento.clase]} n.º ${documento.numero} · ${formatearFecha(documento.fecha)} · salieron ${formatearCantidadDeInventario(renglon.cantidad, renglon.unidadBaseNombre)}`,
  }));
}

export const conOpcionVacia = (opciones: OpcionDeRegistro[]): OpcionDeRegistro[] => [
  {
    valor: null,
    texto: opciones.length ? 'Elija la salida que corrige' : 'No hay salidas de este artículo para corregir',
  },
  ...opciones,
];
