import type { FiltroDeSuministros, SuministroDto } from '../dto/suministro.dto.js';

/** Lecturas de suministros para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasSuministros {
  /** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
  obtener(suministroId: string): Promise<SuministroDto>;
  /** Del más reciente al más antiguo. */
  listar(filtro: FiltroDeSuministros): Promise<SuministroDto[]>;
}
