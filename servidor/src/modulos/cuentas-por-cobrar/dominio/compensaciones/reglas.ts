import { MAXIMO_DE_DOCUMENTOS_POR_LADO, type TipoDeRespaldo } from './compensacion.js';
import {
  AnulacionSinAcuerdo,
  DocumentosDeCompensacionInvalidos,
  FechaDeCompensacionInvalida,
  LadosQueNoCuadran,
  MotivoDeLaFechaObligatorio,
  RespaldoIncompleto,
} from './errores.js';

export interface LineaPorCompensar {
  cargoId: string;
  montoCentavos: number;
}

export const sumaDeLineas = (lineas: readonly LineaPorCompensar[]): number =>
  lineas.reduce((total, { montoCentavos }) => total + montoCentavos, 0);

/** @throws DocumentosDeCompensacionInvalidos, LadosQueNoCuadran */
export function exigirLados(porCobrar: readonly LineaPorCompensar[], porPagar: readonly LineaPorCompensar[]): void {
  const caben = (lineas: readonly LineaPorCompensar[]) =>
    lineas.length > 0 && lineas.length <= MAXIMO_DE_DOCUMENTOS_POR_LADO;
  if (!caben(porCobrar) || !caben(porPagar)) throw new DocumentosDeCompensacionInvalidos();
  if (sumaDeLineas(porCobrar) !== sumaDeLineas(porPagar)) throw new LadosQueNoCuadran();
}

export interface FechaPedida {
  fecha: string;
  hoy: string;
  motivoDeLaFecha?: string | undefined;
}

/** No futura y, si es de otro mes, con su motivo. @throws FechaDeCompensacionInvalida, MotivoDeLaFechaObligatorio */
export function exigirFecha({ fecha, hoy, motivoDeLaFecha }: FechaPedida): void {
  if (fecha > hoy) throw new FechaDeCompensacionInvalida(null);
  if (fecha.slice(0, 7) !== hoy.slice(0, 7) && !motivoDeLaFecha?.trim()) throw new MotivoDeLaFechaObligatorio();
}

export interface RespaldoPedido {
  tipoDeRespaldo: TipoDeRespaldo;
  numeroDeRespaldo?: string | undefined;
  fechaDeRespaldo?: string | undefined;
}

/** @throws RespaldoIncompleto */
export function exigirRespaldo({ tipoDeRespaldo, numeroDeRespaldo, fechaDeRespaldo }: RespaldoPedido): void {
  if (tipoDeRespaldo !== 'liquidacion_firmada' && !(numeroDeRespaldo?.trim() && fechaDeRespaldo)) {
    throw new RespaldoIncompleto();
  }
}

/** Lo que informaron que retuvieron y falta descontar en un documento por cobrar. */
export function retencionSinDescontarDe(
  { documentoId, origen }: { documentoId: string | null; origen: string },
  pendientes: { porDocumento: ReadonlyMap<string, number>; deSaldosIniciales: number },
): number {
  if (origen === 'saldo_inicial') return pendientes.deSaldosIniciales;
  return pendientes.porDocumento.get(documentoId ?? '') ?? 0;
}

/** Deja en cero lo que pasa del máximo de documentos por lado: lo que sobre queda para otra. */
export function soloLosQueCaben(disponibles: readonly number[]): number[] {
  let usados = 0;
  return disponibles.map((disponible) =>
    disponible > 0 && ++usados <= MAXIMO_DE_DOCUMENTOS_POR_LADO ? disponible : 0,
  );
}

/** Reparte un total entre saldos, en el orden en que vienen (del documento más viejo al más nuevo). */
export function repartir(totalCentavos: number, disponibles: readonly number[]): number[] {
  let resto = totalCentavos;
  return disponibles.map((disponible) => {
    const parte = Math.min(resto, disponible);
    resto -= parte;
    return parte;
  });
}

export interface RazonDeAnulacion {
  referenciaDeAnulacion?: string | undefined;
  porErrorDeRegistro: boolean;
}

/** O el acuerdo de ambos o el error de registro, nunca los dos ni ninguno. @returns la referencia, o `null`. */
export function acuerdoDeAnulacion({ referenciaDeAnulacion, porErrorDeRegistro }: RazonDeAnulacion): string | null {
  const referencia = referenciaDeAnulacion?.trim() || null;
  if ((referencia === null) !== porErrorDeRegistro) throw new AnulacionSinAcuerdo();
  return referencia;
}

/** Anular hoy una compensación de un año ya terminado puede ser corrección de un error: que lo valore el contador. */
export function avisoDeOtroAnio(fechaDeLaCompensacion: string, fechaDeAnulacion: string): string[] {
  const anio = fechaDeLaCompensacion.slice(0, 4);
  if (anio === fechaDeAnulacion.slice(0, 4)) return [];
  return [
    `La compensación es de ${anio} y la anulación queda con fecha de hoy. Avise a su contador para que valore si es una corrección de error (NIIF para las PYMES, sección 10).`,
  ];
}
