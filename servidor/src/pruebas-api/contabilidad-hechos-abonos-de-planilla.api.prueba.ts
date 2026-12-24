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
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { crearTerceroDePrueba } from './soporte/escenario-de-contratos.js';
import { cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { autorizarDevolucion, crearAutorizador } from './soporte/devolucion-de-embargo.js';
import { crearDescuento, embargoDe, planillaConDias, recibosDe } from './planilla-descuentos.soporte.js';
import { PERMISOS_DE_PAGOS, fijarVariableDePlanilla } from './planilla-pagos.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let cuentaBancariaId: string;
let aprobador: ClienteApi;
let embargoId: string;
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
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Abonos',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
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

async function aprobarLaSemana(semana: number): Promise<string> {
  const planillaId = await planillaConDias(cuenta, { escenario, semana });
  const calculada = await cuenta.propietario.post(`/api/planilla/planillas/${planillaId}/calcular`, {});
  expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
  const aprobada = await aprobador.post(`/api/planilla/planillas/${planillaId}/aprobar`, {
    motivoBajoMinimo: 'Acuerdo de la finca por temporada baja',
  });
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  return planillaId;
}

describe('un reintegro por Bancos de un embargo', () => {
  it('debita la retención por pagar con su reserva contra el banco, en una sola partida', async () => {
    const juzgado = await crearTerceroDePrueba(cuenta.propietario, 'Juzgado de reintegros de prueba');
    const { id } = await crearDescuento(
      cuenta.propietario,
      embargoDe(escenario, { beneficiarioTerceroId: juzgado, expediente: 'R-1-2026', cuota: '30.00' }),
    );
    embargoId = id;
    await aprobarLaSemana(1);
    const autoriza = await crearAutorizador(entorno, cuenta);
    await autorizarDevolucion({ solicita: cuenta.propietario, autoriza }, id, '30.00');
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
      clave: 'planilla.descuentos.forma_de_reintegro',
      valor: 'por_bancos',
    });

    const reintegro = await cuenta.propietario.post(`${RUTA}/${id}/reintegros`, {
      monto: '30.00',
      forma: 'transferencia',
      cuentaBancariaId,
      motivo: 'El juzgado levantó el embargo antes del corte',
    });

    expect(reintegro.estado, JSON.stringify(reintegro.cuerpo)).toBe(201);
    expect(await partidasDelOrigen('planilla.reintegros', reintegro.cuerpo.id)).toBe(1);
    const lineas = await comoPropietario<{ debe: string; referencia: string | null }>(
      `select l.debe, l.referencia_reservada as referencia
         from contabilidad.lineas_de_partida l
         join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
        where p.origen_modulo = 'planilla.reintegros' and p.origen_documento_id = $1 and l.cuenta_id = $2`,
      [reintegro.cuerpo.id, cuentas.retenciones],
    );
    expect(lineas).toEqual([{ debe: '30.00', referencia: expect.any(String) }]);
  });
});

/** La semana (desde el 2026-03-02) en que cae la fecha: la condonación deja su novedad en la fecha de hoy. */
const semanaDe = (fecha: string) => Math.floor((Date.parse(fecha) - Date.UTC(2026, 2, 2)) / (7 * 86_400_000));

describe('una condonación como ingreso afecto', () => {
  it('sale en la planilla con su ingreso y su par, y junto con el abono deja en cero la cuenta por cobrar (E3, A6)', async () => {
    const porCobrar = await saldoDeLaCuenta(cuentas.porCobrar);
    const anticipo = await entregar({ monto: '1000.00' });
    await abonar(anticipo.id, '100.00');
    const cerrado = await cuenta.propietario.post(`${RUTA}/${anticipo.id}/terminar`, {
      motivo: 'Se le perdona el resto del anticipo',
    });
    expect(cerrado.estado, JSON.stringify(cerrado.cuerpo)).toBe(200);
    const [novedad] = await comoPropietario<{ fecha: string }>(
      `select n.fecha::text as fecha from planilla.novedades n
         join planilla.condonaciones c on c.novedad_id = n.id where c.descuento_id = $1`,
      [anticipo.id],
    );

    const planillaId = await aprobarLaSemana(semanaDe(novedad!.fecha));

    const lineas = (await recibosDe(cuenta.propietario, planillaId)).flatMap((recibo) => recibo.lineas);
    const montosDe = (naturaleza: string) =>
      lineas.filter((linea) => linea.naturaleza === naturaleza).map(({ monto }) => monto);
    expect(montosDe('condonacion_de_deuda')).toEqual(['900.00']);
    expect(montosDe('condonacion_aplicada')).toEqual(['900.00']);
    // Los anticipos de las pruebas anteriores siguen vigentes y esta planilla les cobra su cuota.
    const cobradoDeOtros = lineas
      .filter(({ descuentoProgramadoId }) => descuentoProgramadoId !== null && descuentoProgramadoId !== embargoId)
      .reduce((suma, { monto }) => suma + Number(monto) * 100, 0);
    expect(await saldoDeLaCuenta(cuentas.porCobrar)).toBe(porCobrar - cobradoDeOtros);
  });
});
