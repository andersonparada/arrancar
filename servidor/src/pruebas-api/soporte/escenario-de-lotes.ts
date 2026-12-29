import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import type { ClienteApi } from './cliente-api.js';
import { comoPropietario } from './consultas-de-propietario.js';
import type { EntornoApi } from './entorno-api.js';
import { fijarVariable } from './escenario-de-ajustes.js';
import type { Mermelada } from './escenario-de-mermelada.js';
import { prepararProduccion, type EscenarioDeProduccion } from './escenario-de-produccion.js';
import { crearUsuarioConPermisos } from './escenarios.js';

export const ORDENES = '/api/produccion/ordenes';
export const FECHA = '2026-12-28';

/** La cuenta de los lotes: suma sueldos y gas al costo y tiene quien apruebe las pérdidas. */
export async function prepararLotes(entorno: EntornoApi, nombre: string) {
  const e = await prepararProduccion(entorno, nombre);
  await fijarVariable(entorno, e, { clave: 'produccion.costos.incluir_mano_de_obra', valor: true });
  const permisos = ['inventarios.ajustes.ver', 'inventarios.ajustes.aprobar'];
  const aprobador = await usuarioConBodegas(entorno, e, { nombres: 'Berta', permisos, bodegaIds: [e.bodegaId] });
  return { e, aprobador };
}

export async function usuarioConBodegas(
  entorno: EntornoApi,
  e: EscenarioDeProduccion,
  { nombres, permisos, bodegaIds }: { nombres: string; permisos: string[]; bodegaIds: string[] },
) {
  const usuario = await crearUsuarioConPermisos(entorno, e.cuenta, { nombres, apellidos: 'Cocina', permisos });
  const sesion = await usuario.get('/api/sesion');
  const ruta = `/api/inventarios/bodegas/accesos/${sesion.cuerpo.usuario.id}`;
  expect((await e.cuenta.propietario.put(ruta, { bodegaIds })).estado).toBeLessThan(300);
  return usuario;
}

interface Gasto {
  fresaUsada?: string;
  fresaPerdida?: string;
  frascos?: string;
}

export const gasto = (m: Mermelada, { fresaUsada = '75', fresaPerdida = '0', frascos = '100' }: Gasto = {}) => [
  {
    ...{ renglonId: m.renglones.fresa, articuloId: m.fresa, usada: fresaUsada, perdida: fresaPerdida },
    causa: fresaPerdida === '0' ? null : 'perecedero_o_vencimiento',
  },
  { renglonId: m.renglones.azucar, articuloId: m.azucar, usada: '40' },
  { renglonId: m.renglones.pectina, articuloId: m.pectina, usada: '500' },
  { renglonId: m.renglones.frascos, articuloId: m.frascos, usada: frascos },
];

export const lote = (e: EscenarioDeProduccion, m: Mermelada, cambios: Record<string, unknown> = {}) => ({
  ...{ claveDeCaptura: randomUUID(), recetaId: m.recetaId, fecha: FECHA },
  ...{ bodegaDeInsumosId: e.bodegaId, bodegaDeProductoId: e.bodegaId },
  ...{ cantidadPreparada: '100', cantidadProducida: '98', consumos: gasto(m) },
  ...cambios,
});

export const loteA2 = (e: EscenarioDeProduccion, m: Mermelada) =>
  lote(e, m, {
    ...{ cantidadDanada: '2', causaDelDanado: 'caso_fortuito' },
    consumos: gasto(m, { fresaPerdida: '5' }),
  });

export async function anotar(cliente: ClienteApi, datos: Record<string, unknown>) {
  const respuesta = await cliente.post(ORDENES, datos);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo;
}

export const anular = (cliente: ClienteApi, id: string) =>
  cliente.post(`${ORDENES}/${id}/anular`, { motivo: 'Mal anotado' });

export async function saldoDe(articuloId: string) {
  const [fila] = await comoPropietario<{ cantidad: string; valor: string }>(
    `select cantidad, round(cantidad * costo_promedio, 2) as valor
       from inventarios.saldos_de_articulos where articulo_id = $1`,
    [articuloId],
  );
  return fila;
}
