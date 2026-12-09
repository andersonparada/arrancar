import type { PlanDeDocumento } from './plan-de-documento.js';
import { planDeSalidaConOrigen, type SalidaConOrigenEscrita } from './salida-con-origen.js';

/**
 * Revisa la salida que ordena Producción o Cultivos (insumos aplicados, `diseno-ventas-y-caja.md` §7.1): sale de la
 * bodega al costo del método y queda ligada a su origen (la aplicación, la orden de producción).
 * @throws DocumentoInvalido si no hay renglones, alguna cantidad no es positiva o falta el origen.
 */
export const planDeSalidaAProduccion = (datos: SalidaConOrigenEscrita): PlanDeDocumento =>
  planDeSalidaConOrigen('salida_a_produccion', datos);
