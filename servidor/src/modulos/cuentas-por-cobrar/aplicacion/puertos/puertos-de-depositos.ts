import type { FormaDeAnulacion } from '../../../core/contratos/bancos.contratos.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { DepositoDeEfectivo, ReciboPorDepositar } from '../../dominio/cobros/deposito-de-efectivo.js';

export interface DepositoDeEfectivoPorRegistrar {
  /** El id del depósito: Bancos lo guarda como el origen de la nota, sin llave. */
  depositoId: string;
  cuentaBancariaId: string;
  fecha: string;
  montoCentavos: number;
  referencia: string | null;
}

export interface AnulacionDeDepositoEnBancos {
  depositoId: string;
  movimientoId: string;
  motivo: string;
  /** La que se pide para el inverso; Bancos responde la que de verdad usó. */
  fecha: string;
  /** Al corregir: Bancos usa esa fecha o rechaza. */
  fechaExacta?: true;
}

/** Las órdenes a Bancos del depósito de efectivo directo (por el mediador). */
export interface OrdenesDeDepositoAlBanco {
  /** La nota de crédito «Cobros a clientes» con el depósito como origen. @throws BancosNoDisponible */
  registrar(operador: Operador, deposito: DepositoDeEfectivoPorRegistrar): Promise<{ movimientoId: string }>;
  /** Anula la nota con su inverso. @throws BancosNoDisponible */
  anular(
    operador: Operador,
    anulacion: AnulacionDeDepositoEnBancos,
  ): Promise<{ fecha: string; forma: FormaDeAnulacion }>;
}

export interface AnulacionDelDeposito {
  fecha: string;
  /** El día en que el dinero vuelve a estar guardado. */
  fechaDeReversa: string;
  motivo: string;
}

/** Si ya no se puede escribir con esa fecha: la cuenta está conciliada o el mes contable, cerrado. */
export interface CierresDelDeposito {
  estaCerrada(operador: Operador, cuentaBancariaId: string, fecha: string): Promise<boolean>;
}

/** Escritura de los depósitos de efectivo y de la liga con sus recibos. Cada método corre en la transacción en curso. */
export interface RepositorioDeDepositosDeEfectivo {
  /** Los recibos pedidos, con la fila bloqueada hasta el final de la transacción (en orden de id: sin abrazos mortales). */
  bloquearRecibos(cobroIds: readonly string[]): Promise<ReciboPorDepositar[]>;
  /** Guarda el depósito sin sus recibos. */
  agregar(deposito: Omit<DepositoDeEfectivo, 'cobroIds' | 'estado'>): Promise<void>;
  /** Liga los recibos pendientes al depósito; devuelve cuántos ligó (si no son todos, otro los ganó). */
  ligarRecibos(depositoId: string, cobroIds: readonly string[]): Promise<number>;
  /** El depósito con la fila bloqueada y sus recibos; `null` si no existe en la empresa. */
  bloquear(id: string): Promise<DepositoDeEfectivo | null>;
  /** Cuándo se anotó; el de una corrección es el del primero que se anotó. */
  anotadoEn(id: string): Promise<Date>;
  /** Devuelve los recibos del depósito a pendientes. */
  soltarRecibos(depositoId: string): Promise<void>;
  marcarAnulado(depositoId: string, anulacion: AnulacionDelDeposito): Promise<void>;
  /** Los depósitos cuya nota de Bancos es ese movimiento, de cualquier estado. */
  delMovimiento(movimientoId: string): Promise<Array<{ id: string; estado: DepositoDeEfectivo['estado'] }>>;
}

/** Un recibo directo pendiente, tal como lo ve el reporte y la ventana del depósito. */
export interface ReciboPendiente {
  cobroId: string;
  numeroImpreso: string | null;
  fecha: string;
  clienteNombre: string;
  montoCentavos: number;
  registradoPor: string | null;
}

/** Un depósito con lo que se calcula al leerlo. */
export interface FilaDeDeposito {
  deposito: DepositoDeEfectivo;
  cuentaBancariaNombre: string;
  registradoPor: string | null;
  anulacion: { fecha: string; motivo: string } | null;
}

export interface ReciboDeUnDeposito {
  cobroId: string;
  numeroImpreso: string | null;
  fecha: string;
  clienteNombre: string;
  montoCentavos: number;
}

export interface ConsultasDeDepositosDeEfectivo {
  listar(paginacion: { pagina: number; limite: number }): Promise<{ filas: FilaDeDeposito[]; total: number }>;
  buscar(id: string): Promise<FilaDeDeposito | null>;
  recibosDe(depositoId: string): Promise<ReciboDeUnDeposito[]>;
  /** Los cobros directos en efectivo, vigentes y sin depositar, del más viejo al más nuevo. */
  pendientes(): Promise<ReciboPendiente[]>;
}
