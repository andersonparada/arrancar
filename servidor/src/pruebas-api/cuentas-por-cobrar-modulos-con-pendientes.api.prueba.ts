/** VCJ-6, punto 8: no se desactiva un módulo con mercadería vendida por salir. */
import pg from 'pg';
import { beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import {
  anular,
  articuloALaVenta,
  prepararDescarga,
  vender,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConDescarga;

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'Desactivar');
});

const modulo = (clave: string) => `/api/plataforma/cuentas/${e.cuenta.cuentaId}/modulos/${clave}`;
const desactivar = (clave: string) => entorno.soporte.delete(modulo(clave));

async function ventaSinExistencia(cambios: Record<string, unknown> = {}) {
  const { productoId } = await articuloALaVenta(e, 0);
  const venta = await vender(e, [productoId], cambios);
  expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
  return venta.cuerpo as { id: string; total: string };
}

const anularla = (venta: { id: string; total: string }) => anular(e, venta, { mercaderia: { volvio: true } });

describe('con ventas por descargar', () => {
  it('no se desactiva Ventas y cobros ni Inventarios, aunque la empresa esté inactiva', async () => {
    const venta = await ventaSinExistencia();

    const [ventas, inventarios] = [await desactivar('cuentas-por-cobrar'), await desactivar('inventarios')];
    await comoPropietario('update core.empresas set activa = false where id = $1', [e.cuenta.empresaId]);
    const inactiva = await desactivar('cuentas-por-cobrar');
    await comoPropietario('update core.empresas set activa = true where id = $1', [e.cuenta.empresaId]);

    expect([ventas, inventarios, inactiva].map((r) => r.cuerpo.error?.codigo)).toEqual(Array(3).fill('modulo_en_uso'));
    expect(ventas.cuerpo.error.mensaje).toContain('ventas por descargar en 1 empresa');
    await anularla(venta);
  });

  it('un pedido sin entregar detiene Inventarios, no Ventas y cobros', async () => {
    await comoPropietario(
      'update cuentas_por_cobrar.funciones_de_empresa set cartera = true, credito = true where empresa_id = $1',
      [e.cuenta.empresaId],
    );
    const { clienteId } = await registrarCliente(e.cuenta, 'Pedido del módulo');
    const pedido = await ventaSinExistencia({
      ...{ clienteId, entrega: 'pendiente', motivoDeControl: 'pedido_sin_entrega' },
      anticipo: { naturaleza: 'bien' },
    });

    const inventarios = await desactivar('inventarios');

    expect(inventarios.cuerpo.error.codigo).toBe('modulo_en_uso');
    expect(inventarios.cuerpo.error.mensaje).toContain('pedidos con mercadería sin entregar');
    await anularla(pedido);
  });
});

describe('a la vez que una venta', () => {
  it('la venta con mercadería espera a quien desactiva Inventarios y se rechaza si este termina primero', async () => {
    const { productoId } = await articuloALaVenta(e, 0);
    const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
    await conexion.connect();
    try {
      await conexion.query('begin');
      await conexion.query('select pg_advisory_xact_lock(hashtextextended($1::text, 0))', [
        `core.modulos:${e.cuenta.cuentaId}`,
      ]);
      await conexion.query("delete from core.cuenta_modulos where cuenta_id = $1 and modulo_clave = 'inventarios'", [
        e.cuenta.cuentaId,
      ]);
      const venta = vender(e, [productoId]);
      const antes = await Promise.race([venta, new Promise((r) => setTimeout(() => r('espera'), 700))]);
      await conexion.query('commit');

      expect(antes).toBe('espera');
      expect((await venta).cuerpo.error.codigo).toBe('requiere_inventarios');
    } finally {
      await conexion.end();
      await entorno.soporte.put(modulo('inventarios'));
    }
  });

  it('sin nada pendiente sí se pueden desactivar', async () => {
    expect((await desactivar('cuentas-por-cobrar')).estado).toBeLessThan(300);
    expect((await desactivar('inventarios')).estado).toBeLessThan(300);
  });
});
