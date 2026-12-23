import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import type { Cuadrilla, CuadrillaId } from '../../dominio/cuadrillas/cuadrilla.js';
import type { JornadaDeCuadrilla, JornadaId } from '../../dominio/cuadrillas/jornada-de-cuadrilla.js';
import type { ConceptoDeNovedad } from '../../dominio/reglas-de-novedad.js';
import type { CuadrillaDto, FiltroDeCuadrillas } from '../dto/cuadrilla.dto.js';
import type {
  AsistenteDeJornadaDto,
  FiltroDeJornadas,
  JornadaDeCuadrillaDto,
  OpcionesDeJornada,
} from '../dto/jornada-de-cuadrilla.dto.js';

/** La seguridad por empresa, localidad y grupo (RLS) limita lo que se ve. */
export interface RepositorioDeCuadrillas {
  buscar(id: CuadrillaId): Promise<Cuadrilla | null>;
  agregar(cuadrilla: Cuadrilla): Promise<void>;
  guardar(cuadrilla: Cuadrilla): Promise<void>;
  /** La llave impide eliminar la que ya tuvo jornadas. */
  eliminar(id: CuadrillaId): Promise<void>;
}

/** Las fechas de las jornadas vigentes de una cuadrilla que el usuario ve. */
export interface ResumenDeJornadas {
  primera: string | null;
  ultima: string | null;
  sinRepartir: number;
  total: number;
}

export interface ConsultasDeCuadrillas {
  listar(filtro: FiltroDeCuadrillas): Promise<CuadrillaDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el usuario no la ve. */
  obtener(cuadrillaId: string): Promise<CuadrillaDto>;
  resumenDeJornadas(cuadrillaId: string): Promise<ResumenDeJornadas>;
}

/** Lo que una cuadrilla referencia y hay que revisar antes de guardarla. */
export interface ReferenciasDeCuadrilla {
  concepto(conceptoId: string): Promise<ConceptoDeNovedad | null>;
  /** `null` si no existe. */
  puesto(puestoId: string): Promise<{ activo: boolean } | null>;
  tieneRelacionVigente(trabajadorId: string, fecha: string): Promise<boolean>;
  esContratistaActivo(terceroId: string): Promise<boolean>;
}

export interface RepositorioDeJornadas {
  buscar(id: JornadaId): Promise<JornadaDeCuadrilla | null>;
  /** Con la fila bloqueada: dos personas no cambian la misma jornada a la vez. */
  buscarParaCambiar(id: JornadaId): Promise<JornadaDeCuadrilla | null>;
  agregar(jornada: JornadaDeCuadrilla): Promise<void>;
  /** Solo lo que una jornada deja cambiar (§39.8). */
  guardar(jornada: JornadaDeCuadrilla): Promise<void>;
  vigentesDesde(cuadrillaId: string, fecha: string): Promise<JornadaDeCuadrilla[]>;
}

export type PlanillaDeLaFecha = { grupoDePagoId: string; estado: string };
export type RepartoEnPlanilla = 'libre' | 'calculada' | 'cerrada';

export interface ConsultasDeJornadas {
  listar(filtro: FiltroDeJornadas): Promise<JornadaDeCuadrillaDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el usuario no la ve. */
  obtener(jornadaId: string): Promise<JornadaDeCuadrillaDto>;
  asistentes(jornadaId: string): Promise<AsistenteDeJornadaDto[]>;
  opciones(): Promise<Pick<OpcionesDeJornada, 'cuadrillas' | 'localidades'>>;
  hayOtraEnLaFecha(cuadrillaId: string, fecha: string, sinEsta: string): Promise<boolean>;
  /** Con la planilla bloqueada para compartir: espera a quien la esté calculando o aprobando. */
  planillasDeLaFecha(grupos: string[], fecha: string): Promise<PlanillaDeLaFecha[]>;
  repartosEnPlanilla(jornadaIds: string[]): Promise<Map<string, RepartoEnPlanilla>>;
}

/** La configuración de las cuadrillas (§39.9). */
export interface PoliticasDeCuadrillas {
  encargadoObligatorio(operador: ContextoEmpresa): Promise<boolean>;
  jornadasEnOtraLocalidad(operador: ContextoEmpresa): Promise<boolean>;
  personasDeOtroGrupo(operador: ContextoEmpresa): Promise<'avisar' | 'rechazar'>;
  repartoDeUnidades(operador: ContextoEmpresa): Promise<'partes_iguales' | 'segun_jornales'>;
  mixtoConTareas(operador: ContextoEmpresa): Promise<'tarea' | 'dia_y_tarea'>;
  altasConJornadasAnteriores(operador: ContextoEmpresa): Promise<'avisar' | 'bloquear'>;
  /** `null`: la empresa no quiere el aviso. */
  diasParaAvisarJornadaAntigua(operador: ContextoEmpresa): Promise<number | null>;
}
