import type { FiltroDePesajes, PesajeDeLoteDto, PesajeDto } from '../dto/pesaje.dto.js';

/** Lecturas de pesajes para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasPesajes {
  /** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
  obtener(pesajeId: string): Promise<PesajeDto>;
  /** Del más reciente al más antiguo. */
  listar(filtro: FiltroDePesajes): Promise<PesajeDto[]>;
  /** Todos los pesajes de una jornada, sin tope de filas (para llevarlos con la jornada al eliminarla). */
  deLaJornada(jornadaId: string): Promise<PesajeDto[]>;
  /** Los pesajes de un animal, del más antiguo al más reciente. */
  delAnimal(animalId: string): Promise<PesajeDto[]>;
}

/** Lecturas de pesajes de lote. */
export interface ConsultasPesajesDeLote {
  /** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
  obtener(pesajeId: string): Promise<PesajeDeLoteDto>;
  /** Los pesajes del lote, del más antiguo al más reciente. */
  delLote(loteId: string): Promise<PesajeDeLoteDto[]>;
}
