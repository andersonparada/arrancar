import type {
  CausaDeDocumento,
  ClaseDeDocumento,
  DestinoDeSalida,
  EstadoDeTraslado,
  UsoDeLaObra,
} from './documento.js';
import { DocumentoInvalido } from './errores-de-kardex.js';
import type { BaseDeReparto } from './rebaja.js';

/** Un renglón ya resuelto: la cantidad en la unidad base del artículo y como se escribió. */
export interface RenglonDePlan {
  articuloId: string;
  loteId: string | null;
  /** Diezmilésimas de la unidad base, mayor que cero. */
  cantidad: bigint;
  /** Nulos solo en los renglones de solo valor (la rebaja). */
  cantidadEscrita: bigint | null;
  unidadEscritaId: string | null;
  /** Centavos: el costo escrito de una entrada; cero en las salidas, que lo calcula el método. */
  costoTotal: bigint;
  /** La línea de la factura o nota del libro de donde viene el renglón. */
  lineaDeCompraId?: string | null;
  /** La entrada que devuelve una devolución, o la que recibe la parte de una rebaja. */
  movimientoDeOrigenId?: string | null;
  /** La línea del documento de otro módulo que ordena el renglón (sin llave: el módulo puede estar apagado). */
  lineaDeOrigenId?: string | null;
  /** Solo en un saldo inicial: el día de la compra real del renglón (el que ordena su capa con PEPS). */
  fechaDeCapa?: string | null;
  /** Solo en una rebaja: lo que le toca a la entrada (con signo) y con qué base se repartió. */
  reparto?: { base: BaseDeReparto; parte: bigint; lineaRebajada?: LineaRebajada | null } | null;
  /** Solo en la devolución de saldo inicial: lo que aplica de la nota, que no es lo que cuesta lo que sale (INV-5e). */
  montoDeNota?: bigint | null;
  /** Solo en un ajuste, que mezcla entradas y salidas: si este renglón entra (sobrante) o sale (faltante). */
  sentido?: 'entrada' | 'salida';
}

/** La línea del flete (u otro costo adicional) que una nota rebaja (INV-5e). */
export interface LineaRebajada {
  lineaId: string;
  documentoId: string;
}

/** El documento de otro módulo que ordena un documento de Inventarios (sin llave: el módulo puede estar apagado). */
export interface OrigenDelDocumento {
  modulo: string;
  documentoId: string;
}

/** Lo que solo llevan «Me llegó» y su devolución: de quién es, el vale y la marca contra el doble envío. */
export interface DatosPorFacturar {
  proveedorId?: string | null;
  cuentaId?: string | null;
  numeroDeVale?: string | null;
  claveDeIdempotencia?: string | null;
  hashDelContenido?: string | null;
}

/** Todo lo que un documento nuevo del kardex necesita, ya revisado por el dominio. */
export interface PlanDeDocumento extends DatosPorFacturar {
  clase: ClaseDeDocumento;
  fecha: string;
  /** Nula solo en los documentos de solo valor (la rebaja). */
  bodegaId: string | null;
  /** La factura o nota del libro de la que nace el documento. */
  documentoDeCompraId?: string | null;
  /** La recepción que devuelve o rebaja, cuando es una sola. */
  documentoRelacionadoId?: string | null;
  /** Solo en la salida de un traslado: a qué bodega va y si ya llegó. */
  bodegaDeDestinoId?: string | null;
  estadoDeTraslado?: EstadoDeTraslado | null;
  causa: CausaDeDocumento | null;
  destino: DestinoDeSalida | null;
  conceptoDeGastoId: string | null;
  localidadId: string | null;
  departamentoId: string | null;
  activoFijoId: string | null;
  /** Solo en la salida a obra de un activo fijo (U-6). */
  usoDeLaObra?: UsoDeLaObra | null;
  entregadoA: string | null;
  soporte: string | null;
  observaciones: string | null;
  /** Solo en una salida especial: si el hecho exige emitir factura (§6.8). */
  requiereFactura?: boolean;
  /** Solo en el documento de un ajuste aprobado: el ajuste del que nace. */
  ajusteId?: string | null;
  /** Solo en las clases con origen (venta): el módulo y el documento que lo ordenaron (A-14, idempotencia). */
  moduloDeOrigen?: string | null;
  documentoDeOrigenId?: string | null;
  renglones: readonly RenglonDePlan[];
  /** Recomendaciones que no impiden guardar; la pantalla las muestra. */
  avisos: readonly string[];
}

/** Lo que tienen en común las entradas y las salidas al escribirse. */
export interface EscritoComun {
  fecha: string;
  bodegaId: string;
  observaciones: string | null;
  renglones: readonly RenglonDePlan[];
}

/** Lo que los documentos que vienen del libro (recepción, devolución, rebaja) no llevan: causa, destino ni centro de costo. */
export const SIN_DESTINO = {
  causa: null,
  destino: null,
  conceptoDeGastoId: null,
  localidadId: null,
  departamentoId: null,
  activoFijoId: null,
  entregadoA: null,
  soporte: null,
} as const;

export const MAXIMO_DE_RENGLONES = 200;

/** Recorta un texto y exige que, si viene, quepa en su largo. */
export function textoOpcional(texto: string | null | undefined, campo: string, maximo: number): string | null {
  const limpio = texto?.trim();
  if (!limpio) return null;
  if (limpio.length > maximo) throw new DocumentoInvalido(`"${campo}" no puede pasar de ${maximo} caracteres.`);
  return limpio;
}

/** @throws DocumentoInvalido si falta. */
export function textoObligatorio(texto: string | null | undefined, campo: string, maximo: number): string {
  const limpio = textoOpcional(texto, campo, maximo);
  if (!limpio) throw new DocumentoInvalido(`Escriba "${campo}".`);
  return limpio;
}

/** Lo que toda entrada y toda salida cumplen: renglones con cantidad mayor que cero y un máximo de renglones. */
export function exigirRenglones(renglones: readonly RenglonDePlan[]): void {
  if (renglones.length === 0) throw new DocumentoInvalido('Agregue al menos un renglón.');
  if (renglones.length > MAXIMO_DE_RENGLONES) {
    throw new DocumentoInvalido(`Un documento lleva hasta ${MAXIMO_DE_RENGLONES} renglones.`);
  }
  if (renglones.some((renglon) => renglon.cantidad <= 0n)) {
    throw new DocumentoInvalido('La cantidad de cada renglón debe ser mayor que cero.');
  }
}
