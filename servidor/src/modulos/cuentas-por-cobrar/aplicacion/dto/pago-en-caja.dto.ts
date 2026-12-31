import type { AnticipoPedido } from '../../dominio/cobros/anticipos.js';
import type { ClaseDeRecibo } from '../../dominio/cobros/clases-de-recibo.js';
import type { ReciboDeCobroDto } from './cobro.dto.js';

/** El pago que un cajero recibe en su turno; el dinero va como texto con dos decimales. */
export interface PeticionDePagoEnCaja {
  turnoId: string;
  clienteId: string;
  medioId: string;
  monto: string;
  referencia?: string | undefined;
  bancoDelCheque?: string | undefined;
  aplicaciones: Array<{ cargoId: string; monto: string }>;
  /** En qué recibo queda lo que no se aplica; obligatoria si no se puede deducir. */
  claseDelSaldoAFavor?: ClaseDeRecibo | undefined;
  anticipo?: AnticipoPedido | undefined;
  /** Evita registrar dos veces un mismo pago (doble toque). */
  claveDeIdempotencia: string;
}

/** Los recibos de un pago (uno o dos) y los avisos que no bloquearon su registro. */
export interface PagoEnCajaDto {
  recibos: ReciboDeCobroDto[];
  avisos: string[];
}

export interface TurnoParaCobrarDto {
  turnoId: string;
  cajaId: string;
  caja: string;
  numero: number;
}

export interface MedioParaCobrarDto {
  id: string;
  nombre: string;
  /** `efectivo`, `cheque`, `transferencia` o `tarjeta`. */
  medio: string;
  pideReferencia: boolean;
}

export interface OpcionesDePagoEnCajaDto {
  turnos: TurnoParaCobrarDto[];
  medios: MedioParaCobrarDto[];
  /** La clase de recibo que viene marcada en un anticipo; `null` si la empresa vende de las dos o de ninguna. */
  claseSugerida: ClaseDeRecibo | null;
}

/** Lo mínimo para reconocer a un cliente en el mostrador: su nombre y el final de su NIT. */
export interface ClienteParaCobrarEnCajaDto {
  id: string;
  nombre: string;
  identificador: string | null;
  /** Sin NIT ni DPI: se avisa antes de dejar un saldo a su nombre. */
  sinIdentificacion?: boolean;
}

export interface CargoPendienteDto {
  id: string;
  /** `formal` (documento fiscal, saldo inicial) o `control` (venta sin FEL). */
  clase: 'formal' | 'control';
  documento: string;
  fecha: string;
  vencimiento: string | null;
  saldo: string;
  vencido: boolean;
}

export interface DeudaDelClienteDto {
  clienteId: string;
  clienteNombre: string;
  saldo: string;
  cargos: CargoPendienteDto[];
}

/** El crédito de un cliente visto desde el mostrador; `limite` y `disponible` nulos si no tiene límite. */
export interface CreditoDelClienteDto {
  saldo: string;
  limite: string | null;
  disponible: string | null;
  /** Nulo usa el plazo por omisión de la empresa. */
  diasDeCredito: number | null;
  /** Dinero a favor del cliente sin aplicar ni reservado para un pedido. */
  saldoAFavor: string;
}
