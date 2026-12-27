import { DevolucionDeVentaInvalida } from '../../../dominio/errores-de-devolucion-de-venta.js';
import { exigirDatosDelMedio } from '../../../dominio/medios-de-devolucion.js';
import type { SolicitudDeDevolucionDeVenta } from '../../dto/devolucion-de-venta.dto.js';
import type { VentaPorDevolver } from '../../puertos/puertos-de-devoluciones-de-venta.js';
import type { MedioDeCaja } from '../../puertos/puertos-de-movimientos.js';

export type MedioDeBancosDeLaDevolucion = 'cheque' | 'nota_de_debito';

export interface SalidaDelDinero {
  venta: VentaPorDevolver;
  medio: MedioDeCaja;
  bancosActivo: boolean;
  conCartera: boolean;
  deTurno: boolean;
}

function exigirSinDatosDeBancos({ chequeraId, cuentaBancariaId }: SolicitudDeDevolucionDeVenta): null {
  if (chequeraId || cuentaBancariaId) {
    throw new DevolucionDeVentaInvalida('Esta devolución no sale por Bancos: quite la cuenta o la chequera.');
  }
  return null;
}

const laReferencia = ({ referencia }: SolicitudDeDevolucionDeVenta) => ({
  referencia: referencia?.trim() || undefined,
});

/**
 * Si el dinero sale por Bancos: solo cuando no sale de un turno (venta sin caja, o con la caja apagada), en una empresa con Bancos y cuando no es efectivo (un
 * cheque propio, o una nota de débito para lo demás). Bancos entra solo con cliente y cartera.
 * @returns El medio de Bancos, o `null` si no crea movimiento.
 * @throws DevolucionDeVentaInvalida o MedioDeDevolucionInvalido.
 */
export function salidaPorBancos(
  solicitud: SolicitudDeDevolucionDeVenta,
  { venta, medio, bancosActivo, conCartera, deTurno }: SalidaDelDinero,
): MedioDeBancosDeLaDevolucion | null {
  const porBancos = bancosActivo && !deTurno && medio.clase !== 'efectivo';
  if (!porBancos) return exigirSinDatosDeBancos(solicitud);
  const { chequeraId, cuentaBancariaId, noNegociable } = solicitud;
  if (!venta.clienteId || !conCartera) {
    throw new DevolucionDeVentaInvalida('Para devolver por banco hacen falta el cliente y la cartera de clientes.');
  }
  const como = medio.clase === 'cheque' ? 'cheque' : 'nota_de_debito';
  exigirDatosDelMedio({ medio: como, chequeraId, cuentaBancariaId, noNegociable, ...laReferencia(solicitud) }, true);
  return como;
}
