import type { ReglasDeTerminacion } from '../../dominio/inamovilidad-al-terminar.js';
import type { EstadoDeInscripcion } from '../../dominio/datos-patronales.js';
import type { Periodicidad } from '../../dominio/datos-de-puesto.js';
import type { CasoDeEmbargoAnterior } from '../../dominio/avisos-de-trabajador.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';

/** Lo que Planilla necesita saber de la persona (tercero) de un trabajador. Lee bajo la seguridad por cuenta. */
export interface TerceroParaTrabajador {
  id: string;
  nombre: string;
  nombres: string | null;
  apellidos: string | null;
  esIndividual: boolean;
  activo: boolean;
  tieneDpi: boolean;
  /** Tiene NIT que no es «CF» (consumidor final). */
  tieneNit: boolean;
}

export interface ConsultasDeTerceros {
  /** @throws RecursoNoEncontrado si no existe o es de otra cuenta. */
  obtener(terceroId: string): Promise<TerceroParaTrabajador>;
}

/** Datos de una localidad o un grupo de pago que decide si se pueden usar. */
export interface UbicacionLeida {
  activa: boolean;
  /** Solo un grupo: la localidad a la que se limita, si la tiene. */
  localidadId: string | null;
  /** Solo una localidad: su departamento (de él sale la circunscripción del salario mínimo); `null` si no lo tiene. */
  departamentoCodigo: string | null;
  /** Solo un grupo: cada cuánto se paga. */
  periodicidad: Periodicidad | null;
}

/** Revisa que la localidad y el grupo existan, sean visibles para quien pide y estén activos (RLS limita lo que se ve). */
export interface ConsultasDeUbicacion {
  localidad(localidadId: string): Promise<UbicacionLeida | null>;
  grupo(grupoDePagoId: string): Promise<UbicacionLeida | null>;
}

/**
 * Lo que depende de los recibos y las planillas. Los disparadores hermanos de la base (`0011`) cuidan lo mismo aunque
 * alguien se salte el caso de uso.
 */
export interface UsoDePlanilla {
  trabajadorConRecibos(trabajadorId: string): Promise<boolean>;
  /** ¿Tiene la persona saldo inicial cargado? Quitarlo exige la carga abierta y deja su auditoría (§29). */
  trabajadorConSaldoInicial(trabajadorId: string): Promise<boolean>;
  condicionConRecibos(condicionId: string): Promise<boolean>;
  /** ¿Hay una planilla aprobada del grupo cuyo período incluya la fecha? (la aplicación retroactiva va con una complementaria). */
  periodoAprobadoDelGrupo(grupoDePagoId: string, fecha: string): Promise<boolean>;
  /** ¿Hay planillas posteriores a la fecha con esta persona? (impide anular la terminación de su relación). */
  planillaPosterior(trabajadorId: string, fecha: string): Promise<boolean>;
  /**
   * ¿Tiene la relación un recibo de finiquito vigente pagado (o sin pago)? De ello depende si una recontratación corta la
   * antigüedad (§23.7.4, condición 2). Sin finiquito, no.
   */
  finiquitoPagadoDe(relacionId: string): Promise<boolean>;
  /** ¿La relación tiene un finiquito vigente en una planilla no anulada? Mientras lo tenga no se reabre ni se corrige su fecha. */
  finiquitoVigenteDe(relacionId: string): Promise<boolean>;
  /**
   * Los casos de embargo de una relación anterior (a la que empezó en `relacionVigenteDesde`): `vigente` (se retiene
   * también en la relación nueva) y `terminado_con_saldo` (terminó con la relación y quedó saldo sin cubrir). Vacío si no
   * hay ninguno. Es un aviso, no una reactivación (PL-8f, decisión 4 y cuarta revisión).
   */
  embargoDeUnaRelacionAnterior(trabajadorId: string, relacionVigenteDesde: string): Promise<CasoDeEmbargoAnterior[]>;
  /** De esas personas, las que tienen novedades vigentes posteriores a la fecha (alguien que siguió trabajando no se termina). */
  trabajadoresConNovedadesDespuesDe(trabajadorIds: string[], fecha: string): Promise<string[]>;
}

/** Las reglas de la empresa que afectan al alta (`planilla.trabajadores.permitir_sin_igss`). */
export interface PoliticaDeTrabajadores {
  permitirSinIgss(contexto: ContextoEmpresa): Promise<boolean>;
  /**
   * Los días de hueco entre dos relaciones de temporada que no cortan la antigüedad (el mayor entre la cifra de la empresa
   * y el tope de la instalación); `null` mientras no haya cifra: entonces el hueco no se evalúa.
   */
  diasDeHuecoQueNoCortan(contexto: ContextoEmpresa): Promise<number | null>;
  /** La modalidad que el alta rápida propone a un puesto temporal sin tipo de contrato (`planilla.contratos.modalidad_temporal_predeterminada`). */
  modalidadTemporalPredeterminada(contexto: ContextoEmpresa): Promise<'hecho' | 'fecha'>;
  /** Los días después de la fecha de fin que la empresa se da para pagar el finiquito (`planilla.finiquito.dias_para_pagar`). */
  diasParaPagarElFiniquito(contexto: ContextoEmpresa): Promise<number>;
  /** ¿La empresa liquida en Arrancar? (`planilla.finiquito.habilitado`). */
  finiquitoHabilitado(contexto: ContextoEmpresa): Promise<boolean>;
  /** Lo que la empresa decidió para terminar a personas con protección registrada (`planilla.terminacion.*`). */
  reglasDeTerminacion(contexto: ContextoEmpresa): Promise<ReglasDeTerminacion>;
}

/** Una persona que el alta rápida pide registrar en Terceros (sin papel de cliente ni de proveedor). */
export interface PersonaARegistrar {
  nombres: string;
  apellidos: string;
  dpi: string | null;
  nit: string | null;
}

/** Lo que responde Terceros por cada persona, en el mismo orden. */
export interface PersonaRegistrada {
  terceroId: string;
  creado: boolean;
  nombre: string;
}

/** Registra personas en Terceros por la orden del mediador (`terceros.registrar_personas_individuales`), en la transacción en curso. */
export interface RegistroDePersonas {
  registrar(operador: Operador, personas: PersonaARegistrar[]): Promise<PersonaRegistrada[]>;
}

/** Si la empresa cotiza al IGSS (inscrita o en trámite): de ello depende si el alta rápida con DPI queda afiliada. */
export interface ConsultaDeInscripcion {
  cotizaIgss(): Promise<boolean>;
  /** El estado de la inscripción; sin datos patronales, `no_inscrita`. */
  estado(): Promise<EstadoDeInscripcion>;
}
