/**
 * PL-8d (`docs/modulos/diseno-planilla.md` §37.5 d): la vista previa del plan de descuento de un anticipo la calcula el
 * servidor con las mismas reglas de registrar, sin guardar nada.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { PERMISOS_BASE_DE_DESCUENTOS, RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';

const entorno = usarEntornoApi();
const RUTA = '/api/planilla/anticipos/plan';
let cuenta: CuentaDePrueba;
let quienCrea: ClienteApi;
let sinPermiso: ClienteApi;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Plan del anticipo',
    usuario: 'propietarioplananticipo',
    modulos: ['terceros', 'planilla'],
  });
  quienCrea = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Quien',
    apellidos: 'Planea',
    permisos: [...PERMISOS_BASE_DE_DESCUENTOS, 'planilla.anticipos.pagar', 'planilla.montos.ver'],
  });
  sinPermiso = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin',
    apellidos: 'Plan',
    permisos: [...PERMISOS_BASE_DE_DESCUENTOS, 'planilla.descuentos.crear', 'planilla.montos.ver'],
  });
});

describe('vista previa del plan de un anticipo', () => {
  it('sin cuota reparte el monto en los períodos mínimos y no guarda nada', async () => {
    const respuesta = await quienCrea.post(RUTA, { monto: '500.00' });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toEqual({
      monto: '500.00',
      forma: 'cuota',
      cuota: '100.00',
      porcentaje: null,
      planillas: 5,
      periodosMinimos: 5,
    });
    expect((await cuenta.propietario.get(RUTA_DE_DESCUENTOS)).cuerpo).toEqual([]);
  });

  it('con la autorización escrita todo va en la primera planilla', async () => {
    const respuesta = await quienCrea.post(RUTA, { monto: '500.00', autorizacionEscrita: true });

    expect(respuesta.cuerpo).toMatchObject({ cuota: '500.00', planillas: 1 });
  });

  it('usa los períodos mínimos de la empresa y rechaza lo que registrar rechazaría', async () => {
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
      clave: 'planilla.anticipos.periodos_minimos',
      valor: 8,
    });
    const plan = await quienCrea.post(RUTA, { monto: '400.00' });
    const corto = await quienCrea.post(RUTA, { monto: '400.00', cuota: '100.00' });
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
      clave: 'planilla.anticipos.periodos_minimos',
      valor: null,
    });

    expect(plan.cuerpo).toMatchObject({ cuota: '50.00', planillas: 8, periodosMinimos: 8 });
    expect(corto.estado).toBe(400);
    expect(corto.cuerpo.error.codigo).toBe('anticipo_invalido');
  });

  it('un porcentaje no tiene número de planillas', async () => {
    const respuesta = await quienCrea.post(RUTA, { monto: '500.00', porcentaje: '10', autorizacionEscrita: true });

    expect(respuesta.cuerpo).toMatchObject({ forma: 'porcentaje', cuota: null, porcentaje: '10', planillas: null });
  });

  it('pide el permiso de registrar y pagar anticipos: crear descuentos no basta', async () => {
    const respuesta = await sinPermiso.post(RUTA, { monto: '500.00' });

    expect(respuesta.estado).toBe(403);
  });

  it('el testigo de la constancia llega apagado y la empresa puede encenderlo (§38)', async () => {
    const CLAVE = 'planilla.anticipos.testigo_en_constancia';
    const antes = (await cuenta.propietario.get('/api/sesion')).cuerpo.configuracion[CLAVE];
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: CLAVE, valor: true });
    const despues = (await cuenta.propietario.get('/api/sesion')).cuerpo.configuracion[CLAVE];
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: CLAVE, valor: null });

    expect(antes).toBe(false);
    expect(despues).toBe(true);
  });
});
