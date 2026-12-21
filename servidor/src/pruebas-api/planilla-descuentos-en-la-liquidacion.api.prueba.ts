import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { RUTA_DE_PLANILLAS, prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import {
  PERMISOS_BASE_DE_DESCUENTOS,
  RUTA_DE_DESCUENTOS as RUTA,
  crearDescuento,
  embargoDe,
  planillaConDias,
} from './planilla-descuentos.soporte.js';

/** PL-8f (§37): cómo se retiene una orden en el finiquito, sin valor propuesto y protegida una vez aplicada. */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;

const FUENTE = 'Acuerdo de la liquidación';

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Descuentos en la liquidación',
    usuario: 'propietarioenlaliquidacion',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Liquidación',
    permisos: [...PERMISOS_BASE_DE_DESCUENTOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
});

const crear = (cambios: Record<string, unknown>) => cuenta.propietario.post(RUTA, embargoDe(escenario, cambios));

describe('lo que la orden manda retener del finiquito', () => {
  it('un embargo sin la medida se rechaza, con el campo para el formulario', async () => {
    const respuesta = await crear({ enLaLiquidacion: null });

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('descuento_en_la_liquidacion_requerido');
    expect(respuesta.cuerpo.error.detalles).toMatchObject({ campo: 'enLaLiquidacion' });
  });

  it('guarda y devuelve la medida, el monto ordenado y la indemnización de alimentos', async () => {
    const respuesta = await crear({
      clase: 'embargo_alimentos',
      enLaLiquidacion: 'monto_ordenado',
      montoEnLaLiquidacion: '500.00',
      montoTotal: '2000.00',
      alcanzaIndemnizacion: true,
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({
      enLaLiquidacion: 'monto_ordenado',
      montoEnLaLiquidacion: '500.00',
      alcanzaIndemnizacion: true,
    });
  });

  it.each([
    [
      'sin monto con «monto ordenado»',
      { enLaLiquidacion: 'monto_ordenado' },
      'descuento_monto_en_la_liquidacion_invalido',
    ],
    ['con monto sin «monto ordenado»', { montoEnLaLiquidacion: '10.00' }, 'descuento_monto_en_la_liquidacion_invalido'],
    [
      '«porcentaje de la orden» con cuota fija',
      { enLaLiquidacion: 'porcentaje_de_la_orden' },
      'descuento_porcentaje_de_la_orden_sin_porcentaje',
    ],
    ['indemnización en un embargo común', { alcanzaIndemnizacion: true }, 'descuento_indemnizacion_solo_de_alimentos'],
  ])('rechaza %s', async (_nombre, cambios, codigo) => {
    const respuesta = await crear({ enLaLiquidacion: 'hasta_el_limite', ...cambios });

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe(codigo);
  });

  it('un préstamo no lleva medida en el finiquito', async () => {
    const respuesta = await cuenta.propietario.post(RUTA, {
      trabajadorId: escenario.trabajadorId,
      clase: 'prestamo_de_tercero',
      forma: 'cuota',
      cuota: '10.00',
      montoTotal: '100.00',
      fechaDeInicio: '2026-03-02',
      autorizacionEscrita: true,
      enLaLiquidacion: 'no_alcanza',
    });

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('descuento_en_la_liquidacion_solo_de_embargos');
  });

  it('los checks de la base cubren lo que el dominio no vea', async () => {
    const embargo = await crearDescuento(cuenta.propietario, embargoDe(escenario));

    await expect(
      comoPropietario(`update planilla.descuentos_programados set en_la_liquidacion = null where id = $1`, [
        embargo.id,
      ]),
    ).rejects.toMatchObject({ constraint: 'descuentos_en_la_liquidacion_de_embargos' });
    await expect(
      comoPropietario(`update planilla.descuentos_programados set alcanza_indemnizacion = true where id = $1`, [
        embargo.id,
      ]),
    ).rejects.toMatchObject({ constraint: 'descuentos_indemnizacion_solo_de_alimentos' });
  });

  it('una vez aplicado en una planilla aprobada, la medida no se cambia (AR010)', async () => {
    const embargo = await crearDescuento(cuenta.propietario, embargoDe(escenario, { cuota: '50.00' }));
    const planillaId = await planillaConDias(cuenta, { escenario, semana: 0 });
    await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
    const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {
      motivoBajoMinimo: 'Acuerdo de la finca',
    });
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);

    // La protección mira la empresa de la sesión: se la fijo, como lo hace la aplicación.
    const cambiar = `select set_config('app.empresa_id', '${cuenta.empresaId}', false);
      update planilla.descuentos_programados set en_la_liquidacion = 'hasta_el_limite' where id = '${embargo.id}'`;
    await expect(comoPropietario(cambiar, [])).rejects.toMatchObject({ code: 'AR010' });
  });
});
