/** Lo entregado a un cliente desde una forma con certificador que sigue sin factura y sin pagar. */
import type { LineaSinFactura } from '../../dominio/ventas-sin-factura.js';

export interface SaldoPorFacturar {
  clienteId: string;
  nombreDelCliente: string;
  montoCentavos: number;
}

export interface VentasSinFactura {
  /**
   * Lo que cada cliente debía, a esa fecha, de ventas entregadas y todavía sin factura. `null` si la empresa nunca ha
   * tenido formas con certificador: no hay nada que informar ni que nombrar.
   */
  porFacturarAl(fecha: string): Promise<SaldoPorFacturar[] | null>;
}

/** El ajuste de fin de mes de lo entregado sin factura y lo que hay que avisar al declarar. */
export interface AjustesSinFactura {
  /** `false` si la empresa nunca tuvo formas que certifican desde la venta: no hay nada que ajustar ni avisar. */
  certificaDesdeLaVenta(): Promise<boolean>;
  /** Las líneas de las ventas entregadas en el rango que al terminarlo no tenían factura, de todas las cajas. */
  lineasSinFactura(rango: { inicio: string; fin: string }): Promise<LineaSinFactura[]>;
  /** Facturas capturadas a mano en el rango que nadie ha confirmado. */
  sinConfirmar(rango: { inicio: string; fin: string }): Promise<number>;
  /** Ventas facturadas en el rango cuya anulación se pidió y todavía no termina, de todas las cajas. */
  anulacionesEnTramite(rango: { inicio: string; fin: string }): Promise<number>;
  /**
   * Toma hasta el final de la transacción las ventas entregadas en el rango, para que ninguna se anule ni se certifique
   * entre leer si ya se cerró y avisar su ajuste. Quien anula ya toma este candado; quien certifique (FEL-C4) debe
   * tomarlo antes de certificar.
   */
  bloquearVentas(rango: { inicio: string; fin: string }): Promise<void>;
  marcarAjustada(empresaId: string, ventaId: string, fecha: string): Promise<void>;
}
