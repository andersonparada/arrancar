import type { PagoDeVentaEnEvento } from '../../../../core/contratos/cuentas-por-cobrar-ventas.contratos.js';
import type { DestinoDelDineroDeUnCobro } from '../../../../core/contratos/cuentas-por-cobrar.contratos.js';
import { destinoDelDinero } from '../../../dominio/cobros/eventos-de-cobros.js';
import { medioDeCobroDe } from '../../../dominio/cobros/medios-de-caja.js';
import type { ConsultasParaVender } from '../../puertos/puertos-de-ventas.js';
import type { ReciboDeUnPagoDeVenta } from './cobros-de-venta.js';

export interface PagoPorInformar {
  id: string;
  medioId: string;
  montoCentavos: number;
}

/**
 * Dónde queda el dinero de cada pago de una venta: lo dice su recibo y, si la venta no pasó por la cartera, su medio
 * según entre a un turno o a la venta directa.
 */
export async function pagosDelEvento(
  paraVender: ConsultasParaVender,
  {
    pagos,
    recibos,
    esDirecta,
  }: { pagos: readonly PagoPorInformar[]; recibos: readonly ReciboDeUnPagoDeVenta[]; esDirecta: boolean },
): Promise<PagoDeVentaEnEvento[]> {
  const medios = await paraVender.mediosDePago([...new Set(pagos.map((pago) => pago.medioId))]);
  const destinoSinRecibo = (medioId: string): DestinoDelDineroDeUnCobro => {
    const medio = medios.find((uno) => uno.id.valor === medioId);
    const tipo = (medio && medioDeCobroDe(medio)) ?? 'transferencia';
    return destinoDelDinero({ forma: esDirecta ? 'directo' : 'caja', medio: tipo });
  };
  return pagos.map(({ id, medioId, montoCentavos }) => {
    const recibo = recibos.find((uno) => uno.pagoId === id);
    return {
      medioId,
      montoCentavos,
      destinoDelDinero: recibo?.destinoDelDinero ?? destinoSinRecibo(medioId),
      cobroId: recibo?.cobroId ?? null,
    };
  });
}
