import { DatoInvalido } from '../../core/compartido/dominio/errores.js';

/** Un nombre o prefijo que se imprime en un documento de control no puede parecer un documento tributario (§4.6, §25.6). */
export class TituloNoPermitido extends DatoInvalido {
  readonly codigo = 'titulo_no_permitido';
}

/** Dígitos que imitan letras: `F4C` se lee como `FAC`. El `1` puede ser `I` o `L`, así que se prueban las dos lecturas. */
const SUSTITUCIONES: Readonly<Record<string, readonly string[]>> = {
  '0': ['O'],
  '1': ['I', 'L'],
  '3': ['E'],
  '4': ['A'],
  '5': ['S'],
  '7': ['T'],
  '8': ['B'],
};

/** Sin acentos ni mayúsculas, para comparar lo escrito a mano. */
const sinAcentos = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase();

/** Las lecturas posibles de un texto una vez cambiados los dígitos por las letras que imitan. */
export function lecturasDe(texto: string): string[] {
  const base = sinAcentos(texto);
  const lecturas = [0, 1].map((indice) =>
    base.replace(/[0134578]/g, (digito) => SUSTITUCIONES[digito]![indice] ?? SUSTITUCIONES[digito]![0]!),
  );
  return [...new Set(lecturas)];
}

/** Palabras que un prefijo no puede **contener** (§25.6). */
const PREFIJO_NO_CONTIENE = ['FAC', 'FEL', 'DTE', 'SAT', 'SERIE', 'UUID'] as const;

/**
 * Palabras con las que un prefijo no puede **empezar** (o ser iguales): abreviaturas fiscales y los códigos de tipo de DTE.
 * Los códigos vienen de fuentes secundarias: el contador los coteja con el catálogo oficial antes de usarse en producción.
 */
export const PREFIJO_NO_EMPIEZA_CON = [
  'FE',
  'RES',
  'AUT',
  'NIT',
  'IVA',
  'NC',
  'ND',
  'FCAM',
  'FPEQ',
  'FCAP',
  'FESP',
  'FCCA',
  'NABN',
  'NCRE',
  'NDEB',
  'RDON',
  'RECI',
] as const;

/** @throws TituloNoPermitido si el prefijo contiene o empieza con algo de la lista. */
export function exigirPrefijoSinPalabrasProhibidas(prefijo: string): void {
  for (const lectura of lecturasDe(prefijo)) {
    const contiene = PREFIJO_NO_CONTIENE.some((palabra) => lectura.includes(palabra));
    const empieza = PREFIJO_NO_EMPIEZA_CON.some((palabra) => lectura.startsWith(palabra));
    if (contiene || empieza) {
      throw new TituloNoPermitido('Ese prefijo se parece al de un documento tributario: elija otro.');
    }
  }
}

/** Palabras que ni el nombre de una forma de control ni el de su comprobante pueden contener (§4.6). */
const NOMBRE_NO_CONTIENE = ['FACTURA', 'CERTIFICACION', 'AUTORIZACION'] as const;

/** Palabras cortas que solo cuentan si van solas, para no rechazar `Fieles` o `Podte`. */
const NOMBRE_NO_ES = ['SERIE', 'DTE', 'FEL'] as const;

/** @throws TituloNoPermitido si el nombre se puede leer como factura, serie, DTE, autorización o certificación. */
export function exigirNombreSinPalabrasProhibidas(nombre: string): void {
  for (const lectura of lecturasDe(nombre)) {
    const palabras = lectura.split(/[^A-Z0-9]+/).filter(Boolean);
    const contiene = NOMBRE_NO_CONTIENE.some((palabra) => lectura.includes(palabra));
    const sola = NOMBRE_NO_ES.some((palabra) => palabras.includes(palabra));
    if (contiene || sola) {
      throw new TituloNoPermitido(
        'Una forma de control no puede llamarse como un documento tributario (factura, serie, DTE, autorización o certificación).',
      );
    }
  }
}
