import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import type { Planilla } from '../../servicios/planillas.api';

/** Lo que cuesta la planilla a la empresa: lo devengado más lo que paga la empresa por aportes y provisiones. */
export interface CostoDeLaPlanilla {
  devengado: string;
  aportes: string;
  provisiones: string;
  total: string;
}

const centavosDe = (texto: string | null): number | null => (texto === null ? null : aCentavos(texto));

/**
 * El costo total de la planilla con los totales que manda el servidor. Es `null` sin permiso de ver montos (los
 * totales llegan vacíos) y mientras la planilla no se calcule no hay costo que mostrar.
 */
export function costoDeLaPlanilla(planilla: Planilla): CostoDeLaPlanilla | null {
  const devengado = centavosDe(planilla.totalDevengado);
  const aportes = centavosDe(planilla.totalAportes);
  const provisiones = centavosDe(planilla.totalProvisiones);
  if (devengado === null || aportes === null || provisiones === null) return null;
  return {
    devengado: centavosATexto(devengado),
    aportes: centavosATexto(aportes),
    provisiones: centavosATexto(provisiones),
    total: centavosATexto(devengado + aportes + provisiones),
  };
}

/** Un recibo con su neto, para ordenar o sumar sin tocar el original. */
export function totalDeRecibos(netos: (string | null)[]): string | null {
  let suma = 0;
  for (const neto of netos) {
    const centavos = centavosDe(neto);
    if (centavos === null) return null;
    suma += centavos;
  }
  return centavosATexto(suma);
}
