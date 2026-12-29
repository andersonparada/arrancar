import { cobraPorCalendario } from '../datos-de-puesto.js';
import { sumarDias } from '../periodos-de-planilla.js';
import { condicionDeLaFecha, esDescanso } from './condicion-de-la-fecha.js';
import type { ContextoDeCalculo } from './contexto.js';
import { estaDeGoce } from './dias-de-goce.js';
import type { NovedadDeCalculo } from './entrada.js';
import { RachaDelIgss } from './racha-del-igss.js';

/** Las ausencias que suspenden el contrato (CT art. 66 b), con o sin cobertura del IGSS. */
const SUSPENSIONES = ['suspension_igss', 'suspension_sin_cobertura_igss'];

const esSuspension = ({ motivoDeAusencia }: NovedadDeCalculo): boolean => SUSPENSIONES.includes(motivoDeAusencia ?? '');

/** Los días calendario que abarca una ausencia: desde su fecha, tantos como su cantidad (al menos uno). */
export const diasQueAbarca = ({ cantidad }: NovedadDeCalculo): number => Math.max(1, Math.ceil(Number(cantidad ?? 1)));

export const ausenciaCubre = (novedad: NovedadDeCalculo, dia: string): boolean =>
  novedad.fecha <= dia && dia <= sumarDias(novedad.fecha, diasQueAbarca(novedad) - 1);

/** Todo lo que el cálculo conoce: lo pendiente, los días previos y lo que ya tomó otra planilla (complementaria). */
export const novedadesConocidas = ({ entrada }: ContextoDeCalculo): NovedadDeCalculo[] => [
  ...entrada.novedadesPrevias,
  ...entrada.yaPagado.novedades,
  ...entrada.novedades,
];

export const esDelIgss = ({ motivoDeAusencia }: NovedadDeCalculo): boolean => motivoDeAusencia === 'suspension_igss';

/** Lo que dice que la persona ese día trabajó, faltó o tuvo permiso: un monto suelto no lo dice. */
const tieneAnotacion = (dia: string, novedades: readonly NovedadDeCalculo[]): boolean =>
  novedades.some(
    (novedad) =>
      novedad.clase !== 'monto' && (novedad.clase === 'ausencia' ? ausenciaCubre(novedad, dia) : novedad.fecha === dia),
  );

/** Las rachas de incapacidad del IGSS con todo lo que el cálculo conoce (lo del período, lo previo y lo ya tomado). */
export function rachaDelIgss(contexto: ContextoDeCalculo): RachaDelIgss {
  const conocidas = novedadesConocidas(contexto);
  const delIgss = conocidas.filter(esDelIgss);
  const esAsueto = (dia: string) => contexto.entrada.asuetos.some(({ fecha }) => fecha === dia);
  return new RachaDelIgss({
    anotado: (dia) => delIgss.some((novedad) => ausenciaCubre(novedad, dia)),
    puente: (dia) =>
      (esDescanso(dia, contexto) || esAsueto(dia)) && !estaDeGoce(contexto, dia) && !tieneAnotacion(dia, conocidas),
  });
}

/** ¿Es uno de los primeros `hasta` días de una incapacidad del IGSS? Los paga o no el patrono (Acuerdo 410). */
function enLosPrimerosDias(dia: string, racha: RachaDelIgss, hasta: number): boolean {
  if (!racha.cubre(dia)) return false;
  return Array.from({ length: hasta }, (_, i) => sumarDias(dia, -i)).some((fecha) => racha.empieza(fecha));
}

/** Qué pasa con un asueto según las suspensiones. */
export type AsuetoEnSuspension =
  /** Ninguna suspensión lo cubre: rige lo de siempre. */
  | 'fuera'
  /** Está en los días de incapacidad que la empresa paga (`planilla.suspension.asueto_hasta_el_dia`). */
  | 'se_paga'
  /** A sueldo, el primer día ya va en el sueldo: no se suma el asueto. */
  | 'en_el_sueldo'
  | 'no_se_paga';

/** El asueto dentro de una suspensión no se paga, salvo los primeros días de la incapacidad del IGSS. */
export function asuetoEnSuspension(fecha: string, contexto: ContextoDeCalculo): AsuetoEnSuspension {
  const racha = rachaDelIgss(contexto);
  const suspendido = novedadesConocidas(contexto)
    .filter(esSuspension)
    .some((novedad) => ausenciaCubre(novedad, fecha));
  if (!suspendido && !racha.cubre(fecha)) return 'fuera';
  const hasta = contexto.entrada.configuracion.asuetoEnSuspensionHastaElDia;
  if (!enLosPrimerosDias(fecha, racha, hasta)) return 'no_se_paga';
  const tipo = condicionDeLaFecha(fecha, contexto)?.tipoDePago;
  const conSueldo = tipo !== undefined && cobraPorCalendario(tipo);
  return conSueldo && racha.empieza(fecha) ? 'en_el_sueldo' : 'se_paga';
}

/** ¿La suspensión deja sin pagar el asueto aparte? */
export const suspendeElAsueto = (fecha: string, contexto: ContextoDeCalculo): boolean => {
  const caso = asuetoEnSuspension(fecha, contexto);
  return caso === 'no_se_paga' || caso === 'en_el_sueldo';
};
