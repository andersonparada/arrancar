import '../../core/contratos/contabilidad-ventas-sin-factura.contratos.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { ContabilidadDeVentasSinFactura } from '../aplicacion/puertos/puertos-de-pendientes-de-factura.js';

export class ContabilidadDeVentasEnMediador implements ContabilidadDeVentasSinFactura {
  async leer(operador: Operador) {
    const [respuesta] = await mediador.preguntarATodos(operador, 'contabilidad.ventas_sin_factura', {});
    return respuesta?.respuesta ?? null;
  }
}
