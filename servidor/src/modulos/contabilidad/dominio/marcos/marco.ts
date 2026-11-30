import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

export const MARCOS = ['niif_pymes', 'base_fiscal'] as const;
export type Marco = (typeof MARCOS)[number];

export const EDICIONES_NIIF = ['2015', '2025'] as const;
export type EdicionNiif = (typeof EDICIONES_NIIF)[number];

/** Primer ejercicio en que la tercera edición (2025) se puede aplicar antes de que sea obligatoria. */
const PRIMER_EJERCICIO_PERMITIDO_CON_LA_EDICION_2025 = 2025;

/** Primer ejercicio en que la tercera edición (2025) es obligatoria: los períodos que empiezan desde el 1-1-2027. */
export const PRIMER_EJERCICIO_CON_LA_EDICION_2025 = 2027;

/** El marco no cumple sus reglas: la edición va con NIIF Pymes y no con la base fiscal. */
export class MarcoInvalido extends DatoInvalido {
  readonly codigo = 'marco_invalido';
}

/** Ya hay partidas contabilizadas desde ese ejercicio: la empresa lleva una sola contabilidad (C. Com. art. 375). */
export class MarcoConPartidasEnElEjercicio extends ReglaDeNegocioInfringida {
  readonly codigo = 'marco_con_partidas_en_el_ejercicio';

  constructor(ejercicio: number) {
    super(
      `Ya hay partidas contabilizadas desde el ejercicio ${ejercicio}: el marco solo cambia para un ejercicio sin partidas.`,
      { ejercicio },
    );
  }
}

/** Qué marco rige desde un ejercicio y, con NIIF Pymes, en qué edición. */
export interface MarcoDelEjercicio {
  marco: Marco;
  edicion: EdicionNiif | null;
}

/** La edición que se propone cuando no se elige: 2025 desde el ejercicio 2027 y 2015 antes. */
export function edicionPorOmision(ejercicio: number): EdicionNiif {
  return ejercicio >= PRIMER_EJERCICIO_CON_LA_EDICION_2025 ? '2025' : '2015';
}

/** Completa y valida un marco para un ejercicio. @throws MarcoInvalido si la edición no corresponde al marco. */
export function marcoValido(
  ejercicio: number,
  datos: { marco: Marco; edicion?: EdicionNiif | null },
): MarcoDelEjercicio {
  if (datos.marco === 'base_fiscal') {
    if (datos.edicion) throw new MarcoInvalido('La base fiscal no lleva edición de la NIIF para las Pymes.');
    return { marco: 'base_fiscal', edicion: null };
  }
  const edicion = datos.edicion ?? edicionPorOmision(ejercicio);
  if (edicion === '2015' && ejercicio >= PRIMER_EJERCICIO_CON_LA_EDICION_2025)
    throw new MarcoInvalido(`Desde el ejercicio ${PRIMER_EJERCICIO_CON_LA_EDICION_2025} solo rige la edición 2025.`);
  if (edicion === '2025' && ejercicio < PRIMER_EJERCICIO_PERMITIDO_CON_LA_EDICION_2025)
    throw new MarcoInvalido(
      `La edición 2025 se puede aplicar desde el ejercicio ${PRIMER_EJERCICIO_PERMITIDO_CON_LA_EDICION_2025}.`,
    );
  return { marco: 'niif_pymes', edicion };
}

/**
 * La leyenda que se imprime en los estados financieros (§5.11b). Con la edición 2025 antes del ejercicio en que es
 * obligatoria, dice que se aplicó anticipadamente (revelación que pide la norma).
 */
export function rotuloDelMarco({ marco, edicion }: MarcoDelEjercicio, ejercicio?: number): string {
  if (marco === 'base_fiscal') return 'Preparados sobre base fiscal';
  if (edicion === '2015') return 'Preparados conforme a la NIIF para las Pymes (IASB), edición 2015';
  const base = 'Preparados conforme a la Norma de Contabilidad NIIF para las PYMES (IASB), tercera edición (2025)';
  const anticipada = ejercicio !== undefined && ejercicio < PRIMER_EJERCICIO_CON_LA_EDICION_2025;
  return anticipada ? `${base}, aplicada anticipadamente` : base;
}
