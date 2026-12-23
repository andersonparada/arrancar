import type { OrigenLeido } from '../../puertos/asignaciones.js';

/** Cómo va la línea antes de esta asignación: el IVA que falta repartir y si lo que se asigna la completa. */
export interface RestoDeLaLinea {
  pendienteCentavos: number;
  completa: boolean;
}

/**
 * La parte del IVA no acreditable de la línea que le toca a lo que se asigna: proporcional al monto, redondeada al centavo
 * con enteros y sin pasar de lo que falta. La asignación que completa la línea se lleva todo lo que falta, así las partes
 * suman exactamente el IVA de la línea. Un movimiento de Bancos nunca lo lleva.
 */
export function parteDelIva(origen: OrigenLeido, montoCentavos: number, resto?: RestoDeLaLinea): number {
  if (origen.ivaNoAcreditableCentavos <= 0 || origen.costoCentavos <= 0) return 0;
  const pendiente = resto?.pendienteCentavos ?? origen.ivaNoAcreditableCentavos;
  if (resto?.completa) return Math.min(pendiente, montoCentavos);
  const costo = BigInt(origen.costoCentavos);
  const parte = (2n * BigInt(montoCentavos) * BigInt(origen.ivaNoAcreditableCentavos) + costo) / (2n * costo);
  return Math.min(Number(parte), pendiente, montoCentavos);
}
