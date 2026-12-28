import { conRasgo, seLlamaPorNombre, type Especie } from './especies';

/** Los textos de bovinos y búfalos (vaca, toro, ternero) solo valen cuando no hay otra especie de por medio. */
export const soloBovinos = (especies: readonly Especie[]): boolean =>
  especies.every((especie) => especie === 'bovino' || especie === 'bubalino');

/** Cómo se llama al padre según la especie de la hembra. */
const PADRES: Partial<Record<Especie, string>> = {
  bovino: 'Toro',
  bubalino: 'Toro',
  porcino: 'Verraco',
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

/** Sin saber de qué hembra se trata, las cerdas no le cambian los textos a una finca con reses. */
const sinCerdasEntreReses = (especies: readonly Especie[]): readonly Especie[] =>
  especies.some((especie) => soloBovinos([especie])) ? especies.filter((especie) => especie !== 'porcino') : especies;

/** Los textos del padre de un servicio; con especies que no comparten nombre se dice «macho». */
export function textosDelPadre(habilitadas: readonly Especie[]): TextosDelPadre {
  const especies = sinCerdasEntreReses(conRasgo(habilitadas, 'reproduccion'));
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

/** La ayuda del padre que no está en el hato, con el nombre del macho de la especie. */
export function ayudaDelPadreExterno(especie: Especie): string {
  if (especie === 'porcino') return 'El nombre o el registro del verraco, si no está en el hato.';
  const padre = seLlamaPorNombre(especie) ? 'padre' : (PADRES[especie]?.toLowerCase() ?? 'padre');
  return `El nombre o el registro del ${padre}, si no está en el hato.`;
}

/** El ejemplo de cruce junto a «Detalle de la raza»; vacío en las especies sin un ejemplo conocido. */
export function ayudaDelDetalleDeRaza(especie: Especie): string {
  if (soloBovinos([especie])) return 'Por ejemplo, «cruce de Brahman con Pardo».';
  return especie === 'porcino' ? 'Por ejemplo, «cruce de Duroc con Landrace».' : '';
}

/** Una cerda suele no tener arete, y quien ya parió hay que decirlo al registrarla. */
export const ayudaDeCategoria = (especie: Especie, sexo: string): string =>
  especie === 'porcino' && sexo === 'hembra'
    ? 'El arete o la muesca es obligatorio; si no tiene, ponga uno provisional, como SA-001. Si ya parió, elija «Cerda».'
    : '';

/** Un ejemplo de ganancia diaria creíble para la especie, en la unidad de la empresa. */
const GANANCIAS: Partial<Record<Especie, Record<'lb' | 'kg', string>>> = {
  bovino: { lb: '0.8', kg: '0.8' },
  bubalino: { lb: '0.8', kg: '0.8' },
  porcino: { lb: '1.5', kg: '0.7' },
  ovino: { lb: '0.3', kg: '0.15' },
  caprino: { lb: '0.25', kg: '0.12' },
  ave: { lb: '0.13', kg: '0.06' },
};

export function ayudaDeGananciaDiaria(especie: Especie, unidad: 'lb' | 'kg'): string {
  const ejemplo = GANANCIAS[especie]?.[unidad];
  return ejemplo ? `Por animal; por ejemplo ${ejemplo}.` : 'Por animal.';
}
