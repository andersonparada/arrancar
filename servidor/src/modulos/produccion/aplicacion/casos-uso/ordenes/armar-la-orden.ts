import { aCantidad, aTexto, deCantidad, deCentavos } from '../../../dominio/decimales.js';
import { avisosDelReparto, repartirCostoDelLote, type ProductoPorCostear } from '../../../dominio/reparto-del-lote.js';
import type { Orden, ProductoDeOrden } from '../../puertos/repositorio-de-ordenes.js';
import type { LotePreparado, ProductoDelLote } from './lote-preparado.js';
import type { Entrada, Movimientos, Salida } from './mover-existencias.js';

export interface Hecho {
  movimientos: Movimientos;
  salida: Salida;
  costoTotal: bigint;
  entrada: Entrada | null;
  huella: string;
}

export interface CostoRepartido {
  costos: bigint[];
  avisos: string[];
}

const porCostear = (productos: readonly ProductoDelLote[]): ProductoPorCostear[] =>
  productos.map(({ articuloId, nombre, clase, valorDeReparto }) => ({
    ...{ articuloId, nombre, clase, valorDeReparto: valorDeReparto! },
  }));

/** El costo de cada producto: todo suyo si es uno; con varios, repartido por valor de venta. */
export function repartirElCosto({ receta, productos }: LotePreparado, costoTotal: bigint): CostoRepartido {
  if (receta.articuloId !== null || !productos.length) return { costos: productos.map(() => costoTotal), avisos: [] };
  const suyos = porCostear(productos);
  const costos = repartirCostoDelLote(Number(costoTotal), suyos);
  return { costos: costos.map(BigInt), avisos: avisosDelReparto(Number(costoTotal), suyos, costos) };
}

/** Con varios productos, lo de cada uno (cantidad, lote y vencimiento) va en sus filas. */
function cantidadesDe({ receta, solicitud }: LotePreparado, entrada: Entrada | null) {
  if (receta.articuloId === null) {
    return { cantidadProducida: null, cantidadDanada: '0', loteId: null, venceEl: null };
  }
  const [linea] = entrada?.lineas ?? [];
  return {
    cantidadProducida: deCantidad(aCantidad(solicitud.cantidadProducida!)),
    cantidadDanada: deCantidad(aCantidad(solicitud.cantidadDanada)),
    loteId: linea?.loteId ?? null,
    venceEl: linea?.venceEl ?? null,
  };
}

export function ordenDe({ movimientos, salida, costoTotal, entrada, huella }: Hecho): Orden {
  const { lote, ordenId, numero, anio } = movimientos;
  const { solicitud, receta, version, gastos } = lote;
  return {
    ...{ id: ordenId, anio, numero, claveDeCaptura: solicitud.claveDeCaptura, huellaDeCaptura: huella },
    ...{ versionId: version.id, rinde: receta.rinde, fecha: solicitud.fecha },
    bodegaDeInsumosId: solicitud.bodegaDeInsumosId,
    bodegaDeProductoId: solicitud.bodegaDeProductoId,
    cantidadPreparada: deCantidad(aCantidad(solicitud.cantidadPreparada)),
    ...cantidadesDe(lote, entrada),
    manoDeObra: deCentavos(gastos.manoDeObra),
    gastosIndirectos: deCentavos(gastos.gastosIndirectos),
    costoDeInsumos: deCentavos(salida.costo),
    costoTotal: deCentavos(costoTotal),
    costoEsperado: lote.costoEsperado,
    documentoDeSalidaId: salida.documentoId,
    documentoDeEntradaId: entrada?.documentoId ?? null,
    diferenciaConfirmada: solicitud.diferenciaConfirmada,
    notaDeDiferencia: solicitud.notaDeDiferencia,
    estado: 'terminada',
  };
}

/** Lo que dio el lote, con la línea de su entrada. */
export function productosDe({ productos }: LotePreparado, entrada: Entrada | null): ProductoDeOrden[] {
  return productos.map((producto, i) => {
    const { costo, ...linea } = entrada!.lineas[i]!;
    const { articuloId, unidadId, clase, precioUsado, origenDelPrecio, valorDeReparto } = producto;
    return {
      ...{ articuloId, unidadId, clase, origenDelPrecio, costo: deCentavos(costo) },
      cantidadBuena: deCantidad(producto.buena),
      cantidadDanada: deCantidad(producto.danada),
      precioUsado: precioUsado === null ? null : aTexto(precioUsado, 6),
      valorDeReparto: valorDeReparto === null ? null : deCentavos(BigInt(valorDeReparto)),
      ...{ loteId: linea.loteId, venceEl: linea.venceEl, movimientoId: linea.movimientoId },
    };
  });
}
