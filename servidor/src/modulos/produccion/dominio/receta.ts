import { RecetaInactiva } from './errores.js';

export type SeHace = 'por_lote' | 'al_vender';

export interface DatosDeReceta {
  articuloId: string;
  nombre: string;
  seHace: SeHace;
}

export interface Receta extends DatosDeReceta {
  id: string;
  copiadaDeId: string | null;
  activa: boolean;
}

export interface ArticuloDeRenglon {
  articuloId: string;
  /** Neta, por cada vez, en `unidadId`. */
  cantidad: string;
  unidadId: string;
  mermaPorcentaje: string;
  principal: boolean;
}

export interface Renglon {
  /** Se asigna al guardar. */
  id?: string;
  nombre: string;
  veces: number;
  seEligeAlVender: boolean;
  sePuedeQuitar: boolean;
  articulos: ArticuloDeRenglon[];
}

export interface DatosDeVersion {
  rendimiento: string;
  unidadId: string;
  manoDeObra: string;
  gastosIndirectos: string;
  diasDeVida: number | null;
  preparacion: string | null;
  renglones: Renglon[];
}

export type EstadoDeVersion = 'borrador' | 'publicada';

export interface Version extends DatosDeVersion {
  id: string;
  recetaId: string;
  numero: number;
  estado: EstadoDeVersion;
  vigenteDesde: string | null;
}

export function exigirActiva({ activa }: Receta): void {
  if (!activa) throw new RecetaInactiva();
}

/** La publicada que rige en una fecha: la última con `vigenteDesde` anterior o igual. */
export function versionVigente(versiones: readonly Version[], fecha: string): Version | null {
  const vigentes = versiones.filter((v) => v.estado === 'publicada' && v.vigenteDesde! <= fecha);
  return vigentes.sort((a, b) => b.vigenteDesde!.localeCompare(a.vigenteDesde!))[0] ?? null;
}

export const borradorDe = (versiones: readonly Version[]): Version | null =>
  versiones.find((version) => version.estado === 'borrador') ?? null;

export const ultimaPublicada = (versiones: readonly Version[]): Version | null =>
  versionVigente(versiones, '9999-12-31');
