import { LoteInvalido } from './errores-de-lotes.js';
import type { Especie } from './especies.js';
import { propiedadValida, type DatosDePropiedad, type Propiedad } from './propiedad.js';

/** Cómo se llevan las cabezas de un lote: una fila por animal, o solo cuántas hay (`planes-2026-12-26/GAN-E.md`). */
export const MANEJOS_DE_LOTE = ['por_animal', 'por_cabezas'] as const;
export type ManejoDeLote = (typeof MANEJOS_DE_LOTE)[number];

/** Las especies que se pueden llevar por cabezas; las aves, solo así. */
const CON_CABEZAS: ReadonlySet<Especie> = new Set(['porcino', 'ovino', 'caprino', 'ave']);

export interface DatosDeManejo {
  manejo: ManejoDeLote;
  /** Solo en los lotes por cabezas; en los demás cada animal tiene la suya. */
  propiedad: Propiedad | null;
  propietarioId: string | null;
  propietario: string | null;
  porcentajePropio: string | null;
  lineaGenetica: string | null;
}

export const POR_ANIMAL: DatosDeManejo = {
  manejo: 'por_animal',
  propiedad: null,
  propietarioId: null,
  propietario: null,
  porcentajePropio: null,
  lineaGenetica: null,
};

function exigirManejoDeLaEspecie(especie: Especie, manejo: ManejoDeLote): void {
  if (manejo === 'por_cabezas' && !CON_CABEZAS.has(especie))
    throw new LoteInvalido('Los lotes de esta especie se llevan por animal.');
  if (manejo === 'por_animal' && especie === 'ave') throw new LoteInvalido('Las aves se llevan por cabezas.');
}

function lineaValida(linea: string | null): string | null {
  const limpia = linea?.trim() ?? null;
  if (limpia !== null && (limpia.length < 1 || limpia.length > 80))
    throw new LoteInvalido('La línea genética lleva de 1 a 80 caracteres.');
  return limpia;
}

/** Si quien maneja esas especies puede llevar algún lote por cabezas. */
export const admiteCabezas = (especies: readonly Especie[]): boolean =>
  especies.some((especie) => CON_CABEZAS.has(especie));

/**
 * El manejo del lote con sus datos coherentes: por animal no lleva propiedad; por cabezas, sí (propio si no se dice).
 * @throws LoteInvalido, PropietarioObligatorio o PorcentajeInvalido si no cumple.
 */
export function manejoValido(especie: Especie, datos: DatosDeManejo): DatosDeManejo {
  exigirManejoDeLaEspecie(especie, datos.manejo);
  const lineaGenetica = lineaValida(datos.lineaGenetica);
  if (datos.manejo === 'por_animal') return { ...POR_ANIMAL, lineaGenetica };
  const { propietarioId, propietario, porcentajePropio } = datos;
  const propiedad: DatosDePropiedad = propiedadValida({
    propiedad: datos.propiedad ?? 'propio',
    propietarioId,
    propietario,
    porcentajePropio,
  });
  return { ...propiedad, manejo: 'por_cabezas', lineaGenetica };
}

/** Si cambia lo que ya no puede cambiar cuando el lote tiene historia: el manejo o de quién son las cabezas. */
export function cambiaDeManejo(antes: DatosDeManejo, despues: DatosDeManejo): boolean {
  const claves = ['manejo', 'propiedad', 'propietarioId', 'propietario'] as const;
  return (
    claves.some((clave) => antes[clave] !== despues[clave]) ||
    Number(antes.porcentajePropio) !== Number(despues.porcentajePropio)
  );
}
