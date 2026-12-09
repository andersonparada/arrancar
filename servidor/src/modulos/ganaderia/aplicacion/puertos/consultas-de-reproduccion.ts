import type { Lactancia } from '../../dominio/lactancia.js';
import type {
  DiagnosticoDto,
  FiltroDeEventosDeReproduccion,
  FiltroDePartos,
  PartoDto,
  ServicioDto,
} from '../dto/reproduccion.dto.js';

/** Lecturas de servicios para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasDeServicios {
  /** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
  obtener(servicioId: string): Promise<ServicioDto>;
  /** Del más reciente al más antiguo. */
  listar(filtro: FiltroDeEventosDeReproduccion): Promise<ServicioDto[]>;
  /** Todos los servicios de una jornada, sin tope de filas (para llevarlos con la jornada al eliminarla). */
  deLaJornada(jornadaId: string): Promise<ServicioDto[]>;
  /** Los servicios de la hembra, del más antiguo al más reciente. */
  deLaHembra(hembraId: string): Promise<ServicioDto[]>;
}

/** Lecturas de diagnósticos para pantallas. */
export interface ConsultasDeDiagnosticos {
  /** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
  obtener(diagnosticoId: string): Promise<DiagnosticoDto>;
  listar(filtro: FiltroDeEventosDeReproduccion): Promise<DiagnosticoDto[]>;
  deLaJornada(jornadaId: string): Promise<DiagnosticoDto[]>;
  deLaHembra(hembraId: string): Promise<DiagnosticoDto[]>;
}

/** Lecturas de partos y de lactancias para pantallas. */
export interface ConsultasDePartos {
  /** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
  obtener(partoId: string): Promise<PartoDto>;
  listar(filtro: FiltroDePartos): Promise<PartoDto[]>;
  /** Los partos de la madre (vigentes y anulados), del más antiguo al más reciente. */
  deLaMadre(madreId: string): Promise<PartoDto[]>;
  /** Las lactancias de la hembra, de la más antigua a la más reciente. */
  lactanciasDeLaHembra(hembraId: string): Promise<Lactancia[]>;
}
