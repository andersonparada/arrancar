import type { RolDeCuenta } from '../../core/contratos/contabilidad.contratos.js';
import { PartidaDescuadrada, PartidaInvalida } from './errores-de-partida.js';

/** Cuántas líneas admite una partida escrita a mano. */
export const MAXIMO_DE_LINEAS = 200;

/** Lo que se escribe de una línea: la cuenta, uno de los dos montos (en centavos) y sus auxiliares. */
export interface DatosDeLinea {
  cuentaId: string;
  debe: number;
  haber: number;
  descripcion?: string | null;
  terceroId?: string | null;
  localidadId?: string | null;
  departamentoId?: string | null;
}

/** Una línea ya numerada. Los auxiliares de otros módulos (banco, activo, documento) los llenan las partidas automáticas. */
export interface LineaDePartida {
  numero: number;
  cuentaId: string;
  /** Centavos enteros. */
  debe: number;
  haber: number;
  descripcion: string | null;
  terceroId: string | null;
  localidadId: string | null;
  departamentoId: string | null;
  cuentaBancariaId: string | null;
  activoId: string | null;
  documentoId: string | null;
  /**
   * El rol y la llave del enlace que le dio su cuenta (CT-ORI-m): para saber qué era la línea se lee esto, nunca el
   * enlace de hoy. Nulos en lo que escribe una persona.
   */
  rol: RolDeCuenta | null;
  llave: string | null;
  /** Si la línea es una lectura reservada: el permiso que levanta la reserva y la referencia que ven los demás (P-14). */
  permisoDeLectura?: string | null;
  referenciaReservada?: string | null;
}

function montoValido(monto: number, numero: number): void {
  if (!Number.isSafeInteger(monto) || monto < 0) {
    throw new PartidaInvalida(`La línea ${numero} tiene un monto inválido.`);
  }
}

function descripcionValida(texto: string | null | undefined, numero: number): string | null {
  const limpia = texto?.trim();
  if (!limpia) return null;
  if (limpia.length > 300)
    throw new PartidaInvalida(`La descripción de la línea ${numero} admite hasta 300 caracteres.`);
  return limpia;
}

/** @throws PartidaInvalida si la línea no lleva exactamente uno de los dos montos. */
function lineaValida(datos: DatosDeLinea, numero: number): LineaDePartida {
  montoValido(datos.debe, numero);
  montoValido(datos.haber, numero);
  if ((datos.debe === 0) === (datos.haber === 0)) {
    throw new PartidaInvalida(`La línea ${numero} lleva Debe o Haber, uno de los dos y mayor que cero.`);
  }
  return {
    numero,
    cuentaId: datos.cuentaId,
    debe: datos.debe,
    haber: datos.haber,
    descripcion: descripcionValida(datos.descripcion, numero),
    terceroId: datos.terceroId ?? null,
    localidadId: datos.localidadId ?? null,
    departamentoId: datos.departamentoId ?? null,
    cuentaBancariaId: null,
    activoId: null,
    documentoId: null,
    rol: null,
    llave: null,
  };
}

/** Numera y valida las líneas escritas. @throws PartidaInvalida si falta alguna o alguna no cumple. */
export function lineasDeDatos(datos: readonly DatosDeLinea[]): LineaDePartida[] {
  if (datos.length === 0) throw new PartidaInvalida('La partida lleva al menos una línea.');
  if (datos.length > MAXIMO_DE_LINEAS) throw new PartidaInvalida(`La partida admite hasta ${MAXIMO_DE_LINEAS} líneas.`);
  return datos.map((linea, indice) => lineaValida(linea, indice + 1));
}

export interface TotalesDeLineas {
  debe: number;
  haber: number;
}

export function totalesDe(lineas: readonly LineaDePartida[]): TotalesDeLineas {
  return {
    debe: lineas.reduce((suma, { debe }) => suma + debe, 0),
    haber: lineas.reduce((suma, { haber }) => suma + haber, 0),
  };
}

/** Una partida se contabiliza con dos líneas o más y con el Debe igual al Haber. @throws PartidaDescuadrada */
export function exigirCuadrada(lineas: readonly LineaDePartida[]): void {
  if (lineas.length < 2) throw new PartidaDescuadrada('La partida lleva al menos dos líneas.');
  const { debe, haber } = totalesDe(lineas);
  if (debe !== haber) throw new PartidaDescuadrada('El Debe y el Haber de la partida no son iguales.');
}

/** La línea inversa: lo que estaba en el Debe pasa al Haber y al revés. */
export function invertida(linea: LineaDePartida): LineaDePartida {
  return { ...linea, debe: linea.haber, haber: linea.debe };
}
