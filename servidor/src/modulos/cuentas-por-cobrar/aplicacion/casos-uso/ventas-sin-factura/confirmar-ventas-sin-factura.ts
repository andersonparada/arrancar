import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { VentaSinFacturaAjustada } from '../../../dominio/eventos-de-ventas.js';
import { MesSinTerminar, rangoDelMes, type VentaSinFactura } from '../../../dominio/ventas-sin-factura.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import {
  ventasDelMes,
  type DependenciasDeVentasSinFactura,
} from '../../apoyo/ventas-sin-factura/dependencias-de-ventas-sin-factura.js';

/** El contador confirma en lote el ajuste del mes: un asiento por venta, una sola vez. */
export class ConfirmarVentasSinFactura extends CasoDeUsoConFuncion<{ mes: string }, { ajustadas: number }> {
  readonly requisito = exento('No escribe en caja, crédito ni cartera: anota el ajuste y avisa a Contabilidad');

  constructor(private readonly dependencias: DependenciasDeVentasSinFactura) {
    super(dependencias.guardia);
  }

  /** @throws MesSinTerminar, AccesoDenegado o RecursoNoEncontrado. */
  protected async correr(operador: Operador, { mes }: { mes: string }): Promise<{ ajustadas: number }> {
    const { reloj, ajustes, publicadorDeEventos } = this.dependencias;
    const { fin } = rangoDelMes(mes);
    if (fin >= (await reloj.hoy(operador))) throw new MesSinTerminar();
    // Primero el candado y en otra consulta: las líneas se leen ya con lo que haya dejado quien lo tenía.
    await ajustes.bloquearVentas(rangoDelMes(mes));
    const porAjustar = (await ventasDelMes(this.dependencias, operador, mes)).filter((venta) => !venta.ajustada);
    for (const venta of porAjustar) await ajustes.marcarAjustada(operador.empresaId, venta.ventaId, fin);
    await publicadorDeEventos.publicar(porAjustar.map((venta) => evento(operador, venta, fin)));
    return { ajustadas: porAjustar.length };
  }
}

const evento = ({ empresaId }: Operador, venta: VentaSinFactura, fecha: string) => {
  const { ventaId, totalCentavos, ivaCentavos, ingresos, cerradaEl } = venta;
  return new VentaSinFacturaAjustada({ empresaId, ventaId, fecha, totalCentavos, ivaCentavos, ingresos, cerradaEl });
};
