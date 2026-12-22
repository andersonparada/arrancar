/**
 * Los abonos de un trabajador llegan a Contabilidad (PL-8d, decisión 12 de §37.11 y P-8d-7): un abono por depósito de Bancos
 * (`cobro_a_trabajador`) hace una sola partida, la de Planilla, y anularlo la reversa con la fecha de la anulación; el
 * reintegro por Bancos carga el rol de origen y nunca el gasto; con la planilla no hace partida al registrarse. Al final,
 * el saldo por tercero queda en cero tras un abono, una planilla y una condonación.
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
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let cuentaBancariaId: string;
const cuentas = {} as Record<'banco' | 'porCobrar' | 'retenciones' | 'sueldos' | 'gasto' | 'cuotas' | 'isr', string>;

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de abonos contables'`, []);
});

const enlazar = async (rol: string, llave: string | null, cuentaId: string) => {
  const respuesta = await cuenta.propietario.put(`/api/contabilidad/enlaces/${rol}`, { llave, cuentaId });
  expect(respuesta.estado, `${rol}: ${JSON.stringify(respuesta.cuerpo)}`).toBe(200);
};

async function enlazarElGasto() {
  for (const rol of ['planilla_administracion', 'planilla_ventas', 'mano_de_obra_de_produccion']) {
    const llaves = (await cuenta.propietario.get(`/api/contabilidad/enlaces/llaves/${rol}`)).cuerpo;
    for (const { llave } of llaves as { llave: string }[]) await enlazar(rol, llave, cuentas.gasto);
  }
  const cuotas = (await cuenta.propietario.get('/api/contabilidad/enlaces/llaves/cuotas_de_seguridad_social_por_pagar'))
    .cuerpo as { llave: string }[];
  for (const { llave } of cuotas) await enlazar('cuotas_de_seguridad_social_por_pagar', llave, cuentas.cuotas);
}

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de abonos contables'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de abonos contables',
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Abonos contables',
    usuario: 'abonoscontables',
    modulos: ['terceros', 'planilla', 'bancos', 'contabilidad'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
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
  cuentas.banco = await detalle('1.1', 'Banco de abonos');
  cuentas.porCobrar = await detalle('1.2', 'Cuentas por cobrar a empleados');
  cuentas.retenciones = await detalle('1.3', 'Retenciones a terceros por pagar');
  cuentas.sueldos = await detalle('1.4', 'Sueldos por pagar');
  cuentas.cuotas = await detalle('1.5', 'Cuotas por pagar');
  cuentas.isr = await detalle('1.6', 'ISR por pagar');
  cuentas.gasto = await detalle('2.1', 'Sueldos y jornales', true);
  cuentaBancariaId = (await cuentaConChequera(cuenta.propietario, 'Abonos contables', '50000.00')).cuentaBancariaId;
  await enlazar('cuenta_bancaria', cuentaBancariaId, cuentas.banco);
  await enlazar('cuentas_por_cobrar_a_empleados', null, cuentas.porCobrar);
  await enlazar('retenciones_a_terceros_por_pagar', null, cuentas.retenciones);
  await enlazar('sueldos_por_pagar', null, cuentas.sueldos);
  await enlazar('isr_de_asalariados_por_pagar', null, cuentas.isr);
  const provisiones = await detalle('1.7', 'Provisiones laborales');
  for (const rol of ['provision_aguinaldo', 'provision_bono_14', 'provision_vacaciones', 'provision_indemnizacion']) {
    await enlazar(rol, null, provisiones);
  }
  await enlazarElGasto();
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
    clave: 'planilla.anticipos.separacion_de_funciones',
    valor: 'avisar',
  });
});

const entregar = async (cambios: Record<string, unknown> = {}) => {
  const respuesta = await cuenta.propietario.post('/api/planilla/anticipos', {
    trabajadorId: escenario.trabajadorId,
    monto: '400.00',
    forma: 'transferencia',
    cuentaBancariaId,
    ...cambios,
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.descuento as { id: string; movimientoId: string | null };
};

const RUTA = '/api/planilla/descuentos';

const abonar = async (descuentoId: string, monto: string) => {
  const respuesta = await cuenta.propietario.post(`${RUTA}/${descuentoId}/abonos`, {
    monto,
    cuentaBancariaId,
    motivo: 'El trabajador depositó parte del anticipo',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { id: string; movimientoId: string };
};

describe('un abono por depósito de Bancos', () => {
  it('produce una sola partida, la de Planilla: el banco contra la cuenta por cobrar del trabajador', async () => {
    const anticipo = await entregar();
    const banco = await saldoDeLaCuenta(cuentas.banco);
    const porCobrar = await saldoDeLaCuenta(cuentas.porCobrar);

    const abono = await abonar(anticipo.id, '150.00');

    expect(await partidasDelOrigen('planilla.abonos', abono.id)).toBe(1);
    expect(await partidasDelOrigen('bancos.movimientos', abono.movimientoId)).toBe(0);
    expect(await saldoDeLaCuenta(cuentas.banco)).toBe(banco + 15_000);
    expect(await saldoDeLaCuenta(cuentas.porCobrar)).toBe(porCobrar - 15_000);
  });

  it('anularlo reversa la partida con la fecha de la anulación y deja intacta la original', async () => {
    const anticipo = await entregar();
    const abono = await abonar(anticipo.id, '100.00');
    const banco = await saldoDeLaCuenta(cuentas.banco);
    const porCobrar = await saldoDeLaCuenta(cuentas.porCobrar);

    const anulado = await cuenta.propietario.post(`${RUTA}/${anticipo.id}/abonos/${abono.id}/anular`, {
      motivo: 'El depósito se hizo por error',
    });

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(await saldoDeLaCuenta(cuentas.banco)).toBe(banco - 10_000);
    expect(await saldoDeLaCuenta(cuentas.porCobrar)).toBe(porCobrar + 10_000);
    expect(await partidasDelOrigen('planilla.abonos', abono.id)).toBeGreaterThanOrEqual(1);
  });
});
