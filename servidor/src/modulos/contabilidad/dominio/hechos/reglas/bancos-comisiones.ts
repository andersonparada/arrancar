import type { DatosDeMovimientoEnElEvento } from '../../../../core/contratos/bancos-movimientos.contratos.js';
import { ComisionConFactura } from '../errores-de-hechos.js';
import type { ContextoDeReglas } from '../plan-de-hecho.js';

/**
 * CT-P15: con la opción «por Libro de compras», una nota de débito de un concepto que admite factura llega sin ligar (la
 * ligada no se publica) y se rechaza: la factura FEL de la comisión ya hace el gasto y el IVA, y la nota los duplicaría.
 * @throws ComisionConFactura
 */
export function exigirComisionSinFactura(datos: DatosDeMovimientoEnElEvento, contexto: ContextoDeReglas): void {
  if (contexto.comisionesConFactura !== 'por_libro_de_compras' || datos.tipo !== 'debito') return;
  if (datos.conceptos.some((concepto) => concepto.admiteFactura)) throw new ComisionConFactura(datos.movimientoId);
}
