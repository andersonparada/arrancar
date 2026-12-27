import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { aTexto, type FilaPorDevolver } from '../../../dominio/devolucion-de-venta.js';
import type { LineaDeDevolucionNueva } from '../../puertos/puertos-de-devoluciones-de-venta.js';
import type { DependenciasDeDevolverVenta } from './dependencias.js';

export interface MercaderiaQueVuelve {
  operador: Operador;
  cabecera: Pick<LineaDeDevolucionNueva, 'devolucionId' | 'ventaId' | 'cajaId' | 'claseDeCaja'>;
  filas: readonly FilaPorDevolver[];
  fecha: string;
  motivo: string;
}

const alKardex = (
  { ordenes }: DependenciasDeDevolverVenta,
  { operador, ...orden }: { operador: Operador; origenId: string; fecha: string; motivo: string },
  renglon: { movimientoDeSalidaId: string; cantidad: string },
) => ordenes.devolverSalida(operador, { ...orden, renglones: [renglon] });

/**
 * Cada fila que descargó vuelve al kardex con una orden propia (una orden admite una sola bodega), al costo vigente de
 * su salida y al mismo lote. @returns las filas listas para guardar, con su documento y su costo.
 */
export async function recibirMercaderia(
  dependencias: DependenciasDeDevolverVenta,
  { operador, cabecera, filas, fecha, motivo }: MercaderiaQueVuelve,
): Promise<LineaDeDevolucionNueva[]> {
  if (filas.some((fila) => fila.movimientoDeSalidaId)) await dependencias.modulos.exigirActivos(operador);
  return unoPorUno(filas, async (fila) => {
    const id = crypto.randomUUID();
    const { movimientoDeSalidaId, cantidadBase } = fila;
    const orden = { operador, origenId: id, fecha, motivo };
    const regreso = movimientoDeSalidaId
      ? await alKardex(dependencias, orden, { movimientoDeSalidaId, cantidad: aTexto(cantidadBase!) })
      : null;
    return {
      ...cabecera,
      id,
      empresaId: operador.empresaId,
      lineaDeVentaId: fila.lineaId,
      cantidad: aTexto(fila.cantidad),
      monto: deCentavos(fila.montoCentavos),
      movimientoDeSalidaId,
      documentoDeInventarioId: regreso?.documentoId ?? null,
      costoAlRegistrar: regreso ? deCentavos(regreso.costoCentavos) : null,
    };
  });
}
