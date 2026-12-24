/**
 * Los anticipos de salario y las retenciones a terceros llegan a Contabilidad (PL-CT, §34): entregar un anticipo debita la
 * cuenta por cobrar del trabajador contra el banco o la caja (una sola partida, también si lo pagó Bancos), revertirlo
 * hace la partida contraria, condonarlo queda como hecho pendiente visible, y las retenciones llevan a su beneficiario.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import {
  crearCuentaDeDetalle,
  fijarElInicioDeLaEmpresa,
  partidasDelOrigen,
  saldoDeLaCuenta,
} from './soporte/contabilidad-de-modulos.js';
import { crearTerceroDePrueba } from './soporte/escenario-de-contratos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { crearDescuento, embargoDe, planillaConDias, prestamoDe } from './planilla-descuentos.soporte.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { PERMISOS_DE_PAGOS, fijarVariableDePlanilla, planillaAprobada } from './planilla-pagos.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let cuentaBancariaId: string;
let semana = 0;
const cuentas = {} as Record<'banco' | 'porCobrar' | 'retenciones' | 'sueldos' | 'gasto' | 'cuotas' | 'isr', string>;

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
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
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de prueba',
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Anticipos contables',
    usuario: 'anticiposcontables',
    modulos: ['terceros', 'planilla', 'bancos', 'contabilidad'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Anticipos',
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
  cuentas.banco = await detalle('1.1', 'Banco de anticipos');
  cuentas.porCobrar = await detalle('1.2', 'Cuentas por cobrar a empleados');
  cuentas.retenciones = await detalle('1.3', 'Retenciones a terceros por pagar');
  cuentas.sueldos = await detalle('1.4', 'Sueldos por pagar');
  cuentas.cuotas = await detalle('1.5', 'Cuotas por pagar');
  cuentas.isr = await detalle('1.6', 'ISR por pagar');
  cuentas.gasto = await detalle('2.1', 'Sueldos y jornales', true);
  cuentaBancariaId = (await cuentaConChequera(cuenta.propietario, 'Anticipos contables', '50000.00')).cuentaBancariaId;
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

const hechoDe = async (evento: string, descuentoId: string) =>
  (
    await comoPropietario<{ estado: string; codigo: string | null; detalle: string | null }>(
      `select h.estado, h.error_codigo as codigo, h.error_detalle as detalle
         from contabilidad.hechos h join core.registro_de_eventos e on e.id = h.evento_id
        where e.nombre = $1 and e.datos->>'descuentoId' = $2`,
      [evento, descuentoId],
    )
  )[0];

describe('un anticipo pagado por Bancos', () => {
  it('produce una sola partida, la de Planilla: la cuenta por cobrar del trabajador contra el banco', async () => {
    const banco = await saldoDeLaCuenta(cuentas.banco);
    const porCobrar = await saldoDeLaCuenta(cuentas.porCobrar);

    const anticipo = await entregar();

    expect(await partidasDelOrigen('planilla.anticipos', anticipo.id)).toBe(1);
    expect(await partidasDelOrigen('bancos.movimientos', anticipo.movimientoId!)).toBe(0);
    expect(await saldoDeLaCuenta(cuentas.banco)).toBe(banco - 40_000);
    expect(await saldoDeLaCuenta(cuentas.porCobrar)).toBe(porCobrar + 40_000);
  });

  it('anularlo revierte con la partida contraria y deja intacta la de la entrega', async () => {
    const anticipo = await entregar({ monto: '250.00' });
    const banco = await saldoDeLaCuenta(cuentas.banco);
    const porCobrar = await saldoDeLaCuenta(cuentas.porCobrar);

    const anulado = await cuenta.propietario.post(`/api/planilla/descuentos/${anticipo.id}/anular`, {
      motivo: 'El banco rechazó la nota de débito',
    });

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(await saldoDeLaCuenta(cuentas.banco)).toBe(banco + 25_000);
    expect(await saldoDeLaCuenta(cuentas.porCobrar)).toBe(porCobrar - 25_000);
    expect((await hechoDe('planilla.anticipo_anulado', anticipo.id))?.estado).toBe('contabilizado');
    expect(await partidasDelOrigen('planilla.anticipos', anticipo.id)).toBeGreaterThanOrEqual(1);
  });
});

describe('un anticipo que ya estaba entregado (carga de saldos por Excel)', () => {
  const alFormulario = (cambios: Record<string, unknown> = {}) =>
    crearDescuento(cuenta.propietario, {
      trabajadorId: escenario.trabajadorId,
      clase: 'anticipo',
      forma: 'cuota',
      cuota: '100.00',
      montoTotal: '300.00',
      fechaDeInicio: '2026-03-02',
      autorizacionEscrita: true,
      ...cambios,
    });

  it('no hace partida de entrega: su saldo entra en la apertura (§37.23, punto 1)', async () => {
    const caja = await crearCuentaDeDetalle(cuenta.propietario, { codigo: '1.8', nombre: 'Caja de planilla' });
    await enlazar('caja_general_de_planilla', null, caja);

    const anticipo = await alFormulario();

    expect(await partidasDelOrigen('planilla.anticipos', anticipo.id)).toBe(0);
    expect(await saldoDeLaCuenta(caja)).toBe(0);
  });

  /** Con `solo_avisar` la condonación queda pendiente; como ingreso afecto va en la planilla (prueba de los abonos). */
  const avisarSolamente = () =>
    fijarVariableDePlanilla(entorno, cuenta.empresaId, {
      clave: 'planilla.anticipos.tratamiento_de_condonacion',
      valor: 'solo_avisar',
    });

  it('condonarlo (anularlo vigente) queda como hecho pendiente visible, sin mover la cuenta por cobrar ni mostrar el monto', async () => {
    await avisarSolamente();
    const anticipo = await alFormulario();
    const porCobrar = await saldoDeLaCuenta(cuentas.porCobrar);

    const anulado = await cuenta.propietario.post(`/api/planilla/descuentos/${anticipo.id}/anular`, {
      motivo: 'El trabajador se fue y no devolvió el vale',
    });

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    const hecho = await hechoDe('planilla.condonacion_registrada', anticipo.id);
    expect(hecho).toMatchObject({ estado: 'con_error', codigo: 'condonacion_de_anticipo_pendiente' });
    expect(hecho?.detalle).toContain('Condonación de anticipo pendiente de tratamiento');
    expect(hecho?.detalle).not.toContain('300');
    expect(await saldoDeLaCuenta(cuentas.porCobrar)).toBe(porCobrar);
  });

  it('cerrarlo con saldo también es una condonación pendiente visible', async () => {
    const anticipo = await alFormulario();

    const cerrado = await cuenta.propietario.post(`/api/planilla/descuentos/${anticipo.id}/terminar`, {
      motivo: 'Se perdonó el saldo del vale',
    });

    expect(cerrado.estado, JSON.stringify(cerrado.cuerpo)).toBe(200);
    expect((await hechoDe('planilla.condonacion_registrada', anticipo.id))?.codigo).toBe(
      'condonacion_de_anticipo_pendiente',
    );
  });
});

describe('las retenciones a terceros llevan a su beneficiario', () => {
  it('dos embargos de procesos distintos del mismo juzgado quedan en líneas separadas con su referencia y su tercero, sin expediente', async () => {
    const juzgado = await crearTerceroDePrueba(cuenta.propietario, 'Juzgado de Familia de prueba');
    const sindicato = await crearTerceroDePrueba(cuenta.propietario, 'Sindicato de prueba');
    const orden = (expediente: string) =>
      embargoDe(escenario, { beneficiarioTerceroId: juzgado, expediente, cuota: '20.00' });
    await crearDescuento(cuenta.propietario, orden('C-1-2026'));
    await crearDescuento(cuenta.propietario, orden('C-2-2026'));
    await crearDescuento(
      cuenta.propietario,
      prestamoDe(escenario, { clase: 'cuota_sindical', beneficiarioTerceroId: sindicato, cuota: '15.00' }),
    );

    const { planillaId } = await planillaAprobada(cuenta, { escenario, semana: semana++, aprobador });

    const lineas = await comoPropietario<{
      tercero_id: string | null;
      descripcion: string | null;
      referencia: string | null;
    }>(
      `select l.tercero_id, l.descripcion, l.referencia_reservada as referencia
         from contabilidad.lineas_de_partida l
         join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
        where p.origen_modulo = 'planilla.planillas' and p.origen_documento_id = $1 and l.cuenta_id = $2
        order by l.referencia_reservada nulls last`,
      [planillaId, cuentas.retenciones],
    );
    expect(lineas.map(({ tercero_id: tercero }) => tercero).sort()).toEqual([juzgado, juzgado, sindicato].sort());
    const embargos = lineas.filter(({ referencia }) => referencia !== null);
    expect(embargos.map(({ descripcion }) => descripcion)).toEqual(['Retención judicial', 'Retención judicial']);
    expect(new Set(embargos.map(({ referencia }) => referencia)).size).toBe(2);
    expect(JSON.stringify(lineas)).not.toContain('C-1-2026');
  });

  it('aprobar con una retención sin beneficiario avisa sin bloquear ni mostrar cifras, y la cuadratura la señala', async () => {
    const antiguo = await crearDescuento(
      cuenta.propietario,
      prestamoDe(escenario, { cuota: '30.00', montoTotal: '30.00' }),
    );
    // De antes de que el beneficiario fuera obligatorio.
    await comoPropietario('update planilla.descuentos_programados set beneficiario_tercero_id = null where id = $1', [
      antiguo.id,
    ]);
    const planillaId = await planillaConDias(cuenta, { escenario, semana: semana++ });
    await cuenta.propietario.post(`/api/planilla/planillas/${planillaId}/calcular`, {});

    const aprobada = await aprobador.post(`/api/planilla/planillas/${planillaId}/aprobar`, {
      motivoBajoMinimo: 'Acuerdo de la finca por temporada baja',
    });

    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
    expect(aprobada.cuerpo.advertencias).toEqual([
      { codigo: 'retencion_sin_beneficiario', detalle: expect.stringContaining('1 retención') },
    ]);
  });
});
