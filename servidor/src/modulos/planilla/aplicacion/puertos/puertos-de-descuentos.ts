import type { SolicitudPendiente } from '../dto/solicitud-pendiente.dto.js';
import type {
  DescuentoProgramado,
  DescuentoProgramadoId,
  UbicacionDeDescuento,
} from '../../dominio/descuento-programado.js';
import type { ClaseDeDescuento } from '../../dominio/datos-de-descuento.js';
import type { Naturaleza, TipoDeConcepto } from '../../dominio/naturalezas.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { DescuentoDto, FiltroDeDescuentos } from '../dto/descuento.dto.js';

/** Guarda y recupera los descuentos para modificarlos. La seguridad por empresa, localidad y grupo (RLS) limita lo que se ve. */
export interface RepositorioDeDescuentos {
  buscar(id: DescuentoProgramadoId): Promise<DescuentoProgramado | null>;
  /** Lo busca con la fila bloqueada hasta el final de la transacción: dos pagos o anulaciones a la vez no se cruzan. */
  bloquear(id: DescuentoProgramadoId): Promise<DescuentoProgramado | null>;
  agregar(descuento: DescuentoProgramado): Promise<void>;
  guardar(descuento: DescuentoProgramado): Promise<void>;
  /** ¿Lo cerró un finiquito aprobado o pagado? */
  cerradoPorFiniquito(descuentoId: string): Promise<boolean>;
}

/** Lo que la configuración decide de los anticipos. */
export interface PoliticasDeAnticipos {
  /** `planilla.anticipos.separacion_de_funciones`: quien registra el anticipo, ¿puede pagarlo (`avisar`) o no (`bloquear`)? */
  separacionDeFunciones(operador: Operador): Promise<'bloquear' | 'avisar'>;
  /** `planilla.anticipos.tratamiento_de_condonacion` (o `…_de_danos` si la deuda es por daños): qué hace Planilla al condonar. */
  tratamientoDeCondonacion(
    operador: Operador,
    esPorDanos: boolean,
  ): Promise<'ingreso_afecto_en_planilla' | 'solo_avisar'>;
  /** `planilla.anticipos.vales_del_periodo`: ¿se aceptan vales que se cobran en la planilla de su período? */
  valesDelPeriodo(operador: Operador): Promise<boolean>;
  /** `planilla.anticipos.periodos_minimos`: en cuántas planillas, como mínimo, se descuenta un anticipo o una deuda por daños (5 o más, CT art. 99). */
  periodosMinimos(operador: Operador): Promise<number>;
  /** `planilla.anticipos.anular_abono_de_descuento_cubierto`: ¿se reabre el descuento que una planilla cubrió o se rechaza? */
  anularAbonoDeDescuentoCubierto(operador: Operador): Promise<'reabrir' | 'rechazar'>;
  /** `planilla.descuentos.forma_de_reintegro`: con la siguiente planilla o por Bancos. */
  formaDeReintegro(operador: Operador): Promise<'en_planilla' | 'por_bancos'>;
  /** `planilla.descuentos.aumento_de_deuda`: subir el monto de una deuda, ¿solo avisa o pide su constancia? */
  aumentoDeDeuda(operador: Operador): Promise<'avisar' | 'exigir_constancia'>;
  /** `planilla.descuentos.dias_aviso_inicio_lejano`. */
  diasDeInicioLejano(operador: Operador): Promise<number>;
}

/** Un descuento que cambió de estado y cómo estaba antes del cambio (lo que va a la auditoría). */
export interface DescuentoCambiado {
  id: string;
  anterior: unknown;
}

/** Lo que Planilla hace con los descuentos al aprobar y al anular una planilla (§5.18). */
export interface CierreDeDescuentos {
  /** Termina los descuentos con monto total que la planilla aprobada acaba de cubrir; devuelve cada uno con cómo estaba antes. */
  terminarCubiertosPor(planillaId: string): Promise<DescuentoCambiado[]>;
  /** Devuelve a vigente los que esa planilla había cubierto, al anularla; devuelve cada uno con cómo estaba antes. */
  reabrirCubiertosPor(planillaId: string): Promise<DescuentoCambiado[]>;
  /** ¿Algún descuento con líneas de esa planilla se cerró después por condonación, anulación o finiquito (§37.14)? */
  causaDeLoCerradoDespuesDe(planillaId: string): Promise<'condonacion' | 'anulacion' | null>;
  /** ¿Algún descuento con líneas de esa planilla lo cerró un finiquito que no es ella (§37.18, decisión 3)? */
  hayEnFiniquitoDe(planillaId: string): Promise<boolean>;
  /** ¿Anular la planilla dejaría reintegrado más de lo que las demás planillas descontaron? */
  hayReintegrosSinRespaldo(planillaId: string): Promise<boolean>;
  /** Los reintegros por pagar de la persona de un finiquito; 0 en las demás planillas. */
  reintegrosPorPagarEnElFiniquito(planillaId: string): Promise<number>;
  /** ¿Alguien de la planilla tiene terminar un embargo por autorizar? */
  hayLevantamientoPorAutorizar(planillaId: string): Promise<boolean>;
  /** ¿Se pidió terminar por error de registro un embargo de alguien de la planilla, y espera a otra persona? */
  hayErrorDeRegistroPorAutorizar(planillaId: string): Promise<boolean>;
  /** De quién son las órdenes vigentes que la planilla retiene con un levantamiento que ya rige a `hoy`. */
  personasConOrdenLevantada(planillaId: string, hoy: string): Promise<string[]>;
  /**
   * De quién son las órdenes vigentes que la planilla retiene y que solo nombra un levantamiento, ya vigente, registrado
   * en otra orden (sin favorecerlas).
   */
  personasNombradasEnOtroLevantamiento(planillaId: string, hoy: string): Promise<string[]>;
  /**
   * De quién son los reintegros por pagar de las personas de un finiquito, según si su descuento sigue vigente (bloquea) o
   * ya terminó (solo avisa). Solo los nombres que el usuario puede ver.
   */
  personasConReintegroPorPagar(planillaId: string): Promise<{ vigentes: string[]; terminados: string[] }>;
  /** Cuántos descuentos cambiaron después de calcular la planilla, entre los que tomó o los que le tocaban. */
  cambiadosTrasCalcular(planillaId: string): Promise<number>;
  /** De quién es la condonación o el reintegro que la planilla calculada no tiene al día, hasta donde llega el alcance. */
  conNovedadesSinAlDia(planillaId: string): Promise<string[]>;
  /** Cuántos descuentos tienen en la planilla líneas que, sumadas, pasan de su saldo. */
  sobreElSaldo(planillaId: string): Promise<number>;
  /**
   * Bloquea, en orden de id y hasta que termine la transacción, los descuentos que la planilla tomó o le tocan: otra
   * aprobación de los mismos espera y ya lee lo que esta dejó.
   */
  bloquearLosDeLaPlanilla(planillaId: string): Promise<void>;
}

/** El concepto elegido para un descuento. */
export interface ConceptoDelDescuento {
  tipo: TipoDeConcepto;
  naturaleza: Naturaleza;
  activo: boolean;
}

/**
 * Cómo está una relación de la persona frente a un embargo (función `planilla.finiquitos_ante_el_embargo`): `vigente` es
 * la que no ha terminado hoy; los demás casos son de las terminadas y dicen cómo va su finiquito.
 */
export type CasoDelFiniquito =
  | 'vigente'
  | 'sin_aprobar'
  | 'por_pagar'
  | 'por_pagar_sin_la_orden'
  | 'pagado_con_orden_anterior'
  | 'pagado_sin_retencion_por_hacer'
  | 'pagado_con_orden_posterior';

export interface RelacionAnteElEmbargo {
  /** Nula en la relación sin fin. */
  fechaDeFin: string | null;
  caso: CasoDelFiniquito;
}

/** Lo que de una orden decide cómo la alcanzan los finiquitos; `descuentoId` es nulo antes de registrarla. */
export interface OrdenAnteLosFiniquitos {
  trabajadorId: string;
  fechaDeNotificacion: string;
  fechaDeInicio: string;
  hoy: string;
  descuentoId: string | null;
}

export interface DocumentoBuscado {
  clase: ClaseDeDescuento;
  subtipo: string | null;
  numero: string;
  excluido: string;
  /** Si viene, solo cuentan los de esa persona (cuota sindical o de cooperativa). */
  trabajadorId: string | null;
}

/** Un concepto que se puede elegir al registrar o corregir un descuento de esa clase. */
export interface ConceptoElegible {
  id: string;
  nombre: string;
  clase: ClaseDeDescuento;
}

export interface ConsultasDeDescuentos {
  /** De cuáles se puede devolver un reintegro con el finiquito; `liquidaAqui`: `planilla.finiquito.habilitado`. */
  seDevuelvenConElFiniquito(ids: string[], liquidaAqui: boolean): Promise<Set<string>>;
  /** Lo que espera a otra persona, por orden de embargo, lo más antiguo primero. */
  solicitudesPendientes(descuentoIds: readonly string[]): Promise<Map<string, SolicitudPendiente[]>>;
  /** Cuántos descuentos no anulados repiten el documento y los nombres de las personas que el usuario alcanza a ver. */
  documentosRepetidos(documento: DocumentoBuscado): Promise<{ total: number; visibles: string[] }>;
  listar(filtro: FiltroDeDescuentos): Promise<DescuentoDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el usuario no lo ve. */
  obtener(descuentoId: string): Promise<DescuentoDto>;
  /** La localidad y el grupo de la ficha, sin que cambie hasta terminar; `null` si no la ve o no tiene grupo de pago. */
  ubicacionDeLaFicha(trabajadorId: string): Promise<UbicacionDeDescuento | null>;
  /** ¿Alguna relación laboral de la persona cubre la fecha? */
  tieneRelacionEn(trabajadorId: string, fecha: string): Promise<boolean>;
  /**
   * Todas las relaciones de la persona ante el embargo, de la más reciente a la más antigua, también las de localidades o
   * grupos que quien pregunta no ve (solo el caso y la fecha de fin): preguntar solo por quien ya ve.
   */
  finiquitosAnteElEmbargo(orden: OrdenAnteLosFiniquitos): Promise<RelacionAnteElEmbargo[]>;
  /** El nombre de la persona, para el beneficiario de un cheque o una nota; `null` si no existe o no la ve. */
  nombreDelTrabajador(trabajadorId: string): Promise<string | null>;
  /** El tercero (Terceros) de la persona, el auxiliar de lo que debe al patrono; `null` si no existe o no la ve. */
  terceroDelTrabajador(trabajadorId: string): Promise<string | null>;
  /** A quién se le acreditó lo último retenido de un descuento; `null` si nada aprobado lo dice. */
  beneficiarioAcreditado(descuentoId: string): Promise<string | null>;
  concepto(conceptoId: string): Promise<ConceptoDelDescuento | null>;
  /** Los conceptos activos que se pueden elegir en cada clase de descuento. */
  conceptosElegibles(): Promise<ConceptoElegible[]>;
  /** El concepto activo de esa naturaleza (el de sistema primero); `null` si la empresa no tiene ninguno. */
  conceptoDeLaClase(clase: ClaseDeDescuento): Promise<string | null>;
  terceroExiste(terceroId: string): Promise<boolean>;
  /** ¿Alguna planilla aprobada o pagada ya descontó este descuento? */
  tieneAplicaciones(descuentoId: string): Promise<boolean>;
  /** ¿El anticipo publicó la salida de su dinero (`planilla.anticipo_pagado`)? */
  publicoSuSalida(descuentoId: string): Promise<boolean>;
  /** Los anticipos que respaldan ese movimiento de Bancos. */
  delMovimiento(movimientoId: string): Promise<{ id: string; estado: string }[]>;
}

/** Desde cuándo lleva la empresa su contabilidad en el sistema; `null` sin Contabilidad o sin inicio. */
export interface InicioContable {
  fecha(operador: Operador): Promise<string | null>;
}
