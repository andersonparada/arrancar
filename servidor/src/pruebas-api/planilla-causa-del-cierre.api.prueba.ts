/**
 * PL-8d (`docs/modulos/diseno-planilla.md` §37.14): la causa del cierre vive en el descuento y es la única fuente para
 * reabrirlo. Una condonación nunca se deshace como efecto de anular un abono o una planilla.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { RUTA_DE_PLANILLAS, prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import {
  PERMISOS_BASE_DE_DESCUENTOS,
  RUTA_DE_DESCUENTOS as RUTA,
  crearDescuento,
  planillaConDias,
  prestamoDe,
} from './planilla-descuentos.soporte.js';

const entorno = usarEntornoApi();
const MOTIVO = 'Se acordó con el trabajador';
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let semana = 0;

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de causas de cierre'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de causas de cierre',
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Causas de cierre',
    usuario: 'propietariocausas',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Causas',
    permisos: [
      ...PERMISOS_BASE_DE_DESCUENTOS,
      'planilla.montos.ver',
      'planilla.planillas.aprobar',
      'planilla.planillas.anular',
    ],
  });
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de causas de cierre'`, []);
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
const terminar = async (descuentoId: string) => {
  const respuesta = await cuenta.propietario.post(`${RUTA}/${descuentoId}/terminar`, { motivo: MOTIVO });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
};
const obtener = async (descuentoId: string) => (await cuenta.propietario.get(`${RUTA}/${descuentoId}`)).cuerpo;
const cierreDe = async (descuentoId: string) =>
  (
    await comoPropietario<{ causa: string | null; abono: string | null }>(
      'select causa_del_cierre as causa, abono_que_cerro_id as abono from planilla.descuentos_programados where id = $1',
      [descuentoId],
    )
  )[0]!;

/** Una planilla que descuenta 40 de la deuda y la deja aprobada (sin cubrirla si el monto total pasa de 40). */
async function planillaAprobadaCon(descuentoId: string): Promise<string> {
  const planilla = await planillaConDias(cuenta, { escenario, semana: semana++ });
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla}/calcular`, {});
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla}/aprobar`, {
    motivoBajoMinimo: 'Acuerdo de la finca',
  });
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  expect((await obtener(descuentoId)).descontado).toBe('40.00');
  return planilla;
}

describe('la secuencia que reabría una condonación', () => {
  it('B abona, A deja el saldo en cero, se anula B, se condona y se anula A: 422 y el saldo no cambia', async () => {
    const descuento = await deudaDe();
    const abonoB = await abonar(descuento.id, '30.00');
    const abonoA = await abonar(descuento.id, '70.00');
    expect(await cierreDe(descuento.id)).toEqual({ causa: 'abono', abono: abonoA.id });

    expect((await anularAbono(descuento.id, abonoB.id)).estado).toBe(200);
    expect(await cierreDe(descuento.id)).toEqual({ causa: null, abono: null });
    expect(await obtener(descuento.id)).toMatchObject({ estado: 'vigente', saldo: '30.00' });

    await terminar(descuento.id);
    expect((await cierreDe(descuento.id)).causa).toBe('condonacion');

    const intento = await anularAbono(descuento.id, abonoA.id);

    expect(intento.estado).toBe(422);
    expect(intento.cuerpo.error.codigo).toBe('abono_de_descuento_cerrado');
    expect(await obtener(descuento.id)).toMatchObject({ estado: 'terminado', abonado: '70.00', saldo: '30.00' });
    expect((await cierreDe(descuento.id)).causa).toBe('condonacion');
  });

  it('el abono que terminó el descuento se anula aunque haya otros abonos vigentes', async () => {
    const descuento = await deudaDe();
    await abonar(descuento.id, '30.00');
    const cierra = await abonar(descuento.id, '70.00');

    const anulado = await anularAbono(descuento.id, cierra.id);

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(await obtener(descuento.id)).toMatchObject({ estado: 'vigente', saldo: '70.00' });
  });
});

describe('anular una planilla con líneas de un descuento que se condonó después', () => {
  it('responde 422 y no reabre nada', async () => {
    const descuento = await deudaDe({ montoTotal: '500.00' });
    const planilla = await planillaAprobadaCon(descuento.id);
    await terminar(descuento.id);

    const intento = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla}/anular`, { motivo: 'Se calculó mal' });

    expect(intento.estado).toBe(422);
    expect(intento.cuerpo.error.codigo).toBe('planilla_con_descuento_condonado');
    expect(await obtener(descuento.id)).toMatchObject({ estado: 'terminado', saldo: '460.00' });
    expect((await cierreDe(descuento.id)).causa).toBe('condonacion');
    const estado = await comoPropietario<{ estado: string }>('select estado from planilla.planillas where id = $1', [
      planilla,
    ]);
    expect(estado[0]!.estado).toBe('aprobada');
  });
});

describe('la causa no se cambia fuera de las transiciones', () => {
  /** Corre una sentencia como la aplicación, con la empresa y el alcance total, y devuelve el código del rechazo. */
  async function comoLaAplicacion(sentencia: string, parametros: unknown[]): Promise<string | null> {
    const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL });
    await conexion.connect();
    try {
      await conexion.query('begin');
      await conexion.query(
        `select set_config('app.cuenta_id', $1, true), set_config('app.empresa_id', $2, true),
                set_config('app.alcance_total', 'empresas.localidades,planilla.grupos-de-pago', true)`,
        [cuenta.cuentaId, cuenta.empresaId],
      );
      const resultado = await conexion.query(sentencia, parametros);
      return resultado.rowCount === 0 ? 'sin_filas' : null;
    } catch (error) {
      return (error as pg.DatabaseError).code ?? 'sin_codigo';
    } finally {
      await conexion.query('rollback').catch(() => undefined);
      await conexion.end();
    }
  }

  it('un UPDATE directo de la causa como la aplicación se rechaza (AR010)', async () => {
    const descuento = await deudaDe();
    await terminar(descuento.id);

    const codigo = await comoLaAplicacion(
      `update planilla.descuentos_programados set causa_del_cierre = 'abono' where id = $1`,
      [descuento.id],
    );

    expect(codigo).toBe('AR010');
  });

  it('reabrir a mano un descuento condonado se rechaza, pero uno cerrado por abono se reabre', async () => {
    const condonado = await deudaDe();
    await terminar(condonado.id);
    const porAbono = await deudaDe();
    await abonar(porAbono.id, '100.00');
    const reabrir = `update planilla.descuentos_programados
                        set estado = 'vigente', causa_del_cierre = null, abono_que_cerro_id = null where id = $1`;

    expect(await comoLaAplicacion(reabrir, [condonado.id])).toBe('AR010');
    expect(await comoLaAplicacion(reabrir, [porAbono.id])).toBeNull();
  });

  it('un cierre por abono debe apuntar a un abono vigente de ese descuento', async () => {
    const descuento = await deudaDe();

    const codigo = await comoLaAplicacion(
      `update planilla.descuentos_programados
          set estado = 'terminado', motivo = 'Cierre inventado', causa_del_cierre = 'abono',
              abono_que_cerro_id = gen_random_uuid() where id = $1`,
      [descuento.id],
    );

    expect(['AR010', '23503']).toContain(codigo);
  });
});

describe('el relleno de la causa en los descuentos ya cerrados', () => {
  it('da la misma causa que dejaron los casos de uso', async () => {
    const porAbono = await deudaDe();
    await abonar(porAbono.id, '100.00');
    const condonado = await deudaDe();
    await abonar(condonado.id, '10.00');
    await terminar(condonado.id);
    const anulado = await deudaDe();
    const anulacion = { motivo: MOTIVO, causa: 'condonacion' };
    expect((await cuenta.propietario.post(`${RUTA}/${anulado.id}/anular`, anulacion)).estado).toBe(200);
    const aMano = await crearDescuento(cuenta.propietario, prestamoDe(escenario, { cuota: '10.00' }));
    await terminar(aMano.id);
    const cubierto = await deudaDe({ montoTotal: '40.00' });
    await planillaAprobadaCon(cubierto.id);
    const ids = [porAbono.id, condonado.id, anulado.id, aMano.id, cubierto.id];

    const esperado = await rellenarComoLaMigracion(ids);

    expect(esperado.map((fila) => fila.causa)).toEqual(['abono', 'condonacion', 'anulacion', 'manual', 'planilla']);
    expect(esperado[0]!.abono).not.toBeNull();
    expect(esperado[1]!.abono).toBeNull();
  });

  /** Borra la causa de esos descuentos, corre el relleno de la migración 0065 y lo deshace al terminar. */
  async function rellenarComoLaMigracion(ids: string[]) {
    const archivo = fileURLToPath(
      new URL('../modulos/planilla/migraciones/0065_causa_del_cierre_y_sus_protecciones.sql', import.meta.url),
    );
    const rellenos = readFileSync(archivo, 'utf8')
      .split('--> statement-breakpoint')
      .map((parte) => parte.replace(/^(\s*--.*\n)+/, '').trim())
      .filter((parte) => parte.startsWith('UPDATE planilla.descuentos_programados d'));
    expect(rellenos).toHaveLength(2);
    const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
    await conexion.connect();
    try {
      await conexion.query('begin');
      await conexion.query('alter table planilla.descuentos_programados disable trigger user');
      for (const nombre of ['si_cerrado', 'de_abono', 'de_planilla', 'y_estado']) {
        await conexion.query(`alter table planilla.descuentos_programados drop constraint descuentos_causa_${nombre}`);
      }
      await conexion.query(
        'update planilla.descuentos_programados set causa_del_cierre = null, abono_que_cerro_id = null where id = any($1)',
        [ids],
      );
      for (const relleno of rellenos) await conexion.query(relleno);
      const { rows } = await conexion.query<{ id: string; causa: string; abono: string | null }>(
        'select id, causa_del_cierre as causa, abono_que_cerro_id as abono from planilla.descuentos_programados where id = any($1)',
        [ids],
      );
      return ids.map((id) => rows.find((fila) => fila.id === id)!);
    } finally {
      await conexion.query('rollback').catch(() => undefined);
      await conexion.end();
    }
  }
});
