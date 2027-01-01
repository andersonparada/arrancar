import { diasDelPeriodo, sumarDias } from '../periodos-de-planilla.js';
import { estaEnElRango } from './calendario-de-calculo.js';
import type { ContextoDeCalculo } from './contexto.js';
import { contextoGanado, seDebe } from './cuenta-del-asueto-de-comision.js';
import { cubre, esSemanal, type ComisionGanada } from './periodo-ganado.js';
import type { AvisoDeRecibo } from './salida.js';

/** El primer día de la semana de la fecha, con las semanas que empiezan como la de `referencia`. */
function inicioDeLaSemana(fecha: string, referencia: string): string {
  const desfase = (diasDelPeriodo({ desde: referencia, hasta: fecha }) - 1) % 7;
  return sumarDias(fecha, -((desfase + 7) % 7));
}

/**
 * La comisión por semana paga el asueto de la siguiente (CT art. 129). Si hay un asueto en la planilla, la persona ya
 * estaba la semana anterior y no hay comisión aprobada de esa semana, no se calcula en cero sin decirlo (PL-COM-d).
 */
export function avisosDeSemanaAnterior(
  contexto: ContextoDeCalculo,
  propias: readonly ComisionGanada[],
): AvisoDeRecibo[] {
  const { periodo, trabajador, historiaDeComisiones } = contexto.entrada;
  const semanales = [...propias, ...(historiaDeComisiones?.comisiones ?? [])].filter(({ periodo: ganado }) =>
    esSemanal(ganado),
  );
  const referencia = semanales[0]?.periodo.desde;
  if (referencia === undefined) return [];
  const ganado = contextoGanado(contexto);
  const inicio = trabajador.inicioDeLaRelacion;
  const sinComision = (fecha: string) =>
    inicio < inicioDeLaSemana(fecha, referencia) &&
    !semanales.some((otra) => !estaEnElRango(fecha, otra.periodo) && cubre(otra.periodo, fecha, inicio));
  return ganado.entrada.asuetos
    .filter((asueto) => estaEnElRango(asueto.fecha, periodo) && seDebe(asueto, ganado) && sinComision(asueto.fecha))
    .map(({ fecha }) => ({ codigo: 'comision_asueto_semana_anterior', detalle: fecha }));
}
