import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { estaEnElRango, finDeLaSemana } from './calendario-de-calculo.js';
import { cuentaParaLaSemana, esDescanso } from './condicion-de-la-fecha.js';
import type { ContextoDeCalculo } from './contexto.js';
import { repartoDeLaAusencia } from './dias-acreditados.js';
import { estaDeGoce } from './dias-de-goce.js';
import { diasPorFecha } from './dias-por-fecha.js';
import { baseDeLaSemana, devengadoDeLaSemana, type Devengado } from './devengado.js';
import type { CondicionDeCalculo, NovedadDeCalculo } from './entrada.js';
import { aEntero, CERO, entre, esMenor, fraccion, menor, sumar, type Fraccion } from './fraccion.js';
import type { AvisoDeRecibo } from './salida.js';
import { devengadoDeSusSemanas } from './semanas-de-otro-grupo.js';

/** El séptimo de una semana antes de restar lo ya pagado. */
export interface SeptimoDeLaSemana {
  base: number;
  /** Días acreditados. */
  acreditados: Fraccion;
  /** Centavos. */
  monto: number;
  /** La parte del día de descanso que paga bonificación. */
  dias: Fraccion;
}

/** La semana que se revisa. */
export interface SemanaConCondicion {
  inicio: string;
  devengado: Devengado;
  contexto: ContextoDeCalculo;
  condicion: Pick<CondicionDeCalculo, 'tipoDePago'>;
}

const UN_DIA = fraccion(1);

/** Por fecha, lo que la semana tiene anotado como falta sin justificar, y las fechas con cualquier otra ausencia. */
function ausenciasPorFecha(contexto: ContextoDeCalculo) {
  const { novedadesPrevias, yaPagado, novedades } = contexto.entrada;
  const faltas = new Map<string, Fraccion>();
  const justificadas = new Set<string>();
  const ausencias = [...novedadesPrevias, ...yaPagado.novedades, ...novedades].filter(
    ({ clase }: NovedadDeCalculo) => clase === 'ausencia',
  );
  for (const ausencia of ausencias) {
    for (const [fecha, parte] of repartoDeLaAusencia(ausencia, contexto)) {
      if (ausencia.motivoDeAusencia !== 'injustificada') justificadas.add(fecha);
      else faltas.set(fecha, sumar(faltas.get(fecha) ?? CERO, parte));
    }
  }
  return { faltas, justificadas };
}

/**
 * El primer día de la semana con una falta **de día completo anotada** como injustificada, o `null`. Nunca sale de un día
 * sin anotar. No lo es: el descanso, un asueto, las vacaciones, los días fuera de la relación, el día con algo trabajado ni
 * el que además tiene un permiso o una suspensión (así se justifica una falta que una planilla ya tomó).
 */
export function fechaDeLaFalta({ inicio, devengado, contexto }: Omit<SemanaConCondicion, 'condicion'>): string | null {
  const semana = { desde: inicio, hasta: finDeLaSemana(inicio) };
  const { faltas, justificadas } = ausenciasPorFecha(contexto);
  const propias = devengadoDeLaSemana(inicio, devengadoDeSusSemanas(devengado, contexto).valuadas);
  const trabajadas = diasPorFecha(
    propias.map(({ novedad }) => novedad),
    contexto.entrada.tramos,
  );
  const asuetos = new Set(contexto.entrada.asuetos.map(({ fecha }) => fecha));
  const cuenta = (fecha: string) =>
    estaEnElRango(fecha, semana) &&
    cuentaParaLaSemana(fecha, contexto) &&
    !esDescanso(fecha, contexto) &&
    !estaDeGoce(contexto, fecha) &&
    !asuetos.has(fecha) &&
    !justificadas.has(fecha) &&
    !trabajadas.has(fecha);
  const completas = [...faltas].filter(([fecha, parte]) => !esMenor(parte, UN_DIA) && cuenta(fecha));
  return completas.map(([fecha]) => fecha).sort()[0] ?? null;
}

/** Lo devengado a destajo en la semana, con los complementos de los días en que solo hubo destajo. */
function baseDelDestajo(inicio: string, { devengado, contexto }: SemanaConCondicion): number {
  const { valuadas, complementos } = devengadoDeSusSemanas(devengado, contexto);
  const destajo = valuadas.filter(({ novedad }) => novedad.clase === 'unidades');
  const conOtroPago = new Set(
    valuadas.filter(({ novedad }) => novedad.clase !== 'unidades').map(({ novedad }) => novedad.fecha),
  );
  const fechas = new Set(destajo.map(({ novedad }) => novedad.fecha).filter((fecha) => !conOtroPago.has(fecha)));
  const suyos = new Map([...complementos].filter(([fecha]) => fechas.has(fecha)));
  return baseDeLaSemana(inicio, { valuadas: destajo, complementos: suyos });
}

/**
 * El séptimo que corresponde según `planilla.septimo.falta_injustificada`. Con «se pierde» y una falta, a jornal y por hora
 * no corresponde nada; en el mixto queda solo la sexta parte del destajo (CT art. 126). Al destajo nunca se le quita.
 */
export function segunLaFalta(
  semana: SemanaConCondicion,
  completo: SeptimoDeLaSemana,
): { septimo: SeptimoDeLaSemana; fecha: string | null } {
  const { condicion, contexto, inicio } = semana;
  const aplica = contexto.entrada.configuracion.septimoConFalta === 'se_pierde' && condicion.tipoDePago !== 'destajo';
  const fecha = aplica ? fechaDeLaFalta(semana) : null;
  if (fecha === null) return { septimo: completo, fecha };
  const base = condicion.tipoDePago === 'mixto' ? baseDelDestajo(inicio, semana) : 0;
  const divisor = fraccion(contexto.entrada.configuracion.septimoDiasDeLaSemana);
  const monto = aEntero(menor(entre(fraccion(base), divisor), entre(fraccion(base), completo.acreditados)));
  return { septimo: { ...completo, base, monto }, fecha };
}

/**
 * Lo que se le dice a quien calcula: lo que no se paga por la falta o, si una planilla aprobada ya lo había pagado, que no
 * se le quita. `monto` solo llega a quien ve montos.
 */
export function avisosDeLaFalta(datos: {
  fecha: string | null;
  completo: number;
  corresponde: number;
  pagado: number;
}): AvisoDeRecibo[] {
  const { fecha, completo, corresponde, pagado } = datos;
  if (fecha === null) return [];
  if (pagado > corresponde) return [{ codigo: 'falta_con_septimo_ya_pagado', detalle: fecha }];
  const perdido = completo - Math.max(pagado, corresponde);
  if (perdido <= 0) return [];
  return [{ codigo: 'septimo_perdido_por_falta', detalle: fecha, monto: deCentavos(perdido) }];
}
