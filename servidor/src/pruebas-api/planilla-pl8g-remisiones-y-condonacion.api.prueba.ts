/**
 * PL-8g (§37.29, 4, 8 y 11): qué hacer con lo que ya se descontó, anular una planilla con un descuento condonado después
 * y el rastro de quien perdona lo que registró.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_DESCUENTOS as RUTA,
  crearDescuento,
  planillaConDias,
  prestamoDe,
} from './planilla-descuentos.soporte.js';
import { PERMISOS_DE_PAGOS, fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { RUTA_DE_PLANILLAS, prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { haceDias, HOY } from './soporte/escenario-de-documentos.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let semana = 0;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Remisiones',
    usuario: 'propietarioremisiones',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
    clave: 'planilla.anticipos.separacion_de_funciones',
    valor: 'avisar',
  });
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
    clave: 'planilla.provisiones.indemnizacion',
    valor: 'ninguna',
  });
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Quien',
    apellidos: 'Aprueba',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar', 'planilla.planillas.anular'],
  });
});

async function aprobarSemana(): Promise<string> {
  const planillaId = await planillaConDias(cuenta, { escenario, semana: semana++ });
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {
    motivoBajoMinimo: 'Jornal de prueba bajo el mínimo',
  });
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  return planillaId;
}

async function anticipoEntregado(monto: string, cuota = '100.00') {
  const respuesta = await cuenta.propietario.post('/api/planilla/anticipos', {
    trabajadorId: escenario.trabajadorId,
    monto,
    cuota,
    fecha: '2026-03-02',
    forma: 'efectivo_sin_banco',
    pagador: 'Caja',
    constancia: 'firma',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { descuento: { id: string }; advertencias: { codigo: string }[] };
}

const anularPorError = (id: string) =>
  cuenta.propietario.post(`${RUTA}/${id}/anular`, {
    motivo: 'Se registró por equivocación',
    causa: 'registro_por_error',
    dineroDeLaCaja: 'no_salio',
  });
const reintegrar = (id: string, monto: string) =>
  cuenta.propietario.post(`${RUTA}/${id}/reintegros`, { monto, motivo: 'No recibió el dinero del anticipo' });
const abonar = (id: string, monto: string) =>
  cuenta.propietario.post(`${RUTA}/${id}/abonos`, {
    monto,
    motivo: 'Efectivo no entregado',
    recibidoPor: 'Encargado de caja',
  });
const fichaDe = async (id: string) => (await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo;
const anular = (planillaId: string) =>
  aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/anular`, { motivo: 'Se aprobó por equivocación' });

describe('lo que ya se descontó de un anticipo que no se recibió o de una deuda que no correspondía', () => {
  it('el anticipo remite a devolver y abonar, y en ese orden queda en cero sin condonación', async () => {
    const id = (await anticipoEntregado('500.00')).descuento.id;
    await aprobarSemana();

    const rechazado = await anularPorError(id);
    const tarjeta = await fichaDe(id);
    const devuelto = await reintegrar(id, '100.00');
    const abono = await abonar(id, '500.00');

    expect(rechazado.cuerpo.error.mensaje).toContain('Efectivo no entregado');
    expect(rechazado.cuerpo.error.codigo).not.toBe('descuento_con_aplicaciones');
    expect(JSON.stringify(tarjeta.acciones)).toContain('devuélvale lo descontado');
    expect(devuelto.estado, JSON.stringify(devuelto.cuerpo)).toBe(201);
    expect(abono.estado, JSON.stringify(abono.cuerpo)).toBe(201);
    expect(await fichaDe(id)).toMatchObject({ estado: 'terminado', saldo: '0.00' });
    const condonaciones = await comoPropietario('select 1 from planilla.condonaciones where descuento_id = $1', [id]);
    expect(condonaciones).toHaveLength(0);
  });

  it('al revés, el abono termina el anticipo y el reintegro se rechaza', async () => {
    const id = (await anticipoEntregado('200.00', '40.00')).descuento.id;
    await aprobarSemana();
    expect((await abonar(id, '160.00')).estado).toBe(201);

    const tarde = await reintegrar(id, '40.00');

    expect(tarde.cuerpo.error.codigo).toBe('reintegro_excede_lo_descontado');
  });

  it('en una deuda remite a devolver y consultar, sin ofrecer el abono', async () => {
    const { id } = await crearDescuento(
      cuenta.propietario,
      prestamoDe(escenario, { clase: 'deuda_con_el_patrono', cuota: '100.00', montoTotal: '400.00' }),
    );
    await aprobarSemana();

    const rechazado = await cuenta.propietario.post(`${RUTA}/${id}/anular`, {
      motivo: 'Se registró por equivocación',
      causa: 'registro_por_error',
    });

    expect(rechazado.cuerpo.error.mensaje).toContain('Primero devuélvale lo que pagó');
    expect(rechazado.cuerpo.error.mensaje).not.toContain('abono');
  });
});

describe('anular una planilla con un descuento que se condonó después', () => {
  it('remite a anular la condonación y, anulada, deja anular la planilla', async () => {
    const { id } = await crearDescuento(
      cuenta.propietario,
      prestamoDe(escenario, { clase: 'deuda_con_el_patrono', cuota: '100.00', montoTotal: '900.00' }),
    );
    const planillaId = await aprobarSemana();
    const terminado = await cuenta.propietario.post(`${RUTA}/${id}/terminar`, { motivo: 'Se le perdona el resto' });
    expect(terminado.estado, JSON.stringify(terminado.cuerpo)).toBe(200);

    const rechazada = await anular(planillaId);
    const [condonacion] = (await cuenta.propietario.get(`${RUTA}/${id}/condonaciones`)).cuerpo;
    const anulada = await cuenta.propietario.post(`${RUTA}/${id}/condonaciones/${condonacion.id}/anular`, {
      motivo: 'Se condonó por equivocación',
    });

    expect(rechazada.cuerpo.error.mensaje).toContain('anule primero la condonación');
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    const [listada] = (await cuenta.propietario.get(`${RUTA}/${id}/condonaciones`)).cuerpo;
    expect(listada.anulacion).toMatchObject({ motivo: 'Se condonó por equivocación', por: expect.any(String) });
    expect((await anular(planillaId)).estado).toBe(200);
    const autorizadas = await comoPropietario<{ conflicto: string }>(
      `select anterior->>'conflicto' as conflicto from core.auditoria where registro_id = $1 and accion = 'autorizar'`,
      [id],
    );
    expect(autorizadas.map(({ conflicto }) => conflicto).sort()).toEqual([
      'anula_quien_condono',
      'condona_quien_registro',
    ]);
    const reporte = await cuenta.propietario.get(
      `/api/planilla/reportes/registrado-y-pagado-por-la-misma-persona?desde=${haceDias(30)}&hasta=${HOY}`,
    );
    const seccion = reporte.cuerpo.secciones.find(({ clave }: { clave: string }) => clave === 'condonado-o-anulado');
    expect(seccion.filas.map((fila: { que: string }) => fila.que)).toContain('Anuló la condonación que hizo');
  });
});
