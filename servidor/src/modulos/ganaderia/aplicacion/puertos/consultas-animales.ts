import type { AnimalAnteriorDto, AnimalDto, FichaDeAnimalDto, FiltroDeAnimales } from '../dto/animal.dto.js';

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasAnimales {
  listar(filtro: FiltroDeAnimales): Promise<AnimalDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de una finca que el operador ve. */
  obtener(animalId: string): Promise<AnimalDto>;
  /** @throws RecursoNoEncontrado si no existe o no es de una finca que el operador ve. */
  ficha(animalId: string): Promise<FichaDeAnimalDto>;
  /** El fierro más reciente de cada animal (nombre del propio o texto del ajeno), por id de animal; solo para el Excel. */
  fierrosMasRecientes(): Promise<Record<string, string>>;
  /** Los animales que ya salieron del hato con ese DIIO, entre los que el operador ve. */
  animalesAnterioresConDiio(diio: string): Promise<AnimalAnteriorDto[]>;
}
