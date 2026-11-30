import type { TotalesDelDocumento } from '../totales-del-documento.js';
import { porcentajeDe, type ConfiguracionDeRetenciones } from './configuracion-de-retenciones.js';
import type { RetencionEsperada } from './retencion-recibida.js';

/** El IVA lo retiene por completo quien emite la factura especial (Ley del IVA art. 52): 100 % en centésimas. */
const TODO_EL_IVA = 10000;

/**
 * Las dos retenciones de la factura especial que le emite el comprador a la empresa (§4.5): el 100 % del IVA y el ISR
 * (5 % por omisión) sobre el valor sin IVA. Son **definitivas e informativas**: el comprador ya las enteró, nunca
 * entran en las retenciones acreditables. Una que dé cero no se guarda (una constancia no puede ser de cero).
 */
export function retencionesDeFacturaEspecial(
  totales: TotalesDelDocumento,
  configuracion: ConfiguracionDeRetenciones,
): RetencionEsperada[] {
  const baseDelIsr = totales.total - totales.iva;
  const montoDelIsr = porcentajeDe(baseDelIsr, configuracion.porcentajeIsrFacturaEspecial);
  const retenciones: RetencionEsperada[] = [];
  if (totales.iva > 0) {
    retenciones.push({ regla: 'iva_factura_especial', base: totales.iva, porcentaje: TODO_EL_IVA, monto: totales.iva });
  }
  if (baseDelIsr > 0 && montoDelIsr > 0) {
    retenciones.push({
      regla: 'isr_factura_especial',
      base: baseDelIsr,
      porcentaje: configuracion.porcentajeIsrFacturaEspecial,
      monto: montoDelIsr,
    });
  }
  return retenciones;
}
