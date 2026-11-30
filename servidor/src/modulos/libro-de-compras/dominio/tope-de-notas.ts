import { NotaSuperaLaFactura } from './errores-de-documento.js';
import { NotaDeDebitoSostieneNotasDeCredito } from './errores-de-baja.js';
import type { TipoDeNota } from './tipos-de-documento.js';

/** La factura con lo que ya corrigieron sus notas vigentes, por familia de nota. Montos en centavos. */
export interface FacturaConNotas {
  total: number;
  iva: number;
  totalDeNotasDeCredito: number;
  ivaDeNotasDeCredito: number;
  totalDeNotasDeDebito: number;
  ivaDeNotasDeDebito: number;
  /** Solo si la factura es de otra moneda: los mismos totales en esa moneda, que es en la que se mide el tope. */
  enMoneda?: TotalesEnMoneda;
}

/** El total de la factura y de sus notas vigentes en la moneda de la factura, en centavos. */
export interface TotalesEnMoneda {
  total: number;
  totalDeNotasDeCredito: number;
  totalDeNotasDeDebito: number;
}

/**
 * El tope del total de las notas de crédito: su suma no pasa de la factura más sus notas de débito vigentes. La nota
 * de débito aumenta la factura, así que no tiene tope propio. El tope del IVA es el mismo, con
 * `exigirNotaCoherenteConLaFactura`. Si la factura es de otra moneda, el tope se mide en esa moneda (cada nota tiene su
 * propio tipo de cambio, así que en quetzales una nota de la misma cantidad podría pasarse o quedar corta). La fila de la factura debe estar bloqueada (`for update`) para que dos notas a la
 * vez no se pasen.
 * @throws NotaSuperaLaFactura.
 */
export function exigirQueLaNotaNoSupereLaFactura(
  factura: FacturaConNotas,
  nota: { tipo: TipoDeNota; total: number; totalEnMoneda?: number },
): void {
  if (nota.tipo !== 'nota_de_credito') return;
  const { enMoneda } = factura;
  const pasa =
    enMoneda && nota.totalEnMoneda !== undefined
      ? enMoneda.totalDeNotasDeCredito + nota.totalEnMoneda > enMoneda.total + enMoneda.totalDeNotasDeDebito
      : factura.totalDeNotasDeCredito + nota.total > factura.total + factura.totalDeNotasDeDebito;
  if (pasa) throw new NotaSuperaLaFactura();
}

/**
 * Anular o eliminar una nota de débito: las notas de crédito vigentes deben seguir cabiendo sin ella, es decir en la
 * factura más las demás notas de débito, en total y en IVA. Si la factura es de otra moneda, se mide solo el total y en
 * esa moneda (igual que al registrar la nota de crédito): cada nota tiene su propio tipo de cambio y no hay tope de IVA.
 * @throws NotaDeDebitoSostieneNotasDeCredito.
 */
export function exigirQueLasNotasDeCreditoSigaCabiendo(
  factura: FacturaConNotas,
  notaDeDebitoQueSeQuita: { total: number; iva: number; totalEnMoneda?: number },
): void {
  const { enMoneda } = factura;
  if (enMoneda && notaDeDebitoQueSeQuita.totalEnMoneda !== undefined) {
    const queda = enMoneda.total + enMoneda.totalDeNotasDeDebito - notaDeDebitoQueSeQuita.totalEnMoneda;
    if (enMoneda.totalDeNotasDeCredito > queda) throw new NotaDeDebitoSostieneNotasDeCredito();
    return;
  }
  const totalQueQueda = factura.total + factura.totalDeNotasDeDebito - notaDeDebitoQueSeQuita.total;
  const ivaQueQueda = factura.iva + factura.ivaDeNotasDeDebito - notaDeDebitoQueSeQuita.iva;
  if (factura.totalDeNotasDeCredito > totalQueQueda || factura.ivaDeNotasDeCredito > ivaQueQueda) {
    throw new NotaDeDebitoSostieneNotasDeCredito();
  }
}
