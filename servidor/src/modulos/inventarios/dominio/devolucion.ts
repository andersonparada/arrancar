import { repartirMonto } from './costeo/reparto.js';
import { deDiezmilesimas } from './decimales.js';
import { MontoDeLaNotaInvalido, NotaAplicadaAntesDeEmitirse } from './errores-de-notas.js';
import {
  DevolucionAntesDeLaEntrada,
  DevolucionMayorQueLaEntrada,
  NotaNoCorrespondeALasEntradas,
} from './errores-de-recepcion.js';
import {
  exigirCapacidadDeLinea,
  exigirNotaAplicable,
  exigirNotaSobreSaldos,
  type LineaDeCompra,
} from './linea-de-compra.js';
import {
  exigirRenglones,
  SIN_DESTINO,
  textoOpcional,
  type PlanDeDocumento,
  type RenglonDePlan,
} from './plan-de-documento.js';

/** Una entrada de una recepción vigente y lo que ya se le devolvió. */
export interface EntradaDevolvible {
  movimientoId: string;
  articuloId: string;
  bodegaId: string;
  loteId: string | null;
  /** El documento de recepción de Inventarios. */
  documentoId: string;
  /** La factura del libro que originó la recepción; nulo en un saldo inicial. */
  documentoDeCompraId: string | null;
  /** La entrada es un renglón de saldo inicial (INV-5e). */
  deSaldoInicial?: boolean;
  /** Llegó antes de su factura: su costo es lo que ella cobró, y a eso se devuelve. */
  ligada?: boolean;
  /** La línea de esa factura que se recibió. */
  lineaDeCompraId?: string | null;
  /** Fecha de la entrada (AAAA-MM-DD): la devolución no puede ser anterior. */
  fecha: string;
  /** Diezmilésimas de la unidad base, mayor que cero. */
  cantidad: bigint;
  /** Costo de la entrada en centavos: con él se estima lo que costará devolverla. */
  costoCentavos: bigint;
  /** Σ de las devoluciones vigentes de esta entrada. */
  devuelta: bigint;
}

/** Un renglón devuelto: la entrada y la cantidad ya pasada a la unidad base. */
export interface RenglonDevuelto {
  entrada: EntradaDevolvible;
  renglon: RenglonDePlan;
}

export interface DevolucionEscrita {
  fecha: string;
  /** La línea de la nota de crédito que respalda la devolución. */
  nota: LineaDeCompra;
  observaciones: string | null;
  renglones: readonly RenglonDevuelto[];
  /** Solo con saldo inicial: lo que la nota cubre de lo devuelto, en centavos. */
  montoDeLaNotaCentavos?: bigint | null;
}

/** Lo que se pide devolver de cada entrada, sumando los renglones que repiten la entrada. */
function devueltoPorEntrada(
  renglones: readonly RenglonDevuelto[],
): Map<string, { entrada: EntradaDevolvible; total: bigint }> {
  const totales = new Map<string, { entrada: EntradaDevolvible; total: bigint }>();
  for (const { entrada, renglon } of renglones) {
    const actual = totales.get(entrada.movimientoId) ?? { entrada, total: 0n };
    totales.set(entrada.movimientoId, { entrada, total: actual.total + renglon.cantidad });
  }
  return totales;
}

function exigirCantidades(renglones: readonly RenglonDevuelto[]): void {
  for (const { entrada, total } of devueltoPorEntrada(renglones).values()) {
    const disponible = entrada.cantidad - entrada.devuelta;
    if (total > disponible) throw new DevolucionMayorQueLaEntrada(deDiezmilesimas(disponible));
  }
}

const costoDeRenglon = ({ entrada, renglon }: RenglonDevuelto): bigint =>
  (entrada.costoCentavos * renglon.cantidad + entrada.cantidad / 2n) / entrada.cantidad;

/** El costo estimado de lo devuelto: la parte de la entrada que se devuelve, al costo de la entrada, redondeada. */
const costoEstimado = (renglones: readonly RenglonDevuelto[]): bigint =>
  renglones.reduce((total, devuelto) => total + costoDeRenglon(devuelto), 0n);

function exigirFecha(fecha: string, renglones: readonly RenglonDevuelto[]): void {
  if (renglones.some(({ entrada }) => entrada.fecha > fecha)) throw new DevolucionAntesDeLaEntrada();
}

function exigirUnaBodega(renglones: readonly RenglonDevuelto[]): void {
  if (new Set(renglones.map(({ entrada }) => entrada.bodegaId)).size > 1)
    throw new NotaNoCorrespondeALasEntradas('Una devolución sale de una sola bodega: haga una por bodega.');
}

function exigirDeRecepciones({ nota, renglones, montoDeLaNotaCentavos }: DevolucionEscrita): void {
  exigirNotaAplicable(nota);
  if (renglones.some(({ entrada }) => entrada.documentoDeCompraId !== nota.documentoAfectadoId))
    throw new NotaNoCorrespondeALasEntradas('La nota de crédito no corrige la factura de la que vienen las entradas.');
  if (typeof montoDeLaNotaCentavos === 'bigint')
    throw new MontoDeLaNotaInvalido('El monto de la nota solo se escribe al devolver mercadería del saldo inicial.');
  exigirCapacidadDeLinea(nota, costoEstimado(renglones));
}

function exigirDeSaldos({ nota, renglones, fecha, montoDeLaNotaCentavos: monto }: DevolucionEscrita): void {
  exigirNotaSobreSaldos(nota);
  if (renglones.some(({ entrada }) => !entrada.deSaldoInicial))
    throw new NotaNoCorrespondeALasEntradas(
      'Una devolución no mezcla recepciones y saldo inicial: haga una de cada una.',
    );
  if (typeof monto !== 'bigint' || monto <= 0n)
    throw new MontoDeLaNotaInvalido('Escriba cuánto de la nota cubre lo que devuelve, mayor que cero.');
  if (fecha < nota.fechaEmision) throw new NotaAplicadaAntesDeEmitirse();
  exigirCapacidadDeLinea(nota, monto);
}

/**
 * Lo que cada renglón aplica de la nota. Con saldo inicial, lo escrito repartido según lo que cuesta cada uno (sin
 * costo, según la cantidad); de lo ligado, lo que su factura cobró; lo demás, su costo (nulo).
 */
function montosDeNota({ renglones, montoDeLaNotaCentavos: monto }: DevolucionEscrita): (bigint | null)[] {
  if (typeof monto !== 'bigint')
    return renglones.map((devuelto) => (devuelto.entrada.ligada ? costoDeRenglon(devuelto) : null));
  const porCosto = costoEstimado(renglones) > 0n;
  const bases = renglones.map((devuelto, indice) => ({
    entradaId: String(indice),
    base: porCosto ? costoDeRenglon(devuelto) : devuelto.renglon.cantidad,
  }));
  const partes = repartirMonto(monto, bases);
  return bases.map(({ entradaId }) => partes.get(entradaId)!);
}

function exigirCoherencia(escrita: DevolucionEscrita): void {
  const esDeSaldos = escrita.renglones.some(({ entrada }) => entrada.deSaldoInicial);
  if (esDeSaldos) exigirDeSaldos(escrita);
  else exigirDeRecepciones(escrita);
  exigirUnaBodega(escrita.renglones);
}

/** La recepción que se devuelve, cuando todas las entradas son de la misma. */
function recepcionUnica(renglones: readonly RenglonDevuelto[]): string | null {
  if (renglones.some(({ entrada }) => entrada.deSaldoInicial)) return null;
  const documentos = new Set(renglones.map(({ entrada }) => entrada.documentoId));
  return documentos.size === 1 ? [...documentos][0]! : null;
}

/**
 * Una devolución a proveedor (§6.3): sale de la bodega de las entradas que devuelve, a su costo (el motor lo
 * calcula; con PEPS, de su propia capa, §7.4). Se respalda con una línea de la nota de crédito de la factura. Sobre el
 * saldo inicial se escribe además cuánto de la nota cubre: la diferencia con el costo va a costo de ventas (INV-5e).
 * @throws DocumentoInvalido si no hay renglones o alguna cantidad no es positiva.
 * @throws NotaNoCorrespondeALasEntradas si la nota no corrige la factura de las entradas, hay varias bodegas o se
 *   mezclan recepciones y saldo inicial.
 * @throws DevolucionMayorQueLaEntrada si se pide más de lo que queda por devolver.
 * @throws DevolucionAntesDeLaEntrada si la fecha es anterior a la de alguna entrada.
 * @throws LineaSobrerrecibida si lo que se aplica pasa de lo que falta de la línea de la nota.
 * @throws MontoDeLaNotaInvalido, NotaAplicadaAntesDeEmitirse.
 */
export function planDeDevolucion(escrita: DevolucionEscrita): PlanDeDocumento {
  const { nota, renglones } = escrita;
  exigirRenglones(renglones.map(({ renglon }) => renglon));
  exigirCoherencia(escrita);
  exigirCantidades(renglones);
  exigirFecha(escrita.fecha, renglones);
  const montos = montosDeNota(escrita);
  return {
    ...SIN_DESTINO,
    clase: 'devolucion_a_proveedor',
    fecha: escrita.fecha,
    bodegaId: renglones[0]!.entrada.bodegaId,
    documentoDeCompraId: nota.documentoId,
    documentoRelacionadoId: recepcionUnica(renglones),
    observaciones: textoOpcional(escrita.observaciones, 'Observaciones', 500),
    renglones: renglones.map(({ entrada, renglon }, indice) => ({
      ...renglon,
      lineaDeCompraId: nota.lineaId,
      movimientoDeOrigenId: entrada.movimientoId,
      montoDeNota: montos[indice]!,
    })),
    avisos: [],
  };
}
