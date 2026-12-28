import { conRasgo, type Especie } from './especies';

/** Los textos de bovinos y búfalos (vaca, toro, ternero) solo valen cuando no hay otra especie de por medio. */
export const soloBovinos = (especies: readonly Especie[]): boolean =>
  especies.every((especie) => especie === 'bovino' || especie === 'bubalino');

/** Cómo se llama al padre según la especie de la hembra. */
const PADRES: Partial<Record<Especie, string>> = {
  bovino: 'Toro',
  bubalino: 'Toro',
  ovino: 'Carnero',
  caprino: 'Macho cabrío',
  equino: 'Semental o burro',
  asnal: 'Garañón',
};

export interface TextosDelPadre {
  delHato: string;
  ajeno: string;
  ayuda: string;
  losDos: string;
}

const DEL_TORO: TextosDelPadre = {
  delHato: 'Toro del hato (opcional)',
  ajeno: 'Toro ajeno o pajilla (opcional)',
  ayuda: 'Para un toro que no es de la empresa o el código de la pajilla. Sin toro, queda como monta en potrero.',
  losDos: 'Elija el toro de la lista o escriba el toro ajeno, no los dos.',
};

/** Los textos del padre de un servicio; con especies que no comparten nombre se dice «macho». */
export function textosDelPadre(habilitadas: readonly Especie[]): TextosDelPadre {
  const especies = conRasgo(habilitadas, 'reproduccion');
  if (soloBovinos(especies)) return DEL_TORO;
  const nombres = new Set(especies.map((especie) => PADRES[especie]).filter(Boolean));
  const padre = nombres.size === 1 ? [...nombres][0]! : 'Macho';
  const enMinuscula = padre.toLowerCase();
  return {
    delHato: `${padre} del hato (opcional)`,
    ajeno: `${padre} ajeno o pajilla (opcional)`,
    ayuda: `Para un ${enMinuscula} que no es de la empresa o el código de la pajilla. Sin ${enMinuscula}, queda como monta en potrero.`,
    losDos: `Elija el ${enMinuscula} de la lista o escriba el ajeno, no los dos.`,
  };
}

/** Las crías que toman leche: «terneros» en bovinos y búfalos. */
export const criasQueMaman = (especie: Especie): string => (soloBovinos([especie]) ? 'los terneros' : 'las crías');
