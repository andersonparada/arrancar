import { expect } from 'vitest';
import type { ClienteApi } from './cliente-api.js';
import type { EntornoApi } from './entorno-api.js';
import { prepararAjustes, type EscenarioDeAjustesApi } from './escenario-de-ajustes.js';
import { crearUsuarioConPermisos } from './escenarios.js';

export const CONTEOS = '/api/inventarios/conteos';

/** Abre el conteo de una bodega; sin fecha toma la de hoy (aquí se usa una de marzo para el cierre del mes). */
export const abrirConteo = (cliente: ClienteApi, bodegaId: string, cambios: Record<string, unknown> = {}) =>
  cliente.post(CONTEOS, {
    bodegaId,
    categoriaId: null,
    fecha: '2026-03-10',
    participantes: null,
    observaciones: null,
    ...cambios,
  });

/** Anota lo contado de un artículo (por su id) o, con `codigo`, por su código o código de barras. */
export const contar = (cliente: ClienteApi, conteoId: string, cuerpo: Record<string, unknown>) =>
  cliente.post(`${CONTEOS}/${conteoId}/contar`, {
    articuloId: null,
    codigo: null,
    loteId: null,
    unidadId: null,
    observacion: null,
    ...cuerpo,
  });

export const cerrarConteo = (cliente: ClienteApi, conteoId: string, cuerpo: Record<string, unknown> = {}) =>
  cliente.post(`${CONTEOS}/${conteoId}/cerrar`, { confirmarNoContados: false, participantes: null, ...cuerpo });

export const anularConteo = (cliente: ClienteApi, conteoId: string, motivo = 'Se abrió por error') =>
  cliente.post(`${CONTEOS}/${conteoId}/anular`, { motivo });

export const corregirLinea = (
  cliente: ClienteApi,
  ids: { ajusteId: string; lineaId: string },
  cuerpo: Record<string, unknown>,
) =>
  cliente.put(`/api/inventarios/ajustes/${ids.ajusteId}/lineas/${ids.lineaId}`, {
    soporteNumero: null,
    costoTotal: null,
    ...cuerpo,
  });

/** La cuenta de los conteos: la de los ajustes más quien solo cuenta y quien no ve la bodega. */
export interface EscenarioDeConteosApi extends EscenarioDeAjustesApi {
  /** Solo anota lo contado y ve los conteos, con la bodega asignada. */
  soloCuenta: ClienteApi;
  /** Abre, cierra y anula conteos, pero no tiene ninguna bodega asignada. */
  sinBodega: ClienteApi;
}

export async function prepararConteos(entorno: EntornoApi, nombre: string): Promise<EscenarioDeConteosApi> {
  const base = await prepararAjustes(entorno, nombre);
  const usuario = (nombres: string, permisos: string[]) =>
    crearUsuarioConPermisos(entorno, base.e.cuenta, {
      nombres: `${nombres} ${nombre}`,
      apellidos: 'Conteos',
      permisos,
    });
  const soloCuenta = await usuario('Cuenta', ['inventarios.conteos.contar', 'inventarios.conteos.ver']);
  const sinBodega = await usuario('Sin bodega', [
    'inventarios.conteos.crear',
    'inventarios.conteos.cerrar',
    'inventarios.conteos.anular',
    'inventarios.conteos.ver',
  ]);
  const id = (await soloCuenta.get('/api/sesion')).cuerpo.usuario.id as string;
  const accesos = await base.e.cuenta.propietario.put(`/api/inventarios/bodegas/accesos/${id}`, {
    bodegaIds: [base.e.bodegaId],
  });
  expect(accesos.estado).toBe(200);
  return { ...base, soloCuenta, sinBodega };
}
