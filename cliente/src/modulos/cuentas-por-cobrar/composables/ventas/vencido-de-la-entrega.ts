import type { SalidaConVencidos } from '../../servicios/lotes-vencidos.api';
import type { EntregaPedida, Venta } from '../../servicios/ventas.api';
import { autorizarVencido, type CredencialesDeVencido, type VencidoAutorizado } from '../autorizacion-de-vencido';

/** La salida de un pedido, para que quien autoriza un lote vencido vea qué autoriza. */
export const salidaDeLaEntrega = (venta: Venta, lotes: EntregaPedida['lotes']): SalidaConVencidos => ({
  tipo: 'entrega',
  ventaId: venta.id,
  lotes,
});

/** La autorización del lote vencido, ligada a este pedido y a los lotes elegidos. */
export async function pedirVencidoDeLaEntrega(
  venta: Venta,
  lotes: EntregaPedida['lotes'],
  credenciales: CredencialesDeVencido,
): Promise<VencidoAutorizado> {
  const salida = salidaDeLaEntrega(venta, lotes);
  const { concedida: _concedida, ...vencido } = await autorizarVencido(venta.cajaId, salida, credenciales);
  return vencido;
}
