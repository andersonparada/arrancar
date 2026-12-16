import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import type { MovimientoDeProvision, TipoDeProvision } from '../../dominio/provisiones/movimiento-de-provision.js';

/** Lo que la empresa decidió sobre cómo Planilla le pasa sus hechos a Contabilidad (`planilla.contabilidad.*`). */
export interface PoliticaContable {
  detalleDeProvisiones: 'por_trabajador' | 'por_rol';
  detalleDeSueldosPorPagar: 'por_trabajador' | 'agregado';
  registrarProvisiones: boolean;
  especieConIva: 'segun_regimen' | 'si' | 'no';
  ventajaEconomica: 'no_asentar' | 'asentar_contra_rol';
  separarNoDeducibles: boolean;
  liberacionEnProduccion: 'recuperacion' | 'por_asignar';
  sobranteDeProvision: 'ajuste_del_cierre' | 'liberar_al_pagar';
}

export interface PoliticasContables {
  leer(contexto: ContextoEmpresa): Promise<PoliticaContable>;
}

/** El saldo acreedor de una provisión de una relación a una fecha, con el tercero de la persona. */
export interface SaldoDeProvision {
  relacionId: string;
  trabajadorId: string;
  terceroId: string;
  tipo: TipoDeProvision;
  saldoCentavos: number;
}

/** Un movimiento guardado de una planilla, para devolver al anularla y para repartir sus cargos. */
export interface MovimientoGuardado extends MovimientoDeProvision {
  reversa: boolean;
}

/**
 * El registro de lo que cada planilla aprobada hizo con las provisiones de una relación (PL-CT). Solo se agrega: la
 * anulación agrega la reversa de lo guardado, sin recalcular.
 */
export interface RepositorioDeProvisiones {
  /**
   * Bloquea las relaciones (una transacción por vez calcula su cargo) y devuelve el saldo acreedor por `relacionId|tipo` a
   * la fecha: saldo inicial más devengos, menos cargos y liberaciones. Las relaciones sin saldo no vienen.
   */
  saldosBloqueando(relacionIds: readonly string[], al: string): Promise<Map<string, number>>;
  /** Todos los saldos de la empresa a una fecha (para Contabilidad: apertura y cuadratura). */
  saldosDeLaEmpresa(al: string): Promise<SaldoDeProvision[]>;
  agregar(datos: { planillaId: string; fecha: string }, movimientos: readonly MovimientoDeProvision[]): Promise<void>;
  /** Lo que la planilla guardó al aprobarse (sin las reversas). */
  deLaPlanilla(planillaId: string): Promise<MovimientoGuardado[]>;
  /** Agrega la reversa de todo lo guardado por la planilla, con la fecha de la anulación. */
  reversar(planillaId: string, fecha: string): Promise<void>;
  /** El id del concepto de sistema que provisiona cada tipo. */
  conceptosDeProvision(): Promise<Map<TipoDeProvision, string>>;
}

/** Lo que Planilla ofrece a Contabilidad para enlazar: sus conceptos, las cuotas y las localidades. */
export interface ConsultasParaContabilidad {
  conceptosParaEnlazar(naturalezas?: readonly string[]): Promise<{ id: string; nombre: string; activo: boolean }[]>;
  localidadesParaEnlazar(): Promise<{ id: string; nombre: string; activo: boolean }[]>;
}

/** Lo que Planilla ofrece a Contabilidad para enlazar: sus conceptos y las localidades. */
export interface ConsultasParaContabilidad {
  conceptosParaEnlazar(naturalezas?: readonly string[]): Promise<{ id: string; nombre: string; activo: boolean }[]>;
  localidadesParaEnlazar(): Promise<{ id: string; nombre: string; activo: boolean }[]>;
}
