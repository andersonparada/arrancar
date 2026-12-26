import type { SalidaConVencidos } from '../../servicios/lotes-vencidos.api';
import type { EntregaPedida, Venta } from '../../servicios/ventas.api';
import { autorizarVencido, type CredencialesDeVencido, type VencidoAutorizado } from '../autorizacion-de-vencido';

type LotesDeLaEntrega = Pick<EntregaPedida, 'lotes' | 'lotesPorRegistrar'>;

/** La salida de un pedido, para que quien autoriza un lote vencido vea qué autoriza. */
export const salidaDeLaEntrega = (venta: Venta, { lotes, lotesPorRegistrar }: LotesDeLaEntrega): SalidaConVencidos => ({
  tipo: 'entrega',
  ventaId: venta.id,
  lotes,
  ...(lotesPorRegistrar ? { lotesPorRegistrar } : {}),
});

/** La autorización del lote vencido, ligada a este pedido y a los lotes elegidos. */
export async function pedirVencidoDeLaEntrega(
  venta: Venta,
  lotes: LotesDeLaEntrega,
  credenciales: CredencialesDeVencido,
): Promise<VencidoAutorizado> {
  const salida = salidaDeLaEntrega(venta, lotes);
  const { concedida: _concedida, ...vencido } = await autorizarVencido(venta.cajaId, salida, credenciales);
  return vencido;
}
