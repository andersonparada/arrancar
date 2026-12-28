import { expect } from 'vitest';
import type { ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';

/** El Bono 14 del 1 de julio de 2025 al 30 de junio de 2026, que se paga en julio de 2026. */
export const PERIODO_DEL_BONO = '2025-07-01';
export const FECHA_DE_PAGO = '2026-07-09';
export const RUTA_DEL_BONO = '/api/planilla/prestaciones/bono_14';
export const MOTIVO_DE_DATOS = 'Se paga con lo comprobado; lo demás irá en un complemento';

export interface PlanillaPreparada {
  planillaId: string;
}

/** Prepara el Bono 14 y devuelve los ids de las planillas que dejó calculadas. */
export async function prepararBono({ cuenta }: ContabilidadDePlanilla): Promise<string[]> {
  const respuesta = await cuenta.propietario.post(RUTA_DEL_BONO, {
    periodo: PERIODO_DEL_BONO,
    fechaDePago: FECHA_DE_PAGO,
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  const { planillas } = respuesta.cuerpo as { planillas: { planilla: { id: string } }[] };
  return planillas.map(({ planilla }) => planilla.id);
}

export const resumenDelBono = async ({ cuenta }: ContabilidadDePlanilla) =>
  (await cuenta.propietario.get(`${RUTA_DEL_BONO}/${PERIODO_DEL_BONO}`)).cuerpo;

export const aprobarBono = ({ aprobador }: ContabilidadDePlanilla, id: string, motivos: object = {}) =>
  aprobador.post(`${RUTA_DE_PLANILLAS}/${id}/aprobar`, motivos);

export interface ReciboDelBono {
  id: string;
  neto: string;
  diasPagados: string;
  lineas: { id: string; naturaleza: string; monto: string }[];
}

export const recibosDelBono = async ({ cuenta }: ContabilidadDePlanilla, id: string): Promise<ReciboDelBono[]> =>
  (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${id}/recibos`)).cuerpo as ReciboDelBono[];
