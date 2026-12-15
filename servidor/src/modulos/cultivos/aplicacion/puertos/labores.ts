import type { Labor, LaborId } from '../../dominio/labor.js';
import type { CamposRecientesDto, CostosDelAuxiliarDto, FiltrosDeLabores, LaborDto } from '../dto/labor.dto.js';

/** Guarda y recupera las labores. La seguridad por empresa y localidad (RLS) limita lo que se ve. */
export interface RepositorioDeLabores {
  /** La labor con su fila bloqueada hasta el fin de la transacción. */
  buscarBloqueando(id: LaborId): Promise<Labor | null>;
  /** Guarda la labor y su detalle. */
  agregar(labor: Labor): Promise<void>;
  /** Guarda la anulación (lo único que cambia de una labor registrada). */
  guardarAnulacion(labor: Labor): Promise<void>;
}

/** Lecturas para pantallas: devuelven datos planos con el dinero completo (el caso de uso lo recorta). */
export interface ConsultasDeLabores {
  listar(filtros: FiltrosDeLabores): Promise<LaborDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el operador no la ve. */
  obtener(laborId: string): Promise<LaborDto>;
  /** Los ciclos abiertos y los tipos de labor que el usuario registró en los últimos 30 días. */
  recientes(usuarioId: string): Promise<CamposRecientesDto>;
}

export interface TipoDeLaborParaLabor {
  rubroId: string;
  activo: boolean;
}

export interface JornaleroParaLabor {
  nombre: string;
  dpi: string | null;
  afiliadoIgss: boolean;
  activo: boolean;
}

/** Lo que una labor comprueba de otros registros de la empresa (siempre por su RLS). */
export interface ReferenciasDeLabores {
  tipoDeLabor(tipoDeLaborId: string): Promise<TipoDeLaborParaLabor | null>;
  rubroActivo(rubroId: string): Promise<boolean>;
  jornalero(jornaleroId: string): Promise<JornaleroParaLabor | null>;
  activoFijoExiste(activoFijoId: string): Promise<boolean>;
}

/** Lo que la empresa configuró para sus jornales (`cultivos.jornales.*`); los factores en centésimas de por ciento. */
export interface ParametrosDeJornalesDeLaEmpresa {
  tarifaCentavos: number | null;
  bonificacionCentavos: number | null;
  factorDePrestaciones: number;
  factorDeCuotasPatronales: number;
  salarioMinimoCentavos: number | null;
}

export interface ConfiguracionDeJornales {
  obtener(operador: { cuentaId: string; empresaId: string }): Promise<ParametrosDeJornalesDeLaEmpresa>;
}

/** La fecha de inicio de la empresa (su carga inicial, que vive en Empresas); `null` si todavía no la tiene. */
export interface FechaDeInicioDeLaEmpresa {
  obtener(operador: { cuentaId: string; empresaId: string }): Promise<string | null>;
}

/** Una fila nueva del auxiliar de costos. */
export interface FilaNuevaDelAuxiliar {
  empresaId: string;
  cicloId: string;
  localidadId: string;
  fecha: string;
  /** La fecha del hecho que causa la fila; si falta, el auxiliar la deduce (la de la fila, o la de su original en una reversa). */
  fechaDelHecho?: string;
  rubroId: string | null;
  origen: string;
  origenId: string;
  /** Con signo, en centavos. */
  montoCentavos: number;
  esReversa: boolean;
  parcelaId: string | null;
}

/** El auxiliar de costos del ciclo: una fila por cada efecto, que nunca se cambia ni se borra. */
export interface AuxiliarDeCostos {
  agregar(fila: FilaNuevaDelAuxiliar): Promise<void>;
  /** @throws RecursoNoEncontrado si el ciclo no existe o el operador no lo ve. */
  deCiclo(cicloId: string): Promise<CostosDelAuxiliarDto>;
  /** La fecha del primer costo vigente (sin su reversa) del ciclo, sin contar la renta en especie; nulo si no tiene. */
  primerCostoVigente(cicloId: string): Promise<string | null>;
}
