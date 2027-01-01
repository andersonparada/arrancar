import { partidaContraria } from '../../../dominio/hechos/partida-contraria.js';
import type { ContextoDeReglas, EventoParaRegla } from '../../../dominio/hechos/plan-de-hecho.js';
import { partidasDelPlan } from '../../../dominio/hechos/plan-de-hecho.js';
import { catalogoDeReglasDeContabilizacion } from '../../../dominio/hechos/reglas-de-contabilizacion.js';
import { ContrariasDeLoRecogido } from './contrarias-de-lo-recogido.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

const ARMADA = new Date('2026-02-05T12:00:00Z');
const CONTEXTO = {
  fechaDeInicio: '2026-02-01',
  aperturaArmadaEn: ARMADA,
  ejerciciosCerrados: new Set<number>(),
} as unknown as ContextoDeReglas;

export const evento = (nombre: string, datos: object, cuando = '2026-03-10T12:00:00Z'): EventoParaRegla => ({
  id: nombre,
  nombre,
  version: 1,
  datos,
  ocurridoEn: new Date(cuando),
});

const planear = (uno: EventoParaRegla) => catalogoDeReglasDeContabilizacion().de(uno.nombre)!.planear(uno, CONTEXTO);

interface Caso {
  altas: EventoParaRegla[];
  anulacion: EventoParaRegla;
  registradoTarde?: boolean;
}

export async function contrariaDe({ altas, anulacion, registradoTarde }: Caso) {
  const plan = planear(anulacion);
  if (plan.tipo !== 'cancelacion') throw new Error('Se esperaba una cancelación.');
  const partidas = altas.flatMap((alta) => partidasDelPlan(planear(alta)));
  const contraria = new ContrariasDeLoRecogido({} as DependenciasDeHechos).de(
    { evento: anulacion, contexto: CONTEXTO, cancelacion: plan.cancelacion, origenCorregido: null },
    { evento: altas[0]!, partidas, registradoTarde: registradoTarde ?? false },
  );
  if (!contraria) throw new Error('No sabe armar la contraria.');
  const candidatas = await contraria.candidatas();
  if (candidatas.length === 0) return [];
  const resultado = partidaContraria(candidatas, { modulos: new Set(['planilla', 'bancos']), destino: 'planilla' });
  if (resultado.tipo !== 'partida') throw new Error('Quedó por revisar.');
  return resultado.lineas;
}

export const saldos = async (caso: Caso) =>
  (await contrariaDe(caso)).map(({ rol, debe, haber }) => [rol, debe - haber]);

export const FECHA = '2026-01-10';
export const base = { fecha: FECHA, numero: 1, anio: 2026, cuentaBancariaId: 'banco-1', terceroId: 'ter-1' };
export const anulado = { ...base, fechaDeAnulacion: '2026-03-10' };
/** Antes de armar: la apertura se armará después. */
export const ANTES = '2026-02-03T12:00:00Z';
