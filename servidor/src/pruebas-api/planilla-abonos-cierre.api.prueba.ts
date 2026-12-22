/**
 * PL-8d (`docs/modulos/diseno-planilla.md` §37.13): anular un abono nunca deja saldo positivo en un descuento cerrado sin
 * un camino registrado, y corregir un descuento no baja su monto total por debajo de lo ya cobrado.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { RUTA_DE_PLANILLAS, prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import {
  PERMISOS_BASE_DE_DESCUENTOS,
  RUTA_DE_DESCUENTOS as RUTA,
  crearDescuento,
  planillaConDias,
  prestamoDe,
} from './planilla-descuentos.soporte.js';
import { rastroDe } from './planilla-trabajadores.soporte.js';

const entorno = usarEntornoApi();
const VARIABLE = 'planilla.anticipos.anular_abono_de_descuento_cubierto';
const MOTIVO = 'Se anotó dos veces por error';
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let semana = 0;

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de cierre de abonos'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de cierre de abonos',
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Cierre de abonos',
    usuario: 'propietariocierreabonos',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Cierre',
    permisos: [...PERMISOS_BASE_DE_DESCUENTOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de cierre de abonos'`, []);
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: VARIABLE, valor: null });
});

const deudaDe = (cambios: Record<string, unknown> = {}) =>
  crearDescuento(
    cuenta.propietario,
    prestamoDe(escenario, { clase: 'deuda_con_el_patrono', cuota: '40.00', montoTotal: '100.00', ...cambios }),
  );
const abonar = async (descuentoId: string, monto: string) => {
  const respuesta = await cuenta.propietario.post(`${RUTA}/${descuentoId}/abonos`, {
    monto,
    recibidoPor: 'Marta López',
    motivo: 'El trabajador devolvió el dinero',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { id: string };
};
const anularAbono = (descuentoId: string, abonoId: string) =>
  cuenta.propietario.post(`${RUTA}/${descuentoId}/abonos/${abonoId}/anular`, { motivo: MOTIVO });
const obtener = async (descuentoId: string) => (await cuenta.propietario.get(`${RUTA}/${descuentoId}`)).cuerpo;
const cubiertoEn = async (descuentoId: string) =>
  (
    await comoPropietario<{ cubierto_en_planilla_id: string | null }>(
      'select cubierto_en_planilla_id from planilla.descuentos_programados where id = $1',
      [descuentoId],
    )
  )[0]!.cubierto_en_planilla_id;

/** Un abono de 60 y una planilla aprobada que toma los 40 restantes: la planilla cubre y termina el descuento. */
async function descuentoCubiertoPorPlanilla() {
  const descuento = await deudaDe();
  const abono = await abonar(descuento.id, '60.00');
  const planilla = await planillaConDias(cuenta, { escenario, semana: semana++ });
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla}/calcular`, {});
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla}/aprobar`, {
    motivoBajoMinimo: 'Acuerdo de la finca',
  });
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  expect(await obtener(descuento.id)).toMatchObject({ estado: 'terminado', saldo: '0.00' });
  return { descuento, abono };
}

describe('anular un abono de un descuento que una planilla cubrió', () => {
  it('lo reabre con el saldo que vuelve, avisa y deja el rastro', async () => {
    const { descuento, abono } = await descuentoCubiertoPorPlanilla();

    const anulado = await anularAbono(descuento.id, abono.id);

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(anulado.cuerpo.advertencias.map((a: { codigo: string }) => a.codigo)).toContain('descuento_reabierto');
    expect(await obtener(descuento.id)).toMatchObject({ estado: 'vigente', abonado: '0.00', saldo: '60.00' });
    expect(await cubiertoEn(descuento.id)).toBeNull();
    const acciones = (await rastroDe('planilla.descuentos', descuento.id)).map((entrada) => entrada.accion);
    expect(acciones).toEqual(expect.arrayContaining(['anular', 'reabrir']));
  });

  it('con la variable en rechazar responde 422 y el descuento queda como estaba', async () => {
    const { descuento, abono } = await descuentoCubiertoPorPlanilla();
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: VARIABLE, valor: 'rechazar' });

    const intento = await anularAbono(descuento.id, abono.id);
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: VARIABLE, valor: null });

    expect(intento.estado).toBe(422);
    expect(intento.cuerpo.error.codigo).toBe('abono_de_descuento_cerrado');
    expect(await obtener(descuento.id)).toMatchObject({ estado: 'terminado', abonado: '60.00' });
  });
});

describe('anular un abono de un descuento cerrado por otro camino', () => {
  it('con condonación manual responde 422 y la base también lo rechaza', async () => {
    const descuento = await deudaDe();
    const abono = await abonar(descuento.id, '30.00');
    const terminado = await cuenta.propietario.post(`${RUTA}/${descuento.id}/terminar`, { motivo: MOTIVO });
    expect(terminado.estado, JSON.stringify(terminado.cuerpo)).toBe(200);

    const intento = await anularAbono(descuento.id, abono.id);

    expect(intento.estado).toBe(422);
    expect(intento.cuerpo.error.codigo).toBe('abono_de_descuento_cerrado');
    await expect(
      comoPropietario(
        `update planilla.abonos_y_reintegros
            set estado = 'anulado', fecha_de_anulacion = current_date, motivo_de_anulacion = $2 where id = $1`,
        [abono.id, MOTIVO],
      ),
    ).rejects.toMatchObject({ code: 'AR010', message: 'abono_de_descuento_cerrado' });
  });

  it('con el descuento anulado responde 422', async () => {
    const descuento = await deudaDe();
    const abono = await abonar(descuento.id, '30.00');
    const anulado = await cuenta.propietario.post(`${RUTA}/${descuento.id}/anular`, {
      motivo: MOTIVO,
      causa: 'condonacion',
    });
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);

    const intento = await anularAbono(descuento.id, abono.id);

    expect(intento.estado).toBe(422);
    expect(intento.cuerpo.error.codigo).toBe('abono_de_descuento_cerrado');
  });
});

describe('corregir un descuento con abonos', () => {
  const corregir = (id: string, montoTotal: string) =>
    cuenta.propietario.put(`${RUTA}/${id}`, {
      ...prestamoDe(escenario, { clase: 'deuda_con_el_patrono', cuota: '40.00', montoTotal }),
      motivo: 'El monto se capturó mal',
    });

  it('no baja el monto total por debajo de lo abonado y la base también lo rechaza', async () => {
    const descuento = await deudaDe({ montoTotal: '500.00' });
    await abonar(descuento.id, '400.00');

    const intento = await corregir(descuento.id, '100.00');

    expect(intento.estado).toBe(400);
    expect(intento.cuerpo.error.codigo).toBe('monto_total_menor_que_lo_cobrado');
    expect(await obtener(descuento.id)).toMatchObject({ montoTotal: '500.00', saldo: '100.00' });
    await expect(
      comoPropietario('update planilla.descuentos_programados set monto_total = 100 where id = $1', [descuento.id]),
    ).rejects.toMatchObject({ code: 'AR010', message: 'monto_total_menor_que_lo_cobrado' });
  });

  it('acepta bajarlo hasta lo abonado: condona solo el saldo real', async () => {
    const descuento = await deudaDe({ montoTotal: '500.00' });
    await abonar(descuento.id, '400.00');

    const respuesta = await corregir(descuento.id, '400.00');

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(await obtener(descuento.id)).toMatchObject({ montoTotal: '400.00', saldo: '0.00' });
  });
});
