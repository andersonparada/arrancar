import type { ClaseDeDescuento } from '../../dominio/datos-de-descuento.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { RetencionesDeUnaPersona } from '../../dominio/embargos/retencion.js';

/** Lo que de una línea retenida se muestra y no cambia cuánto se puede pagar. */
export interface PresentacionDeLaLinea {
  trabajadorNombre: string | null;
  beneficiarioId: string | null;
  beneficiarioNombre: string | null;
  /** La referencia reservada `EMB-…` de un embargo. */
  referencia: string | null;
  localidadId: string;
  grupoDePagoId: string;
  /** El trabajador ya cobró el recibo del que salió. */
  cobrado: boolean;
  /** En ese recibo una pensión de alimentos no cupo entera. */
  alimentosSinCaber: boolean;
  /** El día en que se aprobó la planilla (Guatemala). */
  aprobadaEl: string;
  /** La orden de esta línea pidió más de lo que se retuvo. */
  noCupo: boolean;
  /** Las referencias de las órdenes a las que pasó parte de lo retenido. */
  reasignadoA?: string[];
  /** Alguna resolución favorece a otra orden y no a esta. */
  puedePasarse?: boolean;
  /** Consta un informe vigente al juzgado que cubre esta planilla. */
  informada: boolean;
}

/** Un pago vigente del que todavía no se anotó el comprobante del receptor. */
export interface PagoSinComprobante {
  pagoId: string;
  anio: number;
  numero: number;
  fecha: string;
  montoCentavos: number;
  deEmbargo: boolean;
  /** Tiene líneas que el alcance no deja ver. */
  incompleto: boolean;
}

export interface RetencionesLeidas {
  personas: RetencionesDeUnaPersona[];
  lineas: ReadonlyMap<string, PresentacionDeLaLinea>;
  /** Cuántas líneas hay de verdad detrás de cada beneficiario, se vean o no. */
  lineasPorBeneficiario: ReadonlyMap<string, number>;
}

/** Lee, en la transacción en curso, lo retenido para terceros con lo que decide cuánto se puede pagar. */
/** Lo que pasó de una orden a otra y falta pagarle a la que lo recibe. */
export interface ReasignacionPorPagar {
  autorizacionId: string;
  resolucionId: string;
  lineaId: string;
  planillaId: string;
  periodoDesde: string;
  periodoHasta: string;
  descuentoDeOrigenId: string;
  /** La orden que lo recibe. */
  descuentoId: string;
  clase: ClaseDeDescuento;
  trabajadorId: string;
  trabajadorNombre: string | null;
  beneficiarioId: string;
  beneficiarioNombre: string | null;
  referencia: string | null;
  referenciaDeOrigen: string | null;
  localidadId: string;
  grupoDePagoId: string;
  montoCentavos: number;
  porPagarCentavos: number;
  sirve: boolean;
  /** La autorizó quien pregunta: no puede pagarla. */
  propia: boolean;
  coincidencias: string[];
}

export interface LectorDeRetenciones {
  reasignacionesPorPagar(): Promise<ReasignacionPorPagar[]>;
  /**
   * @param conEmbargos Si no, las líneas de embargos no se entregan (ni sus órdenes se leen).
   * @throws PlanillaFueraDeAlcance si no se ven todas las órdenes de una persona.
   */
  leer(filtro: { conEmbargos: boolean }): Promise<RetencionesLeidas>;
  /**
   * Del más antiguo al más reciente; sin `conEmbargos`, los de embargos no salen, ni tampoco los pagos de los que no se ve
   * ninguna línea.
   */
  pagosSinComprobante(filtro: { conEmbargos: boolean }): Promise<PagoSinComprobante[]>;
}

export interface PoliticasDeRetenciones {
  /** `planilla.embargos.dias_para_resolver_disputa`. */
  diasParaResolver(operador: Operador): Promise<number>;
  /** `planilla.embargos.separacion_al_pagar = 'avisar'`. */
  permiteExcepcion(operador: Operador): Promise<boolean>;
  /** `planilla.embargos.freno_por_alimentos_posteriores = 'siempre'`. */
  frenaSiempreLosAlimentos(operador: Operador): Promise<boolean>;
}

/** Si la empresa exige aprobar en Bancos las notas de débito: entonces no hay excepción a la separación. */
export interface AprobacionesDeNotas {
  encendidas(operador: Operador): Promise<boolean>;
}
