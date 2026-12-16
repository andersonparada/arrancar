import type { ContextoDeCalculo } from './contexto.js';
import { devengadoEnDineroDe } from './bases.js';
import type { LineaCalculada } from './salida.js';

/** Prelación de los descuentos (§3.10): primero la cuota del IGSS, luego el ISR, luego lo demás en el orden del recibo. */
function rango(linea: LineaCalculada, contexto: ContextoDeCalculo): [number, number] {
  const orden = contexto.conceptoPorId.get(linea.conceptoId)?.ordenEnRecibo ?? 0;
  if (linea.naturaleza === 'igss_laboral') return [0, orden];
  return linea.naturaleza === 'isr' ? [1, orden] : [2, orden];
}

const compararRango = (a: [number, number], b: [number, number]): number => a[0] - b[0] || a[1] - b[1];

/**
 * Aplica los descuentos al neto, que nunca queda negativo (§3.9, paso 10): lo que no cupo se guarda como pendiente en la
 * línea y no se fuerza. La prelación completa de embargos y préstamos (PL-8) se suma a este orden.
 */
export function aplicarDescuentos(lineas: readonly LineaCalculada[], contexto: ContextoDeCalculo): LineaCalculada[] {
  let disponible = devengadoEnDineroDe(lineas);
  const aplicadas = new Map<LineaCalculada, LineaCalculada>();
  const descuentos = lineas
    .filter((linea) => linea.tipo === 'descuento')
    .sort((a, b) => compararRango(rango(a, contexto), rango(b, contexto)));
  for (const linea of descuentos) {
    const monto = Math.min(linea.monto, disponible);
    disponible -= monto;
    aplicadas.set(linea, { ...linea, monto, pendienteNoDescontado: linea.monto - monto });
  }
  return lineas.map((linea) => aplicadas.get(linea) ?? linea);
}
