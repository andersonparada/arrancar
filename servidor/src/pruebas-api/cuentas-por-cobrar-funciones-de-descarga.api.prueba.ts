/**
 * Las funciones `security definer` de VCJ-6 (R-6 §4): con la empresa de la transacción dan lo suyo; lo de otra empresa o
 * cuenta responde igual que lo inexistente, y sin las variables no devuelven nada.
 */
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { articuloALaVenta, estados, prepararDescarga, vender } from './ventas-con-descarga.soporte.js';
import { P } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let propia: CuentaDePrueba;
let ajena: CuentaDePrueba;
let menuId = '';

beforeAll(async () => {
  const e = await prepararDescarga(entorno, 'FuncionesDeDescarga');
  propia = e.cuenta;
  ajena = await darDeAltaCuenta(entorno, {
    nombre: 'Descarga ajena',
    usuario: 'propietariodescargaajena',
    modulos: ['terceros', 'cuentas-por-cobrar'],
  });
  const { productoId } = await articuloALaVenta(e, 0);
  const menu = await propia.propietario.post(`/api/${P}/menus`, {
    ...{ fecha: HOY, nombre: 'Almuerzo' },
    renglones: [{ productoId, precioDelDia: '10.00', cupo: null }],
  });
  menuId = menu.cuerpo.id as string;
  const venta = await vender(e, [productoId], {
    lineas: [{ productoId, menuId, cantidad: '2' }],
  });
  expect(estados(venta.cuerpo), JSON.stringify(venta.cuerpo)).toEqual(['pendiente']);
});

/** Como la aplicación, con la cuenta y la empresa de la transacción (o sin ellas). */
async function preguntar(quien: { cuentaId: string; empresaId: string } | null, datos = { cuentaId: '', menu: '' }) {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL });
  await conexion.connect();
  try {
    await conexion.query('begin');
    await conexion.query(`select set_config('app.cuenta_id', $1, true), set_config('app.empresa_id', $2, true)`, [
      quien?.cuentaId ?? '',
      quien?.empresaId ?? '',
    ]);
    const { rows } = await conexion.query(
      `select cuentas_por_cobrar.descargas_pendientes_hasta($1) as pendientes,
              cuentas_por_cobrar.menu_con_ventas($2) as "conVentas",
              (select count(*)::int from cuentas_por_cobrar.vendido_del_menu($2)) as vendidos,
              cuentas_por_cobrar.empresas_con_ventas_por_descargar($3) as "porDescargar",
              cuentas_por_cobrar.empresas_con_mercaderia_sin_salir($3) as "sinSalir"`,
      [HOY, datos.menu, datos.cuentaId],
    );
    return rows[0] as Record<string, unknown>;
  } finally {
    await conexion.query('rollback').catch(() => undefined);
    await conexion.end();
  }
}

const NADA = { pendientes: 0, conVentas: false, vendidos: 0, porDescargar: 0, sinSalir: 0 };

describe('funciones de lo que está por descargar y del menú', () => {
  it('con la empresa de la transacción dan lo suyo', async () => {
    const suyo = await preguntar(propia, { cuentaId: propia.cuentaId, menu: menuId });

    expect(suyo).toEqual({ pendientes: 1, conVentas: true, vendidos: 1, porDescargar: 1, sinSalir: 1 });
  });

  it('lo de otra cuenta responde igual que lo inexistente', async () => {
    const deOtra = await preguntar(ajena, { cuentaId: propia.cuentaId, menu: menuId });
    const inexistente = await preguntar(ajena, { cuentaId: randomUUID(), menu: randomUUID() });

    expect(deOtra).toEqual(NADA);
    expect(inexistente).toEqual(NADA);
  });

  it('sin las variables de la transacción no devuelven nada', async () => {
    expect(await preguntar(null, { cuentaId: propia.cuentaId, menu: menuId })).toEqual(NADA);
  });
});
