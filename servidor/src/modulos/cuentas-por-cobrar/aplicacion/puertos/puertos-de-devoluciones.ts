import type { FormaDeAnulacion } from '../../../core/contratos/bancos.contratos.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { Devolucion, DevolucionNueva } from '../../dominio/devolucion.js';
import type { AnulacionConMotivo } from './puertos-de-saldo-a-favor.js';

export interface DevolucionLeida extends Devolucion {
  clienteNombre: string;
  /** De dónde sale cada parte, para mostrarla: el número del recibo o el documento. */
  detalle: Array<{ cobroId: string | null; abonoId: string | null; referencia: string; montoCentavos: number }>;
  motivoDeAnulacion: string | null;
  /** Quién marcó la hoja firmada como archivada. */
  hojaArchivadaPorNombre: string | null;
}

/** La constancia que firma quien recibe y la marca de su hoja archivada. */
export interface PapelesDeDevoluciones {
  autorizadoPor(autorizacionId: string): Promise<string | null>;
  /** Deja constancia de que se abrió; devuelve si ya se había abierto antes. */
  emitirConstancia(devolucionId: string): Promise<boolean>;
  /** Con `null` quita la marca. */
  marcarHoja(devolucionId: string, archivadaPor: string | null): Promise<void>;
}

export interface FiltroDeDevoluciones {
  clienteId?: string | undefined;
  estado?: 'vigente' | 'anulado' | undefined;
}

export interface ConsultasDeDevoluciones {
  listar(
    filtro: FiltroDeDevoluciones,
    paginacion: { pagina: number; limite: number },
  ): Promise<{ filas: DevolucionLeida[]; total: number }>;
  buscar(id: string): Promise<DevolucionLeida | null>;
}

export interface RepositorioDeDevoluciones {
  /** La devolución con sus líneas, vigente. */
  agregar(nueva: DevolucionNueva): Promise<void>;
  bloquear(id: string): Promise<Devolucion | null>;
  /** La anula y deja sus líneas sin vigencia: el saldo a favor vuelve. */
  anular(id: string, anulacion: AnulacionConMotivo): Promise<void>;
  /** Las que usan ese movimiento de Bancos, de cualquier estado. */
  delMovimiento(movimientoId: string): Promise<Array<{ estado: Devolucion['estado'] }>>;
  tieneVigentesDelCobro(cobroId: string): Promise<boolean>;
  /** Los cargos que nacieron de sus líneas al rechazar un cheque. */
  cargosNacidos(id: string): Promise<string[]>;
  /** Si algún recibo del que salió efectivo se depositó (por el resto) después de ella y el depósito sigue vigente. */
  tieneReciboDepositadoDespues(id: string): Promise<boolean>;
}

export interface NumeradorDeDevoluciones {
  siguiente(fecha: string): Promise<{ numero: number; anio: number }>;
}

export interface PagoDeDevolucion {
  devolucionId: string;
  fecha: string;
  montoCentavos: number;
  beneficiario: string;
}

export interface MedioDeBancos {
  id: string;
  nombre: string;
}

/** Lo que hay que saber del saldo que dejó una devolución de venta antes de sacarlo como dinero. */
export interface SaldosDeDevolucionesDeVenta {
  /** La nota ya salió y la devolución falta terminar: ese saldo está reservado para ella. */
  deNotaPorCompletar(abonoId: string): Promise<boolean>;
  /**
   * Cuánto de cada saldo viene de una devolución fuera de plazo (sin nota), directo o heredado: sacarlo como dinero
   * pide su permiso y otra persona. En centavos.
   */
  marcadoDeAbonos(abonoIds: readonly string[]): Promise<ReadonlyMap<string, number>>;
  /** Lo pagado de la venta con ese saldo que todavía no ha vuelto: regresa a favor, con la misma marca. */
  marcadoDeLaVenta(ventaId: string): Promise<number>;
}

export interface OrdenesDeDevolucionAlBanco extends AnulacionesEnBancos {
  /** @throws BancosNoDisponible */
  emitirCheque(
    operador: Operador,
    pago: PagoDeDevolucion & { chequeraId: string; noNegociable: boolean },
  ): Promise<{ movimientoId: string; cuentaBancariaId?: string }>;
  /** @throws BancosNoDisponible */
  registrarNota(
    operador: Operador,
    pago: PagoDeDevolucion & { cuentaBancariaId: string; referencia: string | null },
  ): Promise<{ movimientoId: string }>;
  /** Cuentas y chequeras con que se puede devolver. */
  medios(operador: Operador, fecha: string): Promise<{ cuentas: MedioDeBancos[]; chequeras: MedioDeBancos[] }>;
}

/** La autorización de una persona distinta de quien cobró (§24.8-E, condición 3): se usa una sola vez. */
export interface AutorizacionesDeDevolucion {
  consumirDeOtraPersona(operador: Operador, autorizacion: AutorizacionDeOtraPersona): Promise<boolean>;
  /** La que el dueño se dio a sí mismo escribiendo otra vez su contraseña (CXC-DG §8). */
  consumirPropia(operador: Operador, autorizacion: { autorizacionId: string; hash: string }): Promise<boolean>;
}

export interface AutorizacionDeOtraPersona {
  autorizacionId: string;
  accion: 'devolver_saldo_directo' | 'devolver_con_aprobacion';
  hash: string;
  /** Además de quien la pide, quienes no pueden haberla dado. */
  distintaDe: readonly string[];
}

/** Lo que Bancos dice de las aprobaciones de un cheque o una nota de débito. */
export interface AprobacionesDeBancos {
  control(operador: Operador, tipo: 'cheque' | 'nota_de_debito'): Promise<{ encendida: boolean; acumula: boolean }>;
  evaluar(
    operador: Operador,
    pago: { tipo: 'cheque' | 'nota_de_debito'; beneficiario: string; montoCentavos: number; fecha: string },
  ): Promise<{ aprobadores: 0 | 1 | 2 }>;
}

/** Anula en Bancos el movimiento que creó este módulo (la nota del depósito de un cobro o el de una devolución). */
export interface AnulacionesEnBancos {
  /** @throws BancosNoDisponible */
  anular(
    operador: Operador,
    anulacion: { documentoId: string; movimientoId: string; motivo: string; fecha: string },
  ): Promise<{ forma: FormaDeAnulacion; fecha: string }>;
}

/** Cuándo quedó libre por última vez el saldo de los recibos y las notas cuyo saldo se devuelve, se aplica o se cruza. */
export interface LiberacionesDeSaldo {
  /** El día de la última aplicación quitada o devolución anulada de esos orígenes; nulo si nunca la hubo. */
  ultima(origenes: ReadonlyArray<{ cobroId: string | null; abonoId: string | null }>): Promise<string | null>;
}
