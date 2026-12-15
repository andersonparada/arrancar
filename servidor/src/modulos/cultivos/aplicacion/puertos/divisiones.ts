import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { DivisionDeCiclo, DivisionId, PoliticaDeCostoTardio } from '../../dominio/division-de-ciclo.js';
import type { RebajaDePresupuesto } from '../../dominio/rebaja-de-presupuesto.js';
import type { CostoDeRubro } from '../../dominio/traslado-de-costos.js';
import type { DivisionDto, FiltrosDeDivisiones } from '../dto/division.dto.js';

/** Guarda y recupera las divisiones. La seguridad por empresa y localidad (RLS) limita lo que se ve. */
export interface RepositorioDeDivisiones {
  /** La división con sus renglones y su fila bloqueada hasta el fin de la transacción. */
  buscarBloqueando(id: DivisionId): Promise<DivisionDeCiclo | null>;
  /** Si el origen tiene otra división vigente más reciente que esta (se deshacen en orden inverso). */
  hayPosterior(division: DivisionDeCiclo): Promise<boolean>;
  /** Guarda la división y sus renglones. */
  agregar(division: DivisionDeCiclo): Promise<void>;
  /** Guarda lo que la división le rebajó al presupuesto del origen. */
  agregarRebajas(division: DivisionDeCiclo, rebajas: readonly RebajaDePresupuesto[]): Promise<void>;
  /** Lo que la división le rebajó al presupuesto del origen. */
  rebajasDe(id: DivisionId): Promise<RebajaDePresupuesto[]>;
  /** Guarda la anulación (lo único que cambia de una división registrada). */
  guardarAnulacion(division: DivisionDeCiclo): Promise<void>;
}

/** Lecturas para pantallas, con el dinero completo (todas exigen `costos.ver`). */
export interface ConsultasDeDivisiones {
  listar(filtros: FiltrosDeDivisiones): Promise<DivisionDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el operador no la ve. */
  obtener(divisionId: string): Promise<DivisionDto>;
}

/** Lo que la división lee del auxiliar de costos de un ciclo. */
export interface CostosParaDividir {
  /** La fecha de la última fila del auxiliar del ciclo, o nulo si no tiene. */
  ultimaFecha(cicloId: string): Promise<string | null>;
  /** Si el ciclo tiene cosechas vigentes (filas de cosecha sin anular). */
  hayCosechas(cicloId: string): Promise<boolean>;
  /** El costo acumulado de cada rubro (solo cargos, con sus reversas y traslados), en orden estable. */
  acumuladoPorRubro(cicloId: string): Promise<CostoDeRubro[]>;
  /**
   * Si el ciclo nuevo ya tiene algo más que la fila del traslado de esta división: filas del auxiliar, labores,
   * aplicaciones o asignaciones.
   */
  tieneMovimientosPropios(cicloId: string, divisionId: string): Promise<boolean>;
}

/** La política con que se tratan los costos tardíos de las divisiones nuevas (`cultivos.divisiones.costo_anterior_a_la_division`). */
export interface ConfiguracionDeDivisiones {
  politicaDeCostoTardio(operador: Operador): Promise<PoliticaDeCostoTardio>;
}
