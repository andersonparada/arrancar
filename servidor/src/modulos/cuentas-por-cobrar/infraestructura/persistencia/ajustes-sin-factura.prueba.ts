/** Prueba de integración contra PostgreSQL: el ajuste de fin de mes de lo entregado sin factura. */
import { setTimeout as pausa } from 'node:timers/promises';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { configuracion } from '../../../../configuracion.js';
import { AccesoDenegado } from '../../../core/compartido/aplicacion/errores.js';
import type { EventoDominio } from '../../../core/compartido/dominio/evento-dominio.js';
import { ConfirmarVentasSinFactura } from '../../aplicacion/casos-uso/ventas-sin-factura/confirmar-ventas-sin-factura.js';
import { ListarVentasSinFactura } from '../../aplicacion/casos-uso/ventas-sin-factura/listar-ventas-sin-factura.js';
import { guardiaDeFunciones } from '../../composicion/funciones.js';
import { AjustesSinFacturaDrizzle } from './ajustes-sin-factura.drizzle.js';
import {
  armarEscenario,
  comoPropietario,
  contextoDe,
  HOY,
  limpiarEscenario,
  type Escenario,
} from './escenario.soporte.js';
import { sembrarFormaConCertificador, sembrarVentaPendiente } from './ventas-sin-factura.soporte.js';

let e: Escenario;
let ventaId: string;
const publicados: EventoDominio<object>[] = [];
const MES = HOY.slice(0, 7);

const contador = () => ({ ...contextoDe(e, e.usuarioA, ['cuentas-por-cobrar.cajas']), esSuperacceso: false });
const cajero = () => ({ ...contextoDe(e, e.usuarioB), esSuperacceso: false });

const dependencias = {
  guardia: guardiaDeFunciones(),
  modulos: { exigirActivos: async () => {} },
  ajustes: new AjustesSinFacturaDrizzle(),
  publicadorDeEventos: { publicar: async (eventos: EventoDominio<object>[]) => void publicados.push(...eventos) },
  reloj: { hoy: async () => '2999-01-01' },
};
const listar = () => new ListarVentasSinFactura(dependencias).ejecutar(contador(), { mes: MES });
const confirmar = () => new ConfirmarVentasSinFactura(dependencias).ejecutar(contador(), { mes: MES });

beforeAll(async () => {
  e = await armarEscenario('ajustessinfacturaprueba');
  const formaId = await sembrarFormaConCertificador(e);
  ventaId = await sembrarVentaPendiente(e, { formaId, pagado: '100.00' });
});

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

describe('el ajuste de fin de mes', () => {
  it('es de toda la empresa: quien no ve todas las cajas no lo pide', async () => {
    const pedido = new ListarVentasSinFactura(dependencias).ejecutar(cajero(), { mes: MES });

    await expect(pedido).rejects.toBeInstanceOf(AccesoDenegado);
  });

  it('se confirma una sola vez y publica un asiento por venta', async () => {
    expect(await listar()).toMatchObject([{ total: '100.00', iva: '0.00', ajustada: false }]);
    expect(await confirmar()).toEqual({ ajustadas: 1 });
    expect(await confirmar()).toEqual({ ajustadas: 0 });
    expect(await listar()).toMatchObject([{ ajustada: true }]);
    expect(publicados).toHaveLength(1);
    expect(publicados[0]).toMatchObject({ nombre: 'cuentas-por-cobrar.venta_sin_factura_ajustada' });
  });

  it('no se confirma un mes que no ha terminado', async () => {
    const temprano = { ...dependencias, reloj: { hoy: async () => `${MES}-01` } };
    const pedido = new ConfirmarVentasSinFactura(temprano).ejecutar(contador(), { mes: MES });

    await expect(pedido).rejects.toMatchObject({ codigo: 'mes_sin_terminar' });
  });
});

/** Anula la venta en otra conexión y deja la transacción abierta, con su candado, hasta `terminar`. */
async function anularSinTerminar(id: string) {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await conexion.connect();
  await conexion.query('begin');
  await conexion.query(
    `update cuentas_por_cobrar.ventas set estado = 'anulada', fecha_de_anulacion = $2, anulado_en = now(),
       anulado_por = $3, motivo_de_anulacion = 'Prueba' where id = $1`,
    [id, HOY, e.usuarioA],
  );
  const terminar = async () => {
    await conexion.query('commit');
    await conexion.end();
  };
  return { terminar };
}

describe('el ajuste frente a una anulación a la vez', () => {
  it('espera a quien anula y no ajusta la venta con el dato viejo', async () => {
    const [formaId] = await comoPropietario<{ forma_id: string }>(
      'select forma_id from cuentas_por_cobrar.ventas where id = $1',
      [ventaId],
    );
    const otra = await sembrarVentaPendiente(e, { formaId: formaId!.forma_id, pagado: '0' });
    const anulacion = await anularSinTerminar(otra);
    const confirmacion = confirmar();

    expect(await Promise.race([confirmacion, pausa(500).then(() => 'esperando')])).toBe('esperando');
    await anulacion.terminar();
    expect(await confirmacion).toEqual({ ajustadas: 0 });
  });
});
