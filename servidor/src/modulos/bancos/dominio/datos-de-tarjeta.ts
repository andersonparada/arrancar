import { aCentavos } from './centavos.js';
import { NumeroDeTarjetaCompleto, TarjetaInvalida } from './errores-de-tarjeta.js';

export type TipoDeCuenta = 'monetaria' | 'ahorro' | 'tarjeta_de_credito';

/** Lo que solo lleva una tarjeta de crédito; en las demás cuentas todo es nulo. */
export interface DatosDeTarjeta {
  /** Solo avisa al pasarse: no hay sobregiro. */
  limiteDeCredito: string | null;
  /** Referencia para proponer la fecha de corte. */
  diaDeCorte: number | null;
  /** Referencia para proponer la fecha límite de pago. */
  diasParaPagar: number | null;
  ultimos4: string | null;
  /** La tarjeta en la otra moneda de una tarjeta bimonetaria. */
  tarjetaPrincipalId: string | null;
}

export const TIPO_TARJETA: TipoDeCuenta = 'tarjeta_de_credito';

export const SIN_DATOS_DE_TARJETA: DatosDeTarjeta = {
  limiteDeCredito: null,
  diaDeCorte: null,
  diasParaPagar: null,
  ultimos4: null,
  tarjetaPrincipalId: null,
};

/** Prueba de Luhn: los dígitos de derecha a izquierda, duplicando uno de cada dos, suman un múltiplo de 10. */
export function pasaLuhn(digitos: string): boolean {
  let suma = 0;
  [...digitos].reverse().forEach((caracter, posicion) => {
    const digito = Number(caracter);
    const doble = posicion % 2 === 1 ? digito * 2 : digito;
    suma += doble > 9 ? doble - 9 : doble;
  });
  return suma % 10 === 0;
}

/**
 * Rechaza lo que parece el número completo de una tarjeta (PAN): de 13 a 19 dígitos, con espacios o guiones, que pasan Luhn.
 * @throws NumeroDeTarjetaCompleto
 */
export function exigirQueNoSeaElNumeroDeTarjeta(numero: string): void {
  if (!/^[\d\s-]+$/.test(numero)) return;
  const digitos = numero.replace(/\D/g, '');
  if (digitos.length >= 13 && digitos.length <= 19 && pasaLuhn(digitos)) throw new NumeroDeTarjetaCompleto();
}

const hayDatosDeTarjeta = (datos: Partial<DatosDeTarjeta>): boolean =>
  (Object.keys(SIN_DATOS_DE_TARJETA) as Array<keyof DatosDeTarjeta>).some(
    (campo) => datos[campo] !== null && datos[campo] !== undefined,
  );

function enteroEntre(valor: number | null | undefined, rango: { campo: string; minimo: number; maximo: number }) {
  if (valor === null || valor === undefined) return null;
  const { campo, minimo, maximo } = rango;
  if (!Number.isInteger(valor) || valor < minimo || valor > maximo) {
    throw new TarjetaInvalida(`"${campo}" debe ser un número entero entre ${minimo} y ${maximo}.`);
  }
  return valor;
}

function limiteValido(limite: string | null | undefined): string | null {
  if (limite === null || limite === undefined) return null;
  if (aCentavos(limite) <= 0) throw new TarjetaInvalida('El límite de crédito debe ser mayor que cero.');
  return limite;
}

function ultimos4Validos(ultimos4: string | null | undefined): string {
  const valor = ultimos4?.trim() ?? '';
  if (!/^\d{4}$/.test(valor)) throw new TarjetaInvalida('Escriba los últimos 4 dígitos de la tarjeta.');
  return valor;
}

/**
 * Los datos propios de la tarjeta, completos y revisados: en una tarjeta, los últimos 4 son obligatorios; en otro
 * tipo de cuenta no puede venir ninguno.
 * @throws TarjetaInvalida
 */
export function datosDeTarjetaValidos(tipo: TipoDeCuenta, datos: Partial<DatosDeTarjeta>): DatosDeTarjeta {
  if (tipo !== TIPO_TARJETA) {
    if (hayDatosDeTarjeta(datos)) throw new TarjetaInvalida('Solo una tarjeta de crédito lleva datos de tarjeta.');
    return SIN_DATOS_DE_TARJETA;
  }
  return {
    limiteDeCredito: limiteValido(datos.limiteDeCredito),
    diaDeCorte: enteroEntre(datos.diaDeCorte, { campo: 'Día de corte', minimo: 1, maximo: 31 }),
    diasParaPagar: enteroEntre(datos.diasParaPagar, { campo: 'Días para pagar', minimo: 1, maximo: 60 }),
    ultimos4: ultimos4Validos(datos.ultimos4),
    tarjetaPrincipalId: datos.tarjetaPrincipalId ?? null,
  };
}
