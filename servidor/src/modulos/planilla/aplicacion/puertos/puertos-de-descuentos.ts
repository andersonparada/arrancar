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

/** La última relación de la persona que terminó antes de una fecha y cómo va su finiquito. */
export interface RelacionTerminada {
  fechaDeFin: string;
  /** La localidad y el grupo de la condición vigente a la fecha de fin. */
  ubicacion: UbicacionDeDescuento;
  /** Sin finiquito pagado, y si ya está aprobado esperando el pago; o ya pagado (no queda qué retener). */
  finiquito: 'sin_pagar' | 'aprobado_sin_pagar' | 'pagado';
}

export interface ConsultasDeDescuentos {
  listar(filtro: FiltroDeDescuentos): Promise<DescuentoDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el usuario no lo ve. */
  obtener(descuentoId: string): Promise<DescuentoDto>;
  /** La localidad y el grupo de la condición de la persona en la fecha; `null` si no tiene relación vigente o no la ve. */
  ubicacionDelTrabajador(trabajadorId: string, fecha: string): Promise<UbicacionDeDescuento | null>;
  /** La relación de la persona que terminó antes de la fecha (la más reciente), con la ubicación a su fin y su finiquito; `null` si no hay o no la ve. */
  relacionTerminadaAntesDe(trabajadorId: string, fecha: string): Promise<RelacionTerminada | null>;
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
