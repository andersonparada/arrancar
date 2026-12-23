import { estaEnElRango, inicioDeLaSemana } from './calendario-de-calculo.js';
import type { ContextoDeCalculo } from './contexto.js';
import type { Devengado } from './devengado.js';
import type { CondicionDeOtraFecha } from './entrada.js';

/**
 * Las condiciones que otro grupo ya cubrió con semanas de trabajo que empiezan otro día. Su séptimo no se puede restar por
 * semana, así que la complementaria no cuenta esas fechas desde el inicio de su período: se compara solo contra lo pagado
 * con sus mismas semanas (PL-DESC-a). Antes del período, la ordinaria contó los días de la relación y la complementaria
 * también. La ordinaria no resta lo ya pagado.
 */
function cubiertasConOtraSemana({ entrada }: ContextoDeCalculo): CondicionDeOtraFecha[] {
  const { complementaria, condicionesDeOtrasFechas, fechaAncla } = entrada;
  if (!complementaria) return [];
  return condicionesDeOtrasFechas.filter(
    (otra) =>
      otra.pagada && otra.fechaAncla !== null && inicioDeLaSemana(otra.fechaAncla, fechaAncla) !== otra.fechaAncla,
  );
}

/** ¿La fecha quedó fuera del séptimo de esta complementaria porque la cubrió un grupo con otra semana? */
export function esDeOtraSemana(fecha: string, contexto: ContextoDeCalculo): boolean {
  const { periodo, tramos } = contexto.entrada;
  if (fecha < periodo.desde || tramos.some((tramo) => estaEnElRango(fecha, tramo))) return false;
  return cubiertasConOtraSemana(contexto).some((otra) => estaEnElRango(fecha, otra));
}

/** Lo devengado sin las fechas de un grupo con otra semana. */
export function devengadoDeSusSemanas({ valuadas, complementos }: Devengado, contexto: ContextoDeCalculo): Devengado {
  return {
    valuadas: valuadas.filter(({ novedad }) => !esDeOtraSemana(novedad.fecha, contexto)),
    complementos: new Map([...complementos].filter(([fecha]) => !esDeOtraSemana(fecha, contexto))),
  };
}

/** ¿Un grupo con otra semana cubrió días de este período? El séptimo de la complementaria queda por revisar. */
export function hayDiasDeOtraSemana(contexto: ContextoDeCalculo): boolean {
  const { desde, hasta } = contexto.entrada.periodo;
  return cubiertasConOtraSemana(contexto).some((otra) => otra.desde <= hasta && otra.hasta >= desde);
}
