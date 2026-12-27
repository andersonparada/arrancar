/** VCJ-14: los reportes de ventas, la lista y la ficha restan lo devuelto, una sola vez. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { anularDevolucion, devolver, pedidoDeDevolucion, permitirDevolver } from './ventas-con-devolucion.soporte.js';
import {
  articuloALaVenta,
  prepararDescarga,
  vender,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { P, VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConDescarga;
let ventaId: string;
let devolucion: { id: string; total: string };

/** Dos refrescos de Q10.00 de contado; se devuelve uno. */
beforeAll(async () => {
  e = await prepararDescarga(entorno, 'DevolReportes');
  await permitirDevolver(e);
  await comoPropietario('update cuentas_por_cobrar.turnos set responsable_id = $1 where id = $2', [
    e.vendedorId,
    e.turnoId,
  ]);
  const { productoId } = await articuloALaVenta(e, 10);
  const venta = await vender(e, [productoId]);
  expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
  ventaId = venta.cuerpo.id;
  const pedido = pedidoDeDevolucion([{ lineaId: venta.cuerpo.lineas[0].id, cantidad: '1' }], {
    medioId: e.medios.efectivo,
    recibidoPor: 'Juan',
  });
  const devuelta = await devolver(e, ventaId, pedido);
  expect(devuelta.estado, JSON.stringify(devuelta.cuerpo)).toBe(201);
  devolucion = devuelta.cuerpo;
});

async function reporte(ruta: string) {
  const respuesta = await e.cuenta.propietario.get(`/api/${P}/reportes/${ruta}?desde=${HOY}&hasta=${HOY}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
}

const totales = (cuerpo: { totales: { clave: string; valor: string }[] }) =>
  Object.fromEntries(cuerpo.totales.map(({ clave, valor }) => [clave, valor]));

describe('lo devuelto en los reportes', () => {
  it('ventas del período y por producto restan lo devuelto', async () => {
    expect(totales(await reporte('ventas-del-periodo'))).toMatchObject({
      vendido: '20.00',
      devuelto: '10.00',
      neto: '10.00',
    });
    const porProducto = await reporte('ventas-por-producto');
    expect(totales(porProducto)).toMatchObject({ ingreso: '10.00' });
    expect(porProducto.secciones[0].filas[0]).toMatchObject({ cantidad: '1' });
  });

  it('la lista y la ficha dicen lo devuelto y lo neto', async () => {
    const ficha = await e.cuenta.propietario.get(`${VENTAS}/${ventaId}`);
    const lista = await e.cuenta.propietario.get(VENTAS);

    expect(ficha.cuerpo).toMatchObject({ total: '20.00', devuelto: '10.00', neto: '10.00' });
    expect(lista.cuerpo.filas[0]).toMatchObject({ total: '20.00', devuelto: '10.00', neto: '10.00' });
  });

  it('anulada la devolución, todo vuelve a sumar', async () => {
    const anulada = await anularDevolucion(e, devolucion);
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);

    expect(totales(await reporte('ventas-del-periodo'))).toMatchObject({ devuelto: '0.00', neto: '20.00' });
    expect(totales(await reporte('ventas-por-producto'))).toMatchObject({ ingreso: '20.00' });
  });
});
