/** PL-EMB-1, 3b: una empresa con un embargo común ya retenido en una planilla aprobada, lista para devolverlo. */
import { expect } from 'vitest';
import type { EntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta } from './soporte/escenarios.js';
import { cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { PERMISOS_PARA_AUTORIZAR, autorizarDevolucion } from './soporte/devolucion-de-embargo.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, embargoDe, planillaConDias } from './planilla-descuentos.soporte.js';
import { RUTA_DE_PLANILLAS, prepararPlanilla } from './planilla-planillas.soporte.js';
import { PERMISOS_DE_PAGOS, fijarVariableDePlanilla } from './planilla-pagos.soporte.js';

export const MOTIVO_DE_DEVOLUCION = 'El juzgado levantó la orden';
export const BAJO_MINIMO = { motivoBajoMinimo: 'Jornal de prueba bajo el mínimo' };

export async function prepararEmbargoRetenido(
  entorno: EntornoApi,
  nombre: string,
  cambios: Record<string, unknown> = {},
) {
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre,
    usuario: nombre.toLowerCase().replaceAll(/[^a-z]/g, ''),
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  const escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  const configurar = (clave: string, valor: unknown) =>
    fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave, valor });
  await configurar('planilla.anticipos.separacion_de_funciones', 'avisar');
  await configurar('planilla.provisiones.indemnizacion', 'ninguna');
  const { cuentaBancariaId, chequeraId } = await cuentaConChequera(cuenta.propietario, 'Devoluciones', '50000.00');
  const aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De planillas',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar', 'planilla.planillas.anular'],
  });
  const autorizador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Quien',
    apellidos: 'Autoriza',
    permisos: [...PERMISOS_PARA_AUTORIZAR, ...PERMISOS_DE_PAGOS, 'planilla.descuentos.pagar_reintegros'],
  });
  const embargoId = (await crearDescuento(cuenta.propietario, embargoDe(escenario, { cuota: '100.00', ...cambios })))
    .id;
  const base = { cuenta, escenario, configurar, cuentaBancariaId, chequeraId, aprobador, autorizador, embargoId };
  const planillaId = await aprobarSemana(base, 0);
  return { ...base, planillaId };
}

export type EmbargoRetenido = Awaited<ReturnType<typeof prepararEmbargoRetenido>>;

type Base = Pick<EmbargoRetenido, 'cuenta' | 'escenario' | 'aprobador'>;

export const calcular = (base: Pick<Base, 'cuenta'>, planillaId: string) =>
  base.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});

export const aprobar = (base: Pick<Base, 'aprobador'>, planillaId: string) =>
  base.aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, BAJO_MINIMO);

export async function aprobarSemana(base: Base, semana: number): Promise<string> {
  const planillaId = await planillaConDias(base.cuenta, { escenario: base.escenario, semana });
  await calcular(base, planillaId);
  const aprobada = await aprobar(base, planillaId);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  return planillaId;
}

export const autorizarDevolver = (base: EmbargoRetenido, monto: string) =>
  autorizarDevolucion({ solicita: base.cuenta.propietario, autoriza: base.autorizador }, base.embargoId, monto);

export const reintegrarEmbargo = (base: EmbargoRetenido, cuerpo: Record<string, unknown> = {}) =>
  base.cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${base.embargoId}/reintegros`, {
    monto: '40.00',
    motivo: MOTIVO_DE_DEVOLUCION,
    ...cuerpo,
  });

export const otraOrden = (base: EmbargoRetenido) =>
  crearDescuento(
    base.cuenta.propietario,
    embargoDe(base.escenario, { expediente: '01234-2026-00099', fechaDeNotificacion: '2026-02-01' }),
  );

export const codigoDe = (respuesta: { cuerpo: unknown }) =>
  (respuesta.cuerpo as { error?: { codigo: string } }).error?.codigo;
