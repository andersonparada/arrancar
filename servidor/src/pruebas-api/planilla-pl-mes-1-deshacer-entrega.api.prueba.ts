/** PL-MES-1 (PL-8g-R corto): deshacer con motivo una entrega de efectivo marcada por error. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoAplicacion } from './soporte/consultas-de-aplicacion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { cuentaConChequera, operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import {
  PERMISOS_DE_PAGOS,
  RUTA_DE_PAGOS,
  RUTA_DE_RETIROS,
  estadoDe,
  fijarTopeDeRetiros,
  fijarVariableDePlanilla,
  planillaAprobada,
} from './planilla-pagos.soporte.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';

const SEPARACION = 'planilla.anticipos.separacion_de_funciones';
const MOTIVO = { motivo: 'La persona no llegó a recibir el dinero' };

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let custodioId: string;
let semana = 0;

const ok = (respuesta: { estado: number; cuerpo: unknown }) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
const separacion = (valor: 'avisar' | 'bloquear') =>
  fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: SEPARACION, valor });

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Deshacer entregas',
    usuario: 'propietariodeshacer',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  await fijarTopeDeRetiros(entorno, cuenta.empresaId, 'sin_tope');
  await separacion('avisar');
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
    clave: 'planilla.retiros.separacion_de_funciones',
    valor: 'avisar',
  });
  escenario = await prepararPlanilla(cuenta);
  custodioId = (await operadorDeLaCuenta(cuenta)).usuarioId;
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Deshacer',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
});

async function abrirRetiro() {
  const { chequeraId } = await cuentaConChequera(cuenta.propietario, `Caja ${Math.random()}`, '50000.00');
  const respuesta = await cuenta.propietario.post(RUTA_DE_RETIROS, {
    forma: 'cheque',
    chequeraId,
    monto: '1000.00',
    custodioUsuarioId: custodioId,
  });
  ok(respuesta);
  return respuesta.cuerpo.id as string;
}

const rutaDe = (retiroId: string) => `${RUTA_DE_RETIROS}/${retiroId}/anticipos`;
const entregar = (retiroId: string, id: string) =>
  cuenta.propietario.post(`${rutaDe(retiroId)}/${id}/entregar`, { constancia: 'firma' });
const deshacer = (retiroId: string, id: string, cliente: ClienteApi = cuenta.propietario) =>
  cliente.post(`${rutaDe(retiroId)}/${id}/deshacer-entrega`, MOTIVO);
const fichaDe = async (id: string) => (await cuenta.propietario.get(`/api/planilla/descuentos/${id}`)).cuerpo;
const liquidar = (retiroId: string, devuelto: string) =>
  cuenta.propietario.post(`${RUTA_DE_RETIROS}/${retiroId}/liquidar`, { devuelto, faltante: '0.00' });

async function anticipoEntregado(monto = '300.00') {
  const retiroId = await abrirRetiro();
  const creado = await cuenta.propietario.post('/api/planilla/anticipos', {
    trabajadorId: escenario.trabajadorId,
    monto,
  });
  ok(creado);
  const id = creado.cuerpo.descuento.id as string;
  ok(await cuenta.propietario.post(rutaDe(retiroId), { descuentoId: id }));
  ok(await entregar(retiroId, id));
  return { retiroId, id };
}

/** Un recibo pagado con un retiro y marcado como entregado. */
async function reciboEntregado() {
  const retiroId = await abrirRetiro();
  const planilla = await planillaAprobada(cuenta, { escenario, semana: semana++, aprobador });
  const { reciboId, planillaId, netoCentavos } = planilla;
  const pago = await cuenta.propietario.post(`${RUTA_DE_RETIROS}/${retiroId}/repartir`, { reciboIds: [reciboId] });
  ok(pago);
  const pagoId = pago.cuerpo.id as string;
  const entregas = [{ reciboId, constancia: 'huella' }];
  ok(await cuenta.propietario.post(`${RUTA_DE_PAGOS}/${pagoId}/entregas`, { entregas }));
  return { retiroId, reciboId, pagoId, planillaId, netoCentavos };
}

const deshacerRecibo = (pagoId: string, reciboId: string, cliente: ClienteApi = cuenta.propietario) =>
  cliente.post(`${RUTA_DE_PAGOS}/${pagoId}/entregas/deshacer`, { reciboId, ...MOTIVO });

describe('el anticipo de un retiro', () => {
  it('vuelve a quedar asignado, conserva la marca anterior y se entrega otra vez', async () => {
    const { retiroId, id } = await anticipoEntregado();

    const deshecho = await deshacer(retiroId, id);

    ok(deshecho);
    expect(deshecho.cuerpo.advertencias.map((a: { codigo: string }) => a.codigo)).toEqual(['deshace_su_entrega']);
    expect((await fichaDe(id)).estado).toBe('por_pagar');
    const lista = await cuenta.propietario.get(rutaDe(retiroId));
    expect(lista.cuerpo).toMatchObject([{ descuentoId: id, entregadoEn: null, constancia: null }]);
    expect((await liquidar(retiroId, '700.00')).cuerpo.error.codigo).toBe('retiro_con_entregas_pendientes');
    const filas = await comoPropietario<{ vigente: boolean; constancia: string | null; motivo: string | null }>(
      `select vigente, constancia, motivo_de_deshacer as motivo from planilla.entregas_de_anticipos
        where descuento_id = $1 order by vigente`,
      [id],
    );
    expect(filas).toEqual([
      { vigente: false, constancia: 'firma', motivo: MOTIVO.motivo },
      { vigente: true, constancia: null, motivo: null },
    ]);
    ok(await entregar(retiroId, id));
    expect(await fichaDe(id)).toMatchObject({ estado: 'vigente', formaDePago: 'efectivo_de_retiro' });
    expect((await liquidar(retiroId, '700.00')).estado).toBe(200);
  });

  it('un segundo clic no cambia nada y con el retiro cerrado ya no se deshace', async () => {
    const { retiroId, id } = await anticipoEntregado('100.00');
    ok(await liquidar(retiroId, '900.00'));

    expect((await deshacer(retiroId, id)).cuerpo.error.codigo).toBe('retiro_no_abierto');

    const otro = await anticipoEntregado('100.00');
    ok(await deshacer(otro.retiroId, otro.id));
    const segundo = await deshacer(otro.retiroId, otro.id);
    expect(segundo.estado).toBe(422);
    expect(segundo.cuerpo.error.codigo).toBe('entrega_no_esta_marcada');
  });

  it('con un abono ya no se deshace', async () => {
    const { retiroId, id } = await anticipoEntregado('200.00');
    const { cuentaBancariaId } = await cuentaConChequera(cuenta.propietario, 'Depósito del abono', '100.00');
    ok(
      await cuenta.propietario.post(`/api/planilla/descuentos/${id}/abonos`, {
        monto: '50.00',
        cuentaBancariaId,
        motivo: 'La persona devolvió una parte',
      }),
    );

    expect((await deshacer(retiroId, id)).cuerpo.error.codigo).toBe('anticipo_con_movimientos');
  });

  it('con la separación en bloquear lo deshace otra persona, y sin permiso de anular pagos, nadie', async () => {
    const { retiroId, id } = await anticipoEntregado('100.00');
    await separacion('bloquear');
    expect((await deshacer(retiroId, id)).cuerpo.error.codigo).toBe('quien_marco_no_deshace');
    await separacion('avisar');
    const sinPermiso = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Paga',
      permisos: [...PERMISOS_DE_PAGOS, 'planilla.pagos.pagar', 'planilla.montos.ver'],
    });

    expect((await deshacer(retiroId, id, sinPermiso)).estado).toBe(403);
  });

  it('deshacer y liquidar a la vez: gana uno solo', async () => {
    const { retiroId, id } = await anticipoEntregado('100.00');

    const [uno, otro] = await Promise.all([deshacer(retiroId, id), liquidar(retiroId, '900.00')]);

    expect([uno.estado, otro.estado].filter((estado) => estado === 200)).toHaveLength(1);
  });
});

describe('el recibo pagado con un retiro', () => {
  it('vuelve a faltar por entregar, sin anular el pago, e impide liquidar', async () => {
    const { retiroId, reciboId, pagoId, planillaId } = await reciboEntregado();

    const deshecho = await deshacerRecibo(pagoId, reciboId);

    ok(deshecho);
    expect(deshecho.cuerpo).toMatchObject({
      estado: 'vigente',
      recibos: [{ reciboId, vigente: true, entregadoEn: null, constancia: null }],
    });
    expect(await estadoDe(planillaId)).toEqual({ planilla: 'pagada', recibo: 'pagado' });
    const liquidado = await liquidar(retiroId, '0.00');
    expect(liquidado.cuerpo.error.codigo).toBe('retiro_con_entregas_pendientes');
    const [auditoria] = await comoPropietario<{ anterior: { recibos: { constancia: string }[] } }>(
      `select anterior from core.auditoria where recurso = 'planilla.pagos' and registro_id = $1 and accion = 'corregir'`,
      [pagoId],
    );
    expect(auditoria!.anterior.recibos[0]!.constancia).toBe('huella');
    expect((await deshacerRecibo(pagoId, reciboId)).cuerpo.error.codigo).toBe('entrega_no_esta_marcada');
  });

  it('por SQL, la aplicación no cambia la marca ni la borra con el retiro cerrado', async () => {
    const { retiroId, reciboId, pagoId, netoCentavos } = await reciboEntregado();
    const contexto = { cuentaId: cuenta.cuentaId, empresaId: cuenta.empresaId, usuarioId: custodioId };
    const cambiar = (columnas: string) =>
      comoAplicacion(contexto, {
        sql: `update planilla.pagos_de_recibos set ${columnas} where pago_id = $1 and recibo_id = $2`,
        parametros: [pagoId, reciboId],
      });

    await expect(cambiar(`constancia = 'firma'`)).rejects.toThrow('entrega_no_se_revierte');
    ok(await liquidar(retiroId, ((100_000 - netoCentavos) / 100).toFixed(2)));

    await expect(cambiar('entregado_en = null, entregado_por = null, constancia = null')).rejects.toThrow(
      'entrega_no_se_revierte',
    );
  });
});
