import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { faltaDelRecargo, horasConRecargo } from '../../../dominio/dias-comunes-en-descanso.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import { pagaDias } from '../../../dominio/datos-de-planilla.js';
import { seCorrigeEn, type DiaComunEnDescanso } from '../../dias-comunes-en-descanso.js';
import type { FechaConDiasComunesDto, PersonaConDiaComunDto } from '../../dto/dias-comunes.dto.js';
import type { PlanillaConDias } from '../../puertos/puertos-de-dias-comunes.js';

const APROBADA = new Set(['aprobada', 'pagada']);

/** La planilla como la busca quien revisa los días comunes; nula si no paga días o no hay nada que mirar todavía. */
export function planillaConDias(planilla: Readonly<PropiedadesDePlanilla>): PlanillaConDias | null {
  const { id, grupoDePagoId, desde, hasta, tipo, estado } = planilla;
  if (!(pagaDias(tipo) || tipo === 'finiquito')) return null;
  if (estado !== 'calculada' && !APROBADA.has(estado)) return null;
  return { id: id.valor, grupoDePagoId, desde, hasta, aprobada: APROBADA.has(estado) };
}

/** Lo pagado de menos por una persona y fecha de una planilla aprobada. */
function diferenciaDe({ anotado, descanso, parte }: DiaComunEnDescanso): string {
  const pagado = anotado.reduce((suma, dia) => suma + Math.round(Number(dia.pagado) * 100), 0);
  return deCentavos(faltaDelRecargo(deCentavos(pagado), descanso, parte));
}

const personaDe = (dia: DiaComunEnDescanso, conDiferencia: boolean): PersonaConDiaComunDto => ({
  trabajadorId: dia.trabajadorId,
  nombre: dia.nombre,
  horas: deCentavos(horasConRecargo(dia.descanso, dia.parte, dia.jornada)),
  medioAsueto: dia.descanso === 'mas_de_medio_dia',
  seCorrigeEn: seCorrigeEn(dia),
  ...(conDiferencia && { diferencia: diferenciaDe(dia) }),
});

/** Agrupados por fecha; la diferencia, solo de una aprobada y a quien ve montos. */
export function porFecha(
  dias: readonly DiaComunEnDescanso[],
  { conDiferencia }: { conDiferencia: boolean },
): FechaConDiasComunesDto[] {
  const fechas = new Map<string, FechaConDiasComunesDto>();
  for (const dia of dias) {
    const fila = fechas.get(dia.fecha) ?? { fecha: dia.fecha, esAsueto: false, personas: [] };
    fila.esAsueto ||= dia.esAsueto;
    fila.personas.push(personaDe(dia, conDiferencia));
    fechas.set(dia.fecha, fila);
  }
  return [...fechas.values()];
}
