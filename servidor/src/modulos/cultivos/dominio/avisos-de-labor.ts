/** Una recomendación que no impide guardar la labor (`diseno-cultivos.md` §22.1). */
export interface AvisoDeLabor {
  codigo: 'jornales_sin_igss' | 'sin_prestaciones' | 'base_menor_al_minimo' | 'libro_de_salarios';
  mensaje: string;
}

export interface DatosParaAvisos {
  medios: number;
  mediosConIgss: number;
  factorDePrestaciones: number;
  /** La tarifa sin la bonificación, en centavos. */
  baseCentavos: number;
  /** El salario mínimo agrícola diario sin bonificación, en centavos; nulo si la empresa no lo configuró. */
  salarioMinimoCentavos: number | null;
}

const SIN_IGSS =
  'La ley obliga a inscribir en el IGSS a todo trabajador desde el primero (AG 9-2023). El IGSS puede cobrar las cuotas atrasadas con recargos, y el salario sin planilla del IGSS puede no ser deducible del ISR.';
const SIN_PRESTACIONES =
  'Las prestaciones (aguinaldo, bono 14, vacaciones, indemnización) se deben aunque el trabajador no esté en el IGSS; el costo de este jornal no las incluye.';
const BAJO_EL_MINIMO = 'La tarifa sin bonificación es menor que el salario mínimo agrícola.';
const LIBRO_DE_SALARIOS =
  'La planilla de campo no sustituye el libro de salarios que exige el Código de Trabajo art. 102 al patrono con 10 o más trabajadores.';

/** Los avisos de una labor con jornales; sin jornales no hay nada que avisar. */
export function avisosDeLabor(datos: DatosParaAvisos): AvisoDeLabor[] {
  if (datos.medios === 0) return [];
  const avisos: AvisoDeLabor[] = [];
  if (datos.mediosConIgss < datos.medios) avisos.push({ codigo: 'jornales_sin_igss', mensaje: SIN_IGSS });
  if (datos.factorDePrestaciones === 0) avisos.push({ codigo: 'sin_prestaciones', mensaje: SIN_PRESTACIONES });
  if (datos.salarioMinimoCentavos !== null && datos.baseCentavos < datos.salarioMinimoCentavos)
    avisos.push({ codigo: 'base_menor_al_minimo', mensaje: BAJO_EL_MINIMO });
  avisos.push({ codigo: 'libro_de_salarios', mensaje: LIBRO_DE_SALARIOS });
  return avisos;
}
