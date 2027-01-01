import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { VentasSinFacturaEnContabilidad } from '../../../core/contratos/contabilidad-ventas-sin-factura.contratos.js';
import type {
  FacturaDelDiaLeida,
  VentaSinFacturaLeida,
} from '../../dominio/reportes-de-ventas/pendientes-de-factura/tipos.js';

export interface ConsultasDePendientesDeFactura {
  /** Las sin factura y las que alguna vez lo estuvieron, entregadas hasta esa fecha. */
  ventas(hasta: string): Promise<VentaSinFacturaLeida[]>;
  /** Las facturas del día de las ventas del mes de `hasta`. */
  facturasDelDia(hasta: string): Promise<FacturaDelDiaLeida[]>;
  /** Lo facturado en el Libro por las ventas del mes de `hasta`, en centavos. */
  facturadoDelMes(hasta: string): Promise<number>;
  regimenIva(operador: Operador, hasta: string): Promise<string | null>;
}

export interface ContabilidadDeVentasSinFactura {
  /** Nulo con Contabilidad apagada. */
  leer(operador: Operador): Promise<VentasSinFacturaEnContabilidad | null>;
}
