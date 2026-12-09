import { restoDelMes } from './bonificacion.js';
import type { ContextoDeCalculo } from './contexto.js';
import { centavosDeTexto } from './dinero.js';
import { aEntero } from './fraccion.js';
import type { LineaCalculada } from './salida.js';

/**
 * El monto mensual (el ISR de la fase 1, C10) paga o retiene lo que corresponde a los días de cada planilla y nunca más de
 * lo que falta del mes: el tope es el valor mensual menos lo aplicado por otras planillas aprobadas del mismo mes. Si la
 * persona tuvo varios tramos con el mismo concepto, el tope se reparte en el orden de las líneas.
 */
export function aplicarTopeMensual(lineas: readonly LineaCalculada[], contexto: ContextoDeCalculo): LineaCalculada[] {
  const restante = new Map<string, number>();
  return lineas.map((linea) => {
    const concepto = contexto.conceptoPorId.get(linea.conceptoId);
    if (concepto?.formaDeCalculo !== 'monto_mensual' || linea.valor === null) return linea;
    const mensual = aEntero(centavosDeTexto(linea.valor));
    const aplicado = contexto.entrada.aplicadoEnElMes.get(linea.conceptoId) ?? 0;
    const queda = restante.get(linea.conceptoId) ?? restoDelMes(mensual, aplicado);
    const monto = Math.min(linea.monto, queda);
    restante.set(linea.conceptoId, queda - monto);
    return { ...linea, monto };
  });
}
