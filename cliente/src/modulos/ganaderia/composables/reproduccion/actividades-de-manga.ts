import type { ActividadDeJornada } from '../../servicios/jornadas.api';
import { algunaTiene, ESPECIES_POR_OMISION, type Especie } from '../especies';

/** Lo que se puede hacer en una manga con lo que hay programado hoy (la sanidad tiene su propia Manga). */
export type ActividadDeManga = Extract<
  ActividadDeJornada,
  'pesaje' | 'servicios' | 'palpacion' | 'aretear' | 'destete'
>;

/** Una actividad de la manga: cómo se llama, qué hace y qué permisos pide (todos). */
export interface DefinicionDeActividad {
  valor: ActividadDeManga;
  texto: string;
  ayuda: string;
  permisos: readonly string[];
  /** Cómo se cuentan sus registros: «3 servicios». */
  singular: string;
  plural: string;
}

export const ACTIVIDADES_DE_MANGA: readonly DefinicionDeActividad[] = [
  {
    valor: 'pesaje',
    texto: 'Pesar',
    ayuda: 'Arete, peso y «Siguiente».',
    permisos: ['ganaderia.pesajes.crear'],
    singular: 'animal pesado',
    plural: 'animales pesados',
  },
  {
    valor: 'servicios',
    texto: 'Servicios',
    ayuda: 'Monta, inseminación o transferencia a cada hembra.',
    permisos: ['ganaderia.reproduccion.crear'],
    singular: 'servicio',
    plural: 'servicios',
  },
  {
    valor: 'palpacion',
    texto: 'Palpación',
    ayuda: 'Preñada, vacía o dudosa, con los días de gestación.',
    permisos: ['ganaderia.reproduccion.crear'],
    singular: 'palpación',
    plural: 'palpaciones',
  },
  {
    valor: 'aretear',
    texto: 'Aretear',
    ayuda: 'Ponerle arete a las crías que no lo tienen.',
    permisos: ['ganaderia.animales.editar'],
    singular: 'arete puesto',
    plural: 'aretes puestos',
  },
  {
    valor: 'destete',
    texto: 'Destete',
    ayuda: 'Destetar crías, con su peso si se pesan.',
    permisos: ['ganaderia.reproduccion.crear'],
    singular: 'cría destetada',
    plural: 'crías destetadas',
  },
];

const DE_REPRODUCCION: ReadonlySet<ActividadDeManga> = new Set(['servicios', 'palpacion', 'destete']);

/** El destete de la manga es cría por cría: en cerdos se desteta la camada, fuera de la manga. */
const rasgoDe = (actividad: ActividadDeManga) => (actividad === 'destete' ? 'porCria' : 'reproduccion');

/**
 * Las actividades que el usuario puede hacer, en el orden de la lista; las de reproducción, solo si la empresa maneja
 * alguna especie cuya reproducción se lleva.
 */
export const actividadesDisponibles = (
  puede: (permiso: string) => boolean,
  especies: readonly Especie[] = ESPECIES_POR_OMISION,
): DefinicionDeActividad[] =>
  ACTIVIDADES_DE_MANGA.filter(
    (actividad) =>
      actividad.permisos.every(puede) &&
      (!DE_REPRODUCCION.has(actividad.valor) || algunaTiene(especies, rasgoDe(actividad.valor))),
  );

/** La definición de una actividad (la de pesaje si la jornada es de otra cosa, como la sanidad). */
export const definicionDe = (actividad: ActividadDeJornada): DefinicionDeActividad =>
  ACTIVIDADES_DE_MANGA.find((definicion) => definicion.valor === actividad) ??
  (ACTIVIDADES_DE_MANGA[0] as DefinicionDeActividad);

/** Si la jornada es de una actividad que esta pantalla sabe capturar. */
export const esActividadDeManga = (actividad: ActividadDeJornada): actividad is ActividadDeManga =>
  ACTIVIDADES_DE_MANGA.some((definicion) => definicion.valor === actividad);

/** Elegir al animal tocando una lista (crías) en vez de escribir su arete. */
export const eligeDeUnaLista = (actividad: ActividadDeJornada): boolean =>
  actividad === 'aretear' || actividad === 'destete';

/** Cuántos registros se hicieron, dicho con el nombre de la actividad: «3 servicios». */
export function textoDeCantidad(actividad: ActividadDeJornada, cantidad: number): string {
  const { singular, plural } = definicionDe(actividad);
  return `${cantidad} ${cantidad === 1 ? singular : plural}`;
}

/** Lo que se avisa bajo la lista cuando lo registrado no se puede deshacer desde la manga. */
export const notaDeDeshacer = (actividad: ActividadDeJornada): string =>
  actividad === 'destete' || actividad === 'aretear' ? 'Un destete o un arete se corrige en la ficha del animal.' : '';
