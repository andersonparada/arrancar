import type { VariedadConCultivoDto, VariedadDto } from '../dto/variedad.dto.js';

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasVariedades {
  /** @throws RecursoNoEncontrado si el cultivo no existe o no es de la empresa. */
  listarDeCultivo(cultivoId: string): Promise<VariedadDto[]>;
  /** Las variedades de todos los cultivos de la empresa, con el nombre de su cultivo (para exportar). */
  listarTodas(): Promise<VariedadConCultivoDto[]>;
  /** @throws RecursoNoEncontrado si no existe, no es de la empresa o no es de ese cultivo. */
  obtener(cultivoId: string, variedadId: string): Promise<VariedadDto>;
  /** @throws RecursoNoEncontrado si el cultivo no existe o no es de la empresa. */
  exigirCultivo(cultivoId: string): Promise<void>;
}
