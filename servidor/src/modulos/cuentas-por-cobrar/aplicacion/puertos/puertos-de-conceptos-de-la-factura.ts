import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { ConceptoDeIngresoPermitido, LineaPorFacturar } from '../../dominio/conceptos-de-la-factura.js';

/** Lo que «Registrar su factura» lee para pedir los conceptos que la venta no dice. */
export interface LecturasDeConceptosDeLaFactura {
  lineasDeLaVenta(ventaId: string): Promise<LineaPorFacturar[]>;
  /** Los conceptos activos, sin los de sistema. */
  conceptosDeIngreso(): Promise<ConceptoDeIngresoPermitido[]>;
  /** De esos conceptos, los que están inactivos. */
  conceptosInactivos(conceptoIds: readonly string[]): Promise<{ id: string; nombre: string }[]>;
  /** El concepto que hoy tiene cada producto, de los que tienen uno. */
  conceptosDeHoy(productoIds: readonly string[]): Promise<Map<string, string>>;
  /** Los conceptos de la última factura que cubrió la venta y se anuló, por tipo. */
  deLaFacturaAnterior(ventaId: string): Promise<Pick<ConceptoDeIngresoPermitido, 'id' | 'tipo'>[]>;
}

export interface CuentasDeIngresoDeLaVenta {
  /** De esos conceptos, los que tienen una cuenta distinta de la general donde ya se anotó el ingreso de la venta. */
  conOtraCuenta(operador: Operador, ventaId: string, conceptoIds: readonly string[]): Promise<Set<string>>;
}
