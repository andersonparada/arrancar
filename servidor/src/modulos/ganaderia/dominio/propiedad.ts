import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import type { Propiedad } from './datos-del-animal.js';

export type { Propiedad };

/** Por qué cambió la propiedad (`docs/modulos/diseno-ganaderia.md` §5.8); `alta` es la primera de cada animal. */
export const MOTIVOS_DE_PROPIEDAD = ['alta', 'compra_de_la_parte', 'venta_de_la_parte', 'correccion', 'otro'] as const;
export type MotivoDePropiedad = (typeof MOTIVOS_DE_PROPIEDAD)[number];

/** Los motivos que el usuario elige al cambiar la propiedad; `alta` es solo la primera de cada animal. */
export const MOTIVOS_ELEGIBLES_DE_PROPIEDAD = [
  'compra_de_la_parte',
  'venta_de_la_parte',
  'correccion',
  'otro',
] as const satisfies readonly MotivoDePropiedad[];

/** De quién es el animal: de la empresa, de un tercero (pastaje) o en sociedad («a medias»). */
export interface DatosDePropiedad {
  propiedad: Propiedad;
  /** El tercero registrado en Terceros, si lo hay. */
  propietarioId: string | null;
  /** Su nombre: copia del tercero, o texto libre cuando no hay tercero. */
  propietario: string | null;
  /** Solo en sociedad: la parte de la empresa, de 0.01 a 99.99. */
  porcentajePropio: string | null;
}

export class PropietarioObligatorio extends DatoInvalido {
  readonly codigo = 'propietario_obligatorio';
}

export class PorcentajeInvalido extends DatoInvalido {
  readonly codigo = 'porcentaje_invalido';
}

export const PROPIEDAD_PROPIA: DatosDePropiedad = {
  propiedad: 'propio',
  propietarioId: null,
  propietario: null,
  porcentajePropio: null,
};

function exigirPorcentaje(porcentaje: string | null): void {
  const valor = porcentaje === null ? Number.NaN : Number(porcentaje);
  if (!(valor >= 0.01 && valor <= 99.99))
    throw new PorcentajeInvalido('El porcentaje de la empresa va de 0.01 a 99.99.');
}

/**
 * @throws PropietarioObligatorio si el animal no es propio y no se dice de quién es.
 * @throws PorcentajeInvalido si es en sociedad sin porcentaje válido, o con porcentaje sin ser en sociedad.
 */
export function propiedadValida(datos: DatosDePropiedad): DatosDePropiedad {
  if (datos.propiedad === 'propio') return PROPIEDAD_PROPIA;
  if (datos.propietario === null) throw new PropietarioObligatorio('Escriba de quién es el animal.');
  if (datos.propiedad === 'en_sociedad') exigirPorcentaje(datos.porcentajePropio);
  else if (datos.porcentajePropio !== null)
    throw new PorcentajeInvalido('El porcentaje solo se escribe cuando el animal es en sociedad.');
  return datos;
}

/** Lo que dice de quién son unas cabezas o un animal. */
export interface Dueno {
  propiedad?: string | null;
  propietarioId?: string | null;
  propietario?: string | null;
  porcentajePropio?: string | null;
}

const mismoTercero = (a: Dueno, b: Dueno): boolean =>
  a.propietarioId && b.propietarioId
    ? a.propietarioId === b.propietarioId
    : (a.propietario ?? null) === (b.propietario ?? null);

/**
 * Mismo dueño y porcentaje. Cuando los dos tienen tercero registrado se compara su id (el nombre es la copia del día en
 * que se anotó); si alguno no lo tiene, el nombre.
 */
export function mismoDueno(a: Dueno, b: Dueno): boolean {
  return (
    a.propiedad === b.propiedad &&
    mismoTercero(a, b) &&
    Number(a.porcentajePropio ?? 0) === Number(b.porcentajePropio ?? 0)
  );
}
