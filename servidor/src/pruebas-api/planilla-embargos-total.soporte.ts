/** PL-EMB-2e: un embargo con dos cuotas de Q75 retenidas, la corrección de su total y la devolución de lo de más. */
import { expect } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import { aprobarSemana, prepararEmbargoRetenido, type EmbargoRetenido } from './planilla-embargos-reintegro.soporte.js';

const BANDEJA = '/api/planilla/autorizaciones-de-embargos';
const RESPALDO = { documentoDeRespaldo: 'Oficio 45-2026', motivo: 'El oficio siempre dijo eso' };

export async function prepararDosRetenciones(entorno: EntornoApi, nombre: string) {
  const base = await prepararEmbargoRetenido(entorno, nombre, { cuota: '75.00', montoTotal: '300.00' });
  await aprobarSemana(base, 1);
  return base;
}

async function pendiente(base: EmbargoRetenido, tipo: string): Promise<string> {
  const bandeja = await base.autorizador.get(`${BANDEJA}?estado=solicitada`);
  const solicitudes = bandeja.cuerpo as Array<{ id: string; tipo: string; descuentoId: string }>;
  return solicitudes.find((una) => una.tipo === tipo && una.descuentoId === base.embargoId)!.id;
}

export async function corregirElTotal(base: EmbargoRetenido, cambios: Record<string, unknown>): Promise<void> {
  const cuerpo = { forma: 'cuota', cuota: '75.00', ...RESPALDO, ...cambios };
  const pedida = await base.cuenta.propietario.put(`${RUTA_DE_DESCUENTOS}/${base.embargoId}/lo-que-pide`, cuerpo);
  expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(200);
  const id = await pendiente(base, 'corregir_lo_que_pide');
  const autorizada = await base.autorizador.post(`${BANDEJA}/${id}/resolver`, {
    decision: 'autorizar',
    revisoElDocumento: true,
  });
  expect(autorizada.estado, JSON.stringify(autorizada.cuerpo)).toBe(200);
}

export async function devolverLoDeMas(base: EmbargoRetenido, monto: string): Promise<void> {
  const ruta = `${RUTA_DE_DESCUENTOS}/${base.embargoId}`;
  const pedida = await base.cuenta.propietario.post(`${ruta}/devoluciones`, {
    causa: 'sobre_lo_ordenado',
    ...RESPALDO,
  });
  expect(pedida.cuerpo, JSON.stringify(pedida.cuerpo)).toMatchObject({ monto });
  const vista = await base.autorizador.get(`${BANDEJA}/${pedida.cuerpo.id}`);
  const autorizada = await resolverSolicitudRevisada(base, pedida.cuerpo.id, vista.cuerpo.loRevisado);
  expect(autorizada.estado, JSON.stringify(autorizada.cuerpo)).toBe(200);
  const devuelta = await base.cuenta.propietario.post(`${ruta}/reintegros`, { monto, motivo: RESPALDO.motivo });
  expect(devuelta.estado, JSON.stringify(devuelta.cuerpo)).toBe(201);
}

const resolverSolicitudRevisada = (base: EmbargoRetenido, id: string, revisado: { huellaDeLoRevisado: string }) =>
  base.autorizador.post(`${BANDEJA}/${id}/resolver`, {
    decision: 'autorizar',
    revisoElDocumento: true,
    huellaDeLoRevisado: revisado.huellaDeLoRevisado,
  });

/** Aprueba la semana y devuelve lo que en ella se retuvo del embargo. */
export async function retenidoEn(base: EmbargoRetenido, semana: number): Promise<number> {
  const planillaId = await aprobarSemana(base, semana);
  const [fila] = await comoPropietario<{ monto: string }>(
    `select coalesce(sum(l.monto), 0)::text as monto from planilla.lineas_de_recibo l
       join planilla.recibos rc on rc.id = l.recibo_id
      where rc.planilla_id = $1 and l.descuento_programado_id = $2`,
    [planillaId, base.embargoId],
  );
  return Number(fila!.monto);
}

export const sumaDe = (lineas: ReadonlyArray<Record<string, string>>, campo: string): number =>
  lineas.reduce((suma, linea) => suma + Number(linea[campo]), 0);
