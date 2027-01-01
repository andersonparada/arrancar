import '../../core/contratos/contabilidad-ventas-sin-factura.contratos.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { VentasSinFacturaDelMes } from '../aplicacion/puertos/puertos-de-ventas-sin-factura.js';
import { VentasSinFacturaContablesDrizzle } from './persistencia/ventas-sin-factura.drizzle.js';

/** La cuenta la lee Contabilidad; las ventas, quien responda (con Ventas y cobros apagado, nadie). */
export class VentasSinFacturaEnMediador implements VentasSinFacturaDelMes {
  private readonly consultas = new VentasSinFacturaContablesDrizzle();

  async leer(operador: Operador, hasta: string) {
    const contabilidad = await this.consultas.leer();
    if (contabilidad.cuenta === null) return null;
    const [respuesta] = await mediador.preguntarATodos(operador, 'cuentas-por-cobrar.ventas_sin_factura_al_corte', {
      hasta,
    });
    return { hasta, contabilidad, ventas: respuesta?.respuesta ?? null };
  }
}
