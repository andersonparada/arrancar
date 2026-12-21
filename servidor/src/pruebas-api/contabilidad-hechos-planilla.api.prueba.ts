/**
 * Planilla contabiliza (PL-CT): aprobar una planilla deja su partida (gasto contra sueldos por pagar y provisiones),
 * pagarla cancela los sueldos contra el banco de su movimiento, y anular cada hecho cancela su partida. Las llaves de
 * los roles de Planilla las ofrece el módulo mismo (`contabilidad.llaves_de_enlace`).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import {
  crearCuentaDeDetalle,
  fijarElInicioDeLaEmpresa,
  partidasDelOrigen,
  saldoDeLaCuenta,
} from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { PERMISOS_DE_PAGOS, RUTA_DE_PAGOS, planillaAprobada } from './planilla-pagos.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let semana = 0;
const cuentas = {} as Record<
  'gasto' | 'sueldos' | 'cuotas' | 'isr' | 'aguinaldo' | 'bono' | 'vacaciones' | 'indemnizacion' | 'banco',
  string
>;

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

const enlazar = async (rol: string, llave: string | null, cuentaId: string) => {
  const respuesta = await cuenta.propietario.put(`/api/contabilidad/enlaces/${rol}`, { llave, cuentaId });
  expect(respuesta.estado, `${rol}: ${JSON.stringify(respuesta.cuerpo)}`).toBe(200);
};

const llavesDe = async (rol: string): Promise<{ llave: string; nombre: string }[]> =>
  (await cuenta.propietario.get(`/api/contabilidad/enlaces/llaves/${rol}`)).cuerpo;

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
    nombre: 'Planilla contable',
    usuario: 'planillacontable',
    modulos: ['terceros', 'planilla', 'bancos', 'contabilidad'],
  });
  escenario = await prepararPlanilla(cuenta);
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Contable',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
  await comoPropietario(
    `update planilla.trabajadores set banco = 'Banrural', tipo_de_cuenta = 'monetaria',
            numero_de_cuenta = '3012345678', cuenta_cambiada_en = now() - interval '400 days' where id = $1`,
    [escenario.trabajadorId],
  );
  await fijarElInicioDeLaEmpresa(cuenta, '2026-01-01');
  const inicio = await cuenta.propietario.put('/api/contabilidad/inicio', {
    fecha: '2026-01-01',
    caso: 'desde_la_carga',
    mascara: '9.9.99.99',
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  const raiz = { esDeDetalle: false, naturaleza: 'deudora' };
  await cuenta.propietario.post('/api/contabilidad/cuentas', {
    codigo: '1',
    nombre: 'Activo',
    ...raiz,
    tipo: 'balance',
  });
  await cuenta.propietario.post('/api/contabilidad/cuentas', {
    codigo: '2',
    nombre: 'Gastos',
    ...raiz,
    tipo: 'resultados',
  });
  const detalle = (codigo: string, nombre: string, resultados = false) =>
    crearCuentaDeDetalle(cuenta.propietario, { codigo, nombre, resultados });
  cuentas.banco = await detalle('1.1', 'Banco de planilla');
  cuentas.sueldos = await detalle('1.2', 'Sueldos por pagar');
  cuentas.cuotas = await detalle('1.3', 'Cuotas por pagar');
  cuentas.isr = await detalle('1.4', 'ISR por pagar');
  cuentas.aguinaldo = await detalle('1.5', 'Provisión de aguinaldo');
  cuentas.bono = await detalle('1.6', 'Provisión de Bono 14');
  cuentas.vacaciones = await detalle('1.7', 'Provisión de vacaciones');
  cuentas.indemnizacion = await detalle('1.8', 'Provisión de indemnización');
  cuentas.gasto = await detalle('2.1', 'Sueldos y jornales', true);
  await enlazar('sueldos_por_pagar', null, cuentas.sueldos);
  await enlazar('isr_de_asalariados_por_pagar', null, cuentas.isr);
  await enlazar('provision_aguinaldo', null, cuentas.aguinaldo);
  await enlazar('provision_bono_14', null, cuentas.bono);
  await enlazar('provision_vacaciones', null, cuentas.vacaciones);
  await enlazar('provision_indemnizacion', null, cuentas.indemnizacion);
});

describe('lo que Planilla ofrece para enlazar', () => {
  it('sus conceptos, las cuatro cuotas y las localidades son las llaves de sus roles', async () => {
    const delGasto = await llavesDe('planilla_administracion');
    const cuotas = await llavesDe('cuotas_de_seguridad_social_por_pagar');
    const localidades = await llavesDe('mano_de_obra_por_asignar');

    expect(delGasto.map(({ llave }) => llave)).toEqual(
      expect.arrayContaining(['no_deducible', escenario.conceptos.jornal]),
    );
    expect(cuotas.map(({ llave }) => llave)).toEqual(
      expect.arrayContaining(['laboral', 'patronal', 'irtra', 'intecap']),
    );
    expect(localidades.map(({ llave }) => llave)).toContain(escenario.localidadId);
  });
});

describe('aprobar, pagar y anular una planilla', () => {
  it('aprobar deja una partida que cuadra: gasto contra sueldos por pagar y provisiones', async () => {
    for (const rol of ['planilla_administracion', 'planilla_ventas', 'mano_de_obra_de_produccion']) {
      for (const { llave } of await llavesDe(rol)) await enlazar(rol, llave, cuentas.gasto);
    }
    for (const { llave } of await llavesDe('cuotas_de_seguridad_social_por_pagar')) {
      await enlazar('cuotas_de_seguridad_social_por_pagar', llave, cuentas.cuotas);
    }
    const { planillaId, netoCentavos } = await planillaAprobada(cuenta, { escenario, semana: semana++, aprobador });

    expect(await partidasDelOrigen('planilla.planillas', planillaId)).toBe(1);
    expect(await saldoDeLaCuenta(cuentas.sueldos)).toBe(-netoCentavos);
    expect(await saldoDeLaCuenta(cuentas.aguinaldo)).toBeLessThan(0);
    expect(await saldoDeLaCuenta(cuentas.gasto)).toBeGreaterThan(netoCentavos);
  });

  it('pagar por transferencia baja sueldos por pagar contra el banco, y anular el pago lo devuelve', async () => {
    await enlazar('cuenta_bancaria', null, cuentas.banco).catch(() => undefined);
    const { cuentaBancariaId } = await cuentaConChequera(cuenta.propietario, 'Pago de planilla', '50000.00');
    await enlazar('cuenta_bancaria', cuentaBancariaId, cuentas.banco);
    const { reciboId, netoCentavos } = await planillaAprobada(cuenta, { escenario, semana: semana++, aprobador });
    const antes = await saldoDeLaCuenta(cuentas.sueldos);

    const pago = await cuenta.propietario.post(`${RUTA_DE_PAGOS}/transferencia`, {
      reciboIds: [reciboId],
      cuentaBancariaId,
    });
    expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);

    expect(await partidasDelOrigen('planilla.pagos', pago.cuerpo.id)).toBe(1);
    expect(await saldoDeLaCuenta(cuentas.sueldos)).toBe(antes + netoCentavos);
    expect(await saldoDeLaCuenta(cuentas.banco)).toBe(-netoCentavos);

    const anulado = await cuenta.propietario.post(`${RUTA_DE_PAGOS}/${pago.cuerpo.id}/anular`, {
      motivo: 'Cuenta equivocada',
    });
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(await saldoDeLaCuenta(cuentas.sueldos)).toBe(antes);
  });

  it('anular la planilla cancela su partida y devuelve las provisiones', async () => {
    const { planillaId } = await planillaAprobada(cuenta, { escenario, semana: semana++, aprobador });
    const antes = await saldoDeLaCuenta(cuentas.aguinaldo);

    const anulada = await cuenta.propietario.post(`/api/planilla/planillas/${planillaId}/anular`, {
      motivo: 'Error de captura',
    });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);

    expect(await saldoDeLaCuenta(cuentas.aguinaldo)).toBeGreaterThan(antes);
  });
});
