import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AplicacionSanitaria } from '../../../dominio/aplicacion-sanitaria.js';
import { ProductoSinArticulo } from '../../../dominio/errores-de-sanidad.js';
import type { ProductoSanitario } from '../../../dominio/producto-sanitario.js';
import type { DescargaSolicitada } from '../../dto/descarga.dto.js';
import type { DependenciasDeSanidad } from './dependencias-de-sanidad.js';

/**
 * El artículo de Inventarios que se descarga con el producto.
 * @throws ProductoSinArticulo si el producto no está ligado a un artículo.
 */
export function articuloDelProducto(producto: ProductoSanitario): string {
  const { articuloId } = producto.instantanea();
  if (articuloId === null)
    throw new ProductoSinArticulo('El producto no está ligado a un artículo de Inventarios: no puede descargarse.');
  return articuloId;
}

export interface DatosDeLaDescarga {
  operador: Operador;
  aplicacion: AplicacionSanitaria;
  descarga: DescargaSolicitada;
  articuloId: string;
  localidadId: string;
}

/**
 * Saca de la bodega lo aplicado, al costo del método, y deja en la aplicación (ya guardada) la salida que la descargó.
 * Corre en la transacción de quien registra: si Inventarios rechaza la salida (sin existencia, mes cerrado), no queda
 * nada.
 */
export async function descargarAplicacion(
  dependencias: DependenciasDeSanidad,
  { operador, aplicacion, ...datos }: DatosDeLaDescarga,
): Promise<void> {
  const { descarga, articuloId, localidadId } = datos;
  const { fecha } = aplicacion.instantanea();
  const documentoId = await dependencias.inventario.descargar(operador, {
    ...descarga,
    origenId: aplicacion.id.valor,
    fecha,
    articuloId,
    localidadId,
    observaciones: 'Aplicación sanitaria de Ganadería',
  });
  aplicacion.descargar(documentoId);
  await dependencias.repositorio.guardarDescarga(aplicacion);
}
