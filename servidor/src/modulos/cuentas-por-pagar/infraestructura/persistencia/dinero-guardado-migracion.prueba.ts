/**
 * CXC-DG-G: las migraciones entran sobre una base que ya tiene pagos. Dentro de una transacción que se deshace se deja
 * `pagos` como estaba antes, con un pago en efectivo ya guardado, y se corren las sentencias reales de los archivos.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../../../../configuracion.js';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { contextoDe, prepararEscenario, type Escenario } from './escenario.soporte.js';
import { prepararBancos } from './movimientos-de-bancos.soporte.js';

const MODULOS = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const sentenciasDe = (archivo: string) =>
  readFileSync(join(MODULOS, archivo), 'utf8').split('--> statement-breakpoint');
const MIGRACIONES = [
  'cuentas-por-pagar/migraciones/0021_cxc_dg_g_dinero_guardado.sql',
  'cuentas-por-pagar/migraciones/0022_cxc_dg_g_columnas_fijas.sql',
  'cuentas-por-cobrar/migraciones/0044_cxc_dg_g_salida_a_proveedor.sql',
];

const COMO_ANTES = [
  'alter table cuentas_por_cobrar.salidas_de_valores drop column pago_de_proveedor_id cascade',
  `alter table cuentas_por_cobrar.salidas_de_valores drop constraint salidas_de_valores_destino_valido,
     add constraint salidas_de_valores_destino_valido
     check (destino in ('banco', 'gasto', 'dueno', 'planilla', 'otro'))`,
  'drop trigger pagos_columnas_fijas on cuentas_por_pagar.pagos',
  `alter table cuentas_por_pagar.pagos drop column del_dinero_guardado cascade,
     drop column clave_de_idempotencia cascade, drop column hash_del_contenido cascade,
     drop constraint pagos_id_empresa_unico`,
  `alter table cuentas_por_pagar.pagos add constraint pagos_retiro_de_su_forma
     check ((forma = 'efectivo') = (retiro_id is not null))`,
];

let e: Escenario;
let movimientoId: string;
let conexion: pg.Client;

async function pagoEnEfectivoDeAntes(): Promise<string> {
  const retiro = await conexion.query(
    `insert into cuentas_por_pagar.retiros_de_efectivo (empresa_id, numero, forma, fecha, monto, movimiento_id, custodio)
     values ($1, 1, 'cheque', '2026-03-15', 1000, $2, 'Juan') returning id`,
    [e.empresaA1, movimientoId],
  );
  const pago = await conexion.query(
    `insert into cuentas_por_pagar.pagos (empresa_id, proveedor_id, numero, forma, fecha, monto, retiro_id)
     values ($1, $2, 1, 'efectivo', '2026-03-16', 100, $3) returning id`,
    [e.empresaA1, e.proveedorA, retiro.rows[0].id],
  );
  return pago.rows[0].id;
}

beforeAll(async () => {
  e = await prepararEscenario('cuentasporpagarmigraguardado');
  movimientoId = await (await prepararBancos(contextoDe(e, e.empresaA1, e.cuentaA)))();
  conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await conexion.connect();
});

afterAll(async () => {
  await conexion.end();
  await grupoConexiones.end();
});

describe('migraciones de CXC-DG-G sobre datos ya guardados', () => {
  it('un pago en efectivo desde un retiro queda igual y sin dinero guardado', async () => {
    await conexion.query('begin');
    for (const sentencia of COMO_ANTES) await conexion.query(sentencia);
    const id = await pagoEnEfectivoDeAntes();

    for (const sentencia of MIGRACIONES.flatMap(sentenciasDe)) await conexion.query(sentencia);
    const { rows } = await conexion.query(
      'select del_dinero_guardado, clave_de_idempotencia from cuentas_por_pagar.pagos where id = $1',
      [id],
    );
    await conexion.query('rollback');

    expect(rows).toEqual([{ del_dinero_guardado: false, clave_de_idempotencia: null }]);
  });
});
