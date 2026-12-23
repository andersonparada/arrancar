/**
 * Prueba de integración contra PostgreSQL de las funciones de CU-9d (`diseno-cultivos.md`, «CU-9d: diseño de datos»,
 * casos 19 a 21, 34, 39 y 40). Cada caso inserta sus filas como dueño, sin llaves foráneas, y lo deshace al terminar.
 */
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { configuracion } from '../../../configuracion.js';
import { migrarModulos } from '../../core/base-datos/migrador.js';
import { definicionesModulos } from '../../indice.js';
import {
  anulada,
  aplicacion,
  asignacion,
  cargo,
  cierre,
  cosecha,
  division,
  filaDelAuxiliar,
  insertar,
  labor,
  lugar,
  perdida,
  reparto,
  usarRegistrosDe,
  type Fila,
} from './registros-con-costo.soporte.js';

let conexion: pg.Client;
let empresa: string;

beforeAll(async () => {
  await migrarModulos(configuracion.DATABASE_URL_PROPIETARIO!, definicionesModulos);
  conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await conexion.connect();
});

afterAll(async () => {
  await conexion.end();
});

beforeEach(async () => {
  empresa = randomUUID();
  await conexion.query('begin');
  await conexion.query('set local session_replication_role = replica');
  await conexion.query(`select set_config('app.empresa_id', $1, true)`, [empresa]);
  usarRegistrosDe(conexion, empresa);
});

afterEach(async () => {
  await conexion.query('rollback');
});

async function costosAntesDe(fecha: string): Promise<Record<string, [number, string]>> {
  const { rows } = await conexion.query<{ tipo: string; cantidad: number; primera: string }>(
    `select tipo, cantidad, primera::text from cultivos.costos_antes_de($1::date)`,
    [fecha],
  );
  return Object.fromEntries(rows.map(({ tipo, cantidad, primera }) => [tipo, [cantidad, primera]]));
}

describe('costos_antes_de', () => {
  it('da los doce tipos de enero, y ninguno antes del primer día', async () => {
    const enero = '2027-01-10';
    for (const registrar of [labor, aplicacion, cargo, reparto, cosecha, perdida, division, cierre])
      await registrar(enero);
    await asignacion('compra', { fecha: enero, delOrigen: enero });
    await asignacion('pago', { fecha: enero, delOrigen: enero });
    await asignacion('renta', { fecha: enero, delOrigen: '2027-01-01' });
    await filaDelAuxiliar({
      ciclo_id: randomUUID(),
      fecha: enero,
      fecha_del_hecho: enero,
      origen: 'traslado_a_activo',
      monto: -100,
    });

    const tipos = Object.keys(await costosAntesDe('2027-02-01')).sort();

    expect(tipos).toEqual(
      [
        'labor',
        'aplicacion',
        'compra',
        'pago',
        'renta',
        'depreciacion',
        'reparto',
        'cosecha',
        'perdida',
        'division',
        'cierre',
        'inicio_de_produccion',
      ].sort(),
    );
    expect(await costosAntesDe('2027-01-01')).toEqual({});
  });

  it('no cuentan lo anulado, la labor sin costo, el saldo inicial ni lo de otra empresa', async () => {
    await labor('2027-01-10', anulada());
    await labor('2027-01-10', { jornales: 0, tarifa: null, costo_de_jornales: 0 });
    await filaDelAuxiliar({
      ciclo_id: randomUUID(),
      fecha: '2026-12-31',
      fecha_del_hecho: '2026-12-31',
      origen: 'saldo_inicial',
      rubro_id: randomUUID(),
      monto: 100,
    });
    await labor('2027-01-10', { empresa_id: randomUUID() });

    expect(await costosAntesDe('2027-02-01')).toEqual({});
  });

  it('un pago cuenta por la fecha del movimiento, aunque un mes cerrado lo haya movido', async () => {
    await asignacion('pago', { fecha: '2027-02-01', delOrigen: '2027-01-10' });

    expect(await costosAntesDe('2027-02-01')).toEqual({ pago: [1, '2027-01-10'] });
    expect(await costosAntesDe('2027-01-10')).toEqual({});
  });

  it('una renta cuenta por su fecha o por el último día de su mes, la menor', async () => {
    await asignacion('renta', { fecha: '2027-02-01', delOrigen: '2027-01-01' });

    expect(await costosAntesDe('2027-02-01')).toEqual({ renta: [1, '2027-01-31'] });
    expect(await costosAntesDe('2027-01-15')).toEqual({});
  });

  it('con inicio a mitad de mes no cuenta la renta del último día y sí la del primero', async () => {
    await asignacion('renta', { fecha: '2027-01-31', delOrigen: '2027-01-01' });
    expect(await costosAntesDe('2027-01-15')).toEqual({});

    await asignacion('renta', { fecha: '2027-01-01', delOrigen: '2027-01-01' });
    expect(await costosAntesDe('2027-01-15')).toEqual({ renta: [1, '2027-01-01'] });
  });
});

describe('la regla de la fecha en los saldos de los auxiliares', () => {
  const saldoAl = async (fecha: string) => {
    const { rows } = await conexion.query<{ monto: string }>(
      `select coalesce(sum(monto_centavos), 0)::text as monto from cultivos.saldos_de_auxiliares($1::date)`,
      [fecha],
    );
    return Number(rows[0]!.monto);
  };

  async function cicloConInsumosAnulados(): Promise<void> {
    const ciclo = await insertar('cultivos.ciclos', {
      codigo: 'F-1',
      nombre: 'Fechas',
      ...lugar(),
      clase: 'anual',
      cultivo_id: randomUUID(),
      fecha_de_siembra_planeada: '2026-11-01',
    });
    const fila = (fecha: string, hecho: string, datos: Fila) =>
      filaDelAuxiliar({ ciclo_id: ciclo, fecha, fecha_del_hecho: hecho, rubro_id: randomUUID(), ...datos });
    await fila('2026-12-31', '2026-12-31', { origen: 'saldo_inicial', monto: 25000 });
    await fila('2027-01-01', '2027-01-01', { origen: 'insumos', monto: 500 });
    await fila('2027-02-05', '2027-01-01', { origen: 'recalculo_de_insumos', monto: 20 });
    await fila('2027-02-06', '2027-01-01', { origen: 'insumos', monto: -520, es_reversa: true });
  }

  it('lo de antes del inicio cuenta en la fecha de su hecho: anulado, suma cero en todo corte', async () => {
    await cicloConInsumosAnulados();
    await insertar('empresas.cargas_iniciales', { empresa_id: empresa, fecha_de_inicio: '2027-02-01' });

    expect(await saldoAl('2027-01-31')).toBe(2_500_000);
    expect(await saldoAl('2027-02-05')).toBe(2_500_000);
  });

  it('sin fecha de inicio nada cambia', async () => {
    await cicloConInsumosAnulados();

    expect(await saldoAl('2027-01-31')).toBe(2_550_000);
    expect(await saldoAl('2027-02-05')).toBe(2_552_000);
  });
});

describe('cosechas_sin_costo', () => {
  it('cuenta las vigentes a costo en Q0.00 con algún renglón que no sea subproducto', async () => {
    const ciclo = randomUUID();
    const conRenglon = async (cambios: Fila, papel = 'principal') => {
      const id = await cosecha('2027-01-10', { ciclo_id: ciclo, ...cambios });
      await insertar('cultivos.renglones_de_cosecha', {
        cosecha_id: id,
        ...lugar(),
        bodega_id: randomUUID(),
        articulo_id: randomUUID(),
        papel,
        cantidad: 1,
        costo_unitario_provisional: 0,
        costo: 0,
        movimiento_id: randomUUID(),
      });
    };
    await conRenglon({});
    await conRenglon({});
    await conRenglon({}, 'subproducto');
    await conRenglon({ valuacion: 'valor_de_referencia' });
    await conRenglon(anulada());
    await conRenglon({ costo_total: 5 });

    const { rows } = await conexion.query<{ n: number }>(`select cultivos.cosechas_sin_costo($1::uuid) as n`, [ciclo]);

    expect(rows[0]!.n).toBe(2);
  });
});

describe('funciones del saldo inicial y de la fecha de inicio', () => {
  it('arrancar_app las ejecuta y public no', async () => {
    const { rows } = await conexion.query<{ firma: string; app: boolean; publico: boolean }>(
      `select f as firma, has_function_privilege('arrancar_app', f, 'EXECUTE') as app,
              has_function_privilege('public', f, 'EXECUTE') as publico
       from unnest(array['cultivos.fecha_para_saldos(date, date, date)', 'cultivos.saldos_de_auxiliares(date)',
                         'cultivos.costos_antes_de(date)', 'cultivos.revision_de_saldos_iniciales(date)',
                         'cultivos.ciclo_con_registros_propios(uuid)', 'cultivos.cosechas_sin_costo(uuid)']) as f`,
    );

    expect(rows).toHaveLength(6);
    for (const fila of rows) expect(fila, fila.firma).toMatchObject({ app: true, publico: false });
  });
});
