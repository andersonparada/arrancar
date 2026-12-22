import type { MedioDeCajaParaCobrar } from '../../dominio/cobros/medios-de-caja.js';
import type { ClienteParaCobrarEnCajaDto, TurnoParaCobrarDto } from '../dto/pago-en-caja.dto.js';

/** Un recibo ya guardado de un pago en caja. */
export interface ReciboDeUnPago {
  cobroId: string;
  clienteId: string;
  montoCentavos: number;
}

/**
 * Lo que se lee para cobrar en la caja. Los recibos se resuelven por su movimiento de caja, así la seguridad por
 * alcance (RLS) solo deja ver los de las cajas del operador, sin darle `cobros.ver` (§24.8-N.1).
 */
export interface ConsultasDePagosEnCaja {
  medio(medioId: string): Promise<MedioDeCajaParaCobrar | null>;
  medios(): Promise<MedioDeCajaParaCobrar[]>;
  /** Los turnos abiertos de las cajas que el operador ve. */
  turnosAbiertos(): Promise<TurnoParaCobrarDto[]>;
  /** Clientes activos por nombre o NIT. */
  buscarClientes(texto: string, limite: number): Promise<ClienteParaCobrarEnCajaDto[]>;
  /** Los recibos del pago que se registró con esa clave; vacío si no se ha registrado. */
  delPagoConClave(claveDeIdempotencia: string): Promise<ReciboDeUnPago[]>;
  /** Los recibos del mismo pago que ese cobro; vacío si no es de una caja que el operador vea. */
  delPagoDelCobro(cobroId: string): Promise<ReciboDeUnPago[]>;
  /** Los recibos de los pagos de un turno, los más nuevos primero. */
  delTurno(turnoId: string): Promise<ReciboDeUnPago[]>;
}
