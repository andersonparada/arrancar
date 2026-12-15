import type { Especie } from './especies.js';

export const SEXOS = ['hembra', 'macho'] as const;
export type Sexo = (typeof SEXOS)[number];

/** Para qué se maneja el animal; lo decide el ganadero, con fecha (`docs/modulos/diseno-ganaderia.md` §3.2). */
export const PROPOSITOS = [
  'cria',
  'leche',
  'doble_proposito',
  'engorde',
  'trabajo',
  'reproductor',
  'descarte',
] as const;
export type Proposito = (typeof PROPOSITOS)[number];

/**
 * De dónde viene el animal. `nacimiento` lo pone el parto (GAN-6); `compra` lo pone la compra de ganado (GAN-9); el ganado
 * ajeno entra como `recibido_de_tercero` (§3.10).
 */
export const ORIGENES_DE_ANIMAL = [
  'inventario_inicial',
  'nacimiento',
  'compra',
  'otra',
  'recibido_de_tercero',
] as const;
export type OrigenDeAnimal = (typeof ORIGENES_DE_ANIMAL)[number];

/** Los orígenes que el usuario elige al dar de alta; el de ganado ajeno sale solo de la propiedad. */
export const ORIGENES_ELEGIBLES = ['inventario_inicial', 'otra'] as const;

/** `dado_de_baja` lo pone el paso de las bajas (GAN-9); la tabla ya lo admite para que el DIIO que ya existió se avise. */
export const ESTADOS_DEL_ANIMAL = ['en_hato', 'dado_de_baja'] as const;
export type EstadoDelAnimal = (typeof ESTADOS_DEL_ANIMAL)[number];

/** Arete y DIIO: lo que identifica al animal; solo cambian con un cambio de identificación. */
export interface IdentificacionDelAnimal {
  arete: string | null;
  diio: string | null;
}

/** Lo que describe al animal y que el usuario puede corregir sin que cambie su historia. */
export interface DescripcionDelAnimal {
  nombre: string | null;
  razaId: string | null;
  detalleDeRaza: string | null;
  madreId: string | null;
  padreId: string | null;
  padreExterno: string | null;
  registroGenealogico: string | null;
  observaciones: string | null;
}

/** Lo que fija la categoría y el movimiento del hato: cambiarlo se audita como corrección. */
export interface DatosDeControlDelAnimal {
  especie: Especie;
  sexo: Sexo;
  castrado: boolean;
  fechaDeNacimiento: string | null;
  nacimientoEstimado: boolean;
  fechaDeAlta: string;
  detalleDeOrigen: string | null;
}

/** Las copias de lo vigente en los historiales: las escribe solo el caso de uso que cambia el historial. */
export interface CopiasDelAnimal {
  proposito: Proposito;
  categoria: string;
  localidadId: string;
  parcelaId: string | null;
  propiedad: Propiedad;
}

export const PROPIEDADES = ['propio', 'de_tercero', 'en_sociedad'] as const;
export type Propiedad = (typeof PROPIEDADES)[number];

export interface DatosDelAnimal extends IdentificacionDelAnimal, DescripcionDelAnimal, DatosDeControlDelAnimal {}

export interface PropiedadesDelAnimal extends DatosDelAnimal, CopiasDelAnimal {
  origen: OrigenDeAnimal;
  estado: EstadoDelAnimal;
}
