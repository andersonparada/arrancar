import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { conSuUnidad } from '../../impresion/escritura-de-la-cuenta.js';
import { faltaDeLoPagado, horasConRecargo, loProducido } from '../../../dominio/dias-comunes-en-descanso.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import { pagaDias } from '../../../dominio/datos-de-planilla.js';
import { seCorrigeEn, type DiaComunEnDescanso } from '../../dias-comunes-en-descanso.js';
import type { FechaConDiasComunesDto, FechaConRecargosDto, PersonaConDiaComunDto } from '../../dto/dias-comunes.dto.js';
import type { RecargoEnDiaComun } from '../../recargos-en-dia-comun.js';
import type { PlanillaConDias } from '../../puertos/puertos-de-dias-comunes.js';

const APROBADA = new Set(['aprobada', 'pagada']);

/** La planilla como la busca quien revisa los días comunes; nula si no paga días o no hay nada que mirar todavía. */
export function planillaConDias(planilla: Readonly<PropiedadesDePlanilla>): PlanillaConDias | null {
  const { id, grupoDePagoId, desde, hasta, tipo, estado } = planilla;
  if (!(pagaDias(tipo) || tipo === 'finiquito')) return null;
  if (estado !== 'calculada' && !APROBADA.has(estado)) return null;
  const finiquito = tipo === 'finiquito';
  return { id: id.valor, grupoDePagoId, desde, hasta, aprobada: APROBADA.has(estado), finiquito };
}

/** Lo pagado de menos por una persona y fecha de una planilla aprobada. */
function diferenciaDe({ anotado, descanso, parte }: DiaComunEnDescanso): string {
  return deCentavos(faltaDeLoPagado(anotado, descanso, parte));
}

const personaDe = (dia: DiaComunEnDescanso, conDiferencia: boolean): PersonaConDiaComunDto => ({
  trabajadorId: dia.trabajadorId,
  nombre: dia.nombre,
  horas: deCentavos(horasConRecargo(dia.descanso, dia.parte, dia.jornada)),
  medioAsueto: dia.descanso === 'mas_de_medio_dia',
  seCorrigeEn: seCorrigeEn(dia),
  producido: producidoEnPalabras(dia),
  ...(conDiferencia && { diferencia: diferenciaDe(dia) }),
});

/** «40 cajas», si lo anotado es un destajo. */
function producidoEnPalabras({ anotado }: DiaComunEnDescanso): string | null {
  const producido = loProducido(anotado);
  return producido && conSuUnidad(producido.cantidad, producido.unidad);
}

/** Agrupados por fecha; la diferencia, solo de una aprobada y a quien ve montos. */
export function porFecha(
  dias: readonly DiaComunEnDescanso[],
  { conDiferencia, hoy }: { conDiferencia: boolean; hoy: string },
): FechaConDiasComunesDto[] {
  const fechas = new Map<string, FechaConDiasComunesDto>();
  for (const dia of dias) {
    const nueva = { fecha: dia.fecha, esAsueto: false, todaviaNoLlega: dia.fecha > hoy, personas: [] };
    const fila: FechaConDiasComunesDto = fechas.get(dia.fecha) ?? nueva;
    fila.esAsueto ||= dia.esAsueto;
    fila.personas.push(personaDe(dia, conDiferencia));
    fechas.set(dia.fecha, fila);
  }
  return [...fechas.values()];
}

/** Los recargos que sobran, agrupados por fecha, con lo que hace falta para volverlos día común. */
export function recargosPorFecha(recargos: readonly RecargoEnDiaComun[]): FechaConRecargosDto[] {
  const fechas = new Map<string, FechaConRecargosDto>();
  for (const recargo of recargos) {
    const fila = fechas.get(recargo.fecha) ?? { fecha: recargo.fecha, personas: [] };
    const { trabajadorId, nombre, horas } = recargo;
    fila.personas.push({ trabajadorId, nombre, horas: deCentavos(horas), seCorrigeEn: seCorrigeEn(recargo) });
    fechas.set(recargo.fecha, fila);
  }
  return [...fechas.values()];
}
