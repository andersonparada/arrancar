/**
 * La mano de obra de «El día de la cuadrilla» que todavía no está en el auxiliar de la siembra: estimada y por confirmar
 * (`diseno-dia-de-la-cuadrilla.md` §10.4). Planilla entrega el salario de cada labor y aquí se le suman las cargas con los
 * factores de la empresa.
 */

export interface LaborPendiente {
  laborDelDiaId: string;
  salarialCentavos: number;
  salarialConIgssCentavos: number;
  bonificacionCentavos: number;
  renglonesPendientes: number;
  renglonesIncompletos: number;
}

/** Porcentajes en centésimas: 30.55 es 3055. */
export interface FactoresDeCarga {
  factorDePrestaciones: number;
  factorDeCuotasPatronales: number;
}

export interface ManoDeObraEstimada {
  salarialCentavos: number;
  bonificacionCentavos: number;
  cuotasPatronalesCentavos: number;
  prestacionesCentavos: number;
  /** Nulo si no hay con qué estimar: nunca se muestra Q0.00. */
  totalCentavos: number | null;
  faltanCargas: boolean;
  laboresPendientes: number;
  laboresIncompletas: number;
}

const aplicar = (centavos: number, factor: number) => Math.round((centavos * factor) / 10_000);

export const laboresSinPagar = (labores: readonly LaborPendiente[]): number =>
  labores.filter((labor) => labor.renglonesPendientes > 0).length;

/** Los montos de la siembra: las cargas se calculan sobre el total, no labor por labor. */
export function estimarManoDeObra(
  labores: readonly LaborPendiente[],
  { factorDePrestaciones, factorDeCuotasPatronales }: FactoresDeCarga,
): ManoDeObraEstimada {
  const sumar = (dato: (labor: LaborPendiente) => number) => labores.reduce((total, l) => total + dato(l), 0);
  const salarialCentavos = sumar((l) => l.salarialCentavos);
  const bonificacionCentavos = sumar((l) => l.bonificacionCentavos);
  const conIgss = sumar((l) => l.salarialConIgssCentavos);
  const cuotasPatronalesCentavos = aplicar(conIgss, factorDeCuotasPatronales);
  const prestacionesCentavos = aplicar(salarialCentavos, factorDePrestaciones);
  const total = salarialCentavos + bonificacionCentavos + cuotasPatronalesCentavos + prestacionesCentavos;
  return {
    salarialCentavos,
    bonificacionCentavos,
    cuotasPatronalesCentavos,
    prestacionesCentavos,
    totalCentavos: total > 0 ? total : null,
    faltanCargas: factorDePrestaciones === 0 || factorDeCuotasPatronales === 0,
    laboresPendientes: laboresSinPagar(labores),
    laboresIncompletas: labores.filter((labor) => labor.renglonesIncompletos > 0).length,
  };
}
