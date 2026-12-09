import type { CultivoDto } from './cultivo.dto.js';
import type { DestinoDto } from './destino.dto.js';
import type { RubroDto } from './rubro.dto.js';
import type { TipoDeLaborDto } from './tipo-de-labor.dto.js';
import type { VariedadConCultivoDto } from './variedad.dto.js';

/** Una localidad activa que se puede elegir para sembrar. */
export interface LocalidadParaElegirDto {
  id: string;
  nombre: string;
}

/** Lo que Cultivos necesita de una parcela activa para sembrarla; `localidadId` es la localidad que la contiene. */
export interface ParcelaParaSembrarDto {
  id: string;
  codigo: string;
  nombre: string;
  localidadId: string;
  superficieUtilM2: string | null;
  activo: boolean;
}

/**
 * Lo que las ventanas de Cultivos ofrecen para elegir sin pedir los permisos de Parcelas ni de los catálogos de
 * Cultivos; lo que quien llama no necesita va vacío.
 */
export interface CatalogosDeCultivosDto {
  localidades: LocalidadParaElegirDto[];
  parcelas: ParcelaParaSembrarDto[];
  cultivos: CultivoDto[];
  variedades: VariedadConCultivoDto[];
  destinos: DestinoDto[];
  rubros: RubroDto[];
  tiposDeLabor: TipoDeLaborDto[];
}
