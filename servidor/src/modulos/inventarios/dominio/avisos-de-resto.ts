import type { CausaDeResto } from '../../core/contratos/inventarios-restos.contratos.js';
import { avisosDeSaldosInicialesDeLaLinea, type EntornoDeSaldosIniciales } from './avisos-de-descarte.js';
import type { LineaDeCompra } from './linea-de-compra.js';

export const AVISO_DE_RESTO_SIN_SOPORTE =
  'El monto pasa a faltantes de inventario sin soporte. Avise a su contador para que revise el gasto y el crédito fiscal de esta compra.';

export const AVISO_DE_RESTO_EN_SALDOS_INICIALES =
  'El resto no vuelve a ser gasto, porque ya está en los saldos iniciales. Si lleva la contabilidad aquí, su monto queda en «Apertura por regularizar» hasta que su contador lo salde.';

export interface RestoHecho {
  linea: Pick<LineaDeCompra, 'tipoDeDocumento' | 'fechaEmision'>;
  causa: CausaDeResto;
  /** Solo con la causa `saldos_iniciales`. */
  saldosIniciales: EntornoDeSaldosIniciales | null;
}

/** Ninguno impide guardar. Con «ya está en los saldos iniciales», además, los de INV-5d. */
export function avisosDelResto({ linea, causa, saldosIniciales }: RestoHecho): string[] {
  if (causa === 'sin_soporte') return [AVISO_DE_RESTO_SIN_SOPORTE];
  if (!saldosIniciales) return [];
  return [AVISO_DE_RESTO_EN_SALDOS_INICIALES, ...avisosDeSaldosInicialesDeLaLinea(linea, saldosIniciales)];
}
