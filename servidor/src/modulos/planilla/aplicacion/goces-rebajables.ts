import { estaEnElRango } from '../dominio/calculo/calendario-de-calculo.js';
import { bajaConElGoce, formaDeSalario, motivoSinRebaja } from '../dominio/calculo/rebaja-por-goce.js';
import { GoceSinRebaja } from '../dominio/errores-de-vacaciones.js';
import type { Periodo } from '../dominio/periodos-de-planilla.js';
import type { GocesDeLaPlanilla } from './goces-del-calculo.js';
import type { PersonaParaCalcular } from './puertos/puertos-de-calculo.js';

/**
 * La condición pudo cambiar después de registrar el goce: si ahora paga un salario que no se puede rebajar, no se calcula.
 * @throws GoceSinRebaja con la primera persona que lo tenga.
 */
export function exigirGocesRebajables(
  personas: readonly PersonaParaCalcular[],
  { dias }: Pick<GocesDeLaPlanilla, 'dias'>,
  periodo: Periodo,
): void {
  for (const persona of personas) {
    const gozados = [...(dias.get(persona.trabajadorId)?.keys() ?? [])];
    if (!gozados.some((fecha) => estaEnElRango(fecha, periodo))) continue;
    const rebajables = persona.tramos.flatMap((tramo) => tramo.asignados).filter((a) => bajaConElGoce(a.concepto));
    for (const asignado of rebajables) {
      const motivo = motivoSinRebaja(formaDeSalario(asignado), periodo);
      if (motivo === null) continue;
      const { codigo } = asignado.concepto;
      throw new GoceSinRebaja({ concepto: codigo, motivo, periodo, persona: persona.nombre });
    }
  }
}
