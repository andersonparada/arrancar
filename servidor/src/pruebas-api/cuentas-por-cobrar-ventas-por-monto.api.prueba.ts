/**
 * VENTA-MONTO: «deme Q25». Se cobra exactamente lo pedido aunque la cantidad de 4 decimales no lo dé, y la base, el
 * reintento y la existencia se comportan como en cualquier venta.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  articuloALaVenta,
  crearProducto,
  prepararDescarga,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { P, VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConDescarga;
/** Un artículo con 2 unidades en bodega, a Q150.00. */
let caro: string;

const linea = (cantidad: string, monto: string) => ({ productoId: caro, cantidad, monto });
const venta = (lineas: unknown[], total: string, cambios: Record<string, unknown> = {}) =>
  ventaDe(e, { lineas, pagos: [{ medioId: e.medios.efectivo, monto: total }], ...cambios });

const guardadas = (ventaId: string) =>
  comoPropietario<{ cantidad: string; total: string; importe_por_monto: string | null }>(
    `select cantidad, total, importe_por_monto from cuentas_por_cobrar.lineas_de_venta
      where venta_id = $1 order by orden`,
    [ventaId],
  );

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'VentaPorMonto');
  const { articuloId } = await articuloALaVenta(e, 2);
  caro = await crearProducto(e, { articuloId, precio: '150.00' });
});

describe('vender por monto', () => {
  it('cobra exactamente lo pedido y la línea guarda el importe que la cantidad no da', async () => {
    const respuesta = await e.vendedor.post(VENTAS, venta([linea('0.1667', '25.00')], '25.00'));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    // Con `porMonto` el comprobante dice «vendido por monto»: cantidad por precio da un centavo más.
    expect(respuesta.cuerpo).toMatchObject({ total: '25.00', lineas: [{ porMonto: true, unidad: 'lb' }] });
    expect(await guardadas(respuesta.cuerpo.id)).toEqual([
      { cantidad: '0.1667', total: '25.00', importe_por_monto: '25.00' },
    ]);
  });

  it('dos renglones por monto suman exacto', async () => {
    const lineas = [linea('0.1667', '25.00'), linea('0.0667', '10.00')];

    const respuesta = await e.vendedor.post(VENTAS, venta(lineas, '35.00'));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo.total).toBe('35.00');
  });

  it('repetir la clave con otro monto es otra venta: no responde la anterior', async () => {
    const primera = venta([linea('0.1667', '25.00')], '25.00');
    const creada = await e.vendedor.post(VENTAS, primera);
    const repetida = await e.vendedor.post(VENTAS, primera);
    const otra = await e.vendedor.post(VENTAS, { ...primera, lineas: [linea('0.1667', '25.01')] });

    expect(repetida.cuerpo.id).toBe(creada.cuerpo.id);
    expect(otra.estado).toBeGreaterThanOrEqual(400);
  });

  it('una cantidad que no es la del monto se rechaza: el precio pudo cambiar', async () => {
    const respuesta = await e.vendedor.post(VENTAS, venta([linea('1', '25.00')], '25.00'));

    expect([respuesta.estado, respuesta.cuerpo.error.codigo]).toEqual([400, 'venta_invalida']);
  });

  it('el mostrador sabe que el artículo en libras se vende por peso', async () => {
    const { cuerpo } = await e.vendedor.get(`/api/${P}/mostrador/${e.cajaId}/existencias`);

    expect(cuerpo.articulos.map((a: { porPesoOVolumen: boolean }) => a.porPesoOVolumen)).toEqual([true]);
  });

  it('si la existencia no alcanza y la empresa bloquea, la venta no sale', async () => {
    const cambio = await e.cuenta.propietario.put(`/api/${P}/controles`, {
      ...{ motivo: 'Prueba', topeDeDescuentoSinPermiso: 10, topeMaximoDeDescuento: 50, topeDeGasto: '0.00' },
      ...{ topeDeCobroDirecto: '0.00', minutosDeBloqueo: 5, sinExistencia: 'bloquear', loteVencido: 'bloquear' },
      ...{ alExcederElLimiteDeCredito: 'pedir_permiso', arqueoCiego: 'segun_usuarios', toleranciaDeCierre: '0.00' },
    });
    expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(200);

    const respuesta = await e.vendedor.post(VENTAS, venta([linea('6.6667', '1000.00')], '1000.00'));

    expect(respuesta.estado).toBe(422);
  });
});
