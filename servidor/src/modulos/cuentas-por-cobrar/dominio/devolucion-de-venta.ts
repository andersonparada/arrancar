import {
  CantidadMayorQueLoPorDevolver,
  DevolucionDeVentaInvalida,
  FaltaElRepartoPorLote,
} from './errores-de-devolucion-de-venta.js';
import {
  exigirDestinoSoloEnLoHecho,
  loHechoQueVuelve,
  type DestinoDeLoHecho,
  type InsumoPorDevolver,
} from './insumos-de-devolucion.js';
import { enDiezmilesimas } from './reparto-de-combo.js';

/** Lo que salió del kardex por una línea, con lo que ya volvió; cantidades en diezmilésimas de la unidad base. */
export interface SalidaDeUnaLinea {
  movimientoId: string;
  loteId: string | null;
  loteCodigo: string | null;
  cantidad: number;
  devuelta: number;
  articuloId?: string;
}

/** Una línea vendida con lo que ya se le devolvió; cantidades en diezmilésimas de la unidad vendida. */
export interface LineaVendida {
  lineaId: string;
  lineaDeComboId: string | null;
  descripcion: string;
  tipo: string;
  cantidad: number;
  totalCentavos: number;
  claseFiscal: string;
  conceptoDeIngresoId: string | null;
  estadoDeDescarga: string;
  devueltaCantidad: number;
  devueltaCentavos: number;
  salidas: SalidaDeUnaLinea[];
  /** `receta`: sus salidas son de ingredientes y al devolver se dice qué pasó. */
  descarga?: string;
  /** Lo ya devuelto que regresó insumos (no lo consumido). */
  devueltaSinConsumir?: number;
}

export interface LineaPedida {
  lineaId: string;
  cantidad: string;
  /** Cuánto vuelve de cada salida, en la unidad vendida; solo si la línea salió de varias. */
  lotes?: { movimientoDeSalidaId: string; cantidad: string }[] | undefined;
  /** Obligatorio en lo que se hace al momento de venderlo. */
  destinoDeReceta?: DestinoDeLoHecho | null | undefined;
}

/** Una fila de `lineas_de_devolucion`: el dinero de una línea y lo que vuelve de una salida (cantidad base). */
export interface FilaPorDevolver {
  lineaId: string;
  cantidad: number;
  montoCentavos: number;
  movimientoDeSalidaId: string | null;
  cantidadBase: number | null;
  /** El IVA que rebaja (D6); solo en lo vendido sin factura en el régimen general. */
  ivaCentavos?: number;
  /** Solo en lo hecho al momento: una fila sin salida propia, con sus insumos. */
  destinoDeReceta?: DestinoDeLoHecho;
  insumos?: InsumoPorDevolver[];
}

const dividir = (a: bigint, b: bigint): number => Number((a * 2n + b) / (b * 2n));

/** `redondeo(total × devuelto acumulado ÷ vendido) − ya devuelto`: la última parte cierra sin centavos sueltos. */
export function montoDeLaParte(linea: LineaVendida, cantidad: number): number {
  const acumulado = BigInt(linea.devueltaCantidad + cantidad);
  return dividir(BigInt(linea.totalCentavos) * acumulado, BigInt(linea.cantidad)) - linea.devueltaCentavos;
}

/** Lo que no ha salido del inventario no puede volver: descargarlo después sacaría lo devuelto. */
function exigirDescargada({ estadoDeDescarga, descripcion }: LineaVendida): void {
  if (estadoDeDescarga === 'pendiente') {
    throw new DevolucionDeVentaInvalida(`«${descripcion}» está por descargar: descárguela primero.`);
  }
}

const esComponente = (linea: LineaVendida): boolean => linea.lineaDeComboId !== null;

function exigirCantidad(linea: LineaVendida, cantidad: number): void {
  if (cantidad <= 0) throw new DevolucionDeVentaInvalida('La cantidad que vuelve debe ser mayor que cero.');
  if (cantidad > linea.cantidad - linea.devueltaCantidad) {
    throw new CantidadMayorQueLoPorDevolver(`De «${linea.descripcion}» queda menos por devolver de lo que pide.`);
  }
  exigirDescargada(linea);
}

/** De la unidad vendida a la base, por la proporción entre lo que salió y lo vendido. */
function aBase(linea: LineaVendida, cantidad: number): number {
  const salido = linea.salidas.reduce((suma, salida) => suma + salida.cantidad, 0);
  return dividir(BigInt(cantidad) * BigInt(salido), BigInt(linea.cantidad));
}

interface Toma {
  salida: SalidaDeUnaLinea;
  cantidad: number;
  cantidadBase: number;
}

function exigirQueQuepa(linea: LineaVendida, { salida, cantidadBase }: Toma): void {
  if (cantidadBase > salida.cantidad - salida.devuelta) {
    throw new CantidadMayorQueLoPorDevolver(
      `De «${linea.descripcion}» no salió tanto del lote ${salida.loteCodigo ?? 'indicado'}.`,
    );
  }
}

/** Con una sola salida con saldo no se pregunta; con varias, se dice cuánto de cada una (no se propone un reparto). */
function tomasDe(linea: LineaVendida, pedida: LineaPedida, cantidad: number): Toma[] {
  if (pedida.lotes?.length) return tomasElegidas(linea, pedida.lotes, cantidad);
  const conSaldo = linea.salidas.filter((salida) => salida.cantidad > salida.devuelta);
  if (conSaldo.length > 1) {
    throw new FaltaElRepartoPorLote(`Diga cuánto vuelve de cada lote de «${linea.descripcion}».`, {
      lineaId: linea.lineaId,
      salidas: conSaldo.map(({ movimientoId, loteCodigo }) => ({ movimientoId, loteCodigo })),
    });
  }
  const salida = conSaldo[0];
  if (!salida) throw new CantidadMayorQueLoPorDevolver(`De «${linea.descripcion}» ya volvió todo lo que salió.`);
  return [{ salida, cantidad, cantidadBase: aBase(linea, cantidad) }];
}

function tomasElegidas(linea: LineaVendida, lotes: NonNullable<LineaPedida['lotes']>, total: number): Toma[] {
  const tomas = lotes.map(({ movimientoDeSalidaId, cantidad }) => {
    const salida = linea.salidas.find((s) => s.movimientoId === movimientoDeSalidaId);
    if (!salida) throw new DevolucionDeVentaInvalida('Ese lote no salió en esta línea.');
    const vendida = enDiezmilesimas(cantidad);
    return { salida, cantidad: vendida, cantidadBase: aBase(linea, vendida) };
  });
  if (new Set(tomas.map((toma) => toma.salida.movimientoId)).size !== tomas.length) {
    throw new DevolucionDeVentaInvalida('Un lote aparece dos veces.');
  }
  if (tomas.reduce((suma, toma) => suma + toma.cantidad, 0) !== total) {
    throw new DevolucionDeVentaInvalida('Lo repartido por lote no suma lo que vuelve.');
  }
  return tomas.filter((toma) => toma.cantidad > 0);
}

/** Las filas de una línea: el dinero va en la primera; las demás salidas llevan Q0.00. */
function filasDe(linea: LineaVendida, pedida: LineaPedida, montoCentavos: number): FilaPorDevolver[] {
  const cantidad = enDiezmilesimas(pedida.cantidad);
  const base = { lineaId: linea.lineaId };
  const sinSalida = { ...base, cantidad, montoCentavos, movimientoDeSalidaId: null, cantidadBase: null };
  exigirDestinoSoloEnLoHecho(linea, pedida);
  if (linea.estadoDeDescarga !== 'hecha') return [sinSalida];
  if (linea.descarga === 'receta') return [{ ...sinSalida, ...loHechoQueVuelve(linea, pedida, cantidad) }];
  const tomas = tomasDe(linea, pedida, cantidad);
  tomas.forEach((toma) => exigirQueQuepa(linea, toma));
  return tomas.map((toma, indice) => ({
    ...base,
    cantidad: toma.cantidad,
    montoCentavos: indice === 0 ? montoCentavos : 0,
    movimientoDeSalidaId: toma.salida.movimientoId,
    cantidadBase: toma.cantidadBase,
  }));
}

interface ComboPedido {
  combo: LineaVendida;
  pedida: LineaPedida;
  componentes: readonly LineaPedida[];
  todas: Lineas;
}

/** Los componentes de un combo vuelven en la proporción del combo que vuelve; solo combos enteros. */
function filasDelCombo({ combo, pedida, componentes, todas }: ComboPedido) {
  const cantidad = enDiezmilesimas(pedida.cantidad);
  if (cantidad % 10_000 !== 0) {
    throw new DevolucionDeVentaInvalida('Un combo se devuelve solo entero; una parte se arregla con un ajuste.');
  }
  return [...todas.values()]
    .filter((linea) => linea.lineaDeComboId === combo.lineaId)
    .flatMap((linea) => {
      exigirDescargada(linea);
      const parte = dividir(BigInt(linea.cantidad) * BigInt(cantidad), BigInt(combo.cantidad));
      const elegida = componentes.find((c) => c.lineaId === linea.lineaId);
      const { lotes, destinoDeReceta } = elegida ?? {};
      const propia = { lineaId: linea.lineaId, cantidad: aTexto(parte), lotes, destinoDeReceta };
      return filasDe(linea, propia, 0);
    });
}

export const aTexto = (diezmilesimas: number): string => {
  const entero = Math.floor(diezmilesimas / 10_000);
  return `${entero}.${String(diezmilesimas % 10_000).padStart(4, '0')}`;
};

type Lineas = ReadonlyMap<string, LineaVendida>;

function lineaPedida(todas: Lineas, { lineaId }: LineaPedida): LineaVendida {
  const linea = todas.get(lineaId);
  if (!linea) throw new DevolucionDeVentaInvalida('Esa línea no es de esta venta.');
  return linea;
}

/**
 * Lo que vuelve, línea por línea. Las de componentes en lo pedido solo dicen de qué lote: su cantidad la pone el combo.
 * @throws DevolucionDeVentaInvalida, CantidadMayorQueLoPorDevolver o FaltaElRepartoPorLote.
 */
export function planearDevolucion(
  vendidas: readonly LineaVendida[],
  pedidas: readonly LineaPedida[],
): FilaPorDevolver[] {
  const todas: Lineas = new Map(vendidas.map((linea) => [linea.lineaId, linea]));
  if (new Set(pedidas.map((p) => p.lineaId)).size !== pedidas.length) {
    throw new DevolucionDeVentaInvalida('Una línea aparece dos veces.');
  }
  const directas = pedidas.filter((p) => !esComponente(lineaPedida(todas, p)));
  if (directas.length === 0) throw new DevolucionDeVentaInvalida('Elija al menos una línea.');
  const componentes = pedidas.filter((p) => !directas.includes(p));
  return directas.flatMap((pedida) => {
    const linea = lineaPedida(todas, pedida);
    const cantidad = enDiezmilesimas(pedida.cantidad);
    exigirCantidad(linea, cantidad);
    const monto = montoDeLaParte(linea, cantidad);
    if (linea.tipo !== 'combo') return filasDe(linea, pedida, monto);
    const delCombo = { lineaId: linea.lineaId, cantidad, montoCentavos: monto };
    return [
      { ...delCombo, movimientoDeSalidaId: null, cantidadBase: null },
      ...filasDelCombo({ combo: linea, pedida, componentes, todas }),
    ];
  });
}
