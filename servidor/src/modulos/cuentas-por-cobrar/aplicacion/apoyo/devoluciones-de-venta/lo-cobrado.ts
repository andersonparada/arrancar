import type { PagoPorAnular } from '../../../dominio/anulacion-de-venta.js';
import { loCobradoPorDevolver, type BajasDeLaDeuda, type LoCobrado } from '../../../dominio/venta-por-devolver.js';
import type {
  LecturasDeDevolucionesDeVenta,
  VentaPorDevolver,
} from '../../puertos/puertos-de-devoluciones-de-venta.js';

export interface VentaPorCuadrar {
  venta: Pick<VentaPorDevolver, 'id' | 'totalCentavos'>;
  /** Lo que se debe y cómo bajó; `null` sin cargo vigente. */
  deuda: { saldoCentavos: number; bajas: BajasDeLaDeuda } | null;
  pagos: readonly PagoPorAnular[];
}

/** Lo que el cliente pagó de la venta y todavía se le puede entregar o dejar a favor. */
export async function loCobradoDeLaVenta(
  devoluciones: LecturasDeDevolucionesDeVenta,
  { venta, deuda, pagos }: VentaPorCuadrar,
): Promise<LoCobrado> {
  const vigentes = await devoluciones.vigentesDeLaVenta(venta.id);
  return loCobradoPorDevolver({
    totalCentavos: venta.totalCentavos,
    saldoCentavos: deuda?.saldoCentavos ?? null,
    pagadoCentavos: pagos.reduce((suma, pago) => suma + pago.montoCentavos, 0),
    devueltoCentavos: vigentes.reduce((suma, devolucion) => suma + devolucion.totalCentavos, 0),
    retenidoCentavos: deuda?.bajas.retenidoCentavos ?? 0,
    rebajadoSinDineroCentavos: deuda?.bajas.rebajadoSinDineroCentavos ?? 0,
  });
}
