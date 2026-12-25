import type { PagoConLineas } from '../../../dominio/pago-con-lineas.js';
import { retencionDelPago } from '../../../dominio/pago-con-tarjeta.js';
import type { RepositorioDePagos } from '../../puertos/puertos-de-pagos.js';
import type { LineaRevisada } from './dependencias-de-pagos.js';

/** Lo que descuenta cada línea nueva de un pago, sin contar lo que ese mismo pago ya descontaba. */
export async function retencionesAlReaplicar(
  pagos: Pick<RepositorioDePagos, 'conRetencionYaDescontada'>,
  pago: PagoConLineas,
  lineas: readonly LineaRevisada[],
): Promise<number[]> {
  const ya = await pagos.conRetencionYaDescontada(lineas.map(({ fila }) => fila.documento.id));
  for (const { cargoId, retencionDescontadaCentavos } of pago.lineas) {
    if (retencionDescontadaCentavos > 0) ya.delete(cargoId);
  }
  return lineas.map(({ fila: { documento } }) => retencionDelPago(pago.forma, documento, ya.has(documento.id)));
}
