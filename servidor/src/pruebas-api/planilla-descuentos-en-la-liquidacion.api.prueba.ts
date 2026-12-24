import { readFileSync } from 'node:fs';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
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
/** Los embargos que quedan aplicados en una planilla aprobada: uno de cuota fija y uno por porcentaje. */
let aplicados: { cuota: string; porcentaje: string };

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
    [
      '«lo que falta del mes» sin tope por mes',
      { enLaLiquidacion: 'lo_que_falta_del_mes' },
      'descuento_lo_que_falta_del_mes_sin_tope_por_mes',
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
      beneficiarioTerceroId: escenario.terceroId,
      constanciaTipo: 'autorizacion_del_trabajador',
      constanciaFecha: '2026-03-01',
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
    await expect(
      comoPropietario(
        `update planilla.descuentos_programados set en_la_liquidacion = 'lo_que_falta_del_mes' where id = $1`,
        [embargo.id],
      ),
    ).rejects.toMatchObject({ constraint: 'descuentos_lo_que_falta_del_mes' });
  });

  it('una vez aplicado en una planilla aprobada, la medida no se cambia (AR010)', async () => {
    const embargo = await crearDescuento(cuenta.propietario, embargoDe(escenario, { cuota: '50.00' }));
    const porPorcentaje = await crearDescuento(
      cuenta.propietario,
      embargoDe(escenario, {
        forma: 'porcentaje',
        cuota: null,
        porcentaje: '10.0000',
        enLaLiquidacion: 'porcentaje_de_la_orden',
      }),
    );
    aplicados = { cuota: embargo.id, porcentaje: porPorcentaje.id };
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

  it('el relleno de la migración 0067 deja la medida de lo ya aplicado y no falla con AR010', async () => {
    const relleno = sentenciasDeRelleno([aplicados.cuota, aplicados.porcentaje]);
    const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
    await conexion.connect();
    try {
      await conexion.query('begin');
      await conexion.query(`select set_config('app.empresa_id', '${cuenta.empresaId}', true)`);
      await volverAlEstadoAnterior(conexion);

      // Sin apagar el disparador, el UPDATE chocaría con la protección de lo ya aplicado.
      await conexion.query('savepoint antes_del_relleno');
      await expect(conexion.query(relleno.actualizar)).rejects.toMatchObject({ code: 'AR010' });
      await conexion.query('rollback to savepoint antes_del_relleno');

      for (const sentencia of relleno.completo) await conexion.query(sentencia);
      const { rows } = await conexion.query<{ id: string; en_la_liquidacion: string }>(
        'select id, en_la_liquidacion from planilla.descuentos_programados where id = any($1)',
        [[aplicados.cuota, aplicados.porcentaje]],
      );
      const medida = (id: string) => rows.find((fila) => fila.id === id)?.en_la_liquidacion;
      expect(medida(aplicados.cuota)).toBe('no_alcanza');
      expect(medida(aplicados.porcentaje)).toBe('porcentaje_de_la_orden');
      await conexion.query('rollback');
    } finally {
      await conexion.end();
    }
  });
});

/** Las sentencias de la migración 0067 que rellenan lo existente: apagar el disparador, el UPDATE y volver a encenderlo. */
function sentenciasDeRelleno(ids: string[]): { completo: string[]; actualizar: string } {
  const archivo = new URL('../modulos/planilla/migraciones/0067_descuentos_en_la_liquidacion.sql', import.meta.url);
  const todas = readFileSync(archivo, 'utf8')
    .split('--> statement-breakpoint')
    .map((sentencia) => sentencia.trim());
  const delRelleno = todas.filter((s) => s.includes('proteger_descuento_aplicado') || /UPDATE "planilla"/.test(s));
  // Solo se rellenan los dos de la prueba: los demás ya traen su medida y no existían antes de la migración.
  const acotadas = delRelleno.map((s) =>
    s.replace('WHERE "clase" IN', `WHERE "id" IN ('${ids.join("','")}') AND "clase" IN`),
  );
  const actualizar = acotadas.find((s) => /UPDATE "planilla"/.test(s));
  if (acotadas.length !== 3 || actualizar === undefined) throw new Error('La migración 0067 cambió su relleno.');
  return { completo: acotadas, actualizar };
}

/** Lo que había antes de la 0067: lo aplicado sin medida (el check que la exige y el disparador se apartan un momento). */
async function volverAlEstadoAnterior(conexion: pg.Client): Promise<void> {
  const tabla = 'planilla.descuentos_programados';
  // La segunda persona de los embargos es posterior a la 0067: queda apagada hasta que la transacción se deshace.
  await conexion.query(`alter table ${tabla} disable trigger proteger_hecho_que_ordena`);
  await conexion.query(`alter table ${tabla} disable trigger proteger_descuento_aplicado`);
  await conexion.query(`alter table ${tabla} drop constraint descuentos_en_la_liquidacion_de_embargos`);
  await conexion.query(`update ${tabla} set en_la_liquidacion = null where id = any($1)`, [
    [aplicados.cuota, aplicados.porcentaje],
  ]);
  await conexion.query(`alter table ${tabla} enable trigger proteger_descuento_aplicado`);
}
