import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { aTexto, type FilaPorDevolver } from '../../../dominio/devolucion-de-venta.js';
import type { InsumoPorDevolver } from '../../../dominio/insumos-de-devolucion.js';
import type { InsumoDevueltoNuevo, LineaDeDevolucionNueva } from '../../puertos/puertos-de-devoluciones-de-venta.js';
import type { DependenciasDeDevolverVenta } from './dependencias.js';

export interface MercaderiaQueVuelve {
  operador: Operador;
  cabecera: Pick<LineaDeDevolucionNueva, 'devolucionId' | 'ventaId' | 'cajaId' | 'claseDeCaja'>;
  filas: readonly FilaPorDevolver[];
  fecha: string;
  motivo: string;
}

export interface LoRecibido {
  lineas: LineaDeDevolucionNueva[];
  insumos: InsumoDevueltoNuevo[];
  /** Lo que volvió y se perdió: hay que sacarlo por ajuste. */
  perdidas: { origenId: string; documentoId: string }[];
}

type Regreso = { operador: Operador; origenId: string; fecha: string; motivo: string };

const alKardex = (
  { ordenes }: DependenciasDeDevolverVenta,
  { operador, ...orden }: Regreso,
  renglon: { movimientoDeSalidaId: string; cantidad: string },
) => ordenes.devolverSalida(operador, { ...orden, renglones: [renglon] });

async function lineaQueVuelve(
  dependencias: DependenciasDeDevolverVenta,
  { operador, cabecera, fecha, motivo }: MercaderiaQueVuelve,
  fila: FilaPorDevolver,
): Promise<LineaDeDevolucionNueva> {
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
    ivaRebajado: fila.ivaCentavos === undefined ? null : deCentavos(fila.ivaCentavos),
    movimientoDeSalidaId,
    documentoDeInventarioId: regreso?.documentoId ?? null,
    costoAlRegistrar: regreso ? deCentavos(regreso.costoCentavos) : null,
    destinoDeReceta: fila.destinoDeReceta ?? null,
  };
}

async function insumoQueVuelve(
  dependencias: DependenciasDeDevolverVenta,
  { operador, cabecera, fecha, motivo }: MercaderiaQueVuelve,
  { movimientoDeSalidaId, cantidadBase, lineaDeDevolucionId }: InsumoPorDevolver & { lineaDeDevolucionId: string },
): Promise<InsumoDevueltoNuevo> {
  const id = crypto.randomUUID();
  const renglon = { movimientoDeSalidaId, cantidad: aTexto(cantidadBase) };
  const regreso = await alKardex(dependencias, { operador, origenId: id, fecha, motivo }, renglon);
  const { ventaId, cajaId, claseDeCaja } = cabecera;
  return {
    ...{ id, empresaId: operador.empresaId, lineaDeDevolucionId, ventaId, cajaId, claseDeCaja },
    ...{ movimientoDeSalidaId, cantidadBase: renglon.cantidad },
    documentoDeInventarioId: regreso.documentoId,
    costoAlRegistrar: deCentavos(regreso.costoCentavos),
  };
}

const vuelveAlKardex = (fila: FilaPorDevolver): boolean =>
  fila.movimientoDeSalidaId !== null || (fila.insumos?.length ?? 0) > 0;

/**
 * Cada fila que descargó vuelve al kardex con una orden propia (una orden admite una sola bodega), al costo vigente de
 * su salida y al mismo lote; de lo hecho al momento, cada ingrediente. @returns las filas listas para guardar.
 */
export async function recibirMercaderia(
  dependencias: DependenciasDeDevolverVenta,
  mercaderia: MercaderiaQueVuelve,
): Promise<LoRecibido> {
  const { operador, filas } = mercaderia;
  if (filas.some(vuelveAlKardex)) await dependencias.modulos.exigirActivos(operador);
  const recibido: LoRecibido = { lineas: [], insumos: [], perdidas: [] };
  for (const fila of filas) {
    const linea = await lineaQueVuelve(dependencias, mercaderia, fila);
    const insumos = await unoPorUno(fila.insumos ?? [], (insumo) =>
      insumoQueVuelve(dependencias, mercaderia, { ...insumo, lineaDeDevolucionId: linea.id }),
    );
    recibido.lineas.push(linea);
    recibido.insumos.push(...insumos);
    if (fila.destinoDeReceta !== 'perdido') continue;
    recibido.perdidas.push(...insumos.map((i) => ({ origenId: i.id, documentoId: i.documentoDeInventarioId })));
  }
  return recibido;
}
