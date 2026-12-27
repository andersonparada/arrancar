/**
 * VCJ-14 sin caja: lo entregado sale del dinero guardado (con o sin cliente, sin contarse dos veces) y, con Bancos, lo
 * que no es efectivo sale con una nota de débito, solo de un cliente identificado.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { guardadoAl, prepararGuardado, type EscenarioDeGuardado } from './soporte/escenario-de-dinero-guardado.js';
import { crearCuentaBancaria } from './soporte/escenarios-de-bancos.js';
import { devolucionesDe, devolver, pedidoDeDevolucion } from './ventas-con-devolucion.soporte.js';
import { funciones } from './ventas-vcj8.soporte.js';
import { VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioDeGuardado;
let cuentaBancariaId: string;
const HOY_DE_LA_PRUEBA = '2026-12-10';

beforeAll(async () => {
  e = await prepararGuardado(entorno, {
    nombre: 'DevolverSinCaja',
    modulos: ['terceros', 'cuentas-por-cobrar', 'bancos'],
    desde: HOY_DE_LA_PRUEBA,
  });
  await funciones(e.cuenta.empresaId, { caja: false, cartera: true });
  await comoPropietario('insert into core.usuario_permisos (cuenta_id, usuario_id, permiso) values ($1, $2, $3)', [
    e.cuenta.cuentaId,
    e.autoriza.id,
    'cuentas-por-cobrar.ventas.devolver',
  ]);
  cuentaBancariaId = await crearCuentaBancaria(e.dueno, 'Cuenta de devoluciones');
});

afterAll(() => {
  vi.useRealTimers();
});

/** Siete cortes de Q50.00 sin caja. */
async function vender(cambios: Record<string, unknown> = {}) {
  const respuesta = await e.dueno.post(
    VENTAS,
    ventaDe(e, {
      cajaId: e.cajaDirectaId,
      lineas: [{ productoId: e.productos.corte, cantidad: '7' }],
      pagos: [{ medioId: e.medios.efectivo, monto: '350.00' }],
      ...cambios,
    }),
  );
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return { ventaId: respuesta.cuerpo.id as string, lineaId: respuesta.cuerpo.lineas[0].id as string };
}

/** Dos cortes: Q100.00. */
const dos = (lineaId: string, cambios: Record<string, unknown> = {}) =>
  pedidoDeDevolucion([{ lineaId, cantidad: '2' }], {
    ...{ destino: 'entregar', recibidoPor: 'Juan', medioId: e.medios.efectivo, quien: e.dueno },
    ...cambios,
  });

const devolverSinCaja = (ventaId: string, pedido: ReturnType<typeof dos>) =>
  devolver({ ...e, cajaId: e.cajaDirectaId }, ventaId, pedido);

const efectivoGuardado = async () => Number((await guardadoAl(e, HOY_DE_LA_PRUEBA)).efectivo);

describe('devolver una venta sin caja', () => {
  it.each([
    ['sin cliente', {}],
    ['con cliente', { clienteId: 'el del escenario' }],
  ])('%s: lo entregado baja el dinero guardado una sola vez', async (_caso, cambios) => {
    const { ventaId, lineaId } = await vender('clienteId' in cambios ? { clienteId: e.clienteId } : {});
    const antes = await efectivoGuardado();

    const devuelta = await devolverSinCaja(ventaId, dos(lineaId));

    expect(devuelta.estado, JSON.stringify(devuelta.cuerpo)).toBe(201);
    expect(await efectivoGuardado()).toBe(antes - 100);
  });

  it('por Bancos, con cliente: nace la nota de débito y el dinero guardado no se mueve', async () => {
    const { ventaId, lineaId } = await vender({ clienteId: e.clienteId });
    const antes = await efectivoGuardado();
    const porBanco = { medioId: e.medios.tarjeta, cuentaBancariaId };

    const devuelta = await devolverSinCaja(ventaId, dos(lineaId, porBanco));

    expect(devuelta.estado, JSON.stringify(devuelta.cuerpo)).toBe(201);
    expect(await efectivoGuardado()).toBe(antes);
    expect(
      await comoPropietario(
        `select d.medio, d.monto, v.devuelto_con, d.movimiento_id is not null as "enBancos"
           from cuentas_por_cobrar.devoluciones d
           join cuentas_por_cobrar.devoluciones_de_venta v on v.id = d.devolucion_de_venta_id where v.venta_id = $1`,
        [ventaId],
      ),
    ).toEqual([{ medio: 'nota_de_debito', monto: '100.00', devuelto_con: 'nota_de_debito', enBancos: true }]);
  });

  it('por Bancos sin cliente se rechaza', async () => {
    const { ventaId, lineaId } = await vender();

    const respuesta = await e.dueno.post(
      devolucionesDe(ventaId),
      dos(lineaId, { medioId: e.medios.tarjeta, cuentaBancariaId }),
    );

    expect(respuesta.cuerpo.error?.codigo).toBe('devolucion_de_venta_invalida');
  });
});
