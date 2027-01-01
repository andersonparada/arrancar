import { proporcion } from './costeo/escalas.js';
import { costoDelTramo, porFacturarDe, type SaldoDeEntrada } from './devolucion-por-facturar.js';
import { NadaPorLigar } from './errores-de-ligas.js';

/** Una entrada por facturar que se quiere ligar a una línea; sin `pedida`, todo lo que le quede pendiente. */
export interface EntradaPorLigar {
  entradaId: string;
  saldo: SaldoDeEntrada;
  /** Diezmilésimas de la unidad base. */
  pedida: bigint | null;
}

/** Una línea de la factura con lo que le falta aplicar. */
export interface LineaPorLigar {
  lineaId: string;
  /** Centavos de costo que se reparten en `cantidadLibre`: lo pendiente de la línea o el costo de la parte. */
  pendienteCentavos: bigint;
  /**
   * Solo en una parte: lo que a la línea le falta por aplicar, que es el tope de lo que toman todas sus partes juntas.
   */
  topeCentavos?: bigint;
  /** Lo que factura la línea y todavía no tiene entrada, en diezmilésimas de la unidad base. */
  cantidadLibre: bigint;
  entradas: readonly EntradaPorLigar[];
}

/** Lo que se liga de un movimiento a una línea: lo que costó al recibirse y lo que cobra la factura. */
export interface TramoLigado {
  entradaId: string;
  movimientoId: string;
  articuloId: string;
  lineaId: string;
  cantidad: bigint;
  costoRecibido: bigint;
  costoFacturado: bigint;
}

const menor = (a: bigint, b: bigint) => (a < b ? a : b);

/** Descuenta del saldo lo ligado: dos renglones del mismo movimiento van sumando. */
function conLoLigado(saldo: SaldoDeEntrada, cantidad: bigint, costo: bigint): SaldoDeEntrada {
  return { ...saldo, ligada: saldo.ligada + cantidad, costoQuitado: saldo.costoQuitado + costo };
}

/**
 * Los tramos de una línea. Se liga lo que haya de ambos lados: si la factura cobra más de lo que llegó, el resto queda
 * pendiente en la línea (nunca es «costó más»); si llegó más, sigue por facturar. Lo facturado se reparte por
 * acumulado, así el último tramo cierra al centavo.
 */
function tramosDeLaLinea(linea: LineaPorLigar, saldos: Map<string, SaldoDeEntrada>, tope: bigint): TramoLigado[] {
  const tramos: TramoLigado[] = [];
  let ligada = 0n;
  let facturado = 0n;
  for (const { entradaId, saldo: escrito, pedida } of linea.entradas) {
    const saldo = saldos.get(escrito.movimientoId) ?? escrito;
    const disponible = menor(porFacturarDe(saldo), linea.cantidadLibre - ligada);
    const cantidad = menor(disponible, pedida ?? disponible);
    if (cantidad <= 0n) continue;
    ligada += cantidad;
    const hasta = menor(proporcion(linea.pendienteCentavos, ligada, linea.cantidadLibre), tope);
    const costoRecibido = costoDelTramo(saldo, cantidad);
    const { movimientoId, articuloId } = saldo;
    const tramo = { entradaId, movimientoId, articuloId, lineaId: linea.lineaId, cantidad, costoRecibido };
    tramos.push({ ...tramo, costoFacturado: hasta - facturado });
    facturado = hasta;
    saldos.set(movimientoId, conLoLigado(saldo, cantidad, costoRecibido));
  }
  return tramos;
}

/**
 * El tope de cada línea se descuenta con lo que de verdad toman sus partes, no con lo que piden.
 * @throws NadaPorLigar si ninguna línea y entrada tienen algo que juntar.
 */
export function tramosDeLaLiga(lineas: readonly LineaPorLigar[]): TramoLigado[] {
  const saldos = new Map<string, SaldoDeEntrada>();
  const tomado = new Map<string, bigint>();
  const tramos = lineas.flatMap((linea) => {
    const ya = tomado.get(linea.lineaId) ?? 0n;
    const tope = (linea.topeCentavos ?? linea.pendienteCentavos + ya) - ya;
    if (linea.cantidadLibre <= 0n || linea.pendienteCentavos <= 0n || tope <= 0n) return [];
    const suyos = tramosDeLaLinea(linea, saldos, tope);
    tomado.set(
      linea.lineaId,
      suyos.reduce((suma, tramo) => suma + tramo.costoFacturado, ya),
    );
    return suyos;
  });
  if (tramos.length === 0) throw new NadaPorLigar();
  return tramos;
}

/** Q100.00: con el 2 %, lo menor de los dos. */
const TOPE_SIN_MOTIVO = 10_000n;
/** Hasta Q1.00 la diferencia se ignora. */
const SE_IGNORA = 100n;

/** Si lo que cobra la factura se aparta de lo estimado al recibir como para pedir una explicación. */
export function diferenciaPideMotivo(recibido: bigint, facturado: bigint): boolean {
  const diferencia = facturado > recibido ? facturado - recibido : recibido - facturado;
  const tope = menor(proporcion(recibido, 2n, 100n), TOPE_SIN_MOTIVO);
  return diferencia > SE_IGNORA && diferencia > tope;
}

/** La liga y su ajuste llevan la fecha más tardía entre la factura y las entradas. */
export const fechaDeLaLiga = (factura: string, entradas: readonly string[]): string =>
  entradas.reduce((ultima, fecha) => (fecha > ultima ? fecha : ultima), factura);
