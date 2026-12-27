import { repartirMonto, type BaseDeReparto as BaseConEntrada } from './costeo/reparto.js';
import { DocumentoInvalido } from './errores-de-kardex.js';
import {
  MAXIMO_DE_RENGLONES,
  SIN_DESTINO,
  textoObligatorio,
  textoOpcional,
  type PlanDeDocumento,
  type RenglonDePlan,
} from './plan-de-documento.js';
import type { BaseDeReparto, EntradaParaRepartir } from './rebaja.js';

/** Las bases con las que se reparte un costo adicional: el valor, la cantidad, el peso o lo que el usuario escribe. */
export const BASES_DE_COSTO_ADICIONAL = [
  'valor',
  'cantidad',
  'peso',
  'manual',
] as const satisfies readonly BaseDeReparto[];

export type BaseDeCostoAdicional = (typeof BASES_DE_COSTO_ADICIONAL)[number];

/** Una entrada de recepción que puede recibir parte del costo; el peso sale de su artículo (§5.5). */
export interface EntradaPesable extends EntradaParaRepartir {
  /** La entrada es un renglón de saldo inicial (INV-5e). */
  deSaldoInicial?: boolean;
  /** Diezmilésimas de kg por unidad base; nulo si el artículo no lo tiene. */
  pesoKgPorUnidadBase: bigint | null;
  /** Para el mensaje de lo que falta («Pienso 20 kg»). */
  articuloNombre: string;
}

/** Una entrada elegida, con la parte escrita a mano (solo con la base `manual`). */
export interface EntradaElegida {
  entrada: EntradaPesable;
  /** Centavos; nulo salvo con la base `manual`. */
  parteManual: bigint | null;
}

/** De dónde sale el gasto: una línea de una factura del libro (el flete facturado) o un soporte escrito (la DUCA). */
export type OrigenDeCostoAdicional =
  { tipo: 'linea'; documentoDeCompraId: string; lineaDeCompraId: string } | { tipo: 'soporte'; soporte: string };

export interface CostoAdicionalEscrito {
  fecha: string;
  origen: OrigenDeCostoAdicional;
  /** Centavos, mayor que cero. */
  montoCentavos: bigint;
  base: BaseDeCostoAdicional;
  observaciones: string | null;
  entradas: readonly EntradaElegida[];
}

/** La base de cada entrada: su valor, su cantidad, su peso total (cantidad × peso por unidad) o la parte escrita. */
function baseDe(base: BaseDeCostoAdicional, { entrada, parteManual }: EntradaElegida): bigint {
  if (base === 'manual') return parteManual ?? 0n;
  if (base === 'valor') return entrada.costoTotal;
  if (base === 'cantidad') return entrada.cantidad;
  if (entrada.pesoKgPorUnidadBase === null)
    throw new DocumentoInvalido(
      `El artículo ${entrada.articuloNombre} no tiene peso: escríbalo o reparta por otra base.`,
    );
  return entrada.cantidad * entrada.pesoKgPorUnidadBase;
}

/** Lo que no depende de la base: monto positivo, entradas elegidas sin repetir y fecha que no sea anterior a ellas. */
function exigirRepartible(costo: CostoAdicionalEscrito): void {
  const { entradas, montoCentavos, fecha } = costo;
  if (montoCentavos <= 0n) throw new DocumentoInvalido('El monto del costo adicional debe ser mayor que cero.');
  if (entradas.length === 0) throw new DocumentoInvalido('Elija al menos una recepción que reciba el costo.');
  if (entradas.length > MAXIMO_DE_RENGLONES)
    throw new DocumentoInvalido(`Un costo adicional se reparte hasta entre ${MAXIMO_DE_RENGLONES} entradas.`);
  if (new Set(entradas.map((e) => e.entrada.movimientoId)).size !== entradas.length)
    throw new DocumentoInvalido('Una entrada no puede repetirse en el reparto.');
  if (entradas.some((e) => e.entrada.fecha > fecha))
    throw new DocumentoInvalido(
      'La fecha del costo adicional no puede ser anterior a la de las entradas que lo reciben.',
    );
}

/** A mano, las partes deben ser positivas y sumar exactamente el monto. */
function exigirPartesAMano(costo: CostoAdicionalEscrito): void {
  const partes = costo.entradas.map((e) => e.parteManual ?? 0n);
  if (partes.some((parte) => parte <= 0n))
    throw new DocumentoInvalido('Escriba la parte de cada entrada, mayor que cero.');
  if (partes.reduce((suma, parte) => suma + parte, 0n) !== costo.montoCentavos)
    throw new DocumentoInvalido('Las partes escritas a mano deben sumar el monto del costo adicional.');
}

/** Reparte el monto entre las entradas; el último renglón absorbe el redondeo. */
function repartir(costo: CostoAdicionalEscrito): Map<string, bigint> {
  if (costo.base === 'manual') exigirPartesAMano(costo);
  const bases: BaseConEntrada[] = costo.entradas.map((elegida) => ({
    entradaId: elegida.entrada.movimientoId,
    base: baseDe(costo.base, elegida),
  }));
  return repartirMonto(costo.montoCentavos, bases);
}

function renglonDeCosto(entrada: EntradaPesable, parte: bigint, costo: CostoAdicionalEscrito): RenglonDePlan {
  const { origen, base } = costo;
  return {
    articuloId: entrada.articuloId,
    loteId: null,
    cantidad: 0n,
    cantidadEscrita: null,
    unidadEscritaId: null,
    costoTotal: 0n,
    lineaDeCompraId: origen.tipo === 'linea' ? origen.lineaDeCompraId : null,
    movimientoDeOrigenId: entrada.movimientoId,
    reparto: { base, parte },
  };
}

/**
 * Un costo adicional (§7.5): flete, DAI u otro gasto de traer la mercadería que llega después de la recepción. Es un
 * documento de solo valor (sin bodega): el monto se reparte entre las entradas elegidas y el motor decide cuánto
 * absorbe la existencia y cuánto va a resultados (lo que ya salió). Nace de una línea del libro o de un soporte escrito.
 * @throws DocumentoInvalido si el monto no es positivo, no hay entradas, la fecha es anterior a alguna, falta el peso
 *   de un artículo o las partes a mano no suman el monto.
 * @throws RepartoInvalido si la base suma cero.
 */
export function planDeCostoAdicional(costo: CostoAdicionalEscrito): PlanDeDocumento {
  exigirRepartible(costo);
  const partes = repartir(costo);
  const { origen } = costo;
  return {
    clase: 'costo_adicional',
    fecha: costo.fecha,
    bodegaId: null,
    documentoDeCompraId: origen.tipo === 'linea' ? origen.documentoDeCompraId : null,
    ...SIN_DESTINO,
    soporte: origen.tipo === 'soporte' ? textoObligatorio(origen.soporte, 'Soporte', 150) : null,
    observaciones: textoOpcional(costo.observaciones, 'Observaciones', 500),
    renglones: costo.entradas
      .filter(({ entrada }) => partes.get(entrada.movimientoId) !== 0n)
      .map(({ entrada }) => renglonDeCosto(entrada, partes.get(entrada.movimientoId)!, costo)),
    avisos: [],
  };
}
