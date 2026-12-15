import type {
  AnimalEnRetiroDto,
  AplicacionDto,
  FiltroDeAplicaciones,
  FiltroDeEnRetiro,
  RetiroDeCarneVigenteDto,
  RetiroDeLecheVigenteDto,
} from '../dto/aplicacion-sanitaria.dto.js';

/** Lecturas de aplicaciones para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasAplicaciones {
  /** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
  obtener(aplicacionId: string): Promise<AplicacionDto>;
  /** De la más reciente a la más antigua. */
  listar(filtro: FiltroDeAplicaciones): Promise<AplicacionDto[]>;
  /** Todas las aplicaciones de una jornada, sin tope de filas (para llevarlas con la jornada al eliminarla). */
  deLaJornada(jornadaId: string): Promise<AplicacionDto[]>;
  /** Las aplicaciones de un animal, de la más reciente a la más antigua. */
  delAnimal(animalId: string): Promise<AplicacionDto[]>;
  /** Los animales con retiro vigente a `hoy` (las aplicaciones anuladas no cuentan). */
  enRetiro(hoy: string, filtro: FiltroDeEnRetiro): Promise<AnimalEnRetiroDto[]>;
  /** El retiro de leche que más dura entre las aplicaciones vigentes del animal hechas hasta `fecha` y que aún cubren `fecha`. */
  retiroDeLeche(animalId: string, fecha: string): Promise<RetiroDeLecheVigenteDto | null>;
  /** El retiro de carne que más dura entre las aplicaciones vigentes del animal hechas hasta `fecha` y que aún cubren `fecha`. */
  retiroDeCarne(animalId: string, fecha: string): Promise<RetiroDeCarneVigenteDto | null>;
}
