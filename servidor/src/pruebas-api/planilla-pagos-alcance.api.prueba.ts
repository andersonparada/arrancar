import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { NIVELES_DE_PRUEBA, SIN_APROBACIONES, fijarAprobaciones } from './soporte/aprobaciones-de-bancos.js';
import { prepararPlanilla } from './planilla-planillas.soporte.js';
import { prepararEscenario } from './planilla-trabajadores.soporte.js';
import { PERMISOS_DE_PAGOS, RUTA_DE_PAGOS, RUTA_DE_RETIROS, fijarTopeDeRetiros } from './planilla-pagos.soporte.js';
import {
  darDeAltaLaSegundaLocalidad,
  planillaDeDosLocalidades,
  type EscenarioDeDosLocalidades,
} from './planilla-pagos-alcance.soporte.js';

/**
 * PL-9, revisión: un pago o un retiro que mezcla recibos de dos localidades no se anula, no se liquida, no entrega su archivo
 * ni muestra sus montos a quien no ve todas; el doble control de Bancos impide que quien aprobó la planilla la pague; y
 * el custodio entrega sin ver montos.
 */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let dos: EscenarioDeDosLocalidades;
let aprobador: ClienteApi;
let aprobadorQuePaga: ClienteApi;
let parcial: { cliente: ClienteApi; id: string };
let custodio: { cliente: ClienteApi; id: string };
let semana = 0;

const PERMISOS_PARCIALES = [
  ...PERMISOS_DE_PAGOS.filter((permiso) => permiso !== 'empresas.localidades.ver-todas'),
  'empresas.localidades.ver',
  'planilla.pagos.ver',
  'planilla.pagos.pagar',
];

async function usuarioDeLaLocalidadA(nombres: string, permisos: string[], localidades = [dos.localidadA]) {
  const cliente = await crearUsuarioConPermisos(entorno, cuenta, { nombres, apellidos: 'De alcance', permisos });
  const id = (await cliente.get('/api/sesion')).cuerpo.usuario.id as string;
  const acceso = await cuenta.propietario.put(`/api/empresas/localidades/accesos/${id}`, {
    localidadIds: localidades,
  });
  expect(acceso.estado, JSON.stringify(acceso.cuerpo)).toBeLessThan(300);
  return { cliente, id };
}

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de prueba',
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Alcance de pagos',
    usuario: 'propietarioalcancepagos',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  await fijarTopeDeRetiros(entorno, cuenta.empresaId, 'sin_tope');
  const escenario = await prepararPlanilla(cuenta);
  const otra = await prepararEscenario(cuenta);
  dos = await darDeAltaLaSegundaLocalidad(cuenta, { escenario, localidadB: otra.localidadId });
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobadora',
    apellidos: 'Sin pagar',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
  aprobadorQuePaga = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Que paga',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar', 'planilla.pagos.pagar'],
  });
  parcial = await usuarioDeLaLocalidadA('Parcial', [
    ...PERMISOS_PARCIALES,
    'planilla.montos.ver',
    'planilla.pagos.anular',
    'planilla.trabajadores.cuenta-bancaria',
  ]);
  custodio = await usuarioDeLaLocalidadA('Custodio', PERMISOS_PARCIALES, [dos.localidadA, dos.localidadB]);
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

const nuevaPlanilla = (quien: ClienteApi = aprobador) =>
  planillaDeDosLocalidades(cuenta, { dos, semana: semana++, aprobador: quien });

async function transferirTodo(reciboIds: string[]) {
  const { cuentaBancariaId } = await cuentaConChequera(
    cuenta.propietario,
    `Alcance ${semana}-${Math.random()}`,
    '50000.00',
  );
  const respuesta = await cuenta.propietario.post(`${RUTA_DE_PAGOS}/transferencia`, { reciboIds, cuentaBancariaId });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { id: string };
}

const recibosVigentes = async (pagoId: string) =>
  (
    await comoPropietario<{ vigente: boolean }>(`select vigente from planilla.pagos_de_recibos where pago_id = $1`, [
      pagoId,
    ])
  ).map(({ vigente }) => vigente);

describe('un pago que mezcla dos localidades', () => {
  it('quien ve una sola no lo anula y nada cambia; quien las ve todas sí', async () => {
    const { planillaId, reciboA, reciboB } = await nuevaPlanilla();
    const pago = await transferirTodo([reciboA, reciboB]);

    const parcialAnula = await parcial.cliente.post(`${RUTA_DE_PAGOS}/${pago.id}/anular`, {
      motivo: 'Cuenta equivocada',
    });

    expect(parcialAnula.estado).toBe(422);
    expect(parcialAnula.cuerpo.error.codigo).toBe('pago_fuera_de_alcance');
    expect(await recibosVigentes(pago.id)).toEqual([true, true]);
    const completa = await cuenta.propietario.post(`${RUTA_DE_PAGOS}/${pago.id}/anular`, {
      motivo: 'Cuenta equivocada',
    });
    expect(completa.estado).toBe(200);
    expect(await recibosVigentes(pago.id)).toEqual([false, false]);
    const [planilla] = await comoPropietario<{ estado: string }>(
      `select estado from planilla.planillas where id = $1`,
      [planillaId],
    );
    expect(planilla!.estado).toBe('aprobada');
  });

  it('quien ve una sola no ve su dinero, ni en el detalle ni en la lista', async () => {
    const { reciboA, reciboB } = await nuevaPlanilla();
    const pago = await transferirTodo([reciboA, reciboB]);

    const detalle = await parcial.cliente.get(`${RUTA_DE_PAGOS}/${pago.id}`);
    const lista = await parcial.cliente.get(RUTA_DE_PAGOS);
    const completo = await cuenta.propietario.get(`${RUTA_DE_PAGOS}/${pago.id}`);

    expect(detalle.estado).toBe(200);
    expect(detalle.cuerpo.monto).toBeNull();
    expect(detalle.cuerpo.recibos).toHaveLength(1);
    expect(detalle.cuerpo.recibos[0].monto).toBeNull();
    expect(lista.cuerpo.find((fila: { id: string }) => fila.id === pago.id).monto).toBeNull();
    expect(Number(completo.cuerpo.monto)).toBeGreaterThan(0);
    expect(completo.cuerpo.recibos).toHaveLength(2);
  });

  it('el archivo para la banca solo lo da a quien ve todos los recibos', async () => {
    const { reciboA, reciboB } = await nuevaPlanilla();
    const pago = await transferirTodo([reciboA, reciboB]);

    const parcialPide = await parcial.cliente.get(`${RUTA_DE_PAGOS}/${pago.id}/archivo-de-banca`);
    const completoPide = await cuenta.propietario.get(`${RUTA_DE_PAGOS}/${pago.id}/archivo-de-banca`);

    expect(parcialPide.estado).toBe(422);
    expect(parcialPide.cuerpo.error.codigo).toBe('pago_fuera_de_alcance');
    expect(completoPide.estado).toBe(200);
    expect(completoPide.cuerpo.registros).toBe(2);
  });

  it('la base no deja un pago anulado con recibos vigentes', async () => {
    const { reciboA, reciboB } = await nuevaPlanilla();
    const pago = await transferirTodo([reciboA, reciboB]);

    const intento = comoPropietario(
      `update planilla.pagos set estado = 'anulado', fecha_de_anulacion = current_date, motivo_de_anulacion = 'Prueba'
        where id = $1`,
      [pago.id],
    );

    await expect(intento).rejects.toThrow(/pago_anulado_con_recibos_vigentes/);
  });
});

describe('un retiro repartido entre dos localidades', () => {
  async function retiroRepartido() {
    const { reciboA, reciboB } = await nuevaPlanilla();
    const { chequeraId } = await cuentaConChequera(cuenta.propietario, `Retiro ${semana}-${Math.random()}`, '50000.00');
    const retiro = await cuenta.propietario.post(RUTA_DE_RETIROS, {
      forma: 'cheque',
      chequeraId,
      monto: '3000.00',
      custodioUsuarioId: custodio.id,
    });
    expect(retiro.estado, JSON.stringify(retiro.cuerpo)).toBe(201);
    const reparto = await cuenta.propietario.post(`${RUTA_DE_RETIROS}/${retiro.cuerpo.id}/repartir`, {
      reciboIds: [reciboA, reciboB],
    });
    expect(reparto.estado, JSON.stringify(reparto.cuerpo)).toBe(201);
    return { retiroId: retiro.cuerpo.id as string, pagoId: reparto.cuerpo.id as string, reciboA, reciboB };
  }

  it('el custodio entrega lo suyo sin ver montos y no se liquida con lo ajeno pendiente', async () => {
    const { retiroId, pagoId, reciboA } = await retiroRepartido();

    const entrega = await custodio.cliente.post(`${RUTA_DE_PAGOS}/${pagoId}/entregas`, {
      entregas: [{ reciboId: reciboA, constancia: 'huella' }],
    });
    const liquidar = await parcial.cliente.post(`${RUTA_DE_RETIROS}/${retiroId}/liquidar`, {
      devuelto: '0.00',
      faltante: '0.00',
    });

    expect(entrega.estado, JSON.stringify(entrega.cuerpo)).toBe(200);
    expect(entrega.cuerpo.monto).toBeNull();
    expect(liquidar.estado).toBe(422);
    expect(liquidar.cuerpo.error.codigo).toBe('retiro_con_entregas_pendientes');
    const [retiro] = await comoPropietario<{ estado: string }>(
      `select estado from planilla.retiros_de_efectivo where id = $1`,
      [retiroId],
    );
    expect(retiro!.estado).toBe('abierto');
  });

  it('no se abre un retiro sin un usuario como custodio', async () => {
    const { chequeraId } = await cuentaConChequera(cuenta.propietario, `Sin custodio ${Math.random()}`, '5000.00');

    const respuesta = await cuenta.propietario.post(RUTA_DE_RETIROS, {
      forma: 'cheque',
      chequeraId,
      monto: '100.00',
      custodio: 'Encargado de la finca',
    });

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('custodio_invalido');
  });
});

describe('quien aprobó la planilla no la paga (doble control de Bancos)', () => {
  const encender = (valores: Record<string, unknown>) =>
    fijarAprobaciones(entorno, cuenta.empresaId, { ...SIN_APROBACIONES, niveles: NIVELES_DE_PRUEBA, ...valores });
  afterAll(() => encender({ niveles: null }));

  it('no transfiere ni reparte efectivo si el pago pasa por la aprobación de Bancos', async () => {
    await encender({ notas_de_debito: true, cheques: true });
    const { reciboA, reciboB } = await nuevaPlanilla(aprobadorQuePaga);
    const { cuentaBancariaId } = await cuentaConChequera(cuenta.propietario, `Doble ${Math.random()}`, '50000.00');
    const { chequeraId } = await cuentaConChequera(cuenta.propietario, `Doble r ${Math.random()}`, '50000.00');
    const retiro = await cuenta.propietario.post(RUTA_DE_RETIROS, {
      forma: 'cheque',
      chequeraId,
      monto: '3000.00',
      custodioUsuarioId: custodio.id,
    });

    const transfiere = await aprobadorQuePaga.post(`${RUTA_DE_PAGOS}/transferencia`, {
      reciboIds: [reciboA, reciboB],
      cuentaBancariaId,
    });
    const reparte = await aprobadorQuePaga.post(`${RUTA_DE_RETIROS}/${retiro.cuerpo.id}/repartir`, {
      reciboIds: [reciboA],
    });
    const otraPersona = await cuenta.propietario.post(`${RUTA_DE_PAGOS}/transferencia`, {
      reciboIds: [reciboA, reciboB],
      cuentaBancariaId,
    });

    expect(transfiere.estado).toBe(422);
    expect(transfiere.cuerpo.error.codigo).toBe('quien_aprobo_no_paga');
    expect(reparte.estado).toBe(422);
    expect(reparte.cuerpo.error.codigo).toBe('quien_aprobo_no_paga');
    expect(otraPersona.estado, JSON.stringify(otraPersona.cuerpo)).toBe(201);
  });

  it('con la aprobación de Bancos apagada, quien aprobó sí paga', async () => {
    await encender({ niveles: null });
    const { reciboA, reciboB } = await nuevaPlanilla(aprobadorQuePaga);
    const { cuentaBancariaId } = await cuentaConChequera(cuenta.propietario, `Sin doble ${Math.random()}`, '50000.00');

    const respuesta = await aprobadorQuePaga.post(`${RUTA_DE_PAGOS}/transferencia`, {
      reciboIds: [reciboA, reciboB],
      cuentaBancariaId,
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  });
});
