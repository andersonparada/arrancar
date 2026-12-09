import { FormatoDeChequeInvalido } from '../../dominio/errores-de-impresion.js';
import type { FormatoDeCheque } from '../../dominio/formatos-de-cheque/tipos.js';
import type { ZodType } from 'zod';
import { esquemaDeAjusteDeChequera, esquemaDeAjustesDeCuenta } from './esquema-de-ajustes.js';
import { esquemaDeFormatoDeCheque } from './esquema-de-formato.js';
import { entradasSeguras, esObjeto, fundir, copiarSinPrototipo, type Objeto } from './fundir-sin-prototipos.js';

/** Las tres capas de un formato (`docs/modulos/diseno-impresion-de-cheques.md` §13.2), tal como salen de la base. */
export interface CapasDelFormato {
  /** La versión de la base de soporte: el formato completo. */
  base: unknown;
  /** Lo que difiere en la cuenta. */
  ajustesDeCuenta: unknown;
  /** El ajuste fino de la chequera; `{}` si no tiene. */
  ajusteDeChequera: unknown;
}

export interface FormatoEnCapas {
  /** Base + cuenta + chequera, validado completo: es el que se imprime y el que da la huella. */
  formato: FormatoDeCheque;
  /** Base + cuenta: contra él se calcula la huella probada del formato de la cuenta. */
  formatoDeLaCuenta: FormatoDeCheque;
  /** La salida del parse de la capa de la cuenta y de la chequera: lo que se guarda, nunca la entrada cruda. */
  ajustesDeCuenta: Objeto;
  ajusteDeChequera: Objeto;
  /** Hojas del ajuste de la chequera que ya no tienen dónde aplicarse (`talonConcepto.xMm`). No fallan ni cuentan. */
  huerfanos: string[];
}

function detallesDe(error: { issues: Array<{ path: PropertyKey[]; message: string }> }): string[] {
  return error.issues.map((problema) => `${problema.path.map(String).join('.') || 'formato'}: ${problema.message}`);
}

/** Valida una capa con su esquema estricto y devuelve la salida del parse, nunca la entrada cruda. */
function validar<T>(esquema: ZodType<T>, valor: unknown, mensaje: string): T {
  if (!esObjeto(valor)) throw new FormatoDeChequeInvalido(`${mensaje} Debe ser un objeto.`);
  const resultado = esquema.safeParse(valor);
  if (!resultado.success) throw new FormatoDeChequeInvalido(mensaje, { campos: detallesDe(resultado.error) });
  return resultado.data;
}

/** Si el ajuste cambia el modo de la fecha, es otra forma: reemplaza a la de la base en vez de mezclarse. */
function conLaFechaPropia(base: Objeto, ajustes: Objeto): Objeto {
  const fecha = ajustes.fecha;
  const cambiaDeModo = esObjeto(fecha) && fecha.modo !== undefined && fecha.modo !== (base.fecha as Objeto).modo;
  return cambiaDeModo ? { ...base, fecha: undefined } : base;
}

interface AjusteFino {
  formato: Objeto;
  ajuste: Objeto;
  huerfanos: string[];
  ruta?: string;
}

export function hojasDe(valor: unknown, ruta: string): string[] {
  if (!esObjeto(valor)) return [ruta];
  return entradasSeguras(valor).flatMap(([llave, contenido]) => hojasDe(contenido, `${ruta}.${llave}`));
}

/**
 * Aplica el ajuste de la chequera solo sobre hojas que existen y no son `null`. Lo que no tiene dónde aplicarse se
 * anota en `huerfanos`; nunca prende un campo apagado ni rompe el modo de la fecha.
 */
function aplicarAjusteFino({ formato, ajuste, huerfanos, ruta = '' }: AjusteFino): Objeto {
  const resultado = copiarSinPrototipo(formato) as Objeto;
  for (const [llave, valor] of entradasSeguras(ajuste)) {
    const nombre = ruta ? `${ruta}.${llave}` : llave;
    const destino = resultado[llave];
    if (!esObjeto(valor)) resultado[llave] = valor;
    else if (esObjeto(destino))
      resultado[llave] = aplicarAjusteFino({ formato: destino, ajuste: valor, huerfanos, ruta: nombre });
    else huerfanos.push(...hojasDe(valor, nombre));
  }
  return resultado;
}

export function revisarFormato(valor: unknown): FormatoDeCheque {
  return validar(esquemaDeFormatoDeCheque, valor, 'El formato no es válido.');
}

/**
 * Resuelve el formato en tres capas: cada una se valida con su propio esquema antes de mezclar (la base, la cuenta y la
 * chequera), gana la más específica hoja por hoja, y el resultado se valida otra vez. No revisa los límites del papel:
 * eso es solo al guardar (`exigirQueCabeEnElPapel`).
 * @throws FormatoDeChequeInvalido si alguna capa o el resultado no cumplen su esquema.
 */
export function resolverEnCapas(capas: CapasDelFormato): FormatoEnCapas {
  const base = revisarFormato(capas.base) as unknown as Objeto;
  const cuenta = validar(esquemaDeAjustesDeCuenta, capas.ajustesDeCuenta, 'Los ajustes del formato no son válidos.');
  const chequera = validar(esquemaDeAjusteDeChequera, capas.ajusteDeChequera, 'El ajuste de la chequera no es válido.');
  const fundido = fundir(conLaFechaPropia(base, cuenta as Objeto), cuenta);
  const formatoDeLaCuenta = revisarFormato(fundido);
  const huerfanos: string[] = [];
  const conChequera = aplicarAjusteFino({
    formato: formatoDeLaCuenta as unknown as Objeto,
    ajuste: chequera as Objeto,
    huerfanos,
  });
  return {
    formato: revisarFormato(conChequera),
    formatoDeLaCuenta,
    ajustesDeCuenta: cuenta as Objeto,
    ajusteDeChequera: chequera as Objeto,
    huerfanos,
  };
}
