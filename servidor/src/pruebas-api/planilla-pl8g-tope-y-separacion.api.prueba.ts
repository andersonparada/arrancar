/**
 * PL-8g (§37.29, 1, 2 y 6): el tope de un retiro cuando la separación de funciones bloquea, quién asigna y entrega, y la
 * bancarización al entregar.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { SIN_APROBACIONES, fijarAprobaciones } from './soporte/aprobaciones-de-bancos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { cuentaConChequera, operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import { PERMISOS_DE_PAGOS, RUTA_DE_RETIROS, fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { trabajadorEnOtraLocalidad, usuarioDeUnaLocalidad } from './planilla-pl8g-localidades.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
/** Registra y entrega: la segunda persona. */
let otra: ClienteApi;
let otraId: string;
let propietarioId: string;
let chequeraId: string;

const variable = (clave: string, valor: unknown) =>
  fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave, valor });
const separacion = (valor: 'avisar' | 'bloquear') => variable('planilla.anticipos.separacion_de_funciones', valor);
const aprobaciones = (cheques: boolean) =>
  fijarAprobaciones(entorno, cuenta.empresaId, {
    ...SIN_APROBACIONES,
    ...(cheques && { cheques: true, niveles: [{ desde: '1.00', aprobadores: 1 }] }),
  });

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Tope y separación',
    usuario: 'propietariotopesep',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  escenario = await prepararPlanilla(cuenta);
  await separacion('avisar');
  await variable('planilla.retiros.separacion_de_funciones', 'avisar');
  otra = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Segunda',
    apellidos: 'Persona',
    permisos: [
      ...PERMISOS_DE_PAGOS,
      'planilla.montos.ver',
      'planilla.pagos.ver',
      'planilla.pagos.pagar',
      'planilla.descuentos.ver',
      'planilla.descuentos.crear',
      'planilla.anticipos.pagar',
      'bancos.cheques.emitir',
    ],
  });
  otraId = (await otra.get('/api/sesion')).cuerpo.usuario.id;
  propietarioId = (await operadorDeLaCuenta(cuenta)).usuarioId;
  ({ chequeraId } = await cuentaConChequera(cuenta.propietario, 'Retiros', '500000.00'));
});

afterAll(() => aprobaciones(false));

async function anticipo(quien: ClienteApi, monto: string, trabajadorId = escenario.trabajadorId) {
  const cuerpo = { trabajadorId, monto };
  const respuesta = await quien.post('/api/planilla/anticipos', cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.descuento.id as string;
}

const abrir = (monto: string, custodioUsuarioId: string) =>
  cuenta.propietario.post(RUTA_DE_RETIROS, { forma: 'cheque', chequeraId, monto, custodioUsuarioId });

async function retiroAbierto(monto: string, custodio: string): Promise<string> {
  const respuesta = await abrir(monto, custodio);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

/** Deja la empresa sin anticipos por pagar ni retiros abiertos, para medir el tope desde cero. */
async function limpiar(): Promise<void> {
  await comoPropietario(`delete from planilla.entregas_de_anticipos where empresa_id = $1`, [cuenta.empresaId]);
  await comoPropietario(`delete from planilla.retiros_de_efectivo where empresa_id = $1`, [cuenta.empresaId]);
  await comoPropietario(`delete from planilla.descuentos_programados where empresa_id = $1 and estado = 'por_pagar'`, [
    cuenta.empresaId,
  ]);
}

describe('el tope de un retiro', () => {
  it('con bloquear no cuenta los anticipos de quien abre ni los del custodio, y dice qué hacer', async () => {
    await limpiar();
    await anticipo(cuenta.propietario, '300.00');
    await anticipo(otra, '200.00');
    await separacion('bloquear');

    const conElCustodio = await abrir('100.00', otraId);
    const conLoPropio = await abrir('250.00', propietarioId);
    const conLoAjeno = await abrir('200.00', propietarioId);
    await separacion('avisar');

    expect(conElCustodio.cuerpo.error.codigo).toBe('retiro_pasa_del_tope');
    expect(conElCustodio.cuerpo.error.mensaje).toContain(
      'No se cuentan los anticipos que registró usted o el custodio',
    );
    expect(conLoPropio.cuerpo.error.codigo).toBe('retiro_pasa_del_tope');
    expect(conLoAjeno.estado, JSON.stringify(conLoAjeno.cuerpo)).toBe(201);
  });

  it('con la aprobación de Bancos bloquea igual, aunque la empresa solo avise', async () => {
    await limpiar();
    await anticipo(cuenta.propietario, '300.00');
    await aprobaciones(true);

    const respuesta = await abrir('300.00', otraId);
    await aprobaciones(false);

    expect(respuesta.cuerpo.error.codigo).toBe('retiro_pasa_del_tope');
  });

  it('lo ya asignado a otro retiro no se cuenta ni se resta dos veces', async () => {
    await limpiar();
    const asignado = await anticipo(otra, '200.00');
    const primero = await retiroAbierto('200.00', propietarioId);
    expect((await asignar(cuenta.propietario, primero, asignado)).estado).toBe(201);
    await anticipo(cuenta.propietario, '300.00');
    await anticipo(otra, '50.00');
    await separacion('bloquear');

    const conLoPropio = await abrir('60.00', propietarioId);
    const conLoAjeno = await abrir('50.00', propietarioId);
    await separacion('avisar');

    expect(conLoPropio.cuerpo.error.codigo).toBe('retiro_pasa_del_tope');
    expect(conLoAjeno.estado, JSON.stringify(conLoAjeno.cuerpo)).toBe(201);
  });

  it('quien ve una sola localidad abre un retiro que sí cabe', async () => {
    await limpiar();
    const deLejos = await trabajadorEnOtraLocalidad(cuenta, escenario);
    const asignado = await anticipo(otra, '200.00', deLejos);
    const primero = await retiroAbierto('200.00', propietarioId);
    expect((await asignar(cuenta.propietario, primero, asignado)).estado).toBe(201);
    await anticipo(otra, '100.00');
    const deUnaSola = await usuarioDeUnaLocalidad(entorno, { cuenta, escenario });

    const respuesta = await deUnaSola.post(RUTA_DE_RETIROS, {
      forma: 'cheque',
      chequeraId,
      monto: '100.00',
      custodioUsuarioId: propietarioId,
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  });

  it('con avisar y sin aprobaciones cuenta todos', async () => {
    await limpiar();
    await anticipo(cuenta.propietario, '300.00');

    const respuesta = await abrir('300.00', otraId);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  });
});

const rutaDe = (retiroId: string) => `${RUTA_DE_RETIROS}/${retiroId}/anticipos`;
const asignar = (quien: ClienteApi, retiroId: string, descuentoId: string) =>
  quien.post(rutaDe(retiroId), { descuentoId });
const entregar = (quien: ClienteApi, retiroId: string, descuentoId: string) =>
  quien.post(`${rutaDe(retiroId)}/${descuentoId}/entregar`, { constancia: 'firma' });
const rastrosDe = async (descuentoId: string) =>
  (
    await comoPropietario<{ accion: string }>(
      `select accion from core.auditoria where registro_id = $1 order by creado_en`,
      [descuentoId],
    )
  ).map(({ accion }) => accion);

describe('quién asigna y entrega un anticipo', () => {
  it('con bloquear, quien lo registró no lo asigna ni lo entrega', async () => {
    await limpiar();
    const propio = await anticipo(cuenta.propietario, '10.00');
    await anticipo(otra, '50.00');
    const retiroId = await retiroAbierto('50.00', propietarioId);
    await separacion('bloquear');
    const alAsignar = await asignar(cuenta.propietario, retiroId, propio);
    await separacion('avisar');
    expect((await asignar(cuenta.propietario, retiroId, propio)).estado).toBe(201);
    await separacion('bloquear');

    const alEntregar = await entregar(cuenta.propietario, retiroId, propio);
    await separacion('avisar');

    expect(alAsignar.cuerpo.error.codigo).toBe('quien_registro_no_paga_el_anticipo');
    // Quien entrega es siempre el custodio: el mensaje le dice que lo asigne a un retiro con otro custodio.
    expect(alEntregar.cuerpo.error.codigo).toBe('custodio_registro_el_anticipo');
  });

  it('no se asigna al retiro de un custodio que lo registró, y quitarlo sí se puede', async () => {
    await limpiar();
    const deLaOtra = await anticipo(otra, '10.00');
    const retiroId = await retiroAbierto('10.00', otraId);
    await separacion('bloquear');

    const rechazado = await asignar(cuenta.propietario, retiroId, deLaOtra);
    await separacion('avisar');
    expect((await asignar(cuenta.propietario, retiroId, deLaOtra)).estado).toBe(201);
    await separacion('bloquear');
    const quitado = await cuenta.propietario.post(`${rutaDe(retiroId)}/${deLaOtra}/quitar`, {});
    await separacion('avisar');

    expect(rechazado.cuerpo.error.codigo).toBe('custodio_registro_el_anticipo');
    expect(quitado.estado, JSON.stringify(quitado.cuerpo)).toBe(204);
    expect(await rastrosDe(deLaOtra)).toContain('quitar');
    const [rastro] = await comoPropietario<{ anterior: { retiroId: string } }>(
      `select anterior from core.auditoria where registro_id = $1 and accion = 'quitar'`,
      [deLaOtra],
    );
    expect(rastro?.anterior.retiroId).toBe(retiroId);
  });

  it('con avisar avisa y deja el rastro al asignar y al entregar', async () => {
    await limpiar();
    const propio = await anticipo(cuenta.propietario, '10.00');
    const retiroId = await retiroAbierto('10.00', propietarioId);

    const asignado = await asignar(cuenta.propietario, retiroId, propio);
    const entregado = await entregar(cuenta.propietario, retiroId, propio);

    expect(asignado.cuerpo.advertencias).toContainEqual(expect.objectContaining({ codigo: 'registra_y_paga' }));
    expect(entregado.cuerpo.advertencias).toContainEqual(expect.objectContaining({ codigo: 'registra_y_paga' }));
    const rastros = await rastrosDe(propio);
    expect(rastros.filter((accion) => accion === 'autorizar')).toHaveLength(2);
    expect(rastros).toEqual(expect.arrayContaining(['asignar', 'entregar']));
  });

  it('con la aprobación de Bancos, quien lo registró no lo asigna ni lo entrega y otra persona sí', async () => {
    await limpiar();
    const propio = await anticipo(cuenta.propietario, '10.00');
    const conPropio = await retiroAbierto('10.00', propietarioId);
    expect((await asignar(cuenta.propietario, conPropio, propio)).estado).toBe(201);
    const ajeno = await anticipo(cuenta.propietario, '20.00');
    const conOtra = await retiroAbierto('20.00', otraId);
    await aprobaciones(true);

    const alEntregar = await entregar(cuenta.propietario, conPropio, propio);
    const alAsignar = await asignar(cuenta.propietario, conOtra, ajeno);
    const asignado = await asignar(otra, conOtra, ajeno);
    const entregado = await entregar(otra, conOtra, ajeno);
    await aprobaciones(false);

    expect([alAsignar.estado, alEntregar.estado]).toEqual([422, 422]);
    expect(alAsignar.cuerpo.error.codigo).toBe('quien_registro_no_paga_el_anticipo');
    expect(alEntregar.cuerpo.error.codigo).toBe('custodio_registro_el_anticipo');
    expect(asignado.estado, JSON.stringify(asignado.cuerpo)).toBe(201);
    expect(entregado.estado, JSON.stringify(entregado.cuerpo)).toBeLessThan(300);
  });

  it('al entregar en el umbral de bancarización avisa', async () => {
    await limpiar();
    const grande = await anticipo(otra, '30000.00');
    const retiroId = await retiroAbierto('30000.00', propietarioId);
    await asignar(cuenta.propietario, retiroId, grande);

    const entregado = await entregar(cuenta.propietario, retiroId, grande);

    expect(entregado.cuerpo.advertencias).toContainEqual(
      expect.objectContaining({ codigo: 'bancarizacion_por_recibo' }),
    );
  });
});
