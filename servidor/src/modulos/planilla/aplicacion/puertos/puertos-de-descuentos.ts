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
}

/** Lo que la configuración decide de los anticipos. */
export interface PoliticasDeAnticipos {
  /** `planilla.anticipos.separacion_de_funciones`: quien registra el anticipo, ¿puede pagarlo (`avisar`) o no (`bloquear`)? */
  separacionDeFunciones(operador: Operador): Promise<'bloquear' | 'avisar'>;
  /** `planilla.anticipos.periodos_minimos`: en cuántas planillas, como mínimo, se descuenta un anticipo (5 o más, CT art. 99). */
  periodosMinimos(operador: Operador): Promise<number>;
  /** `planilla.anticipos.anular_abono_de_descuento_cubierto`: ¿se reabre el descuento que una planilla cubrió o se rechaza? */
  anularAbonoDeDescuentoCubierto(operador: Operador): Promise<'reabrir' | 'rechazar'>;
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
  hayCerradosDespuesDe(planillaId: string): Promise<boolean>;
  /** Cuántos descuentos cambiaron después de calcular la planilla, entre los que tomó o los que le tocaban. */
  cambiadosTrasCalcular(planillaId: string): Promise<number>;
  /** Cuántos descuentos tienen en la planilla líneas que, sumadas, pasan de su saldo. */
  sobreElSaldo(planillaId: string): Promise<number>;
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

export interface ConsultasDeDescuentos {
  listar(filtro: FiltroDeDescuentos): Promise<DescuentoDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el usuario no lo ve. */
  obtener(descuentoId: string): Promise<DescuentoDto>;
  /** La localidad y el grupo de la condición de la persona en la fecha; `null` si no tiene relación vigente o no la ve. */
  ubicacionDelTrabajador(trabajadorId: string, fecha: string): Promise<UbicacionDeDescuento | null>;
  /** La localidad y el grupo de la relación que no ha terminado hoy; `null` si no hay o no la ve. */
  ubicacionDeLaRelacionVigente(trabajadorId: string, hoy: string): Promise<UbicacionDeDescuento | null>;
  /**
   * Todas las relaciones de la persona ante el embargo, de la más reciente a la más antigua, también las de localidades o
   * grupos que quien pregunta no ve (solo el caso y la fecha de fin): preguntar solo por quien ya ve.
   */
  finiquitosAnteElEmbargo(orden: OrdenAnteLosFiniquitos): Promise<RelacionAnteElEmbargo[]>;
  /** El nombre de la persona, para el beneficiario de un cheque o una nota; `null` si no existe o no la ve. */
  nombreDelTrabajador(trabajadorId: string): Promise<string | null>;
  /** El tercero (Terceros) de la persona, el auxiliar de lo que debe al patrono; `null` si no existe o no la ve. */
  terceroDelTrabajador(trabajadorId: string): Promise<string | null>;
  concepto(conceptoId: string): Promise<ConceptoDelDescuento | null>;
  /** El concepto activo de esa naturaleza (el de sistema primero); `null` si la empresa no tiene ninguno. */
  conceptoDeLaClase(clase: ClaseDeDescuento): Promise<string | null>;
  terceroExiste(terceroId: string): Promise<boolean>;
  /** ¿Alguna planilla aprobada o pagada ya descontó este descuento? */
  tieneAplicaciones(descuentoId: string): Promise<boolean>;
  /** Los anticipos que respaldan ese movimiento de Bancos. */
  delMovimiento(movimientoId: string): Promise<{ id: string; estado: string }[]>;
}
