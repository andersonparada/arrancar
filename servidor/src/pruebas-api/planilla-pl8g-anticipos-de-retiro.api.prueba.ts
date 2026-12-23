/** PL-8g: el anticipo que se entrega con el efectivo de un retiro, con la constancia que marca el custodio (§37.20). */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoAplicacion } from './soporte/consultas-de-aplicacion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { cuentaConChequera, operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import { RUTA_DE_RETIROS, fijarTopeDeRetiros, fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let custodioId: string;

const SEPARACION = 'planilla.anticipos.separacion_de_funciones';

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Anticipos de retiro',
    usuario: 'propietarioantret',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  await fijarTopeDeRetiros(entorno, cuenta.empresaId, 'sin_tope');
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: SEPARACION, valor: 'avisar' });
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
    clave: 'planilla.retiros.separacion_de_funciones',
    valor: 'avisar',
  });
  escenario = await prepararPlanilla(cuenta);
  custodioId = (await operadorDeLaCuenta(cuenta)).usuarioId;
});

async function abrirRetiro() {
  const { chequeraId } = await cuentaConChequera(cuenta.propietario, `Caja ${Math.random()}`, '50000.00');
  const respuesta = await cuenta.propietario.post(RUTA_DE_RETIROS, {
    forma: 'cheque',
    chequeraId,
    monto: '1000.00',
    custodioUsuarioId: custodioId,
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

async function anticipoPorPagar(monto = '300.00') {
  const respuesta = await cuenta.propietario.post('/api/planilla/anticipos', {
    trabajadorId: escenario.trabajadorId,
    monto,
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.descuento.id as string;
}

const rutaDe = (retiroId: string) => `${RUTA_DE_RETIROS}/${retiroId}/anticipos`;
const asignar = (retiroId: string, descuentoId: string) => cuenta.propietario.post(rutaDe(retiroId), { descuentoId });
const entregar = (retiroId: string, descuentoId: string) =>
  cuenta.propietario.post(`${rutaDe(retiroId)}/${descuentoId}/entregar`, { constancia: 'firma' });
const fichaDe = async (descuentoId: string) =>
  (await cuenta.propietario.get(`/api/planilla/descuentos/${descuentoId}`)).cuerpo;

describe('un anticipo asignado a un retiro', () => {
  it('aparta el monto y sigue por pagar, sin editarse ni anularse', async () => {
    const retiroId = await abrirRetiro();
    const id = await anticipoPorPagar();

    const asignado = await asignar(retiroId, id);

    expect(asignado.estado, JSON.stringify(asignado.cuerpo)).toBe(201);
    expect((await fichaDe(id)).estado).toBe('por_pagar');
    const retiro = await cuenta.propietario.get(`${RUTA_DE_RETIROS}/${retiroId}`);
    expect(retiro.cuerpo.disponible).toBe('700.00');
    const anulado = await cuenta.propietario.post(`/api/planilla/descuentos/${id}/anular`, {
      motivo: 'Ya no se necesita el anticipo',
    });
    expect(anulado.cuerpo.error.codigo).toBe('anticipo_asignado_a_un_retiro');
  });

  it('al entregarlo queda vigente como efectivo de retiro y el retiro ya no se anula', async () => {
    const retiroId = await abrirRetiro();
    const id = await anticipoPorPagar();
    await asignar(retiroId, id);

    const entregado = await entregar(retiroId, id);

    expect(entregado.estado, JSON.stringify(entregado.cuerpo)).toBe(200);
    expect(await fichaDe(id)).toMatchObject({ estado: 'vigente', formaDePago: 'efectivo_de_retiro' });
    const lista = await cuenta.propietario.get(rutaDe(retiroId));
    expect(lista.cuerpo).toMatchObject([{ descuentoId: id, monto: '300.00', constancia: 'firma' }]);
    const anulado = await cuenta.propietario.post(`${RUTA_DE_RETIROS}/${retiroId}/anular`, {
      motivo: 'Se anula para probar el bloqueo',
    });
    expect(anulado.cuerpo.error.codigo).toBe('retiro_con_pagos');
  });

  it('no se liquida con un anticipo sin entregar; quitarlo devuelve el monto', async () => {
    const retiroId = await abrirRetiro();
    const id = await anticipoPorPagar();
    await asignar(retiroId, id);
    const liquidar = (devuelto: string) =>
      cuenta.propietario.post(`${RUTA_DE_RETIROS}/${retiroId}/liquidar`, { devuelto, faltante: '0.00' });

    expect((await liquidar('700.00')).cuerpo.error.codigo).toBe('retiro_con_entregas_pendientes');
    const quitado = await cuenta.propietario.post(`${rutaDe(retiroId)}/${id}/quitar`, {});

    expect(quitado.estado, JSON.stringify(quitado.cuerpo)).toBe(204);
    expect((await liquidar('1000.00')).estado).toBe(200);
  });

  it('dos asignaciones a la vez del mismo anticipo dejan una sola', async () => {
    const [uno, otro] = [await abrirRetiro(), await abrirRetiro()];
    const id = await anticipoPorPagar();

    const estados = (await Promise.all([asignar(uno, id), asignar(otro, id)])).map(({ estado }) => estado);

    expect(estados.sort()).toEqual([201, 409]);
  });

  it('no asigna más de lo que queda en el retiro', async () => {
    const retiroId = await abrirRetiro();

    const respuesta = await asignar(retiroId, await anticipoPorPagar('1500.00'));

    expect(respuesta.cuerpo.error.codigo).toBe('retiro_sin_saldo');
  });

  it('con separación en bloquear, quien lo registró no lo asigna', async () => {
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: SEPARACION, valor: 'bloquear' });
    const retiroId = await abrirRetiro();

    const respuesta = await asignar(retiroId, await anticipoPorPagar());

    expect(respuesta.cuerpo.error.codigo).toBe('quien_registro_no_paga_el_anticipo');
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: SEPARACION, valor: 'avisar' });
  });

  it('solo el custodio marca la entrega', async () => {
    const retiroId = await abrirRetiro();
    const id = await anticipoPorPagar('15.00');
    await asignar(retiroId, id);
    const otro = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'No es',
      apellidos: 'Custodio',
      permisos: [
        'planilla.pagos.pagar',
        'planilla.pagos.ver',
        'planilla.montos.ver',
        'planilla.grupos-de-pago.ver-todos',
        'empresas.localidades.ver-todas',
      ],
    });

    const respuesta = await otro.post(`${rutaDe(retiroId)}/${id}/entregar`, { constancia: 'firma' });

    expect(respuesta.cuerpo.error.codigo, JSON.stringify(respuesta.cuerpo)).toBe('solo_el_custodio_entrega');
  });

  it('dos anticipos a la vez no pasan del saldo del retiro', async () => {
    const retiroId = await abrirRetiro();
    const [uno, otro] = [await anticipoPorPagar('600.00'), await anticipoPorPagar('600.00')];

    const respuestas = await Promise.all([asignar(retiroId, uno), asignar(retiroId, otro)]);

    expect(respuestas.map(({ estado }) => estado).sort()).toEqual([201, 422]);
    expect(respuestas.find(({ estado }) => estado === 422)!.cuerpo.error.codigo).toBe('retiro_sin_saldo');
  });

  it('la aplicación solo ve las entregas de su empresa y de sus localidades y grupos, y no cambia el monto', async () => {
    const sinAlcance = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sin',
      apellidos: 'Alcance',
      permisos: ['planilla.pagos.ver'],
    });
    const custodio = (await operadorDeLaCuenta(cuenta)).usuarioId;
    const contar = async (empresaId: string, usuarioId: string) =>
      (
        await comoAplicacion<{ total: number }>(
          { cuentaId: cuenta.cuentaId, empresaId, usuarioId },
          { sql: 'select count(*)::int as total from planilla.entregas_de_anticipos', parametros: [] },
        )
      )[0]!.total;
    const [privilegio] = await comoPropietario<{ puede: boolean }>(
      `select has_column_privilege('arrancar_app', 'planilla.entregas_de_anticipos', 'monto', 'update') as puede`,
      [],
    );

    expect(await contar(cuenta.empresaId, custodio)).toBeGreaterThan(0);
    expect(await contar(cuenta.empresaId, (await sinAlcance.get('/api/sesion')).cuerpo.usuario.id)).toBe(0);
    expect(await contar('00000000-0000-0000-0000-000000000001', custodio)).toBe(0);
    expect(privilegio!.puede).toBe(false);
  });

  it('el rol de la aplicación no borra entregas', async () => {
    const filas = await comoPropietario<{ puede: boolean }>(
      `select has_table_privilege('arrancar_app', 'planilla.entregas_de_anticipos', 'delete') as puede`,
      [],
    );

    expect(filas[0]!.puede).toBe(false);
  });

  describe('el reporte de anticipos por pagar', () => {
    it('lista el asignado con su retiro', async () => {
      const retiroId = await abrirRetiro();
      await asignar(retiroId, await anticipoPorPagar('12.00'));

      const reporte = await cuenta.propietario.get('/api/planilla/reportes/anticipos-por-pagar');

      expect(reporte.estado, JSON.stringify(reporte.cuerpo)).toBe(200);
      expect(reporte.cuerpo.filas).toEqual(
        expect.arrayContaining([expect.objectContaining({ monto: '12.00', retiro: expect.any(String) })]),
      );
    });
  });
});
