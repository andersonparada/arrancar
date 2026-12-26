/** Las semanas de Planilla: sin huecos, pagadas menos la última, con su asueto, su aguinaldo y sus cuotas. */
import { sumarDias } from '../../modulos/core/calendario/dominio/fecha-iso.js';
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import type { ClienteDeDemo } from '../cliente.js';
import { sumar, type Diferencias } from '../comparar.js';
import * as leer from '../lecturas.js';
import { CUOTAS_DE_LA_DECLARACION } from './banco-esperado.js';
import { delUltimoDia, devengadoHasta, SEMANA_DEL_AGUINALDO } from './aguinaldo.js';
import { diasDeCuadrilla } from './dias.js';
import { recibosDe, RUTA, type Recibo } from './planillas.js';
import type { PlanDeLaFinca } from './plan.js';

const JORNALEROS = 12;
const GANADO = ['JORNAL', 'HORA_ORD', 'DESTAJO'];
/** IGSS en diezmilésimas: laboral y patronal sin IRTRA ni INTECAP. */
const PARTES_DEL_IGSS = [483, 1_067];

interface Planilla {
  id: string;
  desde: string;
  estado: string;
  fechaDePago: string;
  mesDeSeguridadSocial: string;
  totalNeto: string;
}

interface Semana extends Planilla {
  recibos: Recibo[];
}

const conceptos = (recibo: Recibo, codigos: readonly string[]) =>
  recibo.lineas.filter(({ codigo }) => codigos.includes(codigo));

export async function semanasCargadas(duena: ClienteDeDemo): Promise<Semana[]> {
  const planillas = await duena.get<Planilla[]>(RUTA);
  const semanas: Semana[] = [];
  for (const planilla of [...planillas].sort((a, b) => a.desde.localeCompare(b.desde))) {
    semanas.push({ ...planilla, recibos: await recibosDe(duena, planilla.id) });
  }
  return semanas;
}

function comprobarSemanas(semanas: Semana[], d: Diferencias): void {
  semanas.forEach((semana, i) => {
    const { desde, estado, recibos, totalNeto } = semana;
    const sigue = i === 0 || sumarDias(semanas[i - 1]!.desde, 7) === desde;
    d.exigir(`falta una semana antes de la del ${desde}`, sigue);
    d.exigir(`la semana del ${desde} tiene ${recibos.length} recibos`, recibos.length === JORNALEROS);
    d.monto(`planilla del ${desde}`, aCentavos(totalNeto), sumar(recibos.map(({ neto }) => neto)));
    const ultima = i === semanas.length - 1;
    d.exigir(`la semana del ${desde} está ${estado}`, ultima ? estado === 'calculada' : estado === 'pagada');
  });
}

/** Cada día anotado en la cuadrilla es un renglón del recibo de esa semana: ni faltan ni sobran. */
function comprobarDias(semanas: Semana[], { plan, fichas }: Contexto, d: Diferencias): void {
  const dias = diasDeCuadrilla(plan);
  for (const { desde, estado, recibos } of semanas.filter((semana) => semana.estado === 'pagada')) {
    const deLaSemana = dias.filter(({ fecha }) => fecha >= desde && fecha <= sumarDias(desde, 6));
    const anotados = deLaSemana
      .flatMap(({ tarjetas }) => tarjetas)
      .reduce((suma, { personas }) => suma + personas.length, 0);
    const pagados = recibos.reduce((suma, recibo) => suma + conceptos(recibo, GANADO).length, 0);
    const nota = `la semana ${estado} del ${desde} paga ${pagados} días y se anotaron ${anotados}`;
    d.exigir(nota, pagados === anotados && recibos.length === fichas.length);
  }
}

interface Contexto {
  plan: PlanDeLaFinca;
  /** Las fichas en el orden en que se contrataron. */
  fichas: string[];
}

async function comprobarAguinaldo(duena: ClienteDeDemo, semanas: Semana[], contexto: Contexto & { d: Diferencias }) {
  const { plan, fichas, d } = contexto;
  const semana = semanas[SEMANA_DEL_AGUINALDO];
  if (!semana || semana.estado !== 'pagada') return;
  const anteriores = semanas.slice(0, SEMANA_DEL_AGUINALDO).map(({ id }) => id);
  const devengado = await devengadoHasta(duena, anteriores);
  const fecha = plan.calendario.semanasDePlanilla[SEMANA_DEL_AGUINALDO]!.desde;
  fichas.forEach((ficha, posicion) => {
    const recibo = semana.recibos.find(({ trabajadorId }) => trabajadorId === ficha)!;
    const pagado = sumar(conceptos(recibo, ['AGUINALDO']).map(({ monto }) => monto));
    const total = devengado.get(ficha)! + delUltimoDia(plan, posicion, fecha);
    d.monto(`aguinaldo del jornalero ${posicion + 1}`, pagado, Math.round(total / 12));
  });
  const limite = `${semana.fechaDePago.slice(0, 4)}-12-15`;
  d.exigir(`el aguinaldo se pagó el ${semana.fechaDePago}`, semana.fechaDePago <= limite);
}

function comprobarAsueto(semanas: Semana[], plan: PlanDeLaFinca, d: Diferencias): void {
  const fiesta = `${plan.calendario.semanasDePlanilla[0]!.desde.slice(0, 4)}-12-08`;
  const semana = semanas.find(({ desde }) => desde <= fiesta && fiesta <= sumarDias(desde, 6));
  if (!semana) return;
  const sinAsueto = semana.recibos.filter((recibo) => conceptos(recibo, ['ASUETO']).length === 0);
  d.exigir(`a ${sinAsueto.length} no se les pagó la fiesta del ${fiesta}`, sinAsueto.length === 0);
}

const porcion = (base: string, factor: number): number => Math.round((aCentavos(base) * factor) / 10_000);

/** Las cuotas de cada mes: 15.50 % de cada base, y eso es lo que salió del banco. */
async function comprobarCuotas(duena: ClienteDeDemo, semanas: Semana[], d: Diferencias): Promise<void> {
  const pagos = (await leer.movimientos(duena)).filter(
    ({ conceptoNombre }) => conceptoNombre === CUOTAS_DE_LA_DECLARACION,
  );
  const noviembre = semanas.filter((s) => s.mesDeSeguridadSocial.slice(5, 7) === '11' && s.estado === 'pagada');
  const recibos = noviembre.flatMap((semana) => semana.recibos);
  if (recibos.length === 0) return;
  const cuotas = recibos.flatMap((recibo) => conceptos(recibo, ['IGSS_LABORAL', 'IGSS_PATRONAL']));
  const cobrado = sumar(cuotas.map(({ monto }) => monto));
  const debido = recibos.reduce(
    (suma, { baseSeguridadSocial: base }) => suma + PARTES_DEL_IGSS.reduce((s, f) => s + porcion(base, f), 0),
    0,
  );
  d.monto('cuotas de noviembre contra el 15.50 % de su base', cobrado, debido);
  const mes = noviembre[0]!.mesDeSeguridadSocial.slice(0, 7);
  const pagadas = pagos.filter(({ monto }) => aCentavos(monto) === cobrado);
  d.exigir(`no salió del banco el IGSS de ${mes}`, pagadas.length === 1);
  const ajenas = semanas.flatMap((s) => s.recibos.flatMap((r) => conceptos(r, ['IRTRA', 'INTECAP'])));
  d.monto('IRTRA e INTECAP', sumar(ajenas.map(({ monto }) => monto)), 0);
}

export async function comprobarPlanillas(duena: ClienteDeDemo, plan: PlanDeLaFinca, d: Diferencias): Promise<void> {
  const semanas = await semanasCargadas(duena);
  // Las fichas van en el orden de su alta, que es el de su código.
  const trabajadores = await duena.get<{ id: string; codigo: string }[]>('/api/planilla/trabajadores');
  const fichas = [...trabajadores].sort((a, b) => a.codigo.localeCompare(b.codigo)).map(({ id }) => id);
  comprobarSemanas(semanas, d);
  comprobarDias(semanas, { plan, fichas }, d);
  await comprobarAguinaldo(duena, semanas, { plan, fichas, d });
  comprobarAsueto(semanas, plan, d);
  await comprobarCuotas(duena, semanas, d);
  const abiertos = await duena.get<unknown[]>('/api/planilla/retiros?estado=abierto');
  d.exigir(`quedan ${abiertos.length} retiros abiertos`, abiertos.length === 0);
}
