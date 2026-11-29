import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { AvisoDeBancos, OrigenDeMovimientoContrato } from '../../../core/contratos/bancos.contratos.js';
import type { ChequeAnulado, DecisionDeCheque, DecisionNueva } from '../../dominio/decision-de-cheque-anulado.js';
import type { TipoDeDocumento } from '../../dominio/tipos-de-documento.js';

/** Un cheque anulado sin decisión, con los pagos de «cuenta de apertura» que dicen haberlo pagado (solo se muestran). */
export interface ChequePendiente extends ChequeAnulado {
  pagosQueLoRefieren: Array<{ pagoId: string; numero: string }>;
}

/** Un débito de Bancos que pudo pagar la deuda del cheque anulado. */
export interface PagoSustitutoPosible {
  movimientoId: string;
  tipo: 'cheque' | 'debito';
  /** El número del cheque o la referencia de la nota. */
  numero: string | null;
  fecha: string;
  montoCentavos: number;
  beneficiario: string | null;
  cuentaBancariaId: string;
  /** El beneficiario normalizado coincide con el del cheque anulado: va primero en la lista. */
  delMismoBeneficiario: boolean;
}

/** Lo que Cuentas por pagar lee de las tablas de Bancos (permitido: `dependeDe: ['bancos']`). */
export interface BandejaDeBancos {
  /** Bloquea el cheque de apertura revertido; `null` si no existe o no es un cheque de la carga inicial anulado. */
  bloquearCheque(movimientoId: string): Promise<ChequeAnulado | null>;
  /** Los cheques anulados sin decisión vigente, del más reciente al más antiguo. */
  pendientes(): Promise<ChequePendiente[]>;
  /** Los cheques anulados con esos ids (con o sin decisión). */
  cheques(movimientoIds: readonly string[]): Promise<Map<string, ChequeAnulado>>;
  /** Débitos vigentes sin origen, desde `desde`, que no son partidas de apertura; los del mismo beneficiario primero. */
  pagosSustitutosPosibles(movimientoId: string, desde: string): Promise<PagoSustitutoPosible[]>;
}

export interface RepositorioDeDecisiones {
  /** Guarda la decisión con el id que ya se usó como origen en Bancos. */
  agregar(id: string, nueva: DecisionNueva): Promise<DecisionDeCheque>;
  /** La decisión vigente del cheque (bloqueada); `null` si está pendiente. */
  vigenteDelCheque(movimientoId: string): Promise<DecisionDeCheque | null>;
  /** La decisión vigente que ligó ese movimiento como pago sustituto. */
  vigenteDelPagoSustituto(movimientoId: string): Promise<DecisionDeCheque | null>;
  vigentes(): Promise<DecisionDeCheque[]>;
  /** La deja `deshecha` con quién y por qué (cuándo, ahora). */
  deshacer(id: string, deshecha: { por: string; motivo: string }): Promise<void>;
}

export interface CargoDeChequeAnulado {
  proveedorId: string;
  tipo: TipoDeDocumento;
  numero: string;
  /** Emisión y vencimiento: la del inverso. */
  fecha: string;
  totalCentavos: number;
  registradoPor: string;
}

/** El cargo de la deuda reconocida: sin documento del libro, sin retenciones, ya `registrado`. */
export interface CargosDeChequeAnulado {
  agregar(cargo: CargoDeChequeAnulado): Promise<string>;
}

/** Lo que la bandeja lee de Terceros (la cuenta del operador). */
export interface ProveedoresDeLaBandeja {
  /** `null` si no existe o está inactivo. */
  datosDe(proveedorId: string): Promise<{ tieneNit: boolean } | null>;
  nombres(proveedorIds: readonly string[]): Promise<Map<string, string>>;
}

export interface PagoSustitutoPorLigar {
  origen: OrigenDeMovimientoContrato;
  movimientoId: string;
  montoEsperadoCentavos: number;
}

/** Las órdenes de Bancos para el pago sustituto (por el mediador: este módulo no importa a Bancos). */
export interface PagoSustitutoEnBancos {
  ligar(
    operador: Operador,
    pago: PagoSustitutoPorLigar,
  ): Promise<{ fecha: string; montoCentavos: number; avisos: AvisoDeBancos[] }>;
  desligar(
    operador: Operador,
    pago: { origen: OrigenDeMovimientoContrato; movimientoId: string; motivo: string },
  ): Promise<void>;
}
