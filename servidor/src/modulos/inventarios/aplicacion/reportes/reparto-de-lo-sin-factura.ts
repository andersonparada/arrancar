import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { dondeEsta, type DondeEsta, type Grupos } from '../../dominio/consumo-sin-factura.js';
import { metodoDelDia } from '../kardex/metodo-de-la-empresa.js';
import { tramosDelMetodo } from '../kardex/tramos-del-metodo.js';
import { agrupados } from './reporte-de-lo-recibido-sin-factura.js';
import type { DependenciasDeLoSinFactura, DestinosPorSalida, LoSinFactura } from './puertos-de-lo-sin-factura.js';

export type LineaConMonto = LoSinFactura & { movimientoId: string; articuloId: string };

/** De cada movimiento pendiente, dónde está al corte; un recorrido del kardex por artículo. */
async function porArticulo(
  { almacen, metodos }: DependenciasDeLoSinFactura,
  lineas: readonly LineaConMonto[],
  corte: string,
): Promise<Map<string, DondeEsta>> {
  const historia = await metodos.listar();
  const metodo = metodoDelDia(historia, corte)?.metodo ?? 'promedio_ponderado';
  const tramos = tramosDelMetodo(historia, metodo);
  const donde = new Map<string, DondeEsta>();
  for (const delArticulo of agrupados(lineas, (l) => l.articuloId)) {
    const vigentes = await almacen.movimientosVigentes(delArticulo[0]!.articuloId);
    const movimientos = vigentes.filter((m) => m.fecha <= corte);
    for (const [id, d] of dondeEsta({ movimientos, tramos, corte }, delArticulo)) donde.set(id, d);
  }
  return donde;
}

/** Las salidas cuyo costo al corte todavía no era gasto: una obra, o un proceso sin cerrar de otro módulo. */
async function salidasEnProceso(
  dependencias: DependenciasDeLoSinFactura,
  operador: Operador,
  { destinos, corte }: { destinos: DestinosPorSalida; corte: string },
): Promise<Set<string>> {
  const salidas = [...destinos.values()];
  const deOtroModulo = salidas.filter((d) => d.moduloDeOrigen).map((d) => d.documentoId);
  const origenes = await dependencias.sinFactura.origenesDe(deOtroModulo);
  const abiertos = await dependencias.procesos.enProceso(operador, [...new Set(origenes.values())], corte);
  const enProceso = salidas.filter(
    (d) => d.destino === 'obra_de_activo_fijo' || abiertos.has(origenes.get(d.documentoId) ?? ''),
  );
  return new Set(enProceso.map((d) => d.movimientoId));
}

function gruposDe({ enBodega, porSalida, sinSalida }: DondeEsta, enProceso: ReadonlySet<string>): Grupos<bigint> {
  const grupos = { enBodega, enProceso: 0n, consumido: sinSalida };
  for (const { salidaId, monto } of porSalida) grupos[enProceso.has(salidaId) ? 'enProceso' : 'consumido'] += monto;
  return grupos;
}

/** El monto sin factura de cada movimiento, partido en bodega, en proceso y consumido. */
export async function repartirLoSinFactura(
  dependencias: DependenciasDeLoSinFactura,
  operador: Operador,
  { lineas, corte }: { lineas: readonly LineaConMonto[]; corte: string },
): Promise<Map<string, Grupos<bigint>>> {
  const donde = await porArticulo(dependencias, lineas, corte);
  const salidas = [...donde.values()].flatMap((d) => d.porSalida.map((p) => p.salidaId));
  const lista = await dependencias.almacen.destinosDeMovimientos([...new Set(salidas)]);
  const destinos = new Map(lista.map((d) => [d.movimientoId, d]));
  const enProceso = await salidasEnProceso(dependencias, operador, { destinos, corte });
  return new Map([...donde].map(([id, d]) => [id, gruposDe(d, enProceso)]));
}
