import { costoUnitarioDe } from '../../dominio/costeo/escalas.js';
import { TIPO_DE_MOVIMIENTO_POR_CLASE } from '../../dominio/documento.js';
import { ORDEN_DEL_DIA } from '../../dominio/movimiento.js';
import type { RenglonDePlan } from '../../dominio/plan-de-documento.js';
import type { NuevoMovimiento } from '../puertos/almacen-del-kardex.js';
import type { CambioDeExistencia } from '../puertos/existencias-por-bodega.js';
import type { DocumentoGuardado } from '../puertos/repositorio-de-documentos.js';

const signoDe = (tipo: 'entrada' | 'salida'): bigint => (tipo === 'entrada' ? 1n : -1n);

/** Lo que hace un renglón: el de su clase, o el que dice el propio renglón en un ajuste (sobrante entra, faltante sale). */
function tipoDelRenglon(documento: DocumentoGuardado, renglon: RenglonDePlan) {
  const tipo = TIPO_DE_MOVIMIENTO_POR_CLASE[documento.clase];
  if (tipo !== 'mixto') return tipo;
  if (renglon.reparto) return 'valor';
  if (!renglon.sentido) throw new Error('Un renglón de ajuste debe decir si entra o sale.');
  return renglon.sentido;
}

/**
 * La entrada de una devolución de venta se ordena dentro del día con las salidas (después de la venta que devuelve) y su
 * costo lo calcula el método, siguiendo el de su salida (A-15).
 */
const esDevolucionDeVenta = (documento: DocumentoGuardado): boolean =>
  documento.clase === 'devolucion_de_venta' || documento.clase === 'devolucion_de_obra';

/** Dentro del día: la entrada primero, salvo la devolución de una venta, que va con las salidas. */
const ordenDelDiaDe = (documento: DocumentoGuardado, esEntrada: boolean): 0 | 2 =>
  esEntrada && !esDevolucionDeVenta(documento) ? ORDEN_DEL_DIA.entrada : ORDEN_DEL_DIA.salida;

/** Las devoluciones al proveedor, con factura o sin ella: salen al costo de su entrada. */
const esDevolucionAlProveedor = (documento: DocumentoGuardado): boolean =>
  documento.clase === 'devolucion_a_proveedor' || documento.clase === 'devolucion_por_facturar';

/** Lo que calcula el método: las salidas (menos las devoluciones al proveedor) y la devolución de venta. */
const calculaElMetodo = (documento: DocumentoGuardado, esEntrada: boolean): boolean =>
  esDevolucionDeVenta(documento) || (!esEntrada && !esDevolucionAlProveedor(documento));

/** Si el renglón suma a su bodega: las entradas y la mitad de destino de un traslado; las demás restan. */
const sumaALaBodega = (documento: DocumentoGuardado, renglon: RenglonDePlan): boolean =>
  documento.clase === 'entrada_de_traslado' || tipoDelRenglon(documento, renglon) === 'entrada';

/** Lo que cada renglón guarda del libro: su línea y su documento, o nada si no viene de él. */
function referenciasDelLibro(documento: DocumentoGuardado, renglon: RenglonDePlan) {
  const lineaDeCompraId = renglon.lineaDeCompraId ?? null;
  return {
    lineaDeCompraId,
    documentoDeCompraId: lineaDeCompraId ? documento.documentoDeCompraId : null,
    movimientoDeOrigenId: renglon.movimientoDeOrigenId ?? null,
    lineaDeOrigenId: renglon.lineaDeOrigenId ?? null,
    fechaDeCapa: renglon.fechaDeCapa ?? null,
  };
}

/** Un movimiento de valor (rebaja): sin bodega ni cantidad; el motor calcula lo que absorbe la existencia. */
function movimientoDeValor(documento: DocumentoGuardado, renglon: RenglonDePlan): NuevoMovimiento {
  return {
    documentoId: documento.id,
    articuloId: renglon.articuloId,
    bodegaId: null,
    loteId: null,
    fecha: documento.fecha,
    ordenDelDia: ORDEN_DEL_DIA.valor,
    tipo: 'valor',
    cantidad: 0n,
    cantidadEscrita: null,
    unidadEscritaId: null,
    costoUnitario: 0n,
    costoTotal: 0n,
    costoDelMetodo: false,
    ...referenciasDelLibro(documento, renglon),
    reparto: renglon.reparto ?? null,
  };
}

/**
 * Una mitad de un traslado: neutra para el costeo. Su costo unitario es informativo y lo deja el recálculo (provisional
 * en cero); la de destino guarda la salida que la origina.
 */
function movimientoDeTraslado(documento: DocumentoGuardado, renglon: RenglonDePlan): NuevoMovimiento {
  const entra = sumaALaBodega(documento, renglon);
  return {
    documentoId: documento.id,
    articuloId: renglon.articuloId,
    bodegaId: documento.bodegaId,
    loteId: renglon.loteId,
    fecha: documento.fecha,
    ordenDelDia: entra ? ORDEN_DEL_DIA.entrada : ORDEN_DEL_DIA.salida,
    tipo: 'traslado',
    cantidad: (entra ? 1n : -1n) * renglon.cantidad,
    cantidadEscrita: renglon.cantidadEscrita,
    unidadEscritaId: renglon.unidadEscritaId,
    costoUnitario: 0n,
    costoTotal: 0n,
    costoDelMetodo: true,
    ...referenciasDelLibro(documento, renglon),
  };
}

/**
 * El movimiento que un renglón guarda en el kardex. El costo de una salida va provisional en cero: el recálculo lo deja
 * definitivo. La devolución a proveedor sale al costo de su entrada, no al del método (`costo_del_metodo = false`).
 */
export function nuevoMovimiento(documento: DocumentoGuardado, renglon: RenglonDePlan): NuevoMovimiento {
  const tipo = tipoDelRenglon(documento, renglon);
  if (tipo === 'valor') return movimientoDeValor(documento, renglon);
  if (tipo === 'traslado') return movimientoDeTraslado(documento, renglon);
  const esEntrada = tipo === 'entrada';
  if (documento.clase === 'correccion_de_produccion') return movimientoDeCorreccion(documento, renglon, esEntrada);
  return {
    documentoId: documento.id,
    articuloId: renglon.articuloId,
    bodegaId: documento.bodegaId,
    loteId: renglon.loteId,
    fecha: documento.fecha,
    ordenDelDia: ordenDelDiaDe(documento, esEntrada),
    tipo,
    cantidad: signoDe(tipo) * renglon.cantidad,
    cantidadEscrita: renglon.cantidadEscrita,
    unidadEscritaId: renglon.unidadEscritaId,
    costoUnitario: esEntrada ? costoUnitarioDe(renglon.costoTotal, renglon.cantidad) : 0n,
    costoTotal: esEntrada ? renglon.costoTotal : 0n,
    costoDelMetodo: calculaElMetodo(documento, esEntrada),
    montoDeNota: renglon.montoDeNota ?? null,
    ...referenciasDelLibro(documento, renglon),
  };
}

/**
 * La cantidad que una corrección de peso mete o saca: con costo fijo, sin que el método la toque, y en el día junto a
 * los valores (después de las entradas y antes de las salidas).
 */
function movimientoDeCorreccion(documento: DocumentoGuardado, renglon: RenglonDePlan, entra: boolean): NuevoMovimiento {
  const signo = entra ? 1n : -1n;
  return {
    documentoId: documento.id,
    articuloId: renglon.articuloId,
    bodegaId: documento.bodegaId,
    loteId: renglon.loteId,
    fecha: documento.fecha,
    ordenDelDia: ORDEN_DEL_DIA.valor,
    tipo: entra ? 'entrada' : 'salida',
    cantidad: signo * renglon.cantidad,
    cantidadEscrita: renglon.cantidadEscrita,
    unidadEscritaId: renglon.unidadEscritaId,
    costoUnitario: costoUnitarioDe(renglon.costoTotal, renglon.cantidad),
    costoTotal: signo * renglon.costoTotal,
    costoDelMetodo: false,
    ...referenciasDelLibro(documento, renglon),
  };
}

/** Cuánto cambia la existencia de la bodega con el renglón; un documento de solo valor no mueve existencias. */
export function cambiosDeExistencia(
  documento: DocumentoGuardado,
  renglones: readonly RenglonDePlan[],
): CambioDeExistencia[] {
  if (TIPO_DE_MOVIMIENTO_POR_CLASE[documento.clase] === 'valor' || documento.bodegaId === null) return [];
  return renglones
    .filter((renglon) => renglon.cantidad !== 0n)
    .map((renglon) => ({
      bodegaId: documento.bodegaId!,
      articuloId: renglon.articuloId,
      loteId: renglon.loteId,
      cantidad: (sumaALaBodega(documento, renglon) ? 1n : -1n) * renglon.cantidad,
    }));
}
