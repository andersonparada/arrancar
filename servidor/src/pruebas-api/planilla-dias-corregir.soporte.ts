import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import * as dias from './planilla-dias.soporte.js';

/** Las novedades vigentes de un día, para ver a quién se le tocó algo al corregir. */
export const novedadesVigentes = (diaId: string) =>
  comoPropietario<{ id: string; trabajador_id: string; clase: string; cantidad: string }>(
    `select n.id, n.trabajador_id, n.clase, n.cantidad::text as cantidad
       from planilla.novedades n join planilla.asistencias_del_dia a on a.id = n.asistencia_del_dia_id
      where a.dia_id = $1 and n.estado = 'vigente' order by n.trabajador_id, n.clase`,
    [diaId],
  );

export const auditoriaDelDia = (diaId: string) =>
  comoPropietario<{ accion: string; motivo: string | null; anterior: Record<string, unknown> }>(
    `select accion, motivo, anterior from core.auditoria
      where recurso = 'planilla.dias-de-cuadrilla' and registro_id = $1 order by creado_en`,
    [diaId],
  );

export async function guardado(cliente: ClienteApi, cuerpo: unknown) {
  const respuesta = await cliente.post(dias.RUTA_DE_DIAS, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { diaId: string; version: number; avisos: { codigo: string }[] };
}

/** El cuerpo de la corrección: el día completo tal como se escribió, con lo que cambia. */
export function correccion(cuerpo: Record<string, unknown>, cambios: Record<string, unknown> = {}) {
  const { cuadrillaId, localidadId, fecha, ...escrito } = cuerpo;
  return { ...escrito, claveDeIdempotencia: randomUUID(), version: 1, ...cambios };
}

export const corregir = (cliente: ClienteApi, diaId: string, cuerpo: unknown) =>
  cliente.put(`${dias.RUTA_DE_DIAS}/${diaId}`, cuerpo);

export const anular = (cliente: ClienteApi, diaId: string, motivo = 'Se anotó la fecha equivocada') =>
  cliente.post(`${dias.RUTA_DE_DIAS}/${diaId}/anular`, { motivo });
