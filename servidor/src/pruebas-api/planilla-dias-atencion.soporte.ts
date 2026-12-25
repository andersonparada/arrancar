import { expect } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import * as dias from './planilla-dias.soporte.js';

export interface NovedadDeUnDia {
  trabajador_id: string;
  id: string;
  clase: string;
  cantidad: string | null;
  precio: string | null;
  monto: string | null;
}

export const novedadesDelDia = (diaId: string) =>
  comoPropietario<NovedadDeUnDia>(
    `select n.id, n.trabajador_id, n.clase, n.cantidad::text as cantidad, n.precio::text as precio,
            n.monto::text as monto
       from planilla.novedades n join planilla.asistencias_del_dia a on a.id = n.asistencia_del_dia_id
      where a.dia_id = $1 and n.estado = 'vigente' order by n.clase, n.trabajador_id`,
    [diaId],
  );

export interface PersonaGuardada {
  asistenciaId: string;
  trabajadorId: string;
  sinTrabajoAsignado: boolean;
  revisiones: { id: string; causa: string; estado: string; atencion: string | null }[];
}

export async function personaDelDia(cliente: ClienteApi, diaId: string, trabajadorId: string) {
  const respuesta = await cliente.get(`${dias.RUTA_DE_DIAS}/${diaId}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  const personas = respuesta.cuerpo.personas as PersonaGuardada[];
  return personas.find((p) => p.trabajadorId === trabajadorId)!;
}

export const atender = (cliente: ClienteApi, revisionId: string, cuerpo: Record<string, unknown>) =>
  cliente.post(`${dias.RUTA_DE_DIAS}/revisiones/${revisionId}/atender`, {
    motivo: 'Se conversó con la persona',
    ...cuerpo,
  });

export const sinTrabajo = (cliente: ClienteApi, asistenciaId: string) =>
  cliente.post(`${dias.RUTA_DE_DIAS}/asistencias/${asistenciaId}/sin-trabajo`, {
    motivo: 'La lluvia no dejó cortar',
  });

export async function pendientes(cliente: ClienteApi) {
  const respuesta = await cliente.get(`${dias.RUTA_DE_DIAS}/pendientes`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo as {
    precios: { formaDeLaborId: string; personas: number; cantidad: string | null }[];
    porAtender: { tipo: string; trabajadorId: string; revisionId: string | null; horas: string | null }[];
  };
}
