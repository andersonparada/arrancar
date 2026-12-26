import { sumarDias } from '../periodos-de-planilla.js';
import { quedaSinExplicar } from './cobertura-del-dia.js';
import { descansoDelDia, type SemanaDeLaPersona } from './descanso-o-asueto.js';
import type * as tipos from './dias-sin-anotar.tipos.js';
import { inicioDeLaSemana } from '../calculo/calendario-de-calculo.js';
import { cuadrillaDeLaPersona, vigenciaEsperada, type DeQuienEs } from './pertenencia-a-cuadrilla.js';

export interface LoAnotado extends DeQuienEs {
  dias: readonly tipos.DiaAnotadoDeCuadrilla[];
  tramos: readonly tipos.TramoDeCondicion[];
  aMano: readonly tipos.CoberturaAMano[];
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
  cuadrillaId: string | null;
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

/** Un sábado o un domingo se esperan solo si la cuadrilla ha trabajado ese día de la semana hace poco. */
function seTrabaja(
  cuadrillaId: string | null,
  fecha: string,
  { dias, semanas }: { dias: LoAnotado['dias']; semanas: number },
) {
  if (!esFinDeSemana(fecha)) return true;
  const anteriores = new Set(Array.from({ length: semanas }, (_, i) => sumarDias(fecha, -7 * i)));
  return dias.some((d) => d.cuadrillaId === cuadrillaId && d.conGente && anteriores.has(d.fecha));
}

function descansa(tramo: tipos.TramoDeCondicion, fecha: string, { suyas, p }: Vistas) {
  const inicio = inicioDeLaSemana(fecha, tramo.fechaAncla);
  const presentes = suyas.filter((a) => a.situacion === 'presente' && a.fecha >= inicio && a.fecha < fecha);
  const diasTrabajados = new Set(presentes.map((a) => a.fecha)).size;
  const semana = { fecha, fechaAncla: tramo.fechaAncla, asuetos: p.asuetosDe(tramo), diasTrabajados };
  return descansoDelDia(semana) === 'si';
}

/** El temporal cuenta solo si vino al menos la mitad de los días que anotó su cuadrilla. */
function vieneSeguido({ cuadrillaId, suyas }: LoDeLaPersona, anotado: LoAnotado, p: PeriodoPorRevisar) {
  const enElPeriodo = anotado.dias.filter(
    (d) => d.cuadrillaId === cuadrillaId && d.conGente && d.fecha >= p.desde && d.fecha <= p.hasta,
  );
  const fechas = new Set(enElPeriodo.map((d) => d.fecha));
  const vino = new Set(suyas.filter((a) => a.situacion === 'presente' && fechas.has(a.fecha)).map((a) => a.fecha));
  return fechas.size > 0 && vino.size * 2 >= fechas.size;
}

/** Las fechas en que se esperaba que se anotara algo de la persona. */
function fechasEsperadas(de: LoDeLaPersona, anotado: LoAnotado, p: PeriodoPorRevisar): string[] {
  const opciones = { dias: anotado.dias, semanas: p.semanasDeFinDeSemana };
  const { desde, hasta } = vigenciaEsperada(de.cuadrillaId, de.tramos.at(-1)!.localidadId, anotado.cuadrillas);
  return fechasEntre(p.desde, p.hasta).filter((fecha) => {
    if (fecha < desde || (hasta !== null && fecha > hasta)) return false;
    const tramo = de.tramos.find((t) => rige(t, fecha));
    if (!tramo || tramo.tipoDePago === 'sueldo') return false;
    return seTrabaja(de.cuadrillaId, fecha, opciones) && !descansa(tramo, fecha, { suyas: de.suyas, p });
  });
}

/** De las esperadas, las que quedan en blanco. «Nadie trabajó» de su cuadrilla ya dice qué pasó. */
function enBlanco(esperadas: string[], { cuadrillaId, trabajadorId, suyas }: LoDeLaPersona, anotado: LoAnotado) {
  const aMano = anotado.aMano.filter((c) => c.trabajadorId === trabajadorId);
  const nadie = anotado.dias.filter((d) => d.cuadrillaId === cuadrillaId && !d.conGente);
  const nadieTrabajo = new Set(nadie.map((d) => d.fecha));
  return esperadas.filter((fecha) => {
    const delDia = suyas.filter((a) => a.fecha === fecha);
    return !nadieTrabajo.has(fecha) && quedaSinExplicar(fecha, delDia, aMano);
  });
}

function revisar(
  tramos: tipos.TramoDeCondicion[],
  anotado: LoAnotado,
  p: PeriodoPorRevisar,
): tipos.PersonaSinAnotar | null {
  const ultimo = tramos.at(-1)!;
  const { trabajadorId, nombre, tipoDePago, tipoDeContrato } = ultimo;
  const cuadrillaId = cuadrillaDeLaPersona(ultimo, anotado);
  const suyas = anotado.asistencias.filter((a) => a.trabajadorId === trabajadorId);
  const de = { trabajadorId, cuadrillaId, tramos, suyas };
  if (tipoDeContrato !== 'indefinido' && !vieneSeguido(de, anotado, p)) return null;
  const fechas = enBlanco(fechasEsperadas(de, anotado, p), de, anotado);
  return { trabajadorId, nombre, cuadrillaId, tipoDePago, fechas };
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
  const revisados = porPersona(anotado.tramos).flatMap((tramos) => revisar(tramos, anotado, periodo) ?? []);
  return {
    cuadrillas: anotado.cuadrillas
      .map((cuadrilla) => deTodaLaCuadrilla(cuadrilla, revisados, anotado))
      .filter(({ fechas }) => fechas.length > 0),
    personas: revisados
      .filter(({ fechas }) => fechas.length > 0)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
  };
}
