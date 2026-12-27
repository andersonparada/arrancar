/** VCJ-14b: dos devoluciones a la vez, la misma clave repetida, varios lotes, el plazo vencido y el tope en partes. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { articuloConLotes, enElLote } from './soporte/escenario-de-lotes-a-la-venta.js';
import {
  articuloALaVenta,
  darPermiso,
  prepararDescarga,
  vender,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { devolucionesDe, pedidoDeDevolucion, permitirDevolver } from './ventas-con-devolucion.soporte.js';
import { nuevoCliente } from './ventas-vcj8.soporte.js';
import { P, VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';

const CONTROLES = `/api/${P}/controles`;
const entorno = usarEntornoApi();
let e: EscenarioConDescarga;
let clienteId: string;

const fijarControles = async (cambios: Record<string, unknown>) => {
  const { propietario } = e.cuenta;
  const actuales = (await propietario.get(CONTROLES)).cuerpo;
  const respuesta = await propietario.put(CONTROLES, { ...actuales, ...cambios, motivo: 'Prueba' });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
};

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'LimitesDeDevolucion');
  await permitirDevolver(e);
  await comoPropietario('update cuentas_por_cobrar.formas_de_venta set admite_credito = true where id = $1', [
    e.formaId,
  ]);
  await darPermiso(e, e.vendedorId, `${P}.ventas.credito`);
  clienteId = await nuevoCliente(e, 'Fiado Con Límites');
  // Alto: las primeras pruebas no necesitan otra persona.
  await fijarControles({ montoDeDevolucionSinAutorizacion: '1000.00' });
});

afterAll(() => {
  vi.useRealTimers();
});

/** Dos refrescos de Q10.00 al crédito: lo devuelto solo baja la deuda. */
async function fiado() {
  const { productoId } = await articuloALaVenta(e, 10);
  const venta = await vender(e, [productoId], { clienteId, condicion: 'credito', pagos: [] });
  expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
  return { ventaId: venta.cuerpo.id as string, lineaId: venta.cuerpo.lineas[0].id as string };
}

const registradas = async (ventaId: string) => (await e.cuenta.propietario.get(devolucionesDe(ventaId))).cuerpo;

describe('dos envíos a la vez', () => {
  it('de todo lo vendido: entra una sola devolución', async () => {
    const { ventaId, lineaId } = await fiado();
    const enviar = () => e.vendedor.post(devolucionesDe(ventaId), pedidoDeDevolucion([{ lineaId, cantidad: '2' }]));

    const respuestas = await Promise.all([enviar(), enviar()]);

    expect(respuestas.map((r) => r.estado).sort()).toEqual([201, 422]);
    expect(await registradas(ventaId)).toHaveLength(1);
  });

  it('con la misma clave: los dos reciben la misma devolución', async () => {
    const { ventaId, lineaId } = await fiado();
    const pedido = pedidoDeDevolucion([{ lineaId, cantidad: '1' }]);

    const respuestas = await Promise.all([
      e.vendedor.post(devolucionesDe(ventaId), pedido),
      e.vendedor.post(devolucionesDe(ventaId), pedido),
    ]);

    expect(respuestas.map((r) => r.estado)).toEqual([201, 201]);
    expect(respuestas[0]!.cuerpo.id).toBe(respuestas[1]!.cuerpo.id);
    expect(await registradas(ventaId)).toHaveLength(1);
  });
});

describe('una línea que salió de varios lotes', () => {
  it('pide decir de cuál vuelve y devuelve a cada uno lo suyo', async () => {
    const { productoId, lote } = await articuloConLotes(e);
    const lotes = [await lote(null, 5), await lote(null, 5)];
    const venta = await e.vendedor.post(
      VENTAS,
      ventaDe(e, {
        clienteId,
        condicion: 'credito',
        pagos: [],
        lineas: [
          {
            productoId,
            cantidad: '8',
            lotes: [
              { loteId: lotes[0], cantidad: '5' },
              { loteId: lotes[1], cantidad: '3' },
            ],
          },
        ],
      }),
    );
    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
    const ventaId = venta.cuerpo.id as string;
    const lineaId = venta.cuerpo.lineas[0].id as string;

    const sinDecir = await e.vendedor.post(devolucionesDe(ventaId), pedidoDeDevolucion([{ lineaId, cantidad: '3' }]));
    const datos = await e.vendedor.get(`${VENTAS}/${ventaId}/devolucion`);
    const [primera, segunda] = datos.cuerpo.lineas[0].salidas as { movimientoDeSalidaId: string }[];
    const devuelta = await e.vendedor.post(
      devolucionesDe(ventaId),
      pedidoDeDevolucion([
        {
          lineaId,
          cantidad: '3',
          lotes: [
            { movimientoDeSalidaId: primera!.movimientoDeSalidaId, cantidad: '1' },
            { movimientoDeSalidaId: segunda!.movimientoDeSalidaId, cantidad: '2' },
          ],
        },
      ]),
    );

    expect(sinDecir.cuerpo.error?.codigo).toBe('falta_el_reparto_por_lote');
    expect(devuelta.estado, JSON.stringify(devuelta.cuerpo)).toBe(201);
    expect([await enElLote(lotes[0]!), await enElLote(lotes[1]!)]).toEqual([1, 4]);
  });
});

describe('cuando pide otra persona', () => {
  it('con el plazo vencido, aunque el monto no llegue al tope', async () => {
    const { ventaId, lineaId } = await fiado();
    await fijarControles({ diasParaAceptarDevoluciones: 1 });
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 3 * 86_400_000 });

    const respuesta = await e.vendedor.post(devolucionesDe(ventaId), pedidoDeDevolucion([{ lineaId, cantidad: '1' }]));
    vi.useRealTimers();

    expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe('autorizacion_requerida');
  });

  it('cuando lo devuelto en partes pasa del tope', async () => {
    await fijarControles({ montoDeDevolucionSinAutorizacion: '15.00', diasParaAceptarDevoluciones: 3650 });
    const { ventaId, lineaId } = await fiado();
    const una = () => e.vendedor.post(devolucionesDe(ventaId), pedidoDeDevolucion([{ lineaId, cantidad: '1' }]));

    const primera = await una();
    const segunda = await una();

    expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(201);
    expect(segunda.cuerpo.error?.codigo).toBe('autorizacion_requerida');
  });
});
