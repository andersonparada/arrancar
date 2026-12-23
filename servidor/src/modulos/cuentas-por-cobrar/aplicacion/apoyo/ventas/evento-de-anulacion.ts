import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { VentaAnulada } from '../../../dominio/eventos-de-ventas.js';
import type { ConsultasParaVender, VentaParaAnular } from '../../puertos/puertos-de-ventas.js';
import type { DineroDeLaVenta } from './dinero-de-la-venta.js';
import { pagosDelEvento } from './pagos-de-los-eventos.js';
import type { RecibosDeLaVenta } from './reversion-de-cartera.js';

export interface VentaRecienAnulada {
  operador: Operador;
  venta: VentaParaAnular;
  recibos: RecibosDeLaVenta;
  dinero: DineroDeLaVenta;
  hoy: string;
}

/** Los pagos que no dejaron recibo (una venta que no pasó por la cartera). */
async function pagosSinRecibo(paraVender: ConsultasParaVender, { venta, recibos, dinero }: VentaRecienAnulada) {
  if (recibos.length > 0) return [];
  const pagos = await pagosDelEvento(paraVender, {
    pagos: dinero.pagos,
    recibos: [],
    esDirecta: venta.claseDeCaja === 'directa',
  });
  return pagos.map(({ medioId, montoCentavos, destinoDelDinero }) => ({ medioId, montoCentavos, destinoDelDinero }));
}

/** El aviso de que la venta se anuló, con lo que hace falta para revertirla. */
export async function eventoDeVentaAnulada(
  paraVender: ConsultasParaVender,
  anulada: VentaRecienAnulada,
): Promise<VentaAnulada> {
  const { operador, venta, recibos, hoy } = anulada;
  return new VentaAnulada({
    ...{ empresaId: operador.empresaId, fecha: hoy, ventaId: venta.id, fechaDeLaVenta: venta.fecha },
    ...{ clienteId: venta.clienteId, cargoId: venta.cargoId },
    ...{ clase: venta.clase, totalCentavos: aCentavos(venta.total), entregada: venta.fechaDeEntrega !== null },
    ...{ regimenIva: venta.regimenIva, regimenIsr: venta.regimenIsr },
    recibosAnulados: recibos.map((recibo) => recibo.cobroId),
    pagosSinRecibo: await pagosSinRecibo(paraVender, anulada),
  });
}
