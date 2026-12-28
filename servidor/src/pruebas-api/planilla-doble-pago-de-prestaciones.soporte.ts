import pg from 'pg';
import { expect } from 'vitest';
import { configuracion } from '../configuracion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import {
  FIN_DOS,
  finiquitoCalculado,
  ordinaria,
  preparar,
  recibosDelFiniquito,
  terminar,
} from './planilla-finiquito-dos-relaciones.soporte.js';

/** El período del Bono 14 que corre en marzo de 2026. */
export const PERIODO = '2025-07-01';
export const MOTIVO_DE_MAS = 'Pacto de la finca: se paga un complemento';
export const MOTIVOS = {
  motivoBajoMinimo: 'Acuerdo de la finca por temporada baja',
  motivoDiasSinAnotar: 'Semana sin trabajo en la finca',
};

export async function conceptoBono14({ cuenta }: ContabilidadDePlanilla): Promise<string> {
  const lista = (await cuenta.propietario.get('/api/planilla/conceptos')).cuerpo as { id: string; codigo: string }[];
  return lista.find(({ codigo }) => codigo === 'BONO_14')!.id;
}

/** Un pago de Bono 14 como novedad de monto. */
export async function pagoDeBono(
  contabilidad: ContabilidadDePlanilla,
  datos: { monto: string; fecha: string },
): Promise<Record<string, string>> {
  return {
    trabajadorId: contabilidad.escenario.trabajadorId,
    conceptoId: await conceptoBono14(contabilidad),
    clase: 'monto',
    periodoDePrestacion: PERIODO,
    ...datos,
  };
}

export async function calcular({ cuenta }: ContabilidadDePlanilla, planillaId: string): Promise<void> {
  const calculada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
}

/** Una complementaria calculada de la planilla original que paga a mano ese Bono 14. */
export async function complementariaConBono(
  contabilidad: ContabilidadDePlanilla,
  datos: { originalId: string; monto: string; fecha?: string },
): Promise<string> {
  const { cuenta } = contabilidad;
  const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${datos.originalId}/complementaria`, {});
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const novedad = await pagoDeBono(contabilidad, { monto: datos.monto, fecha: datos.fecha ?? FIN_DOS });
  const registrada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${creada.cuerpo.id}/novedades`, {
    novedades: [novedad],
  });
  expect(registrada.estado, JSON.stringify(registrada.cuerpo)).toBe(201);
  await calcular(contabilidad, creada.cuerpo.id);
  return creada.cuerpo.id as string;
}

export const aprobar = ({ aprobador }: ContabilidadDePlanilla, id: string, motivos: object = {}) =>
  aprobador.post(`${RUTA_DE_PLANILLAS}/${id}/aprobar`, { ...MOTIVOS, ...motivos });

export const anular = ({ cuenta }: ContabilidadDePlanilla, id: string) =>
  cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${id}/anular`, { motivo: 'Se capturó por error en la prueba' });

export interface Escena {
  contabilidad: ContabilidadDePlanilla;
  /** La ordinaria de la semana en que termina la relación. */
  ultimaOrdinaria: string;
  finiquito: string;
}

/** La persona trabajó dos semanas y terminó; su finiquito está calculado y sin aprobar. */
export async function personaConFiniquito(contabilidad: ContabilidadDePlanilla): Promise<Escena> {
  const ultimaOrdinaria = await ordinaria(contabilidad, 1);
  await terminar(contabilidad, FIN_DOS);
  const finiquito = await finiquitoCalculado(contabilidad, { desde: FIN_DOS, hasta: FIN_DOS });
  return { contabilidad, ultimaOrdinaria, finiquito };
}

export async function bonoDelFiniquito({ contabilidad, finiquito }: Escena): Promise<string> {
  const computos = (
    await contabilidad.cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${finiquito}/computos-de-finiquito`)
  ).cuerpo as { prestacion: string; periodoDePrestacion: string; monto: string }[];
  return computos.find((c) => c.prestacion === 'bono_14' && c.periodoDePrestacion === PERIODO)!.monto;
}

export async function lineaDelBono({ contabilidad, finiquito }: Escena) {
  const [recibo] = await recibosDelFiniquito(contabilidad, finiquito);
  const linea = (recibo!.lineas as unknown as { id: string; naturaleza: string }[]).find(
    (l) => l.naturaleza === 'bono_14',
  )!;
  return { reciboId: recibo!.id, lineaId: linea.id };
}

/** El dueño de la base con el candado de la persona tomado, para que dos operaciones lleguen a esperarlo. */
export async function personaTomada({ escenario }: ContabilidadDePlanilla): Promise<pg.Client> {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await conexion.connect();
  await conexion.query('begin');
  await conexion.query('select id from planilla.trabajadores where id = $1 for update', [escenario.trabajadorId]);
  return conexion;
}

export const pendiente = Symbol('pendiente');

export const unRato = (ms = 1200) => new Promise<typeof pendiente>((r) => setTimeout(() => r(pendiente), ms));

export const auditoriasDe = (planillaId: string) =>
  comoPropietario<{ anterior: { motivo?: string; prestacionesDeMas?: unknown[] } }>(
    "select anterior from core.auditoria where registro_id = $1 and accion = 'confirmar'",
    [planillaId],
  );

export { preparar };
