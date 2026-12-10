import type { Plantacion, PlantacionId } from '../../dominio/plantacion.js';
import type { FilaDePlantacionDto, FiltrosDePlantaciones, PlantacionDto } from '../dto/plantacion.dto.js';
import type { ResultadoDeEliminarSinHistoria } from './repositorio-ciclos.js';

/** Guarda y recupera las plantaciones con sus parcelas. La seguridad por empresa y localidad (RLS) limita lo que se ve. */
export interface RepositorioPlantaciones {
  buscarBloqueando(id: PlantacionId): Promise<Plantacion | null>;
  buscarPorCodigo(codigo: string): Promise<Plantacion | null>;
  agregar(plantacion: Plantacion): Promise<void>;
  guardar(plantacion: Plantacion): Promise<void>;
  /**
   * Borra la plantación en formación, su ciclo de formación y sus parcelas con `cultivos.eliminar_plantacion`: la
   * aplicación no tiene `delete` sobre las plantaciones. La función revisa que no haya historia.
   */
  eliminarSinHistoria(id: PlantacionId): Promise<ResultadoDeEliminarSinHistoria>;
}

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasPlantaciones {
  listar(filtros: FiltrosDePlantaciones): Promise<PlantacionDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el operador no la ve. */
  obtener(plantacionId: string): Promise<PlantacionDto>;
  /** Una fila por parcela de cada plantación, para el Excel. */
  filasParaExcel(): Promise<FilaDePlantacionDto[]>;
}
