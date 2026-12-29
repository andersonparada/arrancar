import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { VentaSinFactura } from '../../../dominio/ventas-sin-factura.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import {
  ventasDelMes,
  type DependenciasDeVentasSinFactura,
} from '../../apoyo/ventas-sin-factura/dependencias-de-ventas-sin-factura.js';

export type VentaSinFacturaDto = ReturnType<typeof dtoDeVentaSinFactura>;

const dtoDeVentaSinFactura = (venta: VentaSinFactura) => ({
  ventaId: venta.ventaId,
  numero: venta.numero,
  fechaDeEntrega: venta.fechaDeEntrega,
  nombreDelCliente: venta.nombreDelCliente,
  estadoFiscal: venta.estadoFiscal,
  total: deCentavos(venta.totalCentavos),
  iva: deCentavos(venta.ivaCentavos),
  ivaExigible: deCentavos(venta.ivaExigibleCentavos),
  todaviaNoExigible: venta.ivaCentavos > 0 && venta.ivaExigibleCentavos === 0,
  ajustada: venta.ajustada,
});

/** Lo que se entregó en un mes y al terminarlo seguía sin factura. */
export class ListarVentasSinFactura extends CasoDeUsoConFuncion<{ mes: string }, VentaSinFacturaDto[]> {
  readonly requisito = exento('Lectura de lo vendido sin factura');

  constructor(private readonly dependencias: DependenciasDeVentasSinFactura) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, { mes }: { mes: string }): Promise<VentaSinFacturaDto[]> {
    return (await ventasDelMes(this.dependencias, operador, mes)).map(dtoDeVentaSinFactura);
  }
}
