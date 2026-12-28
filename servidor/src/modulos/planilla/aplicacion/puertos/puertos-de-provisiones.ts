import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import type { MovimientoDeProvision, TipoDeProvision } from '../../dominio/provisiones/movimiento-de-provision.js';

/** Lo que la empresa decidió sobre cómo Planilla le pasa sus hechos a Contabilidad (`planilla.contabilidad.*`). */
export interface PoliticaContable {
  detalleDeProvisiones: 'por_trabajador' | 'por_rol';
  detalleDeSueldosPorPagar: 'por_trabajador' | 'agregado';
  /** El valor vigente en la fecha de devengo que se preguntó (o el configurado hoy, sin fecha). */
  registrarProvisiones: boolean;
  especieConIva: 'segun_regimen' | 'si' | 'no';
  ventajaEconomica: 'no_asentar' | 'asentar_contra_rol';
  separarNoDeducibles: boolean;
  liberacionEnProduccion: 'recuperacion' | 'por_asignar';
  /** La empresa indemniza siempre por voluntad, reglamento o pacto: su provisión nunca se libera al terminar. */
  indemnizacionEnTodaTerminacion: boolean;
}

export interface PoliticasContables {
  /** Con `fecha`, `registrarProvisiones` es el vigente ese día (cambia desde el mes siguiente al cambio); sin ella, el de hoy. */
  leer(contexto: ContextoEmpresa, fecha?: string): Promise<PoliticaContable>;
}

/** Las variables contables cuyos cambios se guardan con la fecha desde la que rigen. */
export type VariableConVigencia = 'registrar_provisiones' | 'separar_no_deducibles';

/** Un cambio de una variable contable (su valor efectivo de antes y de después) y desde cuándo rige. */
export interface VigenciaDeProvisiones {
  variable: VariableConVigencia;
  rigeDesde: string;
  registrar: boolean;
  anterior: boolean;
}

/** Los cambios de las variables contables; `registrar_provisiones` rige desde el día 1 del mes siguiente. */
export interface VigenciasDeProvisiones {
  /**
   * Registra el cambio con la fecha de hoy (Guatemala): `registrar_provisiones` rige desde el primer día del mes
   * siguiente y `separar_no_deducibles`, desde hoy.
   */
  agregarCambio(cambio: { variable: VariableConVigencia; registrar: boolean; anterior: boolean }): Promise<void>;
  /** De la más antigua a la más reciente. */
  listar(): Promise<VigenciaDeProvisiones[]>;
}

/** Lo que pide el saldo de provisión: por relación (o todas), a una fecha. */
export interface ConsultaDeSaldos {
  /** Sin ellas, todas las relaciones de la empresa. */
  relacionIds?: readonly string[];
  al: string;
  /** Cierre del período de cómputo del aguinaldo y del Bono 14: el devengo posterior (después de ese día) no cuenta. */
  cortes?: { aguinaldo: string; bono14: string };
  /** El saldo de toda la cadena de antigüedad de la relación pedida. */
  cadena?: boolean;
  /** Solo lo que Contabilidad registró. */
  soloContables?: boolean;
}

/** El saldo acreedor de una provisión de una relación a una fecha, con lo que la relación dice de sí misma. */
export interface SaldoDeProvision {
  relacionId: string;
  trabajadorId: string;
  terceroId: string;
  tipo: TipoDeProvision;
  saldoCentavos: number;
  antiguedadDesde: string;
  fechaDeFin: string | null;
  causaDeFin: string | null;
  tipoDeContrato: 'indefinido' | 'plazo_fijo' | 'obra_determinada';
  miembrosDeLaCadena: number;
  /** Ya tuvo cargos de este tipo (algo pagado contra la provisión). */
  conCargos: boolean;
  conFiniquito: boolean;
  /** Lo devengado en el período cerrado del aguinaldo o del Bono 14 (en los demás tipos, cero). */
  devengadoDelPeriodoCentavos: number;
  /** Lo cargado de ese período después de su cierre. */
  pagadoDelPeriodoCentavos: number;
}

/** Un movimiento guardado de una planilla, para devolver al anularla y para repartir sus cargos. */
export interface MovimientoGuardado extends MovimientoDeProvision {
  reversa: boolean;
  contable: boolean;
  fecha: string;
}

/** Los movimientos de una planilla que se agregan al registro. */
export interface MovimientoPorAgregar extends MovimientoDeProvision {
  /** Contabilidad lo registró; en falso solo cuenta para el cómputo del finiquito. */
  contable: boolean;
  /** Su fecha, si no es la de devengo de la planilla (la parte del período cerrado de una planilla que cruza el cierre). */
  fecha?: string;
}

/**
 * El registro de lo que cada planilla aprobada hizo con las provisiones de una relación (PL-CT). Solo se agrega: la
 * anulación agrega la reversa de lo guardado, sin recalcular.
 */
export interface RepositorioDeProvisiones {
  /** El saldo acreedor por relación y tipo: saldo inicial más devengos, menos cargos y liberaciones. Sin saldos en cero. */
  saldos(consulta: ConsultaDeSaldos): Promise<SaldoDeProvision[]>;
  /** Bloquea las relaciones (una transacción por vez calcula su cargo) y devuelve sus saldos. */
  saldosBloqueando(consulta: ConsultaDeSaldos & { relacionIds: readonly string[] }): Promise<SaldoDeProvision[]>;
  /** Todos los saldos de la empresa a una fecha (para Contabilidad: apertura y cuadratura). */
  saldosDeLaEmpresa(al: string, opciones?: { soloContables?: boolean }): Promise<SaldoDeProvision[]>;
  agregar(datos: { planillaId: string; fecha: string }, movimientos: readonly MovimientoPorAgregar[]): Promise<void>;
  /** Lo que la planilla guardó al aprobarse (sin las reversas). */
  deLaPlanilla(planillaId: string): Promise<MovimientoGuardado[]>;
  /** Agrega la reversa de todo lo guardado por la planilla, con la fecha de devengo del original. */
  reversar(planillaId: string): Promise<void>;
  /** El id del concepto de sistema que provisiona cada tipo. */
  conceptosDeProvision(): Promise<Map<TipoDeProvision, string>>;
}

/** Lo que Planilla ofrece a Contabilidad para enlazar: sus conceptos y las localidades. */
export interface ConsultasParaContabilidad {
  conceptosParaEnlazar(naturalezas?: readonly string[]): Promise<{ id: string; nombre: string; activo: boolean }[]>;
  localidadesParaEnlazar(): Promise<{ id: string; nombre: string; activo: boolean }[]>;
  /** Cuántas líneas de retención a terceros de planillas aprobadas, hasta esa fecha, no dicen a quién se entregan (A4). */
  retencionesSinBeneficiario(al: string): Promise<number>;
  /** Cuántas personas y días de goce «con su sueldo» hay hasta esa fecha: todavía no cargan la provisión. */
  vacacionesConSuSueldo(al: string): Promise<{ personas: number; dias: number }>;
  /** El nombre para mostrar de los trabajadores cuya ficha ve el usuario (RLS por alcance), por id de tercero. */
  nombresDeTrabajadoresALaVista(terceroIds: readonly string[]): Promise<Map<string, string>>;
}

/** Si quien pregunta puede ver las fichas de los trabajadores, con su nombre y la causa de su salida. */
export interface PermisoDeVerFichas {
  puedeVer(operador: Operador): Promise<boolean>;
}

/** El régimen de IVA de la empresa en una fecha: `null` si no se puede leer (Compras apagado o sin datos fiscales). */
export interface RegimenDeIvaDeLaEmpresa {
  regimenIva(operador: ContextoEmpresa, fecha: string): Promise<string | null>;
}
