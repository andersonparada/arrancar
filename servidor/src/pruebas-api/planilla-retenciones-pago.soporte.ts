/** PL-EMB-1, paso 5b: una empresa con un embargo retenido y una persona que no tuvo que ver y puede pagarlo. */
import { expect } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { PERMISOS_DE_PAGOS, fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { prepararRetencion, type Retencion } from './planilla-retenciones.soporte.js';

export const RUTA_DE_RETENCIONES = '/api/planilla/retenciones';
export const RUTA_DE_PAGOS_DE_RETENCIONES = `${RUTA_DE_RETENCIONES}/pagos`;

export const PERMISOS_DE_CAJERO = [
  'planilla.retenciones.ver',
  'planilla.retenciones.pagar',
  'planilla.montos.ver',
  'planilla.embargos.ver',
  ...PERMISOS_DE_PAGOS,
];

export async function prepararPagoDeRetencion(entorno: EntornoApi, nombre: string) {
  const base = await prepararRetencion(entorno, nombre);
  const cajero = await usuarioDeRetenciones(entorno, { base, nombres: 'Cajero', permisos: PERMISOS_DE_CAJERO });
  const separacion = (valor: 'bloquear' | 'avisar') =>
    fijarVariableDePlanilla(entorno, base.cuenta.empresaId, { clave: 'planilla.embargos.separacion_al_pagar', valor });
  return { ...base, cajero, separacion };
}

export const usuarioDeRetenciones = (
  entorno: EntornoApi,
  { base, nombres, permisos }: { base: Pick<Retencion, 'cuenta'>; nombres: string; permisos: string[] },
) => crearUsuarioConPermisos(entorno, base.cuenta, { nombres, apellidos: 'De retenciones', permisos });

export const porTransferencia = (
  base: Pick<Retencion, 'cuentaBancariaId'>,
  lineaIds: string[],
  cambios: Record<string, unknown> = {},
) => ({ lineaIds, forma: 'transferencia', cuentaBancariaId: base.cuentaBancariaId, ...cambios });

export async function pagarPorApi(cliente: ClienteApi, cuerpo: Record<string, unknown>) {
  const respuesta = await cliente.post(RUTA_DE_PAGOS_DE_RETENCIONES, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo;
}

export async function lineasPorPagar(cliente: ClienteApi) {
  const respuesta = await cliente.get(RUTA_DE_RETENCIONES);
  return respuesta.cuerpo.lineas as Array<{ lineaId: string; clase: string; porPagar: string }>;
}
