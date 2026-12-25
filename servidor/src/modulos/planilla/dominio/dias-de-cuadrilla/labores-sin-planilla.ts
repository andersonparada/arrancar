/**
 * Las labores anotadas en «El día de la cuadrilla» que todavía no están en una planilla aprobada: su costo no está en
 * ningún mes (`diseno-dia-de-la-cuadrilla.md` §13). Solo avisa.
 */
import type { CostoEstimadoDeLabor } from './costo-estimado.js';

/** Porcentajes en centésimas: 12.67 es 1267. */
export interface CargasDelPatrono {
  cuotasPatronales: number;
  prestaciones: number;
}

export interface LaboresSinPlanilla {
  labores: number;
  /** Las que tienen a alguien sin precio o sin cantidad: su costo no está completo. */
  incompletas: number;
  /** Salario, séptimo, bonificación y cargas, por confirmar. */
  estimadoCentavos: number;
}

const aplicar = (centavos: number, centesimas: number) => Math.round((centavos * centesimas) / 10_000);

/** Las cargas van sobre el total y no labor por labor; las cuotas, solo sobre quienes cotizan. */
export function resumirLaboresSinPlanilla(
  labores: readonly CostoEstimadoDeLabor[],
  { cuotasPatronales, prestaciones }: CargasDelPatrono,
): LaboresSinPlanilla {
  const sumar = (dato: (labor: CostoEstimadoDeLabor) => number) => labores.reduce((total, l) => total + dato(l), 0);
  const salarial = sumar((l) => l.salarialCentavos);
  const cargas =
    aplicar(
      sumar((l) => l.salarialConIgssCentavos),
      cuotasPatronales,
    ) + aplicar(salarial, prestaciones);
  return {
    labores: labores.length,
    incompletas: labores.filter((l) => l.renglonesIncompletos > 0).length,
    estimadoCentavos: salarial + sumar((l) => l.bonificacionCentavos) + cargas,
  };
}
