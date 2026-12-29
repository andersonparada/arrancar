import { cobraPorCalendario } from '../datos-de-puesto.js';
import { sumarDias } from '../periodos-de-planilla.js';
import { quedaSinExplicar } from './cobertura-del-dia.js';
import { descansoDelDia, type SemanaDeLaPersona } from './descanso-o-asueto.js';
import type * as tipos from './dias-sin-anotar.tipos.js';
import { diaIso, horarioQueRige, type HorarioCorto } from '../horarios-cortos/horario-corto.js';
import { inicioDeLaSemana } from '../calculo/calendario-de-calculo.js';
import { cuadrillaDeLaFecha, inicioDeLasCuadrillas, type DeQuienEs } from './pertenencia-a-cuadrilla.js';

export interface LoAnotado extends DeQuienEs {
  dias: readonly tipos.DiaAnotadoDeCuadrilla[];
  tramos: readonly tipos.TramoDeCondicion[];
  aMano: readonly tipos.CoberturaAMano[];
  /** Los horarios cortos de la empresa y de sus cuadrillas. */
  horarios: readonly HorarioCorto[];
}

export interface PeriodoPorRevisar {
  desde: string;
  /** El fin del período o hoy, lo que llegue primero. */
  hasta: string;
  semanasDeFinDeSemana: number;
  asuetosDe: (tramo: tipos.TramoDeCondicion) => SemanaDeLaPersona['asuetos'];
}

interface LoDeLaPersona {
  trabajadorId: string;
  cuadrillaEl: (fecha: string) => string | null;
  tramos: readonly tipos.TramoDeCondicion[];
  suyas: tipos.AsistenciaAnotada[];
}

interface Vistas {
  suyas: tipos.AsistenciaAnotada[];
  p: PeriodoPorRevisar;
}

const fechasEntre = (desde: string, hasta: string): string[] => {
  const fechas: string[] = [];
  for (let fecha = desde; fecha <= hasta; fecha = sumarDias(fecha, 1)) fechas.push(fecha);
  return fechas;
};

const rige = (t: tipos.TramoDeCondicion, fecha: string): boolean =>
  t.fechaDeInicio <= fecha &&
  t.vigenteDesde <= fecha &&
  (t.fechaDeFin === null || t.fechaDeFin >= fecha) &&
  (t.vigenteHasta === null || t.vigenteHasta >= fecha);

const esFinDeSemana = (fecha: string): boolean => [0, 6].includes(new Date(`${fecha}T00:00:00Z`).getUTCDay());

/** Un horario fijado (corto o de todo el día) dice que ese día de la semana se trabaja. */
function tieneHorarioFijado(horarios: LoAnotado['horarios'], cuadrillaId: string | null, fecha: string): boolean {
  const { modo } = horarioQueRige(horarios, { cuadrillaId, diaDeLaSemana: diaIso(fecha), fecha });
  return modo !== 'se_pregunta';
}

/**
 * Un sábado o un domingo se esperan si tienen horario fijado; sin horario, solo si la cuadrilla ha trabajado ese día de
 * la semana hace poco.
 */
function seTrabaja(
  cuadrillaId: string | null,
  fecha: string,
  { anotado, semanas }: { anotado: Pick<LoAnotado, 'dias' | 'horarios'>; semanas: number },
) {
  if (!esFinDeSemana(fecha) || tieneHorarioFijado(anotado.horarios, cuadrillaId, fecha)) return true;
  const anteriores = new Set(Array.from({ length: semanas }, (_, i) => sumarDias(fecha, -7 * i)));
  return anotado.dias.some((d) => d.cuadrillaId === cuadrillaId && d.conGente && anteriores.has(d.fecha));
}

function descansa(tramo: tipos.TramoDeCondicion, fecha: string, { suyas, p }: Vistas) {
  const inicio = inicioDeLaSemana(fecha, tramo.fechaAncla);
  const presentes = suyas.filter((a) => a.situacion === 'presente' && a.fecha >= inicio && a.fecha < fecha);
  const diasTrabajados = new Set(presentes.map((a) => a.fecha)).size;
  const semana = { fecha, fechaAncla: tramo.fechaAncla, asuetos: p.asuetosDe(tramo), diasTrabajados };
  return descansoDelDia(semana) === 'si';
}

/** El temporal cuenta solo si vino al menos la mitad de los días que anotó su cuadrilla. */
function vieneSeguido({ cuadrillaEl, suyas }: LoDeLaPersona, anotado: LoAnotado, p: PeriodoPorRevisar) {
  const enElPeriodo = anotado.dias.filter(
    (d) => d.conGente && d.fecha >= p.desde && d.fecha <= p.hasta && d.cuadrillaId === cuadrillaEl(d.fecha),
  );
  const fechas = new Set(enElPeriodo.map((d) => d.fecha));
  const vino = new Set(suyas.filter((a) => a.situacion === 'presente' && fechas.has(a.fecha)).map((a) => a.fecha));
  return fechas.size > 0 && vino.size * 2 >= fechas.size;
}

interface Esperada {
  fecha: string;
  cuadrillaId: string | null;
}

/** Sin cuadrilla solo se le espera al de planta, y no antes de que hubiera quien lo anotara. */
const seEsperaSinCuadrilla = (tramo: tipos.TramoDeCondicion, fecha: string, { cuadrillas }: LoAnotado) =>
  tramo.tipoDeContrato === 'indefinido' && fecha >= inicioDeLasCuadrillas(tramo.localidadId, cuadrillas);

/** Las fechas en que se esperaba que se anotara algo de la persona, cada una con su cuadrilla de ese día. */
function fechasEsperadas(de: LoDeLaPersona, anotado: LoAnotado, p: PeriodoPorRevisar): Esperada[] {
  const opciones = { anotado, semanas: p.semanasDeFinDeSemana };
  return fechasEntre(p.desde, p.hasta).flatMap((fecha) => {
    const tramo = de.tramos.find((t) => rige(t, fecha));
    if (!tramo || cobraPorCalendario(tramo.tipoDePago)) return [];
    const cuadrillaId = de.cuadrillaEl(fecha);
    if (cuadrillaId === null && !seEsperaSinCuadrilla(tramo, fecha, anotado)) return [];
    const seEspera = seTrabaja(cuadrillaId, fecha, opciones) && !descansa(tramo, fecha, { suyas: de.suyas, p });
    return seEspera ? [{ fecha, cuadrillaId }] : [];
  });
}

/** De las esperadas, las que quedan en blanco. «Nadie trabajó» de su cuadrilla ya dice qué pasó. */
function enBlanco(esperadas: Esperada[], { trabajadorId, suyas }: LoDeLaPersona, anotado: LoAnotado) {
  const aMano = anotado.aMano.filter((c) => c.trabajadorId === trabajadorId);
  const nadieTrabajo = new Set(anotado.dias.filter((d) => !d.conGente).map((d) => `${d.cuadrillaId} ${d.fecha}`));
  return esperadas.filter(({ fecha, cuadrillaId }) => {
    const delDia = suyas.filter((a) => a.fecha === fecha);
    return !nadieTrabajo.has(`${cuadrillaId} ${fecha}`) && quedaSinExplicar(fecha, delDia, aMano);
  });
}

function deLaPersona(tramos: tipos.TramoDeCondicion[], anotado: LoAnotado): LoDeLaPersona {
  const ultimo = tramos.at(-1)!;
  const suyas = anotado.asistencias.filter((a) => a.trabajadorId === ultimo.trabajadorId);
  const de = { cuadrillas: anotado.cuadrillas, asistencias: suyas };
  const cuadrillaEl = (fecha: string) => cuadrillaDeLaFecha(tramos.find((t) => rige(t, fecha)) ?? ultimo, fecha, de);
  return { trabajadorId: ultimo.trabajadorId, cuadrillaEl, tramos, suyas };
}

/** Lo que le queda en blanco a una persona, una entrada por cada cuadrilla de esos días. */
function revisar(tramos: tipos.TramoDeCondicion[], anotado: LoAnotado, p: PeriodoPorRevisar): tipos.PersonaSinAnotar[] {
  const { trabajadorId, nombre, tipoDePago, tipoDeContrato } = tramos.at(-1)!;
  const de = deLaPersona(tramos, anotado);
  if (tipoDeContrato !== 'indefinido' && !vieneSeguido(de, anotado, p)) return [];
  const porCuadrilla = new Map<string | null, string[]>();
  for (const { fecha, cuadrillaId } of enBlanco(fechasEsperadas(de, anotado, p), de, anotado)) {
    porCuadrilla.set(cuadrillaId, [...(porCuadrilla.get(cuadrillaId) ?? []), fecha]);
  }
  return [...porCuadrilla].map(([cuadrillaId, fechas]) => ({
    ...{ trabajadorId, nombre, cuadrillaId },
    ...{ tipoDePago, fechas },
  }));
}

function porPersona(tramos: LoAnotado['tramos']): tipos.TramoDeCondicion[][] {
  const grupos = new Map<string, tipos.TramoDeCondicion[]>();
  for (const tramo of tramos) grupos.set(tramo.trabajadorId, [...(grupos.get(tramo.trabajadorId) ?? []), tramo]);
  return [...grupos.values()];
}

/**
 * Los días en que la cuadrilla no anotó nada y a alguien de ella le queda en blanco: quien ya tiene el día explicado (una
 * ausencia, otra cuadrilla) no calla el de los demás.
 */
function deTodaLaCuadrilla(
  cuadrilla: tipos.CuadrillaQueAnota,
  revisados: tipos.PersonaSinAnotar[],
  { dias }: LoAnotado,
) {
  const suyos = revisados.filter((persona) => persona.cuadrillaId === cuadrilla.id);
  const conDia = new Set(dias.filter((d) => d.cuadrillaId === cuadrilla.id).map((d) => d.fecha));
  const enBlancoDeAlguien = new Set(suyos.flatMap(({ fechas }) => fechas));
  const fechas = [...enBlancoDeAlguien].filter((fecha) => !conDia.has(fecha)).sort();
  return { cuadrillaId: cuadrilla.id, nombre: cuadrilla.nombre, fechas };
}

/** Lo que falta por anotar en el período, por cuadrilla y por persona. Nunca se llama «falta». */
export function diasSinAnotar(anotado: LoAnotado, periodo: PeriodoPorRevisar): tipos.DiasSinAnotar {
  const revisados = porPersona(anotado.tramos).flatMap((tramos) => revisar(tramos, anotado, periodo));
  return {
    cuadrillas: anotado.cuadrillas
      .map((cuadrilla) => deTodaLaCuadrilla(cuadrilla, revisados, anotado))
      .filter(({ fechas }) => fechas.length > 0),
    personas: revisados.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
  };
}
